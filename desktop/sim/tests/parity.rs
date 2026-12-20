//! Replays traces recorded from the JS simulation (tools/race-golden.mjs)
//! and requires the Rust port to produce the same numbers.

use std::path::Path;
use std::process::Command;

use serde_json::Value;
use turbo_sim::race::{Config, next, race, tick};
use turbo_sim::route::curve;

fn golden() -> Value {
    // Traces recorded beforehand (desktop/steam/build.sh: the build container
    // has no Node and no JS sources).
    if let Some(file) = std::env::var_os("MTC_RACE_GOLDEN") {
        let bytes = std::fs::read(&file).expect("MTC_RACE_GOLDEN is readable");
        return serde_json::from_slice(&bytes).unwrap();
    }
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let out = Command::new("node")
        .arg("tools/race-golden.mjs")
        .current_dir(&root)
        .output()
        .expect("node is required to record the JS reference traces");
    assert!(
        out.status.success(),
        "{}",
        String::from_utf8_lossy(&out.stderr)
    );
    serde_json::from_slice(&out.stdout).unwrap()
}

fn same(a: f64, b: f64) -> bool {
    a == b
}

/// Structural comparison: same keys, same strings and flags, numbers equal.
fn compare(path: &str, js: &Value, rs: &Value) {
    match (js, rs) {
        (Value::Number(a), Value::Number(b)) => {
            let (a, b) = (a.as_f64().unwrap(), b.as_f64().unwrap());
            assert!(same(a, b), "{path}: js {a:?} != rust {b:?}");
        }
        (Value::Object(a), Value::Object(b)) => {
            let mut ka: Vec<_> = a.keys().collect();
            let mut kb: Vec<_> = b.keys().collect();
            ka.sort();
            kb.sort();
            assert_eq!(ka, kb, "{path}: keys differ");
            for (k, v) in a {
                compare(&format!("{path}.{k}"), v, &b[k]);
            }
        }
        (Value::Array(a), Value::Array(b)) => {
            assert_eq!(a.len(), b.len(), "{path}: length differs");
            for (n, (x, y)) in a.iter().zip(b).enumerate() {
                compare(&format!("{path}[{n}]"), x, y);
            }
        }
        _ => assert_eq!(js, rs, "{path}"),
    }
}

#[test]
fn matches_js_simulation() {
    let g = golden();
    for probe in g["probes"].as_array().unwrap() {
        let d = probe[0].as_f64().unwrap();
        let k = probe[1].as_f64().unwrap();
        assert!(
            same(k, curve(d)),
            "curve({d}): js {k:?} != rust {:?}",
            curve(d)
        );
    }
    let mut checked = 0;
    for (n_run, run) in g["runs"].as_array().unwrap().iter().enumerate() {
        let start = run["start"].as_u64().unwrap() as usize;
        let configs: Vec<Config> = serde_json::from_value(run["configs"].clone()).unwrap();
        let mut r = race(start, &configs, &[]);
        let rows = run["rows"].as_array().unwrap();
        for (n, step) in run["steps"].as_array().unwrap().iter().enumerate() {
            match step["action"].as_str() {
                Some("next") => {
                    if let Some(x) = next(&r) {
                        r = x
                    }
                }
                Some("reset") => {
                    let c: Vec<Config> = r.players.iter().map(|p| p.config).collect();
                    r = race(start, &c, &[]);
                }
                Some("pause") if !r.is_done() => r.paused = !r.paused,
                _ => {}
            }
            let keys: Vec<u32> = step["keys"]
                .as_array()
                .unwrap()
                .iter()
                .map(|k| k.as_u64().unwrap() as u32)
                .collect();
            tick(&mut r, &keys, 1.0 / 60.0);
            let mut row = vec![r.t];
            for p in &r.players {
                row.extend([p.z, p.x, p.v, p.dx, p.h, p.th, p.time, p.score]);
            }
            let row: Value = serde_json::to_value(row).unwrap();
            compare(&format!("run {n_run} tick {n} row"), &rows[n], &row);
            if let Some(snap) = run["snaps"].get(n.to_string()) {
                compare(
                    &format!("run {n_run} tick {n}"),
                    snap,
                    &serde_json::to_value(&r).unwrap(),
                );
                checked += 1;
            }
        }
    }
    assert!(checked > 1000, "only {checked} snapshots compared");
}
