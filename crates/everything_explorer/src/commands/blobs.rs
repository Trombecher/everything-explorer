use std::path::{Path, PathBuf};

use rfd::AsyncFileDialog;
use tauri::{Manager, WebviewWindow};
use tokio::fs;

/// Returns the blob store directory that belongs to a knowledge base file.
///
/// This mirrors `blob_store_path` in `everything_server`: the suffix is appended
/// to the full file name, so `knowledge.everything` uses
/// `knowledge.everything.blobs`. The Explorer and the server must agree on this
/// layout because the server has no endpoint for moving blobs out of its store.
fn blob_store_path(knowledge_path: &str) -> PathBuf {
    let mut path = knowledge_path.to_owned();
    path.push_str(".blobs");

    PathBuf::from(path)
}

/// Validates a blob id exactly like the wire type does before the id is used as
/// a path component.
fn validated_blob_id(blob_id: &str) -> Result<&str, String> {
    let is_hex = blob_id
        .bytes()
        .all(|byte| byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte));

    if blob_id.len() != 64 || !is_hex {
        return Err(format!("invalid blob id {blob_id:?}"));
    }

    Ok(blob_id)
}

fn blob_file_path(blob_store: &Path, blob_id: &str) -> PathBuf {
    blob_store
        .join(&blob_id[0..2])
        .join(&blob_id[2..4])
        .join(blob_id)
}

fn paths_for_blob(knowledge_path: &str, blob_id: &str) -> Result<(PathBuf, PathBuf), String> {
    let blob_store = blob_store_path(knowledge_path);
    let blob_id = validated_blob_id(blob_id)?;
    let blob_path = blob_file_path(&blob_store, blob_id);

    Ok((blob_store, blob_path))
}

async fn ensure_blob_exists(blob_path: &Path, blob_id: &str) -> Result<(), String> {
    match fs::try_exists(blob_path).await {
        Ok(true) => Ok(()),
        Ok(false) => Err(format!("blob {blob_id} does not exist")),
        Err(error) => Err(format!("failed to access blob {blob_id}: {error}")),
    }
}

/// Removes the two prefix directories of a blob after the blob file is gone.
///
/// Errors are ignored: a non-empty or already removed directory is not a
/// problem.
async fn remove_empty_blob_prefix_dirs(blob_store: &Path, blob_id: &str) {
    let first = blob_store.join(&blob_id[0..2]);
    let second = first.join(&blob_id[2..4]);

    let _ = fs::remove_dir(second).await;
    let _ = fs::remove_dir(first).await;
}

fn ensure_http_url(url: &str) -> Result<(), String> {
    let parsed =
        reqwest::Url::parse(url).map_err(|error| format!("invalid URL {url:?}: {error}"))?;

    if parsed.scheme() != "http" && parsed.scheme() != "https" {
        return Err(format!(
            "unsupported URL scheme {:?} in {url:?}",
            parsed.scheme()
        ));
    }

    Ok(())
}

/// Moves a blob file to the desktop trash.
#[tauri::command]
pub(crate) async fn move_blob_to_trash(
    knowledge_path: String,
    blob_id: String,
) -> Result<(), String> {
    let (blob_store, blob_path) = paths_for_blob(&knowledge_path, &blob_id)?;
    ensure_blob_exists(&blob_path, &blob_id).await?;

    let path_for_trash = blob_path.clone();
    tokio::task::spawn_blocking(move || trash::delete(&path_for_trash))
        .await
        .map_err(|error| format!("failed to move blob {blob_id} to trash: {error}"))?
        .map_err(|error| format!("failed to move blob {blob_id} to trash: {error}"))?;

    remove_empty_blob_prefix_dirs(&blob_store, &blob_id).await;

    Ok(())
}

