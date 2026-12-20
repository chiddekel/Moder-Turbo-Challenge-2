//! The game's local web server: the built game files, and `/__app/` for the
//! page to talk to the shell (through [`Control`], never the shell itself).

use std::fs::File;
use std::io;
use std::path::{Component, Path, PathBuf};

use std::io::Read;
use std::sync::Arc;

use crate::core::settings::Resolution;
use crate::core::shell::{Command, Control};

use tiny_http::{Header, Method, Request, Response, Server, StatusCode};

fn mime(path: &Path) -> &'static str {
    match path.extension().and_then(|e| e.to_str()).unwrap_or("") {
        "html" => "text/html; charset=utf-8",
        "js" | "mjs" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "json" => "application/json",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "webp" => "image/webp",
        "jpg" | "jpeg" => "image/jpeg",
        "mp3" => "audio/mpeg",
        "ogg" => "audio/ogg",
        "wasm" => "application/wasm",
        "woff2" => "font/woff2",
        _ => "application/octet-stream",
    }
}

/// Map a request path onto `root`, refusing anything that leaves it.
fn resolve(root: &Path, url: &str) -> Option<PathBuf> {
    let path = url.split(['?', '#']).next().unwrap_or("/");
    let path = percent_decode(path)?;
    let mut out = root.to_path_buf();
    for part in Path::new(path.trim_start_matches('/')).components() {
        match part {
            Component::Normal(p) => out.push(p),
            Component::CurDir => {}
            _ => return None,
        }
    }
    if out.is_dir() {
        out.push("index.html");
    }
    out.is_file().then_some(out)
}

fn percent_decode(s: &str) -> Option<String> {
    let bytes = s.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' {
            let hex = s.get(i + 1..i + 3)?;
            out.push(u8::from_str_radix(hex, 16).ok()?);
            i += 3;
        } else {
            out.push(bytes[i]);
            i += 1;
        }
    }
    String::from_utf8(out).ok().filter(|s| !s.contains('\0'))
}

fn json(body: String) -> Response<io::Cursor<Vec<u8>>> {
    let mut response = Response::from_string(body);
    response.add_header(Header::from_bytes("Content-Type", "application/json").unwrap());
    response.add_header(Header::from_bytes("Cache-Control", "no-store").unwrap());
    response
}

/// `/__app/...`. Commands need the `X-MTC` header: other web pages on this
/// machine cannot send it without a CORS preflight, which is never answered.
fn control(mut request: Request, shell: &dyn Control) {
    let trusted = request.headers().iter().any(|h| h.field.equiv("X-MTC"));
    let path = request.url().split('?').next().unwrap_or("").to_owned();
    let mut body = String::new();
    let _ = request.as_reader().take(64).read_to_string(&mut body);
    let response = match (request.method(), path.as_str()) {
        (Method::Get, "/__app/settings") => json(shell.state()),
        (Method::Post, "/__app/fullscreen") if trusted => {
            shell.handle(Command::Fullscreen(body.trim() == "1"));
            json(shell.state())
        }
        (Method::Post, "/__app/mode") if trusted => {
            shell.handle(Command::Resolution(Resolution::parse(&body)));
            json(shell.state())
        }
        (Method::Post, "/__app/quit") if trusted => {
            shell.handle(Command::Quit);
            json("{}".into())
        }
        _ => json("{}".into()).with_status_code(StatusCode(404)),
    };
    let _ = request.respond(response);
}

/// The game's origin is `http://127.0.0.1:PORT`, and Chromium keeps
/// localStorage (records, language, CRT knobs, LAN host) per origin, port
/// included: a fixed port keeps them between launches.
pub const PORT: u16 = 47615;

/// Serve `root` on 127.0.0.1, at [`PORT`] when it is free (else at any free
/// port, e.g. for a second copy, whose saves then do not last); returns the
/// port.
pub fn serve(root: PathBuf, shell: Arc<dyn Control>) -> io::Result<u16> {
    let server = Server::http(("127.0.0.1", PORT))
        .or_else(|_| Server::http("127.0.0.1:0"))
        .map_err(io::Error::other)?;
    let port = server
        .server_addr()
        .to_ip()
        .map(|a| a.port())
        .ok_or_else(|| io::Error::other("no port"))?;
    let workers = std::thread::available_parallelism().map_or(4, |n| n.get().clamp(2, 8));
    let server = std::sync::Arc::new(server);
    for _ in 0..workers {
        let server = server.clone();
        let root = root.clone();
        let shell = shell.clone();
        std::thread::spawn(move || {
            for request in server.incoming_requests() {
                if request.url().starts_with("/__app/") {
                    control(request, &*shell);
                    continue;
                }
                let found = matches!(request.method(), Method::Get | Method::Head)
                    .then(|| resolve(&root, request.url()))
                    .flatten();
                let result = match found.and_then(|p| File::open(&p).ok().map(|f| (p, f))) {
                    Some((path, file)) => {
                        let mut response = Response::from_file(file);
                        response
                            .add_header(Header::from_bytes("Content-Type", mime(&path)).unwrap());
                        response
                            .add_header(Header::from_bytes("Cache-Control", "no-cache").unwrap());
                        request.respond(response)
                    }
                    None => request.respond(Response::empty(StatusCode(404))),
                };
                let _ = result;
            }
        });
    }
    Ok(port)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolve_stays_in_root() {
        let root = std::env::temp_dir().join(format!("mtc-assets-{}", std::process::id()));
        std::fs::create_dir_all(root.join("sound")).unwrap();
        std::fs::write(root.join("index.html"), "x").unwrap();
        std::fs::write(root.join("sound/a b.mp3"), "x").unwrap();
        assert_eq!(resolve(&root, "/"), Some(root.join("index.html")));
        assert_eq!(
            resolve(&root, "/index.html?desktop"),
            Some(root.join("index.html"))
        );
        assert_eq!(
            resolve(&root, "/sound/a%20b.mp3"),
            Some(root.join("sound/a b.mp3"))
        );
        assert_eq!(resolve(&root, "/../etc/passwd"), None);
        assert_eq!(resolve(&root, "/sound/..%2f..%2fetc"), None);
        assert_eq!(resolve(&root, "/missing.js"), None);
        std::fs::remove_dir_all(root).unwrap();
    }
}
