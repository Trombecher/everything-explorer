import z from "zod";

import {Language} from "@/i18n";
import {Clipboard, type ClipboardSlot} from "@/state/app/clipboardState";
import {
    LocalConnection,
    RemoteConnection,
    type Connection,
} from "@/state/app/connection";
import type {InitialAppStates} from "@/state/app/initialStates";
import {Preferences, type LanguageSetting} from "@/state/app/preferencesState";
import {Workspace} from "@/state/app/workspaceState";
import {System} from "@/state/common";
import {Theme, type ThemeSetting} from "@/state/theme";

import {
    objectToStoredObject,
    storedObjectSchema,
    storedObjectToObject,
} from "./object";

const storedLanguageSettingSchema = z.enum(["en-US", "de"]);

const storedThemeSettingSchema = z.enum(["dark", "light"]);

const nonNegativeIntegerSchema = z
    .number()
    .refine(n => Number.isSafeInteger(n) && n >= 0);

const storedConnectionSchema = z.discriminatedUnion("type", [
    z.object({
        type: z.literal("local"),
        filePath: z.string(),
        name: z.string(),
    }),
    z.object({type: z.literal("remote"), url: z.string(), name: z.string()}),
]);

const storedClipboardSlotSchema = z.object({
    name: z.string().min(1),
    object: storedObjectSchema,
});

export const storedAppStateSchema = z.object({
    /**
     * Default: system.
     */
    languageSetting: storedLanguageSettingSchema.optional(),

    /**
     * Default: system.
     */
    themeSetting: storedThemeSettingSchema.optional(),

    /**
     * Default: empty array.
     */
    connections: z.array(storedConnectionSchema).optional(),

    /**
     * Default: none
     */
    lastUsedConnectionIndex: nonNegativeIntegerSchema.optional(),

    /**
     * Default: empty array.
     *
     * Slots are validated individually so that one invalid slot does not reset
     * the whole stored app state.
     */
    clipboard: z.unknown().optional(),
});

export type StoredAppState = z.infer<typeof storedAppStateSchema>;

export type StoredConnection = z.infer<typeof storedConnectionSchema>;

/**
 * The runtime states that are written to disk.
 *
 * Runtime-only state (the active client, search text, validation, panel sizes,
 * browser language) is not part of this snapshot.
 */
export type PersistedAppStates = {
    readonly workspace: Workspace;
    readonly preferences: Preferences;
    readonly clipboard: Clipboard;
};

const languageSettingFromStored = (
    stored: StoredAppState["languageSetting"],
): LanguageSetting => {
    switch (stored) {
        case "en-US":
            return Language.English;
        case "de":
            return Language.German;
        case undefined:
            return System;
    }
};

const languageSettingToStored = (
    internal: LanguageSetting,
): StoredAppState["languageSetting"] => {
    switch (internal) {
        case System:
            return undefined;
        case Language.English:
            return "en-US";
        case Language.German:
            return "de";
    }
};

const themeSettingFromStored = (
    stored: StoredAppState["themeSetting"],
): ThemeSetting => {
    switch (stored) {
        case "dark":
            return Theme.Dark;
        case "light":
            return Theme.Light;
        case undefined:
            return System;
    }
};

const themeSettingToStored = (
    internal: ThemeSetting,
): StoredAppState["themeSetting"] => {
    switch (internal) {
        case System:
            return undefined;
        case Theme.Dark:
            return "dark";
        case Theme.Light:
            return "light";
    }
};

const connectionFromStored = (stored: StoredConnection): Connection =>
    stored.type === "local"
        ? LocalConnection.create(stored.name, stored.filePath)
        : RemoteConnection.create(stored.name, stored.url);

const connectionToStored = (connection: Connection): StoredConnection =>
    connection instanceof LocalConnection
        ? {type: "local", filePath: connection.filePath, name: connection.name}
        : {type: "remote", url: connection.url, name: connection.name};

/**
 * Converts the current app states into their stored representation.
 */
export const serializeAppState = (
    states: PersistedAppStates,
): StoredAppState => {
    const languageSetting = languageSettingToStored(
        states.preferences.languageSetting,
    );
    const themeSetting = themeSettingToStored(states.preferences.themeSetting);
    const lastUsedConnectionId = states.workspace.lastUsedConnectionId;

    return {
        ...(languageSetting === undefined ? {} : {languageSetting}),
        ...(themeSetting === undefined ? {} : {themeSetting}),
        connections: states.workspace.connections.map(connectionToStored),
        lastUsedConnectionIndex:
            lastUsedConnectionId === undefined
                ? undefined
                : states.workspace.indexOfConnectionId(lastUsedConnectionId),
        clipboard: states.clipboard.slots.map(slot => ({
            name: slot.name,
            object: objectToStoredObject(slot.object),
        })),
    };
};

/**
 * Converts stored app state into the initial app states.
 *
 * Falls back to an empty workspace if the stored value is invalid. The provider
 * fills in the default preferences, clipboard, layout, and other runtime-only
 * modules.
 */
export const deserializeAppState = (stored: unknown): InitialAppStates => {
    const result = storedAppStateSchema.safeParse(stored);

    if (!result.success) return {workspace: Workspace.empty()};

    const {
        languageSetting,
        themeSetting,
        connections,
        lastUsedConnectionIndex,
        clipboard,
    } = result.data;

    const clipboardSlots: ClipboardSlot[] = [];
    const storedClipboardSlots = Array.isArray(clipboard) ? clipboard : [];

    for (const storedSlot of storedClipboardSlots) {
        const slotResult = storedClipboardSlotSchema.safeParse(storedSlot);
        if (!slotResult.success) continue;

        const name = slotResult.data.name.trim();
        if (name.length === 0) continue;

        clipboardSlots.push({
            name,
            object: storedObjectToObject(slotResult.data.object),
        });
    }

    const restoredConnections = (connections ?? []).map(connectionFromStored);
    const rememberedConnection =
        lastUsedConnectionIndex === undefined
            ? undefined
            : restoredConnections[lastUsedConnectionIndex];

    return {
        workspace: Workspace.restore(
            restoredConnections,
            rememberedConnection?.id,
            [],
        ),
        preferences: new Preferences(
            languageSettingFromStored(languageSetting),
            themeSettingFromStored(themeSetting),
        ),
        clipboard: Clipboard.restore(clipboardSlots),
    };
};
