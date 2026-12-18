//! The top-level window and the UI-thread adapters that implement the
//! shell's `GameWindow` and `Scheduler` ports with CEF.

use std::cell::RefCell;
use std::sync::{Arc, Mutex};

use cef::*;

use crate::core::ports::{GameWindow, Scheduler};

pub const TITLE: &str = "Modern Turbo Challenge";
const ICON: &[u8] = include_bytes!("../../../steam/icon.png");
const WINDOWED_SIZE: Size = Size {
    width: 1280,
    height: 800,
};
/// The menu needs this much; there is no maximum.
const MINIMUM_SIZE: Size = Size {
    width: 640,
    height: 400,
};
/// Window managers drop state requests for windows not mapped yet.
const MAPPED_DELAY_MS: i64 = 250;

/// Called on the UI thread once the window is up (to apply full screen).
pub type OnReady = Arc<dyn Fn() + Send + Sync>;

thread_local! {
    /// The game window, owned by the CEF UI thread.
    static WINDOW: RefCell<Option<Window>> = const { RefCell::new(None) };
}

fn with_window(f: impl FnOnce(&Window)) {
    WINDOW.with(|w| {
        if let Some(window) = w.borrow().as_ref() {
            f(window)
        }
    });
}

type Job = Arc<Mutex<Option<Box<dyn FnOnce() + Send>>>>;

wrap_task! {
    struct JobTask {
        job: Job,
    }

    impl Task {
        fn execute(&self) {
            if let Some(job) = self.job.lock().unwrap().take() {
                job();
            }
        }
    }
}

fn post(delay_ms: i64, job: Box<dyn FnOnce() + Send>) {
    let mut task = JobTask::new(Arc::new(Mutex::new(Some(job))));
    if delay_ms > 0 {
        post_delayed_task(ThreadId::UI, Some(&mut task), delay_ms);
    } else {
        post_task(ThreadId::UI, Some(&mut task));
    }
}

/// `GameWindow` and `Scheduler` on CEF's UI thread.
pub struct UiThread;

impl Scheduler for UiThread {
    fn after(&self, delay_ms: i64, job: Box<dyn FnOnce() + Send>) {
        post(delay_ms, job);
    }
}

impl GameWindow for UiThread {
    fn set_fullscreen(&self, on: bool) {
        post(
            0,
            Box::new(move || {
                with_window(|window| {
                    // A request made before the window was mapped is dropped
                    // by the window manager while Chromium records it, and
                    // repeating a state is a no-op: step out to resend it.
                    if on && window.is_fullscreen() != 0 {
                        window.set_fullscreen(0);
                    }
                    window.set_fullscreen(on.into());
                })
            }),
        );
    }

    fn close(&self) {
        post(0, Box::new(|| with_window(|window| window.close())));
    }
}

wrap_window_delegate! {
    pub struct GameWindowDelegate {
        browser_view: RefCell<Option<BrowserView>>,
        on_ready: OnReady,
    }

    impl ViewDelegate {
        fn preferred_size(&self, _view: Option<&mut View>) -> Size {
            WINDOWED_SIZE
        }

        fn minimum_size(&self, _view: Option<&mut View>) -> Size {
            MINIMUM_SIZE
        }
    }

    impl PanelDelegate {}

    impl WindowDelegate {
        fn on_window_created(&self, window: Option<&mut Window>) {
            let browser_view = self.browser_view.borrow();
            let (Some(window), Some(browser_view)) = (window, browser_view.as_ref()) else {
                return;
            };
            let mut view = View::from(browser_view);
            window.add_child_view(Some(&mut view));
            window.set_title(Some(&CefString::from(TITLE)));
            if let Some(mut icon) = image_create() {
                icon.add_png(1.0, Some(ICON));
                window.set_window_icon(Some(&mut icon));
                window.set_window_app_icon(Some(&mut icon));
            }
            window.show();
            WINDOW.with(|w| *w.borrow_mut() = Some(window.clone()));
            let ready = self.on_ready.clone();
            post(MAPPED_DELAY_MS, Box::new(move || ready()));
            browser_view.request_focus();
        }

        fn on_window_destroyed(&self, _window: Option<&mut Window>) {
            WINDOW.with(|w| *w.borrow_mut() = None);
            *self.browser_view.borrow_mut() = None;
        }

        fn can_close(&self, _window: Option<&mut Window>) -> i32 {
            let browser_view = self.browser_view.borrow();
            match browser_view.as_ref().and_then(|v| v.browser()) {
                Some(browser) => browser.host().map_or(1, |host| host.try_close_browser()),
                None => 1,
            }
        }

        // cef-rs defaults these to 0 (C++ CEF to 1). A window that may not
        // resize gets min = max size hints, and window managers such as
        // GNOME's then refuse full screen.
        fn can_resize(&self, _window: Option<&mut Window>) -> i32 {
            1
        }

        fn can_maximize(&self, _window: Option<&mut Window>) -> i32 {
            1
        }

        fn can_minimize(&self, _window: Option<&mut Window>) -> i32 {
            1
        }

        fn window_runtime_style(&self) -> RuntimeStyle {
            RuntimeStyle::ALLOY
        }
    }
}

wrap_browser_view_delegate! {
    pub struct GameBrowserViewDelegate {}

    impl ViewDelegate {}

    impl BrowserViewDelegate {
        fn browser_runtime_style(&self) -> RuntimeStyle {
            RuntimeStyle::ALLOY
        }

        fn on_popup_browser_view_created(
            &self,
            _browser_view: Option<&mut BrowserView>,
            _popup_browser_view: Option<&mut BrowserView>,
            _is_devtools: i32,
        ) -> i32 {
            0
        }
    }
}
