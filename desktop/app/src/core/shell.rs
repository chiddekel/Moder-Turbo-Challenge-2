//! The desktop shell's behaviour: full screen, the "pro" full-screen
//! resolution and quitting, independent of the OS and the browser engine.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, Weak};

use super::ports::{DisplayModes, GameWindow, Scheduler};
use super::settings::{Resolution, Settings, SettingsStore};

/// Requests from the game page (see `server.rs`).
#[derive(Clone, Debug, PartialEq)]
pub enum Command {
    Fullscreen(bool),
    /// Pro full-screen resolution; `None` keeps the desktop's own.
    Resolution(Option<Resolution>),
    Quit,
}

/// What the page may ask of the shell.
pub trait Control: Send + Sync {
    /// Current state as JSON for the title menu.
    fn state(&self) -> String;
    fn handle(&self, command: Command);
}

/// The compositor needs a moment to make the window full screen before the
/// monitor may switch under it.
const MODE_SWITCH_DELAY_MS: i64 = 300;

pub struct Shell {
    store: Box<dyn SettingsStore>,
    display: Box<dyn DisplayModes>,
    window: Arc<dyn GameWindow>,
    scheduler: Arc<dyn Scheduler>,
    settings: Mutex<Settings>,
    /// Whether the window is full screen now. Differs from the saved choice
    /// after `--windowed`, so F11 acts on what is on screen.
    live: AtomicBool,
    /// Monitor resolutions, read once at start.
    modes: Vec<Resolution>,
    version: &'static str,
    this: Weak<Shell>,
}

impl Shell {
    pub fn new(
        store: Box<dyn SettingsStore>,
        display: Box<dyn DisplayModes>,
        window: Arc<dyn GameWindow>,
        scheduler: Arc<dyn Scheduler>,
        version: &'static str,
    ) -> Arc<Self> {
        // A previous run that died in pro full screen left the monitor switched.
        display.restore();
        let settings = store.load();
        let modes = display.available();
        Arc::new_cyclic(|this| Shell {
            store,
            display,
            window,
            scheduler,
            settings: Mutex::new(settings),
            live: AtomicBool::new(false),
            modes,
            version,
            this: this.clone(),
        })
    }

    pub fn fullscreen(&self) -> bool {
        self.settings.lock().unwrap().fullscreen
    }

    /// The chosen pro resolution, if this monitor still offers it.
    pub fn resolution(&self) -> Option<Resolution> {
        self.settings
            .lock()
            .unwrap()
            .resolution()
            .filter(|r| self.modes.contains(r))
    }

    fn update(&self, change: impl FnOnce(&mut Settings)) -> Settings {
        let mut s = self.settings.lock().unwrap();
        change(&mut s);
        self.store.save(&s);
        s.clone()
    }

    /// Remember the choice and apply it.
    pub fn set_fullscreen(&self, on: bool) {
        self.update(|s| s.fullscreen = on);
        self.apply_fullscreen(on);
    }

    pub fn toggle_fullscreen(&self) {
        self.set_fullscreen(!self.live.load(Ordering::SeqCst));
    }

    pub fn set_resolution(&self, resolution: Option<Resolution>) {
        let resolution = resolution.filter(|r| self.modes.contains(r));
        let s = self.update(|s| s.mode = resolution.map(|r| r.to_string()));
        if s.fullscreen {
            self.apply_fullscreen(true);
        }
    }

    /// Make the window match `on`; in pro mode the monitor then switches,
    /// and leaving full screen puts the desktop's resolution back.
    pub fn apply_fullscreen(&self, on: bool) {
        self.live.store(on, Ordering::SeqCst);
        if !on {
            self.display.restore();
        }
        self.window.set_fullscreen(on);
        if !on {
            return;
        }
        match self.resolution() {
            Some(resolution) => {
                let this = self.this.clone();
                self.scheduler.after(
                    MODE_SWITCH_DELAY_MS,
                    Box::new(move || {
                        // Still full screen with this resolution? (F11 may have
                        // been pressed again, or another mode chosen.)
                        if let Some(shell) = this.upgrade().filter(|s| {
                            s.live.load(Ordering::SeqCst) && s.resolution() == Some(resolution)
                        })
                            && !shell.display.switch(resolution)
                        {
                            eprintln!("display mode {resolution} unavailable");
                        }
                    }),
                );
            }
            None => self.display.restore(),
        }
    }

    pub fn quit(&self) {
        self.window.close();
    }

    /// Before the process ends.
    pub fn shutdown(&self) {
        self.display.restore();
    }
}

impl Control for Shell {
    fn state(&self) -> String {
        let modes: Vec<String> = self.modes.iter().map(Resolution::to_string).collect();
        serde_json::json!({
            "fullscreen": self.fullscreen(),
            "mode": self.resolution().map(|r| r.to_string()),
            "modes": modes,
            "version": self.version,
        })
        .to_string()
    }

