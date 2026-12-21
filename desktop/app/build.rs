//! Link flags for the app binary.

fn main() {
    // libcef.so ships next to the binary (Steam depot, `stage.sh` output),
    // never in a system path: let the loader look in the binary's own folder.
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("linux") {
        println!("cargo:rustc-link-arg-bins=-Wl,-rpath,$ORIGIN");
    }
}
