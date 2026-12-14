use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
};

use tauri::{Manager, Theme, WebviewWindow};
use tempfile::NamedTempFile;

#[derive(Copy, Clone, PartialEq, Eq, Debug, serde::Deserialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum FrontendThemeSetting {
    System,
    Dark,
    Light,
}

#[tauri::command]
pub(crate) fn apply_theme_setting(
    theme_setting: FrontendThemeSetting,
    webview_window: WebviewWindow,
) {
    let _ = webview_window.set_theme(match theme_setting {
        FrontendThemeSetting::Dark => Some(Theme::Dark),
        FrontendThemeSetting::Light => Some(Theme::Light),
        FrontendThemeSetting::System => None,
    });
}

fn app_settings_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_config_dir()
        .map(|dir| dir.join("settings.json"))
        .map_err(|error| error.to_string())
}

/// Returns the path of the app settings file.
#[tauri::command]
pub(crate) fn get_app_settings_path(app: tauri::AppHandle) -> Result<String, String> {
    app_settings_path(&app).map(|path| path.to_string_lossy().into_owned())
}

/// Opens the app settings file with the default application for its file type.
#[tauri::command]
pub(crate) fn open_app_settings_file(app: tauri::AppHandle) -> Result<(), String> {
    let path = app_settings_path(&app)?;

    tauri_plugin_opener::open_path(path, None::<&str>).map_err(|error| error.to_string())
}

/// Returns the stored app settings as a JSON string, or `None` if nothing has been stored yet.
#[tauri::command]
pub(crate) async fn get_app_settings(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let path = app_settings_path(&app)?;

    match tokio::fs::read_to_string(path).await {
        Ok(settings) => Ok(Some(settings)),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(error.to_string()),
    }
}

/// Stores app settings, which must be a JSON object, as a JSON string.
#[tauri::command]
pub(crate) async fn set_app_settings(
    app: tauri::AppHandle,
    settings: String,
) -> Result<(), String> {
    let path = app_settings_path(&app)?;
    tokio::task::spawn_blocking(move || write_app_settings(&path, &settings))
        .await
        .map_err(|error| error.to_string())?
}

fn write_app_settings(path: &Path, settings: &str) -> Result<(), String> {
    let parsed: serde_json::Value = serde_json::from_str(settings)
        .map_err(|error| format!("app settings must be valid JSON: {error}"))?;

    if !parsed.is_object() {
        return Err("app settings must be a JSON object".to_owned());
    }

    let parent = path.parent().ok_or("app settings path has no parent")?;
    fs::create_dir_all(parent).map_err(|error| error.to_string())?;

    // Keep the temporary file on the same filesystem so persist can replace
    // the previous settings atomically.
    let mut temporary = NamedTempFile::new_in(parent).map_err(|error| error.to_string())?;
    temporary
        .write_all(settings.as_bytes())
        .and_then(|()| temporary.as_file().sync_all())
        .map_err(|error| error.to_string())?;
    temporary.persist(path).map_err(|error| error.to_string())?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn replaces_settings_and_preserves_them_on_invalid_input() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("config").join("settings.json");
        let latest = r#"{"version":"3"}"#;

        write_app_settings(&path, r#"{"version":"2","clipboard":[]}"#).unwrap();
        write_app_settings(&path, latest).unwrap();
        assert!(write_app_settings(&path, "[]").is_err());
        assert_eq!(fs::read_to_string(path).unwrap(), latest);
    }

    #[test]
    fn removes_the_temporary_file_if_replacement_fails() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("settings.json");
        fs::create_dir(&path).unwrap();
        let existing = path.join("existing");
        fs::write(&existing, "keep").unwrap();

        assert!(write_app_settings(&path, "{}").is_err());
        assert_eq!(fs::read_to_string(existing).unwrap(), "keep");
        assert_eq!(fs::read_dir(directory.path()).unwrap().count(), 1);
    }
}