/// Moves a blob file out of the blob store to a location chosen in a dialog.
///
/// Returns the chosen destination path, or `None` when the dialog is cancelled.
#[tauri::command]
pub(crate) async fn move_blob_out_of_storage(
    window: WebviewWindow,
    knowledge_path: String,
    blob_id: String,
) -> Result<Option<String>, String> {
    let (blob_store, blob_path) = paths_for_blob(&knowledge_path, &blob_id)?;
    ensure_blob_exists(&blob_path, &blob_id).await?;

    let Some(destination) = AsyncFileDialog::new()
        .set_directory(window.path().home_dir().unwrap_or_default())
        .set_parent(&window)
        .set_file_name(&blob_id)
        .set_title("Move blob out of blob storage")
        .save_file()
        .await
    else {
        return Ok(None);
    };

    let destination = destination.path().to_path_buf();

    // A rename works on the same file system. Cross-device moves need a copy
    // followed by deleting the store file.
    if fs::rename(&blob_path, &destination).await.is_err() {
        fs::copy(&blob_path, &destination)
            .await
            .map_err(|error| format!("failed to move blob {blob_id}: {error}"))?;
        fs::remove_file(&blob_path).await.map_err(|error| {
            format!("failed to remove blob {blob_id} after copying it: {error}")
        })?;
    }

    remove_empty_blob_prefix_dirs(&blob_store, &blob_id).await;

    Ok(Some(destination.to_string_lossy().into_owned()))
}

/// Downloads a blob into a file chosen in a dialog.
///
/// The bytes are fetched by the backend over HTTP, so they do not travel over
/// Tauri IPC. Returns the chosen destination path, or `None` when the dialog is
/// cancelled.
#[tauri::command]
pub(crate) async fn download_blob(
    window: WebviewWindow,
    blob_url: String,
    blob_id: String,
) -> Result<Option<String>, String> {
    let blob_id = validated_blob_id(&blob_id)?;
    ensure_http_url(&blob_url)?;

    let Some(destination) = AsyncFileDialog::new()
        .set_directory(window.path().home_dir().unwrap_or_default())
        .set_parent(&window)
        .set_file_name(blob_id)
        .set_title("Download blob")
        .save_file()
        .await
    else {
        return Ok(None);
    };

    let destination = destination.path().to_path_buf();

    let response = reqwest::get(&blob_url)
        .await
        .map_err(|error| format!("failed to download blob {blob_id}: {error}"))?;

    if !response.status().is_success() {
        let status = response.status();
        let body = response.text().await.unwrap_or_default();

        return Err(format!(
            "failed to download blob {blob_id} ({status}): {body}"
        ));
    }

    let bytes = response
        .bytes()
        .await
        .map_err(|error| format!("failed to download blob {blob_id}: {error}"))?;

    fs::write(&destination, bytes)
        .await
        .map_err(|error| format!("failed to write blob {blob_id}: {error}"))?;

    Ok(Some(destination.to_string_lossy().into_owned()))
}

/// Picks files in a dialog, uploads them to the server, and then removes the
/// local originals, so the files are moved into blob storage.
///
/// The bytes travel directly from the backend to the server over HTTP, so they
/// do not travel over Tauri IPC. Returns the number of moved files.
#[tauri::command]
pub(crate) async fn move_files_into_blob_storage(
    window: WebviewWindow,
    server_url: String,
) -> Result<usize, String> {
    ensure_http_url(&server_url)?;

    let Some(files) = AsyncFileDialog::new()
        .add_filter("All Files", &["*"])
        .set_directory(window.path().home_dir().unwrap_or_default())
        .set_parent(&window)
        .set_title("Move files into blob storage")
        .pick_files()
        .await
    else {
        return Ok(0);
    };

    let upload_url = format!("{}/api/v1/blobs", server_url.trim_end_matches('/'));
    let client = reqwest::Client::new();
    let mut moved = 0;

    for file in files {
        let path = file.path().to_path_buf();

        let bytes = fs::read(&path)
            .await
            .map_err(|error| format!("failed to read {}: {error}", path.display()))?;

        let response = client
            .post(&upload_url)
            .header(reqwest::header::CONTENT_TYPE, "application/octet-stream")
            .body(bytes)
            .send()
            .await
            .map_err(|error| format!("failed to upload {}: {error}", path.display()))?;

        if !response.status().is_success() {
            let status = response.status();
            let body = response.text().await.unwrap_or_default();

            return Err(format!(
                "failed to upload {} ({status}): {body}",
                path.display()
            ));
        }

        fs::remove_file(&path).await.map_err(|error| {
            format!(
                "failed to remove {} after uploading it: {error}",
                path.display()
            )
        })?;

        moved += 1;
    }

    Ok(moved)
}
