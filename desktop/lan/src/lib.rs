//! LAN race host for Modern Turbo Challenge (originally ported from a Node host).
//!
//! Each WebSocket path `/<room>` is a room for two stations with one or two
//! drivers each. When both stations have sent `{config, i}` the host runs
//! the race (`turbo_sim`) at 60 Hz and sends `{r, offset}` to both at 30 Hz.
//! Stations send `{keys}` and `{action: pause|next|reset}`. A disconnect
//! closes the room. Connections are unencrypted and rooms are not
//! authenticated, as in the Node version: use on a trusted network only.

use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use futures_util::{SinkExt, StreamExt};
use serde_json::{Value, json};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::mpsc;
use tokio::task::JoinHandle;
use tokio_tungstenite::tungstenite::Message;
use tokio_tungstenite::tungstenite::handshake::server::{Request, Response};
use tokio_tungstenite::tungstenite::protocol::WebSocketConfig;
use turbo_sim::{Config, Race, next, race, tick};

/// Messages a station may still have queued before the host skips a frame
/// for it, like the Node host's 16 KiB `bufferedAmount` limit.
const QUEUE: usize = 8;

#[derive(Clone, Copy, Debug, Default)]
pub struct Options {
    /// Also accept pages served from this machine's loopback address. The
    /// desktop app loads the game from 127.0.0.1 and may join a host on
    /// another computer, so its Origin never matches the Host header.
    pub allow_loopback_origin: bool,
}

struct Member {
    id: u64,
    tx: mpsc::Sender<Message>,
    config: Option<Vec<Config>>,
    i: usize,
    keys: Vec<u32>,
    offset: usize,
}

#[derive(Default)]
struct Room {
    members: Vec<Member>,
    r: Option<Race>,
    timer: Option<JoinHandle<()>>,
}

type Shared = Arc<Mutex<Room>>;
type Rooms = Arc<Mutex<HashMap<String, Shared>>>;

static NEXT_ID: AtomicU64 = AtomicU64::new(1);

/// Accept stations on `listener` until the task is dropped.
pub async fn serve(listener: TcpListener, options: Options) {
    let rooms: Rooms = Arc::default();
    loop {
        let Ok((stream, _)) = listener.accept().await else {
            continue;
        };
        // Ids follow accept order: stations join a room in the order they
        // connected, whichever handshake finishes first (as in Node).
        let id = NEXT_ID.fetch_add(1, Ordering::Relaxed);
        tokio::spawn(connection(stream, id, rooms.clone(), options));
    }
}

fn hostname(host: &str) -> &str {
    host.split(':').next().unwrap_or("")
}

fn origin_allowed(origin: Option<&str>, host: Option<&str>, options: Options) -> bool {
    let Some(origin) = origin else { return true };
    let Ok(url) = url::Url::parse(origin) else {
        return false;
    };
    let name = url.host_str().unwrap_or("");
    if options.allow_loopback_origin && matches!(name, "127.0.0.1" | "localhost" | "[::1]") {
        return true;
    }
    host.is_some_and(|h| hostname(h) == name)
}

fn valid_room(name: &str) -> bool {
    (4..=32).contains(&name.len())
        && name
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')
}

/// JS truthiness of a JSON value.
fn truthy(v: &Value) -> bool {
    match v {
        Value::Null => false,
        Value::Bool(b) => *b,
        Value::Number(n) => n.as_f64().is_some_and(|f| f != 0.0 && !f.is_nan()),
        Value::String(s) => !s.is_empty(),
        _ => true,
    }
}

/// JS `Number(v)` for JSON values.
fn number(v: Option<&Value>) -> f64 {
    match v {
        None => f64::NAN,
        Some(Value::Null) => 0.0,
        Some(Value::Bool(b)) => f64::from(u8::from(*b)),
        Some(Value::Number(n)) => n.as_f64().unwrap_or(f64::NAN),
        Some(Value::String(s)) => {
            let s = s.trim();
            if s.is_empty() {
                0.0
            } else {
                s.parse().unwrap_or(f64::NAN)
            }
        }
        Some(Value::Array(a)) => match a.as_slice() {
            [] => 0.0,
            [x] => number(Some(x)),
            _ => f64::NAN,
        },
        Some(Value::Object(_)) => f64::NAN,
    }
}

