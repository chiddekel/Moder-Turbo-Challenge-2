//! Platform- and engine-independent shell logic. Nothing in here may use
//! CEF or OS APIs: those come in through the traits in [`ports`].

pub mod locale;
pub mod ports;
pub mod settings;
pub mod shell;
