//! Modern Turbo Challenge for the desktop (SteamOS / Linux; macOS and
//! Windows are prepared behind `platform`).
//!
//! One executable: the browser process serves the built game (`game/` next
//! to the executable) on a loopback port, hosts LAN races on port 8787 and
//! shows the game in embedded Chromium (CEF). Chromium starts its renderer
//! and GPU processes from the same executable.
//!
//! Options: `--windowed`, `--no-lan`, `--devtools`, `--game-dir=PATH`,
//! `--url=URL` (e.g. the Vite dev server), plus any Chromium switch such as
//! `--remote-debugging-port=9222`.
//!
//! Layers: `core` (shell logic, ports) knows no OS or engine; `platform`
//! and `browser` implement its ports; `server` and `lan` are services; this
//! file only wires them together.

mod browser;
mod core;
mod lan;
mod options;
mod platform;
mod server;

use std::path::PathBuf;
use std::sync::Arc;

use browser::{Engine, PageConfig, TITLE, UiThread};
use core::locale::ui_language;
use core::settings::JsonFileStore;
use core::shell::Shell;
use options::LaunchOptions;

fn fail(message: String) -> ! {
    eprintln!("{TITLE}: {message}");
    std::process::exit(1);
}

fn exe_dir() -> PathBuf {
    std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(PathBuf::from))
        .unwrap_or_default()
}

fn main() {
    let engine = Engine::start();
    let options = LaunchOptions::parse(
        |n| engine.has(n),
        |n| engine.value(n),
        &exe_dir(),
        cfg!(debug_assertions),
    );

    let data_dir = platform::data_dir();
    if let Err(e) = std::fs::create_dir_all(&data_dir) {
        fail(format!("cannot create {}: {e}", data_dir.display()));
    }
    let ui = Arc::new(UiThread);
    let shell = Shell::new(
        Box::new(JsonFileStore::new(data_dir.join("settings.json"))),
        platform::display_modes(data_dir.join("display-mode-restore.json")),
        ui.clone(),
        ui,
        env!("CARGO_PKG_VERSION"),
    );

    // The menu's own choice, once made, wins over this (see i18n.js).
    let language = ui_language(|name| std::env::var(name).ok());
    let url = match options.url.clone() {
        Some(url) => url,
        None => {
            if !options.game_dir.join("index.html").is_file() {
                fail(format!(
                    "game files missing in {}",
                    options.game_dir.display()
                ));
            }
            let port = server::serve(options.game_dir.clone(), shell.clone())
                .unwrap_or_else(|e| fail(format!("cannot serve the game: {e}")));
            let lang = language.map(|l| format!("&lang={l}")).unwrap_or_default();
            format!("http://127.0.0.1:{port}/index.html?desktop{lang}")
        }
    };
    if options.lan {
        lan::host();
    }

    let start_fullscreen = !options.windowed && shell.fullscreen();
    let ready = shell.clone();
    let toggle = shell.clone();
    let page = PageConfig {
        url,
        language,
        devtools: options.devtools,
        data_dir,
        on_ready: Arc::new(move || {
            if start_fullscreen {
                ready.apply_fullscreen(true);
            }
        }),
        on_toggle_fullscreen: Arc::new(move || toggle.toggle_fullscreen()),
    };
    let result = engine.run(page);
    shell.shutdown();
    if let Err(e) = result {
        fail(e);
    }
}
