//! Port of `src/turbo/race.js`. The LAN host runs this and sends the state
//! to the browser client, which renders it as if it came from the JS
//! simulation, so field names and optional fields follow the JS objects.

use serde::{Deserialize, Serialize};

use crate::route::{clamp, curve, js_max, js_min};

pub const GATES: [u32; 8] = [5, 7, 8, 6, 10, 8, 10, 6];
pub const STARTS: [f64; 8] = [
    3890.0, 960.0, 11200.0, 15200.0, 8600.0, 7300.0, 2950.0, 18400.0,
];

pub fn length(i: usize) -> f64 {
    (GATES[i] + 1) as f64 * 600.0
}

pub fn distance(i: usize, z: f64) -> f64 {
    STARTS[i] + z
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    Log,
    Water,
    Ice,
    Bush,
    Sand,
    Truck,
    Oil,
    Time,
    Turbo,
    Car,
    Incoming,
}

#[derive(Clone, Copy, Debug)]
pub struct Obj {
    pub z: f64,
    pub x: f64,
    pub kind: Kind,
}

/// Lateral position of a motorway truck, `truck(t)`: it shuttles between
/// the kerbs without leaving the road, driving in cab first and reversing.
pub fn truck(t: f64) -> f64 {
    const KERB: f64 = 4.35 - 0.1;
    const UNIT: f64 = 0.65;
    const NEAR: f64 = -(KERB - 3.4) / UNIT;
    const FAR: f64 = (KERB - 2.95) / UNIT;
    const AHEAD: f64 = 2.0;
    const BACK: f64 = 1.5;
    const HALT: f64 = 1.5;
    let span = FAR - NEAR;
    let go = span / AHEAD;
    let back = span / BACK;
    let period = go + back + 2.0 * HALT;
    let s = ((t % period) + period) % period;
    if s < go {
        FAR - AHEAD * s
    } else if s < go + HALT {
        NEAR
    } else if s < go + HALT + back {
        NEAR + BACK * (s - go - HALT)
    } else {
        FAR
    }
}

/// Hazards and traffic of stage `i` at race time `t`, `objects(i, t)`.
pub fn objects(i: usize, t: f64) -> Vec<Obj> {
    use Kind::*;
    const KINDS: [&[Kind]; 8] = [
        &[Log, Water],
        &[Water],
        &[Water],
        &[Ice, Bush],
        &[Sand],
        &[Truck],
        &[Oil, Time, Water],
        &[Turbo, Water],
    ];
    const XS: [f64; 6] = [0.0, -3.0, 3.0, 0.0, 3.0, -3.0];
    let len = length(i);
    let mut list = Vec::new();
    let mut n = 0usize;
    while (n as f64) < len / 150.0 {
        let x = XS[n % 6];
        let z = 140.0 + n as f64 * 150.0;
        let kind = KINDS[i];
        if i != 5 || n.is_multiple_of(3) {
            list.push(Obj {
                z,
                x: if i == 5 { truck(t + n as f64 * 0.6) } else { x },
                kind: kind[n % kind.len()],
            });
        }
        if i == 0 && n.is_multiple_of(2) {
            list.push(Obj {
                z: z + 13.0,
                x,
                kind: Water,
            });
        }
        let incoming = i == 5 && n.is_multiple_of(2);
        if i == 5 || n.is_multiple_of(2) {
            let speed = if incoming {
                -32.0
            } else {
                (17 + (n % 4) * 3) as f64
            };
            list.push(Obj {
                kind: if incoming { Incoming } else { Car },
                x: if incoming {
                    -3.0
                } else if i == 5 {
                    3.0
                } else {
                    -x
                },
                z: (((n as f64 * 150.0 + 80.0 + t * speed) % len) + len) % len,
            });
        }
        n += 1;
    }
    list
}

#[derive(Clone, Copy)]
pub struct Body {
    pub front: f64,
    pub rear: f64,
    pub radius: f64,
    pub share: f64,
}

pub const BODIES: [Body; 2] = [
    Body {
        front: 1.202,
        rear: 1.338,
        radius: 0.352,
        share: 0.421,
    },
    Body {
        front: 1.317,
        rear: 1.453,
        radius: 0.364,
        share: 0.438,
    },
];

const LOG: f64 = 0.175;
const G: f64 = 9.81;
const UNSPRUNG: f64 = 0.12;
const SAG: f64 = 0.1;
const DAMP: f64 = 9.0;
const BLOW: f64 = 1.5;
const STOP: f64 = 0.12;
const DROOP: f64 = 0.12;
const TYRE: f64 = 0.018;
const PATCH: f64 = 0.09;