/// `Number(x) & 31`.
fn key_bits(v: Option<&Value>) -> u32 {
    let f = number(v);
    if !f.is_finite() {
        return 0;
    }
    (f.trunc().rem_euclid(4294967296.0) as u64 as u32) & 31
}

fn send(room: &Room) {
    let Some(r) = &room.r else { return };
    let r = serde_json::to_value(r).expect("race state serializes");
    for m in &room.members {
        let text = json!({ "r": &r, "offset": m.offset }).to_string();
        // A full queue means the station is behind: skip this frame for it.
        let _ = m.tx.try_send(Message::text(text));
    }
}

fn start_timer(shared: &Shared) -> JoinHandle<()> {
    let shared = Arc::downgrade(shared);
    tokio::spawn(async move {
        let mut every = tokio::time::interval(Duration::from_micros(33_333));
        every.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
        every.tick().await;
        loop {
            every.tick().await;
            let Some(shared) = shared.upgrade() else {
                return;
            };
            let mut room = shared.lock().unwrap();
            let keys: Vec<u32> = room
                .members
                .iter()
                .flat_map(|m| m.keys.iter().copied())
                .collect();
            if let Some(r) = room.r.as_mut() {
                for _ in 0..2 {
                    tick(r, &keys, 1.0 / 60.0);
                }
            }
            send(&room);
        }
    })
}

fn on_message(shared: &Shared, id: u64, raw: &[u8]) {
    let Ok(data) = serde_json::from_slice::<Value>(raw) else {
        return;
    };
    if !truthy(&data) {
        return;
    }
    let mut room = shared.lock().unwrap();
    let room = &mut *room;
    let Some(me) = room.members.iter().position(|m| m.id == id) else {
        return;
    };
    if room.r.is_none() {
        let Some(Value::Array(config)) = data.get("config") else {
            return;
        };
        let i = data.get("i").and_then(Value::as_f64).unwrap_or(f64::NAN);
        if !(config.len() == 1 || config.len() == 2)
            || i.fract() != 0.0
            || !(0.0..=7.0).contains(&i)
        {
            return;
        }
        let config: Vec<Config> = config
            .iter()
            .map(|c| Config {
                manual: c.get("manual").is_some_and(truthy),
                button: c.get("button").is_some_and(truthy),
            })
            .collect();
        let peer = &mut room.members[me];
        peer.keys = vec![0; config.len()];
        peer.config = Some(config);
        peer.i = i as usize;
        if room.members.len() == 2 && room.members.iter().all(|m| m.config.is_some()) {
            room.members[0].offset = 0;
            room.members[1].offset = room.members[0].config.as_ref().unwrap().len();
            let all: Vec<Config> = room
                .members
                .iter()
                .flat_map(|m| m.config.clone().unwrap())
                .collect();
            room.r = Some(race(room.members[0].i, &all, &[]));
            send(room);
            // The timer holds a weak reference and is aborted on close.
            let shared_room = shared.clone();
            room.timer = Some(start_timer(&shared_room));
        }
        return;
    }
    if let Some(Value::Array(keys)) = data.get("keys") {
        let peer = &mut room.members[me];
        let n = peer.config.as_ref().map_or(0, Vec::len);
        peer.keys = (0..n).map(|j| key_bits(keys.get(j))).collect();
    }
    let action = data.get("action").and_then(Value::as_str);
    let r = room.r.as_mut().unwrap();
    if action == Some("pause") && !r.is_done() {
        r.paused = !r.paused;
    }
    let mut changed = false;
    if action == Some("next")
        && let Some(x) = next(r)
    {
        *r = x;
        changed = true;
    }
    if action == Some("reset") {
        let configs: Vec<Config> = r.players.iter().map(|p| p.config).collect();
        *r = race(room.members[0].i, &configs, &[]);
        changed = true;
    }
    if changed {
        for m in &mut room.members {
            m.keys.fill(0);
        }
        send(room);
    }
}

