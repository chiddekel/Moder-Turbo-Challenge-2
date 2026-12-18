//! Authoritative race simulation for LAN games, a faithful port of the
//! browser game's `src/turbo/race.js`. `tests/parity.rs` checks it against
//! traces recorded from the JS version.

pub mod race;
pub mod route;

pub use race::{Config, Player, Race, next, race, tick};
