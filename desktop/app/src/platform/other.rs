//! macOS and Windows: data folders only, for now.

use std::path::PathBuf;

use crate::core::ports::{DisplayModes, FixedDisplay};

pub fn data_base() -> Option<PathBuf> {
    if cfg!(target_os = "windows") {
        std::env::var_os("APPDATA").map(PathBuf::from)
    } else {
        std::env::var_os("HOME").map(|h| PathBuf::from(h).join("Library/Application Support"))
    }
}

pub fn display_modes(_restore_file: PathBuf) -> Box<dyn DisplayModes> {
    Box::new(FixedDisplay)
}
