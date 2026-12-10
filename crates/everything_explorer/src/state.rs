use std::{net::SocketAddr, path::PathBuf};

use everything_db::PersistentKnowledge;
use everything_server::{DEFAULT_MAX_BLOB_SIZE, KnowledgeServer, ServerOptions};
use tokio::sync::Mutex;

use crate::cors::cors_layer;

/// The port the embedded server listens on in development, so that the Vite dev
/// server can connect to a known URL.
const DEV_SERVER_PORT: u16 = 3000;

/// The options of the embedded knowledge server.
///
/// The server itself has no opinion about origins or ports; the app decides.
fn server_options() -> ServerOptions {
    ServerOptions {
        // A fixed localhost port in development, an OS-assigned one otherwise.
        bind_address: if cfg!(debug_assertions) {
            SocketAddr::from(([127, 0, 0, 1], DEV_SERVER_PORT))
        } else {
            SocketAddr::from(([127, 0, 0, 1], 0))
        },
        cors: cors_layer(cfg!(debug_assertions)),
        max_blob_size: DEFAULT_MAX_BLOB_SIZE,
    }
}

pub struct AppState {
    pub server: Mutex<Option<KnowledgeServer>>,
}

impl AppState {
    pub fn new() -> Self {
        Self {
            server: Mutex::new(None),
        }
    }

    async fn create_db(path: PathBuf) -> Result<PersistentKnowledge, String> {
        tauri::async_runtime::spawn_blocking(|| PersistentKnowledge::load(path, true))
            .await
            .unwrap()
            .map_err(|error| error.to_string())
    }

    pub async fn serve_knowledge_base(&self, path: PathBuf) -> Result<u16, String> {
        // Hold the guard for the whole operation so concurrent calls cannot race
        // (e.g. both deciding to start a server). `tokio::sync::Mutex` guards are
        // `Send`, so they may be held across await points, unlike `std` ones.
        let mut maybe_server = self.server.lock().await;

        if let Some(server) = maybe_server.as_ref() {
            // Server already running.
            let port = server.port();

            if path != server.path().await {
                // Create new db.
                let new_pk = Self::create_db(path).await?;

                server.set_knowledge(new_pk).await;
            }

            Ok(port)
        } else {
            // Server is not running -> start server and create db.

            let pk = Self::create_db(path).await?;

            let server = KnowledgeServer::serve(pk, server_options())
                .await
                .map_err(|error| error.to_string())?;

            let port = server.port();

            // Reuse the guard we already hold; locking again here would deadlock.
            *maybe_server = Some(server);

            Ok(port)
        }
    }

    pub async fn stop_serving_knowledge_base(&self) -> Result<(), String> {
        // Hold the guard across shutdown like `serve_knowledge_base` does across
        // startup. Releasing it before the old server has released its port would
        // let a concurrent call see an empty state and start a second server that,
        // in debug builds, collides with the fixed dev port.
        let mut maybe_server = self.server.lock().await;

        if let Some(server) = maybe_server.take() {
            server.shutdown().await.map_err(|error| error.to_string())?;
        }

        Ok(())
    }
}
