import z from "zod";

import {connectionKey} from "@/state/app/connectionState";
import {
    Document,
    Documents,
    EmptyConnectionKey,
    InvalidDocumentId,
    type DocumentPayload,
} from "@/state/app/documentState";
import type {InitialAppStates} from "@/state/app/initialStates";
import {DocumentKind} from "@/state/common";

import {
    objectToStoredObject,
    storedObjectSchema,
    storedObjectToObject,
} from "./object";
import * as v1 from "./v1";

const storedEvaluateDocumentSchema = z.object({
    kind: z.literal("evaluate"),
    object: storedObjectSchema,
});

/**
 * The stored representation of one document kind.
 *
 * A new kind adds a member to the discriminated union.
 */
export const storedDocumentSchema = z.discriminatedUnion("kind", [
    storedEvaluateDocumentSchema,
]);

export type StoredDocument = z.infer<typeof storedDocumentSchema>;

const storedDocumentEntrySchema = z.object({
    id: z.number(),

    /**
     * `connectionKey` of the knowledge base the document belongs to.
     */
    connection: z.string(),

    document: storedDocumentSchema,
});

/**
 * The stored open documents and the next id to hand out.
 *
 * `open` is deliberately `unknown[]`: entries are parsed individually so that
 * one invalid entry drops that document only, not the whole document list.
 * `Documents.restore` additionally repairs ids, duplicates, unknown kinds and
 * documents of removed connections. The active document is never stored.
 * `nextId` is required here because the writer always emits it.
 */
export const storedDocumentsSchema = z.object({
    open: z.array(z.unknown()),
    nextId: z.number(),
});

/**
 * Lenient reader for the document section.
 *
 * `nextId` is intentionally `unknown` here and validated separately below:
 * `Documents.restore` repairs a missing or invalid `nextId` from the ids it
 * keeps, so a bad `nextId` must not discard otherwise valid documents. A
 * non-array `open` still falls back to an empty list.
 */
const storedDocumentsReaderSchema = z.object({
    open: z.array(z.unknown()),
    nextId: z.unknown().optional(),
});

const storedNextIdSchema = z.number();

export type StoredDocuments = z.infer<typeof storedDocumentsSchema>;

export const storedAppStateSchema = v1.storedAppStateSchema.extend({
    documents: storedDocumentsSchema.optional(),
});

export type StoredAppState = z.infer<typeof storedAppStateSchema>;

/**
 * The runtime states that are written to disk.
 *
 * This is the v1 allow-list plus the open documents. Results, iterators, the
 * undo stack, the result selection and the active document stay runtime-only.
 */
export type PersistedAppStates = v1.PersistedAppStates & {
    readonly documents: Documents;
};

const storedDocumentFromPayload = (
    payload: DocumentPayload,
): StoredDocument => {
    switch (payload.kind) {
        case DocumentKind.Evaluate:
            return {
                kind: "evaluate",
                object: objectToStoredObject(payload.object),
            };
    }
};

const payloadFromStored = (stored: StoredDocument): DocumentPayload => {
    switch (stored.kind) {
        case "evaluate":
            return {
                kind: DocumentKind.Evaluate,
                object: storedObjectToObject(stored.object),
            };
    }
};

/**
 * Reads the raw `documents` field without validating the rest of the payload.
 *
 * Keeping this separate lets the base fields be restored by v1 even when the
 * document section is missing or malformed.
 */
const storedDocumentsOf = (stored: unknown): unknown => {
    if (typeof stored !== "object" || stored === null) return undefined;

    return (stored as {documents?: unknown}).documents;
};

/**
 * Restores the document list from untrusted data.
 *
 * Entries are validated individually, so a single bad document does not discard
 * the others. A non-array `open` restores an empty document list. A missing or
 * invalid `nextId` falls back to `1`; `Documents.restore` recomputes it from
 * the highest valid id that appears in the input.
 */
const restoreDocuments = (
    stored: unknown,
    liveConnectionKeys: ReadonlySet<string>,
): Documents => {
    const parsed = storedDocumentsReaderSchema.safeParse(stored);
    if (!parsed.success) return Documents.empty();

    const open: Document[] = [];

    for (const entry of parsed.data.open) {
        const entryResult = storedDocumentEntrySchema.safeParse(entry);
        if (!entryResult.success) continue;

        const {id, connection, document} = entryResult.data;

        const candidate = Document.create(
            id,
            connection,
            payloadFromStored(document),
        );

        if (
            candidate === InvalidDocumentId
            || candidate === EmptyConnectionKey
        ) {
            continue;
        }

        open.push(candidate);
    }

    const storedNextId = storedNextIdSchema.safeParse(parsed.data.nextId);
    const nextId = storedNextId.success ? storedNextId.data : 1;

    return Documents.restore(open, nextId, liveConnectionKeys);
};

/**
 * Converts the current app states into their stored representation.
 */
export const serializeAppState = (
    states: PersistedAppStates,
): StoredAppState => ({
    ...v1.serializeAppState(states),
    documents: {
        open: states.documents.open.map(document => ({
            id: document.id,
            connection: document.connectionKey,
            document: storedDocumentFromPayload(document.payload),
        })),
        nextId: states.documents.nextId,
    },
});

/**
 * Converts stored app state into the initial app states.
 *
 * The base fields come from v1 (which ignores the v2 `documents` field). The
 * document list is restored against the restored connections; documents of
 * removed connections and invalid entries are dropped. This never throws.
 */
export const deserializeAppState = (stored: unknown): InitialAppStates => {
    const base = v1.deserializeAppState(stored);

    const liveConnectionKeys = new Set(
        base.connectionState.connections.map(connectionKey),
    );

    let documents: Documents;
    try {
        documents = restoreDocuments(
            storedDocumentsOf(stored),
            liveConnectionKeys,
        );
    } catch {
        documents = Documents.empty();
    }

    return {...base, documents};
};
