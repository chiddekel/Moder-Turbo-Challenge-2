//! Browser-level handlers: one window, no popups, no context menu, F11 for
//! full screen and F12 for DevTools when enabled.

use std::sync::Arc;

use cef::*;

/// Called on the UI thread when the player presses F11.
pub type OnToggleFullscreen = Arc<dyn Fn() + Send + Sync>;

/// The native key event type differs per OS in the CEF bindings.
#[cfg(target_os = "linux")]
type OsEvent<'a> = Option<&'a mut cef::sys::_XEvent>;
#[cfg(target_os = "windows")]
type OsEvent<'a> = Option<&'a mut cef::sys::MSG>;
#[cfg(target_os = "macos")]
type OsEvent<'a> = *mut u8;

wrap_client! {
    pub struct GameClient {
        devtools: bool,
        on_toggle_fullscreen: OnToggleFullscreen,
    }

    impl Client {
        fn life_span_handler(&self) -> Option<LifeSpanHandler> {
            Some(SingleWindow::new())
        }

        fn context_menu_handler(&self) -> Option<ContextMenuHandler> {
            Some(NoContextMenu::new(self.devtools))
        }

        fn keyboard_handler(&self) -> Option<KeyboardHandler> {
            Some(ShellKeys::new(self.devtools, self.on_toggle_fullscreen.clone()))
        }
    }
}

wrap_life_span_handler! {
    struct SingleWindow;

    impl LifeSpanHandler {
        fn on_before_popup(
            &self,
            _browser: Option<&mut Browser>,
            _frame: Option<&mut Frame>,
            _popup_id: ::std::os::raw::c_int,
            _target_url: Option<&CefString>,
            _target_frame_name: Option<&CefString>,
            _target_disposition: WindowOpenDisposition,
            _user_gesture: ::std::os::raw::c_int,
            _popup_features: Option<&PopupFeatures>,
            _window_info: Option<&mut WindowInfo>,
            _client: Option<&mut Option<Client>>,
            _settings: Option<&mut BrowserSettings>,
            _extra_info: Option<&mut Option<DictionaryValue>>,
            _no_javascript_access: Option<&mut ::std::os::raw::c_int>,
        ) -> ::std::os::raw::c_int {
            // The game opens no windows; links stay out of the kiosk.
            1
        }

        fn on_before_close(&self, _browser: Option<&mut Browser>) {
            // One browser: closing it (the menu's quit or the window
            // manager) ends the app.
            quit_message_loop();
        }
    }
}

wrap_context_menu_handler! {
    struct NoContextMenu {
        devtools: bool,
    }

    impl ContextMenuHandler {
        fn on_before_context_menu(
            &self,
            _browser: Option<&mut Browser>,
            _frame: Option<&mut Frame>,
            _params: Option<&mut ContextMenuParams>,
            model: Option<&mut MenuModel>,
        ) {
            if !self.devtools
                && let Some(model) = model {
                    model.clear();
                }
        }
    }
}

wrap_keyboard_handler! {
    struct ShellKeys {
        devtools: bool,
        on_toggle_fullscreen: OnToggleFullscreen,
    }

    impl KeyboardHandler {
        fn on_pre_key_event(
            &self,
            browser: Option<&mut Browser>,
            event: Option<&KeyEvent>,
            _os_event: OsEvent<'_>,
            _is_keyboard_shortcut: Option<&mut ::std::os::raw::c_int>,
        ) -> ::std::os::raw::c_int {
            const F11: i32 = 0x7a;
            const F12: i32 = 0x7b;
            let Some(event) = event else { return 0 };
            if event.type_ != KeyEventType::RAWKEYDOWN {
                return 0;
            }
            match event.windows_key_code {
                F11 => {
                    (self.on_toggle_fullscreen)();
                    1
                }
                F12 if self.devtools => {
                    if let Some(host) = browser.and_then(|b| b.host()) {
                        host.show_dev_tools(None, None, None, None);
                    }
                    1
                }
                _ => 0,
            }
        }
    }
}