#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Config {
    pub manual: bool,
    pub button: bool,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Player {
    pub config: Config,
    pub id: usize,
    pub z: f64,
    pub x: f64,
    pub v: f64,
    pub dx: f64,
    pub time: f64,
    pub score: f64,
    pub gear: f64,
    pub rpm: f64,
    pub gate: u32,
    pub h: f64,
    pub vh: f64,
    pub th: f64,
    pub w: f64,
    pub gf: f64,
    pub gr: f64,
    pub yf: f64,
    pub yr: f64,
    pub uf: f64,
    pub ur: f64,
    pub contact: f64,
    pub air: bool,
    pub slip: f64,
    pub turbo: f64,
    pub hit: f64,
    pub event: u64,
    pub message: String,
    pub until: f64,
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub sound: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub brake: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub last: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub skid: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub gate_until: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub end: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub finish: Option<f64>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Race {
    pub i: usize,
    pub t: f64,
    pub paused: bool,
    pub players: Vec<Player>,
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub done: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub pass: Option<bool>,
}

impl Race {
    pub fn is_done(&self) -> bool {
        self.done == Some(true)
    }
}

/// `race(i, configs, previous)`: a fresh stage; scores carry over from `previous`.
pub fn race(i: usize, configs: &[Config], previous: &[Player]) -> Race {
    let count = configs.len() as f64;
    Race {
        i,
        t: 0.0,
        paused: false,
        players: configs
            .iter()
            .enumerate()
            .map(|(id, &config)| Player {
                config,
                id,
                z: 0.0,
                x: if configs.len() == 1 {
                    0.0
                } else {
                    (id as f64 - (count - 1.0) / 2.0) * 2.3
                },
                v: 0.0,
                dx: 0.0,
                time: 23.0 - i as f64 * 0.5,
                score: previous.get(id).map_or(0.0, |p| p.score),
                gear: 1.0,
                rpm: 900.0,
                gate: 0,
                h: 0.0,
                vh: 0.0,
                th: 0.0,
                w: 0.0,
                gf: 0.0,
                gr: 0.0,
                yf: 0.0,
                yr: 0.0,
                uf: 0.0,
                ur: 0.0,
                contact: 2.0,
                air: false,
                slip: 0.0,
                turbo: 0.0,
                hit: 0.0,
                event: 0,
                message: String::new(),
                until: 0.0,
                sound: None,
                brake: None,
                last: None,
                skid: None,
                gate_until: None,
                end: None,
                finish: None,
            })
            .collect(),
        done: None,
        pass: None,
    }
}

/// `next(r)`: the following stage after a pass, otherwise `None` (unchanged).
pub fn next(r: &Race) -> Option<Race> {
    if !r.is_done() || r.pass != Some(true) || r.i == 7 {
        return None;
    }
    let configs: Vec<Config> = r.players.iter().map(|p| p.config).collect();
    Some(race(r.i + 1, &configs, &r.players))
}

fn notice(p: &mut Player, t: f64, msg: &str, sound: f64) {
    p.message = msg.to_owned();
    p.until = t + 1.4;
    p.sound = Some(sound);
    p.event += 1;
}

fn over(logs: &[Obj], z: f64, r: f64) -> f64 {
    let mut lift = 0.0;
    for zz in [z - PATCH, z, z + PATCH] {
        for o in logs {
            let reach = LOG + r;
            let dz = zz - o.z;
            if dz.abs() < reach {
                lift += js_max(0.0, LOG + (reach * reach - dz * dz).sqrt() - r) / 3.0;
            }
        }
    }
    lift
}

#[derive(Clone, Copy)]
enum Axle {
    Front,
    Rear,
}

#[allow(clippy::too_many_arguments)]
fn corner(
    p: &mut Player,
    axle: Axle,
    share: f64,
    ground: f64,
    rise: f64,
    x: f64,
    vx: f64,
    h: f64,
) -> f64 {
    let sprung = share * (1.0 - UNSPRUNG);
    let unsprung = share * UNSPRUNG;
    let (mut y, mut u) = match axle {
        Axle::Front => (p.yf, p.uf),
        Axle::Rear => (p.yr, p.ur),
    };
    if y < x - DROOP {
        y = x - DROOP;
        u = js_max(u, vx);
    }
    let c = y - x;
    let rate = u - vx;
    let mut spring = sprung * (G * (1.0 + c / SAG) + DAMP * js_max(-BLOW, js_min(BLOW, rate)));
    if c > STOP {
        spring += sprung * (G * ((c - STOP) / 0.02) + 40.0 * js_max(0.0, rate));
    }
    spring = js_max(0.0, spring);
    let d = ground - y;
    let tyre = if d > -TYRE {
        share * (G * (1.0 + d / TYRE) + 30.0 * (rise - u) * if d > 0.0 { 1.0 } else { 0.0 })
    } else {
        0.0
    };
    u += ((js_max(0.0, tyre) - spring) / unsprung - G) * h;
    y += u * h;
    match axle {
        Axle::Front => {
            p.yf = y;
            p.uf = u;
        }
        Axle::Rear => {
            p.yr = y;
            p.ur = u;
        }
    }
    if d > -TYRE {
        p.contact += 1.0;
    }
    spring
}

fn bounce(p: &mut Player, car: &Body, logs: &[Obj], from: f64, dt: f64) {
    let wb = car.front + car.rear;
    let a = wb * (1.0 - car.share);
    let b = wb * car.share;
    let near = logs
        .iter()
        .any(|o| o.z > from - car.rear - 1.0 && o.z < p.z + car.front + 1.0);
    let moving = p.h.abs()
        + p.th.abs()
        + p.vh.abs()
        + p.w.abs()
        + p.yf.abs()
        + p.yr.abs()
        + p.uf.abs()
        + p.ur.abs();
    if !near && moving < 1e-4 {
        p.h = 0.0;
        p.th = 0.0;
        p.vh = 0.0;
        p.w = 0.0;
        p.yf = 0.0;
        p.yr = 0.0;
        p.uf = 0.0;
        p.ur = 0.0;
        p.air = false;
        return;
    }
    let steps = 16.0;
    let h = dt / steps;
    for n in 1..=16 {
        let z = from + ((p.z - from) * n as f64) / steps;
        let gf = over(logs, z + car.front, car.radius);
        let gr = over(logs, z - car.rear, car.radius);
        p.contact = 0.0;
        let ff = corner(
            p,
            Axle::Front,
            car.share,
            gf,
            (gf - p.gf) / h,
            p.h + a * p.th,
            p.vh + a * p.w,
            h,
        );
        let fr = corner(
            p,
            Axle::Rear,
            1.0 - car.share,
            gr,
            (gr - p.gr) / h,
            p.h - b * p.th,
            p.vh - b * p.w,
            h,
        );
        p.gf = gf;
        p.gr = gr;
        let body = 1.0 - UNSPRUNG;
        p.vh += ((ff + fr) / body - G) * h;
        p.w += ((ff * a - fr * b) / (body * a * b)) * h;
        p.h += p.vh * h;
        p.th += p.w * h;
        p.air = p.contact == 0.0;
    }
}

fn b2f(b: bool) -> f64 {
    if b { 1.0 } else { 0.0 }
}

/// One simulation step of `dt` seconds; `inputs[id]` is the key bitmask
/// (1 up, 2 down, 4 left, 8 right, 16 fire).
pub fn tick(r: &mut Race, inputs: &[u32], dt: f64) {
    if r.is_done() || r.paused {
        return;
    }
    r.t += dt;
    let (i, t) = (r.i, r.t);
    let items = objects(i, t);
    for p in r.players.iter_mut() {
        if p.end.is_some() {
            continue;
        }
        let key = inputs.get(p.id).copied().unwrap_or(0);
        let up = key & 1 != 0;
        let down = key & 2 != 0;
        let fire = key & 16 != 0;
        let button = p.config.button;
        let gas = if button { fire } else { up };
        let shift = if button || fire {
            b2f(up) - b2f(down)
        } else {
            0.0
        };
        let top = if i % 2 == 1 { 82.0 } else { 72.0 };
        if p.config.manual {
            if shift != 0.0 && Some(shift) != p.last {
                p.gear = clamp(p.gear + shift, 1.0, 6.0);
            }
        } else {
            p.gear = clamp(1.0 + ((p.v * 6.0) / top).floor(), 1.0, 6.0);
        }
        p.brake = Some(if down { 1.0 } else { 0.0 });
        p.last = Some(shift);
        let limit = (top * p.gear) / 6.0;
        p.rpm = (900.0 + 7100.0 * js_min(1.0, p.v / limit)).js_round();
        let grip = (if i % 2 == 1 { 0.83 } else { 1.0 })
            * (if p.slip > t {
                0.48
            } else if i == 3 {
                0.59
            } else if i == 7 {
                0.75
            } else {
                1.0
            });
        let steer = b2f(key & 8 != 0) - b2f(key & 4 != 0);
        let bend = curve(distance(i, p.z));
        if !p.air {
            p.dx += (steer * 10.0 * grip - (bend * p.v * p.v * 0.095) / grip - p.dx)
                * js_min(1.0, dt * 10.0 * grip);
        }
        p.x = clamp(p.x + dt * p.dx * js_min(1.0, p.v / 10.0), -8.0, 8.0);
        let edge = p.x.abs();
        let drag = js_min(1.0, p.v / 20.0)
            * if edge > 5.6 {
                34.0
            } else if i == 4 && edge > 3.0 {
                15.0
            } else {
                0.0
            };
        p.skid = Some(p.v > 19.0 && (p.slip > t || (p.dx.abs() > 7.0 && grip < 0.9)));
        let accel = if down {
            -30.0 * grip
        } else if gas && p.v < limit {
            12.0 / p.gear.sqrt()
        } else if p.v > limit {
            -12.0
        } else if gas {
            0.0
        } else {
            -4.0
        };
        p.v = clamp(
            p.v + dt * ((if p.turbo > t && !down { 45.0 } else { accel }) - drag),
            0.0,
            if p.turbo > t { 115.0 } else { top },
        );
        let old = p.z;
        let travel = p.v * dt;
        p.z += travel;
        p.time -= dt;
        let gate_end = (p.gate + 1) as f64 * 600.0;
        let crossing = p.z >= gate_end;
        let remain = p.time
            + if crossing && p.v != 0.0 {
                (p.z - gate_end) / p.v
            } else {
                0.0
            };
        let pickup = i == 6
            && !p.air
            && items.iter().any(|o| {
                o.kind == Kind::Time
                    && old < o.z
                    && p.z >= o.z
                    && (o.x - p.x).abs() <= 1.8
                    && p.time + (p.z - o.z) / p.v > 1e-9
            });
        if pickup {
            p.time += 4.0;
            notice(p, t, "+4 s", 910.0);
        }
        if p.time <= 1e-9 && (!crossing || remain <= 1e-9) {
            p.z = old + p.v * js_max(0.0, dt + p.time);
            p.score += (p.z - old) * 10.0;
            p.time = 0.0;
            p.end = Some("Koniec czasu".into());
            continue;
        }
        p.score += (js_min(p.z, length(i)) - old) * 10.0;
        if crossing {
            if p.gate == GATES[i] {
                p.z = length(i);
                p.time = remain;
                p.finish = Some(t - dt + (p.z - old) / p.v);
                p.end = Some("Meta".into());
                continue;
            }
            p.gate += 1;
            p.time += 13.0;
            p.gate_until = Some(t + 1.4);
            notice(p, t, "Bramka +13 s", 740.0);
        }
        let crash = |p: &mut Player| {
            p.v *= 0.42;
            p.hit = t + 2.4;
            notice(p, t, "Uderzenie", 65.0);
        };
        let flying = p.air;
        let logs: Vec<Obj> = items
            .iter()
            .filter(|o| o.kind == Kind::Log && (o.x - p.x).abs() <= 1.8)
            .copied()
            .collect();
        bounce(p, &BODIES[i % 2], &logs, old, dt);
        if p.air && !flying {
            notice(p, t, "Skok", 510.0);
        }
        if p.air {
            continue;
        }
        if edge > 6.9 && i != 4 && i != 5 && (p.z % 20.0).floor() < 2.0 && p.hit < t && p.v > 5.0 {
            crash(p);
        }
        for o in &items {
            let d = (o.x - p.x).abs();
            if matches!(o.kind, Kind::Car | Kind::Incoming) {
                if d < 1.85 && (o.z - p.z).abs() < 3.8 && p.hit < t && p.v > 3.0 {
                    crash(p);
                }
                continue;
            }
            if old >= o.z || p.z < o.z {
                continue;
            }
            if o.kind == Kind::Truck {
                if d < 2.1 {
                    p.score += 2500.0;
                    notice(p, t, "Pod naczepą +2500", 980.0);
                } else if d < 5.0 {
                    crash(p);
                }
                continue;
            }
            if d > 1.8 {
                continue;
            }
            match o.kind {
                Kind::Log | Kind::Time => {}
                Kind::Turbo => {
                    p.turbo = t + 2.0;
                    notice(p, t, "TURBO", 1050.0);
                }
                Kind::Sand => {
                    p.v *= 0.62;
                    notice(p, t, "Piasek", 140.0);
                }
                Kind::Bush => crash(p),
                _ => {
                    p.slip = t + 1.1;
                    p.v *= 0.91;
                    notice(p, t, "Poślizg", 280.0);
                }
            }
        }
    }
    let done = r.players.iter().all(|p| p.end.is_some());
    r.done = Some(done);
    r.pass = Some(done && r.players.iter().any(|p| p.finish.is_some()));
}

trait JsRound {
    fn js_round(self) -> f64;
}

impl JsRound for f64 {
    /// ``Math.round`: halves round towards +infinity.
    fn js_round(self) -> f64 {
        (self + 0.5).floor()
    }
}