    fn handle(&self, command: Command) {
        match command {
            Command::Fullscreen(on) => self.set_fullscreen(on),
            Command::Resolution(r) => self.set_resolution(r),
            Command::Quit => self.quit(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[derive(Default)]
    struct Log(Mutex<Vec<String>>);

    impl Log {
        fn push(&self, s: impl Into<String>) {
            self.0.lock().unwrap().push(s.into());
        }
        fn take(&self) -> Vec<String> {
            std::mem::take(&mut self.0.lock().unwrap())
        }
    }

    struct Fake(Arc<Log>, Mutex<Settings>);

    impl SettingsStore for Fake {
        fn load(&self) -> Settings {
            self.1.lock().unwrap().clone()
        }
        fn save(&self, s: &Settings) {
            *self.1.lock().unwrap() = s.clone();
            self.0.push(format!("save {:?} {:?}", s.fullscreen, s.mode));
        }
    }

    impl DisplayModes for Fake {
        fn available(&self) -> Vec<Resolution> {
            vec![Resolution::new(1920, 1080), Resolution::new(1024, 768)]
        }
        fn switch(&self, to: Resolution) -> bool {
            self.0.push(format!("switch {to}"));
            true
        }
        fn restore(&self) {
            self.0.push("restore");
        }
    }

    impl GameWindow for Fake {
        fn set_fullscreen(&self, on: bool) {
            self.0.push(format!("window {on}"));
        }
        fn close(&self) {
            self.0.push("close");
        }
    }

    /// Runs jobs at once.
    impl Scheduler for Fake {
        fn after(&self, delay_ms: i64, job: Box<dyn FnOnce() + Send>) {
            self.0.push(format!("after {delay_ms}"));
            job();
        }
    }

    fn make(settings: Settings) -> (Arc<Shell>, Arc<Log>) {
        let log = Arc::new(Log::default());
        let fake = || Fake(log.clone(), Mutex::new(settings.clone()));
        let shell = Shell::new(
            Box::new(fake()),
            Box::new(fake()),
            Arc::new(fake()),
            Arc::new(fake()),
            "9.9.9",
        );
        log.take();
        (shell, log)
    }

    #[test]
    fn plain_full_screen_keeps_the_desktop_resolution() {
        let (shell, log) = make(Settings::default());
        shell.handle(Command::Fullscreen(false));
        assert_eq!(log.take(), ["save false None", "restore", "window false"]);
        shell.handle(Command::Fullscreen(true));
        assert_eq!(log.take(), ["save true None", "window true", "restore"]);
    }

    #[test]
    fn pro_full_screen_switches_after_the_window_and_restores_on_leaving() {
        let (shell, log) = make(Settings::default());
        shell.handle(Command::Resolution(Resolution::parse("1024x768")));
        assert_eq!(
            log.take(),
            [
                "save true Some(\"1024x768\")",
                "window true",
                "after 300",
                "switch 1024x768"
            ]
        );
        shell.toggle_fullscreen();
        assert_eq!(
            log.take(),
            ["save false Some(\"1024x768\")", "restore", "window false"]
        );
    }

    #[test]
    fn f11_after_windowed_start_enters_full_screen() {
        // Saved choice: full screen, but this run started with --windowed.
        let (shell, log) = make(Settings::default());
        shell.toggle_fullscreen();
        assert_eq!(log.take(), ["save true None", "window true", "restore"]);
        assert!(shell.fullscreen());
    }

    #[test]
    fn a_late_switch_for_an_abandoned_resolution_is_skipped() {
        let log = Arc::new(Log::default());
        let jobs: Arc<Mutex<Vec<Box<dyn FnOnce() + Send>>>> = Arc::default();
        struct Later(Arc<Mutex<Vec<Box<dyn FnOnce() + Send>>>>);
        impl Scheduler for Later {
            fn after(&self, _: i64, job: Box<dyn FnOnce() + Send>) {
                self.0.lock().unwrap().push(job);
            }
        }
        let fake = || Fake(log.clone(), Mutex::new(Settings::default()));
        let shell = Shell::new(
            Box::new(fake()),
            Box::new(fake()),
            Arc::new(fake()),
            Arc::new(Later(jobs.clone())),
            "9.9.9",
        );
        shell.apply_fullscreen(true);
        shell.handle(Command::Resolution(Resolution::parse("1024x768")));
        shell.handle(Command::Resolution(None));
        log.take();
        for job in jobs.lock().unwrap().drain(..) {
            job();
        }
        assert!(log.take().iter().all(|l| !l.starts_with("switch")));
    }

    #[test]
    fn unknown_resolutions_are_refused() {
        let (shell, log) = make(Settings::default());
        shell.handle(Command::Resolution(Resolution::parse("123x45")));
        assert_eq!(log.take(), ["save true None", "window true", "restore"]);
        let (shell, _) = make(Settings {
            fullscreen: true,
            mode: Some("123x45".into()),
        });
        assert_eq!(shell.resolution(), None);
    }

    #[test]
    fn windowed_choice_does_not_touch_the_monitor() {
        let (shell, log) = make(Settings {
            fullscreen: false,
            mode: None,
        });
        shell.handle(Command::Resolution(Resolution::parse("1024x768")));
        assert_eq!(log.take(), ["save false Some(\"1024x768\")"]);
    }

    #[test]
    fn state_and_quit() {
        let (shell, log) = make(Settings {
            fullscreen: true,
            mode: Some("1024x768".into()),
        });
        let state: serde_json::Value = serde_json::from_str(&shell.state()).unwrap();
        assert_eq!(state["fullscreen"], true);
        assert_eq!(state["mode"], "1024x768");
        assert_eq!(state["modes"], serde_json::json!(["1920x1080", "1024x768"]));
        assert_eq!(state["version"], "9.9.9");
        shell.handle(Command::Quit);
        assert_eq!(log.take(), ["close"]);
    }
}
