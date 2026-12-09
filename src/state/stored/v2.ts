import z from "zod";

import {
    LocalConnection,
    type Connection,
    type ConnectionId,
} from "@/state/app/connection";
import type {InitialAppStates} from "@/state/app/initialStates";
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

const storedEvaluateTabPageSchema = z.object({
    kind: z.literal("evaluate"),
    object: storedObjectSchema,
});

/**
 * The stored representation of one tab page kind.
 *
 * A new kind adds a member to the discriminated union.
 */
export const storedTabPageSchema = z.discriminatedUnion("kind", [
    storedEvaluateTabPageSchema,
]);

export type StoredTabPage = z.infer<typeof storedTabPageSchema>;

const storedTabPageEntrySchema = z.object({
    /**
     * Legacy connection key of the knowledge base the tab page belongs to.
     */
    connection: z.string(),

    document: storedTabPageSchema,
});

/**
 * The stored open tab pages.
 *
 * `open` is deliberately `unknown[]`: entries are parsed individually so that
 * one invalid entry drops that tab page only, not the whole list.
 * `Workspace.restore` additionally repairs empty connection keys and tab pages
 * of removed connections. The current page is never stored.
 *
 * Older v2 files also contain an `id` per entry and a top-level `nextId`. Both
 * were replaced by indices and are ignored, so those files keep loading.
 */
export const storedTabPagesSchema = z.object({open: z.array(z.unknown())});

/**
 * Lenient reader for the tab page section.
 *
 * A non-array `open` still restores an empty list.
 */
const storedTabPagesReaderSchema = z.object({open: z.array(z.unknown())});

export type StoredTabPages = z.infer<typeof storedTabPagesSchema>;

export const storedAppStateSchema = v1.storedAppStateSchema.extend({
    documents: storedTabPagesSchema.optional(),
});

export type StoredAppState = z.infer<typeof storedAppStateSchema>;

/**
 * The runtime states that are written to disk.
 *
 * This is the v1 allow-list plus the open tab pages. Results, iterators, the
 * undo stack, the result selection and the current page stay runtime-only.
 */
export type PersistedAppStates = v1.PersistedAppStates;

/**
 * The connection identity of the v1 and v2 formats. It is only used to map
 * legacy stored tab pages onto their connection during migration; new state
 * uses {@link ConnectionId}.
 */
const legacyConnectionKey = (connection: Connection): string =>
    connection instanceof LocalConnection
        ? `local:${connection.filePath}`
        : `remote:${connection.url}`;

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
    connectionId: ConnectionId,
    stored: StoredTabPage,
): OpenTabPage => {
    switch (stored.kind) {
        case "evaluate":
            return createEvaluateTabPage(
                connectionId,
                storedObjectToObject(stored.object),
            );
    }
};

/**
 * Reads the raw `documents` field without validating the rest of the payload.
 *
 * Keeping this separate lets the base fields be restored by v1 even when the
 * tab page section is missing or malformed.
 */
const storedTabPagesOf = (stored: unknown): unknown =>
    isRecord(stored) ? stored.documents : undefined;

/**
 * Restores the tab page list from untrusted data.
 *
 * Entries are validated individually, so a single bad tab page does not discard
 * the others. A non-array `open` restores an empty list.
 */
const restoreTabPages = (
    stored: unknown,
    connectionIdByLegacyKey: ReadonlyMap<string, ConnectionId>,
): readonly OpenTabPage[] => {
    const parsed = storedTabPagesReaderSchema.safeParse(stored);
    if (!parsed.success) return [];

    const open: OpenTabPage[] = [];

    for (const entry of parsed.data.open) {
        const entryResult = storedTabPageEntrySchema.safeParse(entry);
        if (!entryResult.success) continue;

        const {connection, document} = entryResult.data;
        const connectionId = connectionIdByLegacyKey.get(connection);
        if (connectionId === undefined) continue;

        open.push(openTabPageFromStored(connectionId, document));
    }

    return open;
};

/**
 * Converts the current app states into their stored representation.
 */
export const serializeAppState = (
    states: PersistedAppStates,
): StoredAppState => ({
    ...v1.serializeAppState(states),
    documents: {
        open: states.workspace.openTabPages.flatMap(page => {
            const connection = states.workspace.connectionById(
                page.connectionId,
            );
            if (connection === undefined) return [];

            return [
                {
                    connection: legacyConnectionKey(connection),
                    document: storedTabPageFromPage(page),
                },
            ];
        }),
    },
});

/**
 * Converts stored app state into the initial app states.
 *
 * The base fields come from v1 (which ignores the v2 `documents` field). The
 * tab page list is restored against the restored connections; tab pages of
 * removed connections and invalid entries are dropped. This never throws.
 */
export const deserializeAppState = (stored: unknown): InitialAppStates => {
    const base = v1.deserializeAppState(stored);

    try {
        const connectionIdByLegacyKey = new Map<string, ConnectionId>();

        for (const connection of base.workspace.connections) {
            const key = legacyConnectionKey(connection);
            if (connectionIdByLegacyKey.has(key)) continue;

            connectionIdByLegacyKey.set(key, connection.id);
        }

        return {
            ...base,
            workspace: Workspace.restore(
                base.workspace.connections,
                base.workspace.lastUsedConnectionId,
                restoreTabPages(
                    storedTabPagesOf(stored),
                    connectionIdByLegacyKey,
                ),
            ),
        };
    } catch {
        return base;
    }
};