async fn connection(stream: TcpStream, id: u64, rooms: Rooms, options: Options) {
    let mut path = String::new();
    let mut allowed = true;
    let config = WebSocketConfig::default()
        .max_message_size(Some(1024))
        .max_frame_size(Some(1024));
    let callback = |req: &Request, res: Response| {
        path = req.uri().path().to_owned();
        let header = |k: &str| req.headers().get(k).and_then(|v| v.to_str().ok());
        allowed = origin_allowed(header("origin"), header("host"), options);
        Ok(res)
    };
    let Ok(ws) =
        tokio_tungstenite::accept_hdr_async_with_config(stream, callback, Some(config)).await
    else {
        return;
    };
    let (mut sink, mut stream) = ws.split();
    let name = path.strip_prefix('/').unwrap_or("").to_owned();
    if !allowed || !valid_room(&name) {
        let _ = sink.send(Message::Close(None)).await;
        return;
    }
    let (tx, mut rx) = mpsc::channel::<Message>(QUEUE);
    // No await while the locks are held.
    let joined = {
        let mut map = rooms.lock().unwrap();
        let shared = map.entry(name.clone()).or_default().clone();
        let mut room = shared.lock().unwrap();
        let full = room.members.len() >= 2;
        if !full {
            let at = room.members.partition_point(|m| m.id < id);
            room.members.insert(
                at,
                Member {
                    id,
                    tx,
                    config: None,
                    i: 0,
                    keys: Vec::new(),
                    offset: 0,
                },
            );
        }
        drop(room);
        (!full).then_some(shared)
    };
    let Some(shared) = joined else {
        let _ = sink.send(Message::Close(None)).await;
        return;
    };
    let writer = tokio::spawn(async move {
        while let Some(msg) = rx.recv().await {
            let close = matches!(msg, Message::Close(_));
            if sink.send(msg).await.is_err() || close {
                break;
            }
        }
        let _ = sink.close().await;
    });
    while let Some(Ok(msg)) = stream.next().await {
        match msg {
            Message::Text(t) => on_message(&shared, id, t.as_bytes()),
            Message::Binary(b) => on_message(&shared, id, &b),
            Message::Close(_) => break,
            _ => {}
        }
    }
    // Disconnect: stop the race, forget the room and close every station.
    {
        let mut map = rooms.lock().unwrap();
        let mut room = shared.lock().unwrap();
        if let Some(timer) = room.timer.take() {
            timer.abort();
        }
        if map.get(&name).is_some_and(|s| Arc::ptr_eq(s, &shared)) {
            map.remove(&name);
        }
        for m in room.members.drain(..) {
            let _ = m.tx.try_send(Message::Close(None));
        }
    }
    let _ = writer.await;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn origin_rules() {
        let strict = Options::default();
        let loose = Options {
            allow_loopback_origin: true,
        };
        assert!(origin_allowed(None, Some("10.0.0.2:8787"), strict));
        assert!(origin_allowed(
            Some("http://10.0.0.2:8080"),
            Some("10.0.0.2:8787"),
            strict
        ));
        assert!(!origin_allowed(
            Some("http://evil.example"),
            Some("10.0.0.2:8787"),
            strict
        ));
        assert!(!origin_allowed(Some("null"), Some("10.0.0.2:8787"), strict));
        assert!(!origin_allowed(
            Some("http://127.0.0.1:4100"),
            Some("10.0.0.2:8787"),
            strict
        ));
        assert!(origin_allowed(
            Some("http://127.0.0.1:4100"),
            Some("10.0.0.2:8787"),
            loose
        ));
    }

    #[test]
    fn rooms_and_keys() {
        assert!(valid_room("team"));
        assert!(valid_room("A_b-9xyz"));
        assert!(!valid_room("abc"));
        assert!(!valid_room("ż_room"));
        assert!(!valid_room(&"a".repeat(33)));
        assert_eq!(key_bits(Some(&json!(3.7))), 3);
        assert_eq!(key_bits(Some(&json!(-1))), 31);
        assert_eq!(key_bits(Some(&json!("9"))), 9);
        assert_eq!(key_bits(Some(&json!(true))), 1);
        assert_eq!(key_bits(None), 0);
        assert_eq!(key_bits(Some(&json!(4294967313u64))), 17);
    }
}
