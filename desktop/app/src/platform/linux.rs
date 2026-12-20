//! Linux: XDG data folder and monitor modes through XRandR.
//!
//! "Pro" full screen switches the monitor with XRandR. On a Wayland desktop the game runs on Xwayland, which
//! emulates the change for the game's window only (scaled by the
//! compositor), like Wine games. On a real X11 session the monitor really
//! switches, so the original mode is also written to disk first and put
//! back at the next start if the game died in between. In Steam Gaming Mode
//! gamescope scales the game itself and the switch is skipped.

use std::path::PathBuf;

use crate::core::ports::{DisplayModes, FixedDisplay};
use crate::core::settings::Resolution;
use serde::{Deserialize, Serialize};
use x11rb::connection::Connection;
use x11rb::protocol::randr::{self, ConnectionExt as _};
use x11rb::rust_connection::RustConnection;

#[derive(Clone, Debug, Serialize, Deserialize)]
struct Saved {
    crtc: u32,
    mode: u32,
    x: i16,
    y: i16,
    rotation: u16,
    outputs: Vec<u32>,
}

pub fn data_base() -> Option<PathBuf> {
    std::env::var_os("XDG_DATA_HOME")
        .map(PathBuf::from)
        .filter(|p| p.is_absolute())
        .or_else(|| std::env::var_os("HOME").map(|h| PathBuf::from(h).join(".local/share")))
}

pub fn display_modes(restore_file: PathBuf) -> Box<dyn DisplayModes> {
    if usable() {
        Box::new(Xrandr { restore_file })
    } else {
        Box::new(FixedDisplay)
    }
}

/// Mode switching makes no sense under gamescope (it scales on its own) or
/// without an X server.
fn usable() -> bool {
    std::env::var_os("DISPLAY").is_some()
        && std::env::var_os("GAMESCOPE_WAYLAND_DISPLAY").is_none()
        && std::env::var("XDG_CURRENT_DESKTOP")
            .map_or(true, |d| !d.eq_ignore_ascii_case("gamescope"))
}

type Res<T> = Result<T, Box<dyn std::error::Error>>;

/// The CRTC driving the primary output (or the first active one).
fn active_crtc(
    conn: &RustConnection,
    root: u32,
) -> Res<(
    u32,
    randr::GetCrtcInfoReply,
    randr::GetScreenResourcesCurrentReply,
)> {
    let res = conn.randr_get_screen_resources_current(root)?.reply()?;
    let primary = conn.randr_get_output_primary(root)?.reply()?.output;
    let mut outputs = res.outputs.clone();
    outputs.sort_by_key(|&o| o != primary);
    for output in outputs {
        let info = conn
            .randr_get_output_info(output, res.config_timestamp)?
            .reply()?;
        if info.crtc != 0 && info.connection == randr::Connection::CONNECTED {
            let crtc = conn
                .randr_get_crtc_info(info.crtc, res.config_timestamp)?
                .reply()?;
            return Ok((info.crtc, crtc, res));
        }
    }
    Err("no active monitor".into())
}

fn open() -> Res<(RustConnection, u32)> {
    let (conn, screen) = x11rb::connect(None)?;
    let root = conn.setup().roots[screen].root;
    conn.randr_query_version(1, 3)?.reply()?;
    Ok((conn, root))
}

fn refresh(m: &randr::ModeInfo) -> f64 {
    if m.htotal == 0 || m.vtotal == 0 {
        0.0
    } else {
        m.dot_clock as f64 / (m.htotal as f64 * m.vtotal as f64)
    }
}

/// XRandR on the active monitor.
struct Xrandr {
    restore_file: PathBuf,
}

impl DisplayModes for Xrandr {
    fn available(&self) -> Vec<Resolution> {
        modes()
            .into_iter()
            .map(|(w, h)| Resolution::new(w, h))
            .collect()
    }

    fn switch(&self, to: Resolution) -> bool {
        switch(&self.restore_file, to.width, to.height)
    }

    fn restore(&self) {
        restore(&self.restore_file)
    }
}

