//! OS-specific services behind the `core::ports` traits. Linux is complete;
//! macOS and Windows have their paths and no display-mode switching yet
//! (implement `DisplayModes` there with CGDisplaySetDisplayMode and
//! ChangeDisplaySettingsExW).

use std::path::PathBuf;

use crate::core::ports::DisplayModes;

#[cfg(target_os = "linux")]
mod linux;
#[cfg(target_os = "linux")]
use linux as os;

#[cfg(not(target_os = "linux"))]
mod other;
#[cfg(not(target_os = "linux"))]
use other as os;

pub const APP_DIR: &str = "ModernTurboChallenge";

/// Per-user data: settings, saves (Chromium profile) and logs.
pub fn data_dir() -> PathBuf {
    os::data_base()
        .unwrap_or_else(std::env::temp_dir)
        .join(APP_DIR)
}

/// Monitor mode switching for the pro full screen. `restore_file` keeps the
/// original mode across a crash.
pub fn display_modes(restore_file: PathBuf) -> Box<dyn DisplayModes> {
    os::display_modes(restore_file)
}
