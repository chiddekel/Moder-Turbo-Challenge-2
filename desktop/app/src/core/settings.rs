//! Shell preferences that must be known before the page loads, and where
//! they are kept.

use std::fmt;
use std::path::PathBuf;

use serde::{Deserialize, Serialize};

/// A monitor resolution, written `1024x768`.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct Resolution {
    pub width: u16,
    pub height: u16,
}

impl Resolution {
    pub const fn new(width: u16, height: u16) -> Self {
        Self { width, height }
    }

    pub fn parse(s: &str) -> Option<Self> {
        let (w, h) = s.trim().split_once('x')?;
        Some(Self::new(w.trim().parse().ok()?, h.trim().parse().ok()?))
    }
}

impl fmt::Display for Resolution {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}x{}", self.width, self.height)
    }
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Settings {
    pub fullscreen: bool,
    /// "Pro" full screen: monitor resolution while full screen, e.g.
    /// "1024x768"; `None` keeps the desktop's resolution.
    pub mode: Option<String>,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            fullscreen: true,
            mode: None,
        }
    }
}

impl Settings {
    pub fn resolution(&self) -> Option<Resolution> {
        self.mode.as_deref().and_then(Resolution::parse)
    }
}

/// Where settings live. The shell depends on this, not on files.
pub trait SettingsStore: Send + Sync {
    fn load(&self) -> Settings;
    fn save(&self, settings: &Settings);
}

/// Settings as pretty JSON in one file, replaced atomically.
pub struct JsonFileStore {
    path: PathBuf,
}

impl JsonFileStore {
    pub fn new(path: PathBuf) -> Self {
        Self { path }
    }
}

impl SettingsStore for JsonFileStore {
    fn load(&self) -> Settings {
        std::fs::read(&self.path)
            .ok()
            .and_then(|b| serde_json::from_slice(&b).ok())
            .unwrap_or_default()
    }

    fn save(&self, settings: &Settings) {
        let tmp = self.path.with_extension("json.tmp");
        let body = serde_json::to_vec_pretty(settings).expect("settings serialize");
        if std::fs::write(&tmp, body)
            .and_then(|()| std::fs::rename(&tmp, &self.path))
            .is_err()
        {
            eprintln!("cannot save {}", self.path.display());
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolution_round_trip() {
        assert_eq!(
            Resolution::parse("1024x768"),
            Some(Resolution::new(1024, 768))
        );
        assert_eq!(
            Resolution::parse(" 800 x 600 "),
            Some(Resolution::new(800, 600))
        );
        assert_eq!(Resolution::parse("wide"), None);
        assert_eq!(Resolution::new(640, 480).to_string(), "640x480");
    }

    #[test]
    fn file_store_round_trip_and_defaults() {
        let dir = std::env::temp_dir().join(format!("mtc-settings-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let store = JsonFileStore::new(dir.join("settings.json"));
        assert_eq!(store.load(), Settings::default());
        let s = Settings {
            fullscreen: false,
            mode: Some("800x600".into()),
        };
        store.save(&s);
        assert_eq!(store.load(), s);
        std::fs::write(dir.join("settings.json"), "{\"fullscreen\":false}").unwrap();
        assert_eq!(
            store.load(),
            Settings {
                fullscreen: false,
                mode: None
            }
        );
        std::fs::remove_dir_all(dir).unwrap();
    }
}
