import z from "zod";

import {
    LocalConnection,
    RemoteConnection,
    type Connection,
} from "@/state/app/connection";
import type {InitialAppStates} from "@/state/app/initialStates";
import {
    optionalFixedPageFromStoredId,
    optionalFixedPageStoredId,
    type FixedPageType,
} from "@/state/app/pageCatalog";
import {defaultPreferences, Preferences} from "@/state/app/preferencesState";
import {createEvaluateTabPage} from "@/state/app/tabPage";
import {type OpenTabPage, Workspace} from "@/state/app/workspaceState";
import {TabPageKind} from "@/state/common";
import {isRecord} from "@/util";

import {
    objectToStoredObject,
    storedObjectSchema,
    storedObjectToObject,
} from "./object";
import * as v1 from "./v1";

const storedConnectionSchema = z.discriminatedUnion("type", [
    z.object({
        type: z.literal("local"),
        id: z.string().min(1),
        filePath: z.string(),
        name: z.string(),
    }),
    z.object({
        type: z.literal("remote"),
        id: z.string().min(1),
        url: z.string(),
        name: z.string(),
    }),
]);

const storedEvaluateTabPageSchema = z.object({
    kind: z.literal("evaluate"),
    object: storedObjectSchema,
});

const storedTabPageSchema = z.discriminatedUnion("kind", [
    storedEvaluateTabPageSchema,
]);

type StoredTabPage = z.infer<typeof storedTabPageSchema>;

const storedTabPageEntrySchema = z.object({
    id: z.string().min(1),

    /**
     * `ConnectionId` of the knowledge base the tab page belongs to.
     */
    connection: z.string().min(1),

    document: storedTabPageSchema,
});

const storedTabPagesSchema = z.object({open: z.array(z.unknown())});

const storedTabPagesReaderSchema = z.object({open: z.array(z.unknown())});

export const storedAppStateSchema = v1.storedAppStateSchema
    .omit({connections: true, lastUsedConnectionIndex: true})
    .extend({
        /**
         * Validated individually so one malformed connection does not discard
         * the whole stored state.
         */
        connections: z.array(z.unknown()).optional(),

        /**
         * Validated separately so an invalid remembered id does not discard the
         * connections or tab pages.
         */
        lastUsedConnectionId: z.unknown().optional(),

        documents: storedTabPagesSchema.optional(),

        /**
         * Stable ids of enabled optional views. Missing or unknown ids are
         * ignored individually; the field is additive, so old files restore
         * with every optional view hidden.
         */
        enabledOptionalViews: z.array(z.string()).optional(),
    });

export type StoredAppState = z.infer<typeof storedAppStateSchema>;

/**
 * The runtime states that are written to disk.
 *
 * Results, iterators, the undo stack, the result selection and the current page
 * stay runtime-only.
 */
export type PersistedAppStates = v1.PersistedAppStates;

const connectionToStored = (
    connection: Connection,
): z.infer<typeof storedConnectionSchema> =>
    connection instanceof LocalConnection
        ? {
              type: "local",
              id: connection.id,
              filePath: connection.filePath,
              name: connection.name,
          }
        : {
              type: "remote",
              id: connection.id,
              url: connection.url,
              name: connection.name,
          };

const connectionFromStored = (
    stored: z.infer<typeof storedConnectionSchema>,
): Connection =>
    stored.type === "local"
        ? new LocalConnection(stored.id, stored.name, stored.filePath)
        : new RemoteConnection(stored.id, stored.name, stored.url);

const storedTabPageFromPage = (page: OpenTabPage): StoredTabPage => {
    switch (page.kind) {
        case TabPageKind.Evaluate:
            return {
                kind: "evaluate",
                object: objectToStoredObject(page.runtime.currentObject()),
            };
    }
};

const openTabPageFromStored = (
    id: string,
    connectionId: string,
    stored: StoredTabPage,
): OpenTabPage => {
    switch (stored.kind) {
        case "evaluate":
            return createEvaluateTabPage(
                connectionId,
                storedObjectToObject(stored.object),
                id,
            );
    }
};

const storedTabPagesOf = (stored: unknown): unknown =>
    isRecord(stored) ? stored.documents : undefined;

const restoreTabPages = (stored: unknown): readonly OpenTabPage[] => {
    const parsed = storedTabPagesReaderSchema.safeParse(stored);
    if (!parsed.success) return [];

    const open: OpenTabPage[] = [];

    for (const entry of parsed.data.open) {
        const entryResult = storedTabPageEntrySchema.safeParse(entry);
        if (!entryResult.success) continue;

        const {id, connection, document} = entryResult.data;
        open.push(openTabPageFromStored(id, connection, document));
    }

    return open;
};

/**
 * Converts the current app states into their stored representation.
 */
export const serializeAppState = (
    states: PersistedAppStates,
): StoredAppState => {
    const {languageSetting, themeSetting, clipboard} =
        v1.serializeAppState(states);
    const lastUsedConnectionId = states.workspace.lastUsedConnectionId;

    return {
        ...(languageSetting === undefined ? {} : {languageSetting}),
        ...(themeSetting === undefined ? {} : {themeSetting}),
        clipboard,
        enabledOptionalViews: [
            ...states.preferences.enabledOptionalViews,
        ].flatMap(page => {
            const id = optionalFixedPageStoredId(page);

            return id === undefined ? [] : [id];
        }),
        connections: states.workspace.connections.map(connectionToStored),
        ...(lastUsedConnectionId === undefined ? {} : {lastUsedConnectionId}),
        documents: {
            open: states.workspace.openTabPages.map(page => ({
                id: page.id,
                connection: page.connectionId,
                document: storedTabPageFromPage(page),
            })),
        },
    };
};

/**
 * Converts stored app state into the initial app states.
 *
 * The base preferences and clipboard come from v1. The workspace is restored
 * from the id-bearing connection and tab page sections. This never throws.
 */
export const deserializeAppState = (stored: unknown): InitialAppStates => {
    const base = v1.deserializeAppState(stored);
    const parsed = storedAppStateSchema.safeParse(stored);

    if (!parsed.success) return base;

    const connections: Connection[] = [];

    for (const storedConnection of parsed.data.connections ?? []) {
        const connectionResult =
            storedConnectionSchema.safeParse(storedConnection);
        if (!connectionResult.success) continue;

        connections.push(connectionFromStored(connectionResult.data));
    }

    const lastUsedConnectionId =
        typeof parsed.data.lastUsedConnectionId === "string"
            ? parsed.data.lastUsedConnectionId
            : undefined;

    const basePreferences = base.preferences ?? defaultPreferences();
    const enabledOptionalViews = new Set<FixedPageType>();

    for (const id of parsed.data.enabledOptionalViews ?? []) {
        const page = optionalFixedPageFromStoredId(id);
        if (page !== undefined) enabledOptionalViews.add(page);
    }

    return {
        ...base,
        preferences: new Preferences(
            basePreferences.languageSetting,
            basePreferences.themeSetting,
            enabledOptionalViews,
        ),
        workspace: Workspace.restore(
            connections,
            lastUsedConnectionId,
            restoreTabPages(storedTabPagesOf(stored)),
        ),
    };
};
