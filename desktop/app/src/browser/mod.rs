//! The browser engine (CEF / Chromium). Everything CEF-specific lives in
//! this module; the rest of the app sees [`Engine`], [`PageConfig`] and the
//! [`UiThread`] adapter of the shell's ports.

mod client;
mod window;

use std::cell::RefCell;
use std::path::PathBuf;

use cef::*;

pub use client::OnToggleFullscreen;
pub use window::{OnReady, TITLE, UiThread};

/// What to show and how.
#[derive(Clone)]
pub struct PageConfig {
    pub url: String,
    /// Interface language ("pl", "tr", …) for Chromium's own strings.
    pub language: Option<&'static str>,
    pub devtools: bool,
    /// Chromium profile (saves, local storage) and log.
    pub data_dir: PathBuf,
    pub on_ready: OnReady,
    pub on_toggle_fullscreen: OnToggleFullscreen,
}

/// The browser process. Chromium's renderer, GPU and utility processes run
/// this executable too and never get past [`Engine::start`].
pub struct Engine {
    args: cef::args::Args,
    cmd: CommandLine,
}

impl Engine {
    /// Run a Chromium helper process to completion (and exit), or return
    /// the browser process.
    pub fn start() -> Engine {
        let _ = api_hash(sys::CEF_API_VERSION_LAST, 0);
        let args = cef::args::Args::new();
        let Some(cmd) = args.as_cmd_line() else {
            eprintln!("{TITLE}: cannot parse the command line");
            std::process::exit(2);
        };
        let helper = has(&cmd, "type");
        let code = execute_process(
            Some(args.as_main_args()),
            None::<&mut App>,
            std::ptr::null_mut(),
        );
        if helper {
            std::process::exit(code);
        }
        Engine { args, cmd }
    }

    pub fn has(&self, name: &str) -> bool {
        has(&self.cmd, name)
    }

    pub fn value(&self, name: &str) -> String {
        CefString::from(&self.cmd.switch_value(Some(&CefString::from(name)))).to_string()
    }

    /// Show the page until the window closes.
    pub fn run(self, page: PageConfig) -> Result<(), String> {
        let log = page.data_dir.join("chromium.log");
        let path = |p: &PathBuf| CefString::from(p.to_string_lossy().as_ref());
        let settings = Settings {
            // Local, trusted content. Chromium's sandbox needs user
            // namespaces that Steam's container runtime does not always grant.
            no_sandbox: 1,
            root_cache_path: path(&page.data_dir),
            cache_path: path(&page.data_dir.join("profile")),
            persist_session_cookies: 1,
            // Only the pl and en-US packs ship (desktop/steam/stage.sh); the
            // game translates itself.
            locale: CefString::from(if page.language == Some("pl") {
                "pl"
            } else {
                "en-US"
            }),
            log_severity: LogSeverity::WARNING,
            log_file: path(&log),
            background_color: BACKGROUND,
            ..Default::default()
        };
        let mut app = GameApp::new(RefCell::new(Some(page)));
        if initialize(
            Some(self.args.as_main_args()),
            Some(&settings),
            Some(&mut app),
            std::ptr::null_mut(),
        ) != 1
        {
            return Err(format!("Chromium failed to start (see {})", log.display()));
        }
        run_message_loop();
        shutdown();
        Ok(())
    }
}

const BACKGROUND: u32 = 0xff05141f;

fn has(cmd: &CommandLine, name: &str) -> bool {
    cmd.has_switch(Some(&CefString::from(name))) != 0
}

/// Chromium switches for a game: no autoplay block, always the GPU.
fn add_game_switches(cmd: &mut CommandLine) {
    let add = |name: &str| cmd.append_switch(Some(&CefString::from(name)));
    let set = |name: &str, value: &str| {
        cmd.append_switch_with_value(Some(&CefString::from(name)), Some(&CefString::from(value)))
    };
    // Music and engine sound start without a click.
    set("autoplay-policy", "no-user-gesture-required");
    // Steam Deck and desktop GPUs: never fall back to software GL.
    add("ignore-gpu-blocklist");
    add("enable-gpu-rasterization");
    add("enable-zero-copy");
    add("disable-pinch");
    set("overscroll-history-navigation", "0");
    set(
        "disable-features",
        "Translate,MediaRouter,HardwareMediaKeyHandling",
    );
    // No keyring prompts: the game stores nothing secret.
    set("password-store", "basic");
    add("use-mock-keychain");
    // gamescope (Steam Gaming Mode) is an X11 compositor on Xwayland, and
    // the pro full screen switches modes with XRandR.
    #[cfg(target_os = "linux")]
    if !has(cmd, "ozone-platform") {
        set("ozone-platform", "x11");
    }
}

wrap_app! {
    struct GameApp {
        page: RefCell<Option<PageConfig>>,
    }

    impl App {
        fn on_before_command_line_processing(
            &self,
            process_type: Option<&CefString>,
            command_line: Option<&mut CommandLine>,
        ) {
            // Only the browser process: the others inherit the switches.
            if process_type.is_some_and(|t| !t.to_string().is_empty()) {
                return;
            }
            if let Some(cmd) = command_line {
                add_game_switches(cmd);
            }
        }

        fn browser_process_handler(&self) -> Option<BrowserProcessHandler> {
            Some(GameBrowserProcess::new(RefCell::new(self.page.borrow().clone())))
        }
    }
}

wrap_browser_process_handler! {
    struct GameBrowserProcess {
        page: RefCell<Option<PageConfig>>,
    }

    impl BrowserProcessHandler {
        fn on_context_initialized(&self) {
            // CEF may ask for the handler more than once: clone, never take.
            let Some(page) = self.page.borrow().clone() else { return };
            let mut client = client::GameClient::new(page.devtools, page.on_toggle_fullscreen.clone());
            let settings = BrowserSettings { background_color: BACKGROUND, ..Default::default() };
            let url = CefString::from(page.url.as_str());
            let mut view_delegate = window::GameBrowserViewDelegate::new();
            let browser_view = browser_view_create(
                Some(&mut client),
                Some(&url),
                Some(&settings),
                None,
                None,
                Some(&mut view_delegate),
            );
            let mut window_delegate = window::GameWindowDelegate::new(RefCell::new(browser_view), page.on_ready.clone());
            window_create_top_level(Some(&mut window_delegate));
        }
    }
}
