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
        .allow_methods([Method::GET, Method::POST, Method::HEAD])
        .allow_headers([header::CONTENT_TYPE, header::CONTENT_LENGTH, header::RANGE])
        .expose_headers([header::ETAG, header::ACCEPT_RANGES, header::CONTENT_RANGE])
        .allow_origin(AllowOrigin::predicate(move |origin, _request_parts| {
            is_bundled_app_origin(origin)
                || (allow_localhost_origins && is_localhost_origin(origin))
        }))
}

#[cfg(test)]
mod tests {
    use axum::{
        Router,
        body::Body,
        http::{HeaderValue, Method, Request, StatusCode, header},
        response::Response,
        routing::get,
    };
    use tower::ServiceExt as _;

    use super::{cors_layer, is_bundled_app_origin, is_localhost_origin};

    async fn blob() -> Response {
        Response::builder()
            .status(StatusCode::PARTIAL_CONTENT)
            .header(header::ETAG, "\"abc\"")
            .header(header::ACCEPT_RANGES, "bytes")
            .header(header::CONTENT_RANGE, "bytes 0-2/10")
            .body(Body::from("abc"))
            .expect("the response is valid")
    }

    fn blob_app() -> Router {
        Router::new()
            .route("/blob", get(blob))
            .layer(cors_layer(false))
    }

    fn header_value(response: &Response, name: header::HeaderName) -> &str {
        response
            .headers()
            .get(&name)
            .and_then(|value| value.to_str().ok())
            .unwrap_or_else(|| panic!("missing header {name}"))
    }

    fn lists(value: &str, expected: &str) -> bool {
        value
            .split(',')
            .any(|item| item.trim().eq_ignore_ascii_case(expected))
    }

    #[tokio::test]
    async fn allows_head_and_range_and_exposes_blob_headers() {
        let response = blob_app()
            .oneshot(
                Request::builder()
                    .method(Method::OPTIONS)
                    .uri("/blob")
                    .header(header::ORIGIN, "tauri://localhost")
                    .header(header::ACCESS_CONTROL_REQUEST_METHOD, "HEAD")
                    .header(header::ACCESS_CONTROL_REQUEST_HEADERS, "range")
                    .body(Body::empty())
                    .expect("the request is valid"),
            )
            .await
            .expect("the request succeeds");

        assert_eq!(response.status(), StatusCode::OK);
        assert_eq!(
            header_value(&response, header::ACCESS_CONTROL_ALLOW_ORIGIN),
            "tauri://localhost"
        );
        assert!(lists(
            header_value(&response, header::ACCESS_CONTROL_ALLOW_METHODS),
            "HEAD"
        ));
        assert!(lists(
            header_value(&response, header::ACCESS_CONTROL_ALLOW_HEADERS),
            "range"
        ));

        // An actual response exposes the headers that range requests need.
        let response = blob_app()
            .oneshot(
                Request::builder()
                    .uri("/blob")
                    .header(header::ORIGIN, "tauri://localhost")
                    .body(Body::empty())
                    .expect("the request is valid"),
            )
            .await
            .expect("the request succeeds");

        assert_eq!(response.status(), StatusCode::PARTIAL_CONTENT);
        let exposed = header_value(&response, header::ACCESS_CONTROL_EXPOSE_HEADERS);

        for name in ["etag", "accept-ranges", "content-range"] {
            assert!(lists(exposed, name), "{name} is not exposed: {exposed}");
        }
    }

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
