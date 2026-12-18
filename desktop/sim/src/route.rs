//! Road curvature of Strada's 24 km spline, ported from `src/route.js`.
//! Only the heading table (and its derivative, the curvature) is needed by
//! the race simulation. Every float operation keeps the JS evaluation order
//! so results match V8 bit for bit.

use std::sync::OnceLock;

const LENGTH: f64 = 24000.0;
const STAGE: f64 = 4000.0;
const SECTIONS: usize = 6;
const PAD: usize = 1600;
const SIZE: usize = 24000 + PAD * 2 + 10;

/// `MathUtils.lerp` from three.js.
#[inline]
pub(crate) fn mix(x: f64, y: f64, t: f64) -> f64 {
    (1.0 - t) * x + t * y
}

/// `MathUtils.clamp` from three.js: `Math.max(min, Math.min(max, value))`.
#[inline]
pub(crate) fn clamp(v: f64, lo: f64, hi: f64) -> f64 {
    js_max(lo, js_min(hi, v))
}

#[inline]
pub(crate) fn js_min(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else if a < b || (a == b && a.is_sign_negative()) {
        a
    } else {
        b
    }
}

#[inline]
pub(crate) fn js_max(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else if a > b || (a == b && a.is_sign_positive()) {
        a
    } else {
        b
    }
}

/// `random(seed)` from route.js (mulberry32).
pub fn random(seed: i32) -> impl FnMut() -> f64 {
    let mut x = seed as u32;
    move || {
        x = x.wrapping_add(0x6d2b79f5);
        let mut t = (x ^ (x >> 15)).wrapping_mul(1 | x);
        t = t.wrapping_add((t ^ (t >> 7)).wrapping_mul(61 | t)) ^ t;
        (t ^ (t >> 14)) as f64 / 4294967296.0
    }
}

fn stage_at(d: f64) -> usize {
    clamp((d / STAGE).floor(), 0.0, (SECTIONS - 1) as f64) as usize
}

fn sample_spline(points: &[(f64, f64)], d: f64, i: usize) -> f64 {
    let (a, y) = points[i];
    let (b, t) = points[i + 1];
    let (c, r) = points[i.saturating_sub(1)];
    let (e, q) = points[(i + 2).min(points.len() - 1)];
    let f = (d - a) / (b - a);
    let m0 = (t - r) * (b - a) / (b - c);
    let m1 = (q - y) * (b - a) / (e - a);
    mix(y, t, f * f * (3.0 - 2.0 * f)) + f * (1.0 - f) * ((1.0 - f) * m0 - f * m1)
}

const INIT_HEADING: [(f64, f64); 18] = [
    (-1700.0, 0.0),
    (-440.0, -0.16),
    (-189.0, 0.31),
    (-76.0, -0.028),
    (-12.0, -0.009),
    (5.0, 0.007),
    (73.0, 0.395),
    (105.0, 0.48),
    (190.0, -0.281),
    (235.0, -0.336),
    (317.0, 0.385),
    (376.0, 0.416),
    (468.0, -0.174),
    (552.0, -0.465),
    (661.0, 0.199),
    (721.0, 0.192),
    (851.0, -0.354),
    (999.0, -0.196),
];

/// JS `Math.sign(a || 1)`.
fn sign_or_one(a: f64) -> f64 {
    if a == 0.0 || a.is_nan() {
        1.0
    } else if a > 0.0 {
        1.0
    } else {
        -1.0
    }
}

fn build_curvature() -> Vec<f64> {
    let mut nodes: Vec<(f64, f64)> = INIT_HEADING.to_vec();
    let mut rng = random(0xd66e21);
    let mut d = 999.0;
    let mut a: f64 = -0.196;
    while d < LENGTH + PAD as f64 + 20.0 {
        let sec = stage_at(d);
        let twist = [0.9, 0.93, 0.84, 1.04, 1.16, 0.90][sec];
        let b = if rng() > 0.73 {
            a * 0.48 + (rng() - 0.5) * 0.51
        } else {
            -sign_or_one(a) * (0.15 + rng() * 0.57) * twist
        };
        let first = (a - b).abs() * [118.0, 107.0, 132.0, 100.0, 86.0, 111.0][sec];
        let r = rng();
        let span = js_max(first, (74.0 + r * r * 125.0) / twist);
        d += span;
        nodes.push((d, b));
        a = b;
        if rng() < 0.21 {
            d += 28.0 + 26.0 * rng();
            a *= 0.945;
            nodes.push((d, a));
        }
    }
    let mut heading = vec![0.0; SIZE];
    let mut gi = 0;
    for (i, h) in heading.iter_mut().enumerate() {
        let d = i as f64 - PAD as f64;
        while d > nodes[gi + 1].0 {
            gi += 1;
        }
        *h = sample_spline(&nodes, d, gi);
    }
    let mut k = vec![0.0; SIZE];
    for i in 1..SIZE - 1 {
        k[i] = (heading[i + 1] - heading[i - 1]) * 0.5;
    }
    k
}

fn table() -> &'static [f64] {
    static K: OnceLock<Vec<f64>> = OnceLock::new();
    K.get_or_init(build_curvature)
}

/// Road curvature at distance `d` (rad per metre), `curve(d)` in route.js.
pub fn curve(d: f64) -> f64 {
    let k = table();
    let a = clamp(d + PAD as f64, 1.0, (SIZE - 3) as f64);
    let i = a.floor() as usize;
    mix(k[i], k[i + 1], a - i as f64)
}
