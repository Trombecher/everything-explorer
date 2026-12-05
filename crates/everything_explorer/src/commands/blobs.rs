use std::{
    path::{Path, PathBuf},
    str::FromStr,
};

use everything_blobs::{BlobId, BlobStore, RemoveBlobMode};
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

fn blob_store(knowledge_path: &str) -> BlobStore {
    BlobStore::new(blob_store_path(knowledge_path))
}

fn parse_blob_id(blob_id: &str) -> Result<BlobId, String> {
    BlobId::from_str(blob_id).map_err(|_| {
        format!("invalid blob id {blob_id:?}: expected exactly 64 lowercase hexadecimal characters")
    })
}

/// Returns the path of a blob file in a local store.
fn blob_file_path(knowledge_path: &str, blob_id: BlobId) -> PathBuf {
    blob_id.path(&blob_store_path(knowledge_path))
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
async fn remove_empty_blob_prefix_dirs(knowledge_path: &str, blob_id: BlobId) {
    let blob_path = blob_file_path(knowledge_path, blob_id);

    let Some(prefix_2) = blob_path.parent() else {
        return;
    };
    let Some(prefix_1) = prefix_2.parent() else {
        return;
    };

    let _ = fs::remove_dir(prefix_2).await;
    let _ = fs::remove_dir(prefix_1).await;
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
    let id = parse_blob_id(&blob_id)?;
    let blob_path = blob_file_path(&knowledge_path, id);
    ensure_blob_exists(&blob_path, &blob_id).await?;

    let path_for_trash = blob_path.clone();
    tokio::task::spawn_blocking(move || trash::delete(&path_for_trash))
        .await
        .map_err(|error| format!("failed to move blob {blob_id} to trash: {error}"))?
        .map_err(|error| format!("failed to move blob {blob_id} to trash: {error}"))?;

    remove_empty_blob_prefix_dirs(&knowledge_path, id).await;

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
    let id = parse_blob_id(&blob_id)?;
    let blob_path = blob_file_path(&knowledge_path, id);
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
    let store = blob_store(&knowledge_path);
    let destination_for_move = destination.clone();

    tokio::task::spawn_blocking(move || {
        store.remove_blob(id, RemoveBlobMode::MoveTo(&destination_for_move))
    })
    .await
    .map_err(|error| format!("failed to move blob {blob_id}: {error}"))?
    .map_err(|error| format!("failed to move blob {blob_id}: {error}"))?;

    remove_empty_blob_prefix_dirs(&knowledge_path, id).await;

    Ok(Some(destination.to_string_lossy().into_owned()))
}

/// Copies a blob of a local knowledge base into a file chosen in a dialog.
///
/// The bytes are copied directly from the blob store; no HTTP request is
/// involved. Returns the chosen destination path, or `None` when the dialog is
/// cancelled.
#[tauri::command]
pub(crate) async fn download_local_blob(
    window: WebviewWindow,
    knowledge_path: String,
    blob_id: String,
) -> Result<Option<String>, String> {
    let id = parse_blob_id(&blob_id)?;
    let blob_path = blob_file_path(&knowledge_path, id);
    ensure_blob_exists(&blob_path, &blob_id).await?;

    let Some(destination) = AsyncFileDialog::new()
        .set_directory(window.path().home_dir().unwrap_or_default())
        .set_parent(&window)
        .set_file_name(&blob_id)
        .set_title("Download blob")
        .save_file()
        .await
    else {
        return Ok(None);
    };

    let destination = destination.path().to_path_buf();
    let store = blob_store(&knowledge_path);
    let destination_for_copy = destination.clone();

    tokio::task::spawn_blocking(move || store.copy_to(id, &destination_for_copy))
        .await
        .map_err(|error| format!("failed to download blob {blob_id}: {error}"))?
        .map_err(|error| format!("failed to download blob {blob_id}: {error}"))?;

    Ok(Some(destination.to_string_lossy().into_owned()))
}

/// Downloads a blob into a file chosen in a dialog.
///
/// The bytes are fetched by the backend over HTTP, so they do not travel over
/// Tauri IPC. Use [`download_local_blob`] for a blob of a local knowledge base.
/// Returns the chosen destination path, or `None` when the dialog is cancelled.
#[tauri::command]
pub(crate) async fn download_blob(
    window: WebviewWindow,
    blob_url: String,
    blob_id: String,
) -> Result<Option<String>, String> {
    let blob_id = parse_blob_id(&blob_id)?.to_string();
    ensure_http_url(&blob_url)?;

    let Some(destination) = AsyncFileDialog::new()
        .set_directory(window.path().home_dir().unwrap_or_default())
        .set_parent(&window)
        .set_file_name(&blob_id)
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

/// Moves files of a local knowledge base into its blob store.
///
/// The files are moved directly on disk through the blob store; no HTTP request
/// is involved. Returns the number of moved files.
#[tauri::command]
pub(crate) async fn move_files_into_local_blob_storage(
    window: WebviewWindow,
    knowledge_path: String,
) -> Result<usize, String> {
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

    let paths = files
        .into_iter()
        .map(|file| file.path().to_path_buf())
        .collect::<Vec<_>>();
    let store = blob_store(&knowledge_path);

    tokio::task::spawn_blocking(move || {
        let mut moved = 0;

        for path in paths {
            store.put_file_move(&path).map_err(|error| {
                format!(
                    "failed to move {} into blob storage: {error}",
                    path.display()
                )
            })?;

            moved += 1;
        }

        Ok::<_, String>(moved)
    })
    .await
    .map_err(|error| format!("failed to move files into blob storage: {error}"))?
}

/// Picks files in a dialog, uploads them to the server, and then removes the
/// local originals, so the files are moved into blob storage.
///
/// The bytes travel directly from the backend to the server over HTTP, so they
/// do not travel over Tauri IPC. Use [`move_files_into_local_blob_storage`] for
/// a local knowledge base. Returns the number of moved files.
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
