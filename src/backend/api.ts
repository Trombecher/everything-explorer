import {invoke, isTauri} from "@tauri-apps/api/core";

import {System} from "@/state/common";
import type {ThemeSetting} from "@/state/theme";
import {Theme} from "@/state/theme";

export const isApp = () => isTauri();

const themeSettingToString = {
    [Theme.Dark]: "dark",
    [Theme.Light]: "light",
    [System]: "system",
} as const satisfies Record<ThemeSetting, string>;

export const applyThemeSetting = (themeSetting: ThemeSetting) => {
    invoke("apply_theme_setting", {
        themeSetting: themeSettingToString[themeSetting],
    });
};

/**
 * Returns the stored app settings as a JSON string, or `null` if nothing has
 * been stored yet.
 */
export const getAppSettings = () => invoke<string | null>("get_app_settings");

/**
 * Returns the path of the app settings file.
 */
export const getAppSettingsPath = () => invoke<string>("get_app_settings_path");

/**
 * Opens the app settings file with the default application for its file type.
 */
export const openAppSettingsFile = () => invoke<void>("open_app_settings_file");

/**
 * Stores app settings, which must be a JSON object serialized as a string.
 */
export const setAppSettings = (settings: string) =>
    invoke<void>("set_app_settings", {settings});

export const pickKnowledgeBaseFile = () =>
    invoke<string | null>("pick_knowledge_base_file");

export const pickPathForNewKnowledgeBaseFile = () =>
    invoke<string | null>("pick_new_knowledge_base_file");

/**
 * Starts the server for serving a knowledge base at that path.
 *
 * @returns The port of the server on localhost.
 */
export const servePath = (path: string) =>
    invoke<number>("serve_knowledge_base", {path});

/**
 * Returns whether the server is running.
 */
export const serverIsRunningOnPort = () =>
    invoke<number | null>("server_is_running_on_port");

/**
 * Stops the server.
 */
export const stopServer = () =>
    invoke<undefined>("stop_serving_knowledge_base");

export const osUserFullName = () => invoke<string>("os_user_full_name");

/**
 * Moves a blob file of a local knowledge base to the desktop trash.
 */
export const moveBlobToTrash = (knowledgePath: string, blobId: string) =>
    invoke<void>("move_blob_to_trash", {knowledgePath, blobId});

/**
 * Moves a blob file of a local knowledge base to a destination chosen in a
 * dialog. Returns the destination path, or `null` when cancelled.
 */
export const moveBlobOutOfStorage = (knowledgePath: string, blobId: string) =>
    invoke<string | null>("move_blob_out_of_storage", {knowledgePath, blobId});

/**
 * Downloads a blob over HTTP to a destination chosen in a dialog. Returns the
 * destination path, or `null` when cancelled.
 *
 * Use {@link downloadLocalBlob} for a blob of a local knowledge base.
 */
export const downloadBlob = (blobUrl: string, blobId: string) =>
    invoke<string | null>("download_blob", {blobUrl, blobId});

/**
 * Copies a blob of a local knowledge base directly from its blob store to a
 * destination chosen in a dialog. Returns the destination path, or `null` when
 * cancelled.
 */
export const downloadLocalBlob = (knowledgePath: string, blobId: string) =>
    invoke<string | null>("download_local_blob", {knowledgePath, blobId});

/**
 * Picks local files, uploads them to the active server over HTTP and removes
 * the originals. Returns the number of moved files.
 *
 * Use {@link moveFilesIntoLocalBlobStorage} for a local knowledge base.
 */
export const moveFilesIntoBlobStorage = (serverUrl: string) =>
    invoke<number>("move_files_into_blob_storage", {serverUrl});

/**
 * Picks local files and moves them directly into the blob store of a local
 * knowledge base. Returns the number of moved files.
 */
export const moveFilesIntoLocalBlobStorage = (knowledgePath: string) =>
    invoke<number>("move_files_into_local_blob_storage", {knowledgePath});

/**
 * Picks local files, uploads them to the active server over HTTP and keeps the
 * originals in place. Returns the number of uploaded files.
 *
 * Use {@link uploadFilesIntoLocalBlobStorage} for a local knowledge base.
 */
export const uploadFilesIntoBlobStorage = (serverUrl: string) =>
    invoke<number>("upload_files_into_blob_storage", {serverUrl});

/**
 * Picks local files and copies them directly into the blob store of a local
 * knowledge base. Returns the number of uploaded files.
 */
export const uploadFilesIntoLocalBlobStorage = (knowledgePath: string) =>
    invoke<number>("upload_files_into_local_blob_storage", {knowledgePath});
