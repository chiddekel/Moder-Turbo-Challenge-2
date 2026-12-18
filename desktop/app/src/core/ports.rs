//! What the shell needs from the outside world. Each platform (Linux now,
//! macOS and Windows later) and the browser engine provide these; the
//! shell's logic never names an OS or CEF type.

use super::settings::Resolution;

/// Temporary monitor resolution changes for the "pro" full screen.
pub trait DisplayModes: Send + Sync {
    /// Resolutions the monitor offers, largest first. Empty when switching
    /// is not possible here (e.g. under gamescope).
    fn available(&self) -> Vec<Resolution>;
    /// Switch the monitor; the original mode is kept for [`restore`].
    /// Returns false when the switch did not happen.
    ///
    /// [`restore`]: DisplayModes::restore
    fn switch(&self, to: Resolution) -> bool;
    /// Put back the original mode, if one was switched away from (also after
    /// a crash of an earlier run).
    fn restore(&self);
}

/// The game window. Implementations hop to the UI thread themselves.
pub trait GameWindow: Send + Sync {
    fn set_fullscreen(&self, on: bool);
    fn close(&self);
}

/// Deferred work, run on the UI thread.
pub trait Scheduler: Send + Sync {
    fn after(&self, delay_ms: i64, job: Box<dyn FnOnce() + Send>);
}

/// No monitor mode switching (platforms without an implementation yet).
pub struct FixedDisplay;

impl DisplayModes for FixedDisplay {
    fn available(&self) -> Vec<Resolution> {
        Vec::new()
    }

    fn switch(&self, _to: Resolution) -> bool {
        false
    }

    fn restore(&self) {}
}
