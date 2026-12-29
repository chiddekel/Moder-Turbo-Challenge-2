//! LAN race host (`turbo-lan`) in the background of the desktop app.

/// Fixed: the client connects to `ws://<host>:8787/<room>`.
pub const PORT: u16 = 8787;

/// Host LAN races on all interfaces. A busy port (another copy of the game
/// already hosting) only disables hosting on this one.
pub fn host() {
    std::thread::spawn(|| {
        let runtime = match tokio::runtime::Builder::new_multi_thread()
            .worker_threads(2)
            .enable_all()
            .build()
        {
            Ok(rt) => rt,
            Err(e) => return eprintln!("LAN host disabled: {e}"),
        };
        runtime.block_on(async {
            match tokio::net::TcpListener::bind(("0.0.0.0", PORT)).await {
                Ok(listener) => {
                    turbo_lan::serve(
                        listener,
                        turbo_lan::Options {
                            allow_loopback_origin: true,
                        },
                    )
                    .await
                }
                Err(e) => eprintln!("LAN host disabled, port {PORT}: {e}"),
            }
        });
    });
}
