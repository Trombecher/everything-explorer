import {invoke, isTauri} from "@tauri-apps/api/core";
import z from "zod";

import {System} from "@/state/common";
import type {ThemeSetting} from "@/state/theme";
import {Theme} from "@/state/theme";

export const isApp = () => isTauri();

const themeSettingToString = {
    [Theme.Dark]: "dark",
    [Theme.Light]: "light",
    [System]: "system",
} as const satisfies Record<ThemeSetting, string>;

/**
 * Invokes a Tauri command and validates its result.
 *
 * The Rust and TypeScript APIs are separate declarations that must be kept in
 * sync by hand, so a result that does not match its schema is a programming bug
 * (a Rust/TS drift), not an expected failure. The returned promise therefore
 * rejects with a defensive error naming the command and the violated
 * invariant.
 */
const invokeValidated = async <T>(
    command: string,
    schema: z.ZodType<T>,
    args?: Record<string, unknown>,
): Promise<T> => {
    // `invoke` returns `unknown` for our purposes: the result crosses an IPC
    // boundary and must be validated before it is used.
    const result: unknown = await invoke(command, args);

    const parsed = schema.safeParse(result);

    if (!parsed.success) {
        throw new Error(
            `there is a bug in the code; invariant \`the result of the Tauri command ${command} matches its Rust signature\` is violated: ${z.prettifyError(parsed.error)}`,
        );
    }

    return parsed.data;
};

/**
 * Invokes a Tauri command whose Rust return type is `()`.
 *
 * Tauri serializes `()` as `null`, so the result is validated as exactly that
 * and then discarded.
 */
const invokeUnit = async (
    command: string,
    args?: Record<string, unknown>,
): Promise<void> => {
    await invokeValidated(command, z.null(), args);
};

const portSchema = z.number().int().min(0).max(65535);

const fileCountSchema = z
    .number()
    .refine(Number.isSafeInteger)
    .refine(count => count >= 0);

export const applyThemeSetting = async (
    themeSetting: ThemeSetting,
): Promise<void> => {
    await invokeUnit("apply_theme_setting", {
        themeSetting: themeSettingToString[themeSetting],
    });
};

/**
 * Returns the stored app settings as a JSON string, or `null` if nothing has
 * been stored yet.
 */
export const getAppSettings = (): Promise<string | null> =>
    invokeValidated("get_app_settings", z.string().nullable());

/**
 * Returns the path of the app settings file.
 */
export const getAppSettingsPath = (): Promise<string> =>
    invokeValidated("get_app_settings_path", z.string());

/**
 * Opens the app settings file with the default application for its file type.
 */
export const openAppSettingsFile = (): Promise<void> =>
    invokeUnit("open_app_settings_file");

/**
 * Stores app settings, which must be a JSON object serialized as a string.
 */
export const setAppSettings = (settings: string): Promise<void> =>
    invokeUnit("set_app_settings", {settings});

export const pickKnowledgeBaseFile = (): Promise<string | null> =>
    invokeValidated("pick_knowledge_base_file", z.string().nullable());

export const pickPathForNewKnowledgeBaseFile = (): Promise<string | null> =>
    invokeValidated("pick_new_knowledge_base_file", z.string().nullable());

/**
 * Starts the server for serving a knowledge base at that path.
 *
 * @returns The port of the server on localhost.
 */
export const servePath = (path: string): Promise<number> =>
    invokeValidated("serve_knowledge_base", portSchema, {path});

/**
 * Returns whether the server is running.
 */
export const serverIsRunningOnPort = (): Promise<number | null> =>
    invokeValidated("server_is_running_on_port", portSchema.nullable());

/**
 * Stops the server.
 */
export const stopServer = (): Promise<void> =>
    invokeUnit("stop_serving_knowledge_base");

export const osUserFullName = (): Promise<string> =>
    invokeValidated("os_user_full_name", z.string());

/**
 * Moves a blob file of a local knowledge base to the desktop trash.
 */
export const moveBlobToTrash = (
    knowledgePath: string,
    blobId: string,
): Promise<void> => invokeUnit("move_blob_to_trash", {knowledgePath, blobId});

/**
 * Moves a blob file of a local knowledge base to a destination chosen in a
 * dialog. Returns the destination path, or `null` when cancelled.
 */
export const moveBlobOutOfStorage = (
    knowledgePath: string,
    blobId: string,
): Promise<string | null> =>
    invokeValidated("move_blob_out_of_storage", z.string().nullable(), {
        knowledgePath,
        blobId,
    });

/**
 * Downloads a blob over HTTP to a destination chosen in a dialog. Returns the
 * destination path, or `null` when cancelled.
 *
 * Use {@link downloadLocalBlob} for a blob of a local knowledge base.
 */
export const downloadBlob = (
    blobUrl: string,
    blobId: string,
): Promise<string | null> =>
    invokeValidated("download_blob", z.string().nullable(), {blobUrl, blobId});

/**
 * Copies a blob of a local knowledge base directly from its blob store to a
 * destination chosen in a dialog. Returns the destination path, or `null` when
 * cancelled.
 */
export const downloadLocalBlob = (
    knowledgePath: string,
    blobId: string,
): Promise<string | null> =>
    invokeValidated("download_local_blob", z.string().nullable(), {
        knowledgePath,
        blobId,
    });

/**
 * Picks local files, uploads them to the active server over HTTP and removes
 * the originals. Returns the number of moved files.
 *
 * Use {@link moveFilesIntoLocalBlobStorage} for a local knowledge base.
 */
export const moveFilesIntoBlobStorage = (serverUrl: string): Promise<number> =>
    invokeValidated("move_files_into_blob_storage", fileCountSchema, {
        serverUrl,
    });

/**
 * Picks local files and moves them directly into the blob store of a local
 * knowledge base. Returns the number of moved files.
 */
export const moveFilesIntoLocalBlobStorage = (
    knowledgePath: string,
): Promise<number> =>
    invokeValidated("move_files_into_local_blob_storage", fileCountSchema, {
        knowledgePath,
    });

/**
 * Picks local files, uploads them to the active server over HTTP and keeps the
 * originals in place. Returns the number of uploaded files.
 *
 * Use {@link uploadFilesIntoLocalBlobStorage} for a local knowledge base.
 */
export const uploadFilesIntoBlobStorage = (
    serverUrl: string,
): Promise<number> =>
    invokeValidated("upload_files_into_blob_storage", fileCountSchema, {
        serverUrl,
    });

/**
 * Picks local files and copies them directly into the blob store of a local
 * knowledge base. Returns the number of uploaded files.
 */
export const uploadFilesIntoLocalBlobStorage = (
    knowledgePath: string,
): Promise<number> =>
    invokeValidated("upload_files_into_local_blob_storage", fileCountSchema, {
        knowledgePath,
    });
