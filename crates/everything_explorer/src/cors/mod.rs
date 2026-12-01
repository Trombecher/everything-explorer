use axum::http::{HeaderValue, Method, header};
use tower_http::cors::{AllowOrigin, CorsLayer};

/// The origins the bundled Tauri app's webview uses. Tauri serves the frontend
/// from `tauri://localhost` on Linux, macOS and iOS, and from
/// `http(s)://tauri.localhost` on Windows and Android.
const TAURI_APP_ORIGINS: [&str; 3] = [
    "tauri://localhost",
    "http://tauri.localhost",
    "https://tauri.localhost",
];

/// Whether an `Origin` header value belongs to the bundled Tauri app.
fn is_bundled_app_origin(origin: &HeaderValue) -> bool {
    let Ok(origin) = origin.to_str() else {
        return false;
    };

    TAURI_APP_ORIGINS
        .iter()
        .any(|allowed| origin.eq_ignore_ascii_case(allowed))
}

/// Whether an `Origin` header value points at a localhost origin, on any port.
fn is_localhost_origin(origin: &HeaderValue) -> bool {
    let Ok(origin) = origin.to_str() else {
        return false;
    };

    let Some((scheme, authority)) = origin.split_once("://") else {
        return false;
    };

    if !scheme.eq_ignore_ascii_case("http") && !scheme.eq_ignore_ascii_case("https") {
        return false;
    }

    let authority = authority.split('/').next().unwrap_or_default();

    // Strip the (optional) port, taking care of IPv6 literals such as `[::1]:5173`.
    let host = match authority.strip_prefix('[') {
        Some(rest) => rest.split(']').next().unwrap_or_default(),
        None => authority.split(':').next().unwrap_or_default(),
    };

    matches!(
        host.to_ascii_lowercase().as_str(),
        "localhost" | "127.0.0.1" | "::1"
    )
}

pub(crate) fn cors_layer(allow_localhost_origins: bool) -> CorsLayer {
    // The bundled app is always an accepted client, both when it talks to its
    // embedded server and when it connects to a remote one. In development a UI
    // served from a regular browser on an arbitrary local port is accepted as
    // well.
    CorsLayer::new()
        .allow_methods([Method::GET, Method::POST])
        .allow_headers([header::CONTENT_TYPE, header::CONTENT_LENGTH])
        .allow_origin(AllowOrigin::predicate(move |origin, _request_parts| {
            is_bundled_app_origin(origin)
                || (allow_localhost_origins && is_localhost_origin(origin))
        }))
}

#[cfg(test)]
mod tests {
    use axum::http::HeaderValue;

    use super::{is_bundled_app_origin, is_localhost_origin};

    #[test]
    fn accepts_localhost_origins_on_any_port() {
        for origin in [
            "http://localhost",
            "http://localhost:1420",
            "http://localhost:5173",
            "https://localhost:8443",
            "http://127.0.0.1:3000",
            "http://[::1]:5173",
            "HTTP://LOCALHOST:1234",
        ] {
            let origin = HeaderValue::from_str(origin).unwrap();
            assert!(is_localhost_origin(&origin), "{origin:?}");
        }
    }

    #[test]
    fn accepts_bundled_app_origins() {
        for origin in [
            "tauri://localhost",
            "TAURI://LOCALHOST",
            "http://tauri.localhost",
            "https://tauri.localhost",
        ] {
            let origin = HeaderValue::from_str(origin).unwrap();
            assert!(is_bundled_app_origin(&origin), "{origin:?}");
        }
    }

    #[test]
    fn rejects_non_app_origins() {
        for origin in [
            "http://localhost:1420",
            "http://localhost:3000",
            "http://tauri.localhost.example.com",
            "https://example.com",
            "tauri://example.com",
            "null",
            "not an origin",
        ] {
            let origin = HeaderValue::from_str(origin).unwrap();
            assert!(!is_bundled_app_origin(&origin), "{origin:?}");
        }
    }

    #[test]
    fn rejects_non_localhost_origins() {
        for origin in [
            "https://example.com",
            "http://localhost.example.com:1420",
            "http://127.0.0.1.example.com",
            "http://192.168.0.2:5173",
            "https://tauri.localhost",
            "tauri://localhost",
            "null",
            "not an origin",
        ] {
            let origin = HeaderValue::from_str(origin).unwrap();
            assert!(!is_localhost_origin(&origin), "{origin:?}");
        }
    }
}