/// Resolutions the active monitor offers, largest first.
fn modes() -> Vec<(u16, u16)> {
    let list = || -> Res<Vec<(u16, u16)>> {
        let (conn, root) = open()?;
        let (crtc, _, res) = active_crtc(&conn, root)?;
        let info = conn
            .randr_get_crtc_info(crtc, res.config_timestamp)?
            .reply()?;
        let output = *info.outputs.first().ok_or("no output")?;
        let out = conn
            .randr_get_output_info(output, res.config_timestamp)?
            .reply()?;
        let mut sizes: Vec<(u16, u16)> = res
            .modes
            .iter()
            .filter(|m| out.modes.contains(&m.id))
            .map(|m| (m.width, m.height))
            .collect();
        sizes.sort_by(|a, b| {
            (b.0 as u32 * b.1 as u32)
                .cmp(&(a.0 as u32 * a.1 as u32))
                .then(b.cmp(a))
        });
        sizes.dedup();
        Ok(sizes)
    };
    list().unwrap_or_else(|e| {
        eprintln!("display modes unavailable: {e}");
        Vec::new()
    })
}

/// Switch the active monitor to `width`×`height` (highest refresh rate).
/// Returns false when the mode is unavailable; the original is kept for
/// `restore`.
fn switch(saved_file: &std::path::Path, width: u16, height: u16) -> bool {
    let run = || -> Res<bool> {
        let (conn, root) = open()?;
        let (crtc, info, res) = active_crtc(&conn, root)?;
        let output = *info.outputs.first().ok_or("no output")?;
        let out = conn
            .randr_get_output_info(output, res.config_timestamp)?
            .reply()?;
        let Some(mode) = res
            .modes
            .iter()
            .filter(|m| out.modes.contains(&m.id) && m.width == width && m.height == height)
            .max_by(|a, b| refresh(a).total_cmp(&refresh(b)))
        else {
            return Ok(false);
        };
        if mode.id == info.mode {
            return Ok(true);
        }
        // Keep the first original only: switching between two pro modes
        // must still restore the desktop's own mode.
        if !saved_file.exists() {
            let saved = Saved {
                crtc,
                mode: info.mode,
                x: info.x,
                y: info.y,
                rotation: u16::from(info.rotation),
                outputs: info.outputs.clone(),
            };
            std::fs::write(saved_file, serde_json::to_vec(&saved)?)?;
        }
        let reply = conn
            .randr_set_crtc_config(
                crtc,
                0,
                res.config_timestamp,
                info.x,
                info.y,
                mode.id,
                info.rotation,
                &info.outputs,
            )?
            .reply()?;
        if std::env::var_os("MTC_DEBUG").is_some() {
            let now = conn.randr_get_crtc_info(crtc, 0)?.reply()?;
            eprintln!(
                "display mode {width}x{height}: {:?}, crtc now {}x{}",
                reply.status, now.width, now.height
            );
        }
        Ok(reply.status == randr::SetConfig::SUCCESS)
    };
    run().unwrap_or_else(|e| {
        eprintln!("cannot switch the display mode: {e}");
        false
    })
}

/// Put back the mode saved by [`switch`], if any. The record is kept when
/// the X server cannot be reached, so the next start tries again; once the
/// server has answered it is dropped (a refused mode, e.g. for a monitor
/// that is gone, would be refused again every start).
fn restore(saved_file: &std::path::Path) {
    let Ok(bytes) = std::fs::read(saved_file) else {
        return;
    };
    let Ok(saved) = serde_json::from_slice::<Saved>(&bytes) else {
        let _ = std::fs::remove_file(saved_file);
        return;
    };
    let (conn, root) = match open() {
        Ok(c) => c,
        Err(e) => return eprintln!("cannot restore the display mode yet: {e}"),
    };
    let apply = || -> Res<randr::SetConfig> {
        let res = conn.randr_get_screen_resources_current(root)?.reply()?;
        Ok(conn
            .randr_set_crtc_config(
                saved.crtc,
                0,
                res.config_timestamp,
                saved.x,
                saved.y,
                saved.mode,
                randr::Rotation::from(saved.rotation),
                &saved.outputs,
            )?
            .reply()?
            .status)
    };
    // A stale timestamp (the configuration changed meanwhile) is worth one
    // more try with fresh resources.
    let result = apply().and_then(|s| if s == randr::SetConfig::SUCCESS { Ok(s) } else { apply() });
    match result {
        Ok(randr::SetConfig::SUCCESS) => {}
        Ok(status) => eprintln!("cannot restore the display mode: {status:?}"),
        Err(e) => eprintln!("cannot restore the display mode: {e}"),
    }
    let _ = std::fs::remove_file(saved_file);
}
