//! Standalone LAN host: `turbo-lan [--host 0.0.0.0] [--port 8787]`.
//! The desktop app embeds the same server; this binary is for tests and for
//! hosting from a machine without a screen.

use tokio::net::TcpListener;

#[tokio::main]
async fn main() -> std::io::Result<()> {
    let mut host = String::from("0.0.0.0");
    let mut port = String::from("8787");
    let mut args = std::env::args().skip(1);
    while let Some(arg) = args.next() {
        match arg.as_str() {
            "--host" => host = args.next().unwrap_or(host),
            "--port" => port = args.next().unwrap_or(port),
            _ => {
                eprintln!("usage: turbo-lan [--host ADDR] [--port N]");
                std::process::exit(2);
            }
        }
    }
    let listener = TcpListener::bind(format!("{host}:{port}")).await?;
    println!("listening {}", listener.local_addr()?);
    turbo_lan::serve(
        listener,
        turbo_lan::Options {
            allow_loopback_origin: true,
        },
    )
    .await;
    Ok(())
}
