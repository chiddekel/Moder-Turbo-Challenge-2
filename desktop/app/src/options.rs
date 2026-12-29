//! Launch options of the desktop app (see `main.rs` for the list).

use std::path::{Path, PathBuf};

#[derive(Clone, Debug, PartialEq)]
pub struct LaunchOptions {
    /// Windowed for this run only (the menu option is remembered).
    pub windowed: bool,
    /// Host LAN races on port 8787.
    pub lan: bool,
    pub devtools: bool,
    /// Built game (`dist/`), by default `game/` next to the executable.
    pub game_dir: PathBuf,
    /// Load this URL instead of serving `game_dir` (e.g. the Vite dev server).
    pub url: Option<String>,
}

impl LaunchOptions {
    /// `has(name)` tells whether `--name` was given, `value(name)` its value
    /// (empty when absent).
    pub fn parse(
        has: impl Fn(&str) -> bool,
        value: impl Fn(&str) -> String,
        exe_dir: &Path,
        debug_build: bool,
    ) -> Self {
        let non_empty = |s: String| (!s.is_empty()).then_some(s);
        Self {
            windowed: has("windowed"),
            lan: !has("no-lan"),
            devtools: debug_build || has("devtools"),
            game_dir: non_empty(value("game-dir"))
                .map_or_else(|| exe_dir.join("game"), PathBuf::from),
            url: non_empty(value("url")),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn parse(args: &[(&str, &str)], debug: bool) -> LaunchOptions {
        let has = |n: &str| args.iter().any(|(k, _)| *k == n);
        let value = |n: &str| {
            args.iter()
                .find(|(k, _)| *k == n)
                .map_or(String::new(), |(_, v)| v.to_string())
        };
        LaunchOptions::parse(has, value, Path::new("/opt/mtc"), debug)
    }

    #[test]
    fn defaults() {
        let o = parse(&[], false);
        assert_eq!(
            o,
            LaunchOptions {
                windowed: false,
                lan: true,
                devtools: false,
                game_dir: "/opt/mtc/game".into(),
                url: None
            }
        );
        assert!(parse(&[], true).devtools);
    }

    #[test]
    fn switches() {
        let o = parse(
            &[
                ("windowed", ""),
                ("no-lan", ""),
                ("game-dir", "/tmp/dist"),
                ("url", "http://127.0.0.1:5173/"),
            ],
            false,
        );
        assert!(o.windowed && !o.lan);
        assert_eq!(o.game_dir, PathBuf::from("/tmp/dist"));
        assert_eq!(o.url.as_deref(), Some("http://127.0.0.1:5173/"));
    }
}
