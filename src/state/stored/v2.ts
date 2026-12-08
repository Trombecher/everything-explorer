import z from "zod";

import type {InitialAppStates} from "@/state/app/initialStates";
import {
    EmptyConnectionKey,
    InvalidTabPageId,
    TabPage,
    Workspace,
    type TabPagePayload,
} from "@/state/app/workspaceState";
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
    id: z.number(),

    /**
     * `connectionKey` of the knowledge base the tab page belongs to.
     */
    connection: z.string(),

    document: storedTabPageSchema,
});

/**
 * The stored open tab pages and the next id to hand out.
 *
 * The JSON key is still `documents` so that the v2 format keeps loading. `open`
 * is deliberately `unknown[]`: entries are parsed individually so that one
 * invalid entry drops that tab page only, not the whole list.
 * `Workspace.restore` additionally repairs ids, duplicates, unknown kinds and
 * tab pages of removed connections. The current page is never stored. `nextId`
 * is required here because the writer always emits it.
 */
export const storedTabPagesSchema = z.object({
    open: z.array(z.unknown()),
    nextId: z.number(),
});

/**
 * Lenient reader for the tab page section.
 *
 * `nextId` is intentionally `unknown` here and validated separately below:
 * `Workspace.restore` repairs a missing or invalid `nextId` from the ids it
 * keeps, so a bad `nextId` must not discard otherwise valid tab pages. A
 * non-array `open` still restores an empty list.
 */
const storedTabPagesReaderSchema = z.object({
    open: z.array(z.unknown()),
    nextId: z.unknown().optional(),
});

const storedNextIdSchema = z.number();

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

const storedTabPageFromPayload = (payload: TabPagePayload): StoredTabPage => {
    switch (payload.kind) {
        case TabPageKind.Evaluate:
            return {
                kind: "evaluate",
                object: objectToStoredObject(payload.object),
            };
    }
};

const payloadFromStored = (stored: StoredTabPage): TabPagePayload => {
    switch (stored.kind) {
        case "evaluate":
            return {
                kind: TabPageKind.Evaluate,
                object: storedObjectToObject(stored.object),
            };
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

type RestoredTabPages = {
    readonly open: readonly TabPage[];
    readonly nextId: number;
};

/**
 * Restores the tab page list from untrusted data.
 *
 * Entries are validated individually, so a single bad tab page does not discard
 * the others. A non-array `open` restores an empty list. A missing or invalid
 * `nextId` falls back to `1`; `Workspace.restore` recomputes it from the
 * highest valid id that appears in the input.
 */
const restoreTabPages = (stored: unknown): RestoredTabPages => {
    const parsed = storedTabPagesReaderSchema.safeParse(stored);
    if (!parsed.success) return {open: [], nextId: 1};

    const open: TabPage[] = [];

    for (const entry of parsed.data.open) {
        const entryResult = storedTabPageEntrySchema.safeParse(entry);
        if (!entryResult.success) continue;

        const {id, connection, document} = entryResult.data;

        const candidate = TabPage.create(
            id,
            connection,
            payloadFromStored(document),
        );

        if (
            candidate === InvalidTabPageId
            || candidate === EmptyConnectionKey
        ) {
            continue;
        }

        open.push(candidate);
    }

    const storedNextId = storedNextIdSchema.safeParse(parsed.data.nextId);

    return {open, nextId: storedNextId.success ? storedNextId.data : 1};
};

/**
 * Converts the current app states into their stored representation.
 */
export const serializeAppState = (
    states: PersistedAppStates,
): StoredAppState => ({
    ...v1.serializeAppState(states),
    documents: {
        open: states.workspace.openTabPages.map(page => ({
            id: page.id,
            connection: page.connectionKey,
            document: storedTabPageFromPayload(page.payload),
        })),
        nextId: states.workspace.nextTabPageId,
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
        const tabPages = restoreTabPages(storedTabPagesOf(stored));

        return {
            ...base,
            workspace: Workspace.restore(
                base.workspace.connections,
                base.workspace.lastUsedConnectionIndex,
                tabPages.open,
                tabPages.nextId,
            ),
        };
    } catch {
        return base;
    }
};
