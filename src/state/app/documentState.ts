import {createContext, createMemo, useContext} from "solid-js";

import {objectsEqual, type EverythingObject} from "@/model";
import {DocumentKind} from "@/state/common";
import {assertNever} from "@/util";

import {activeConnectionKey, useConnectionState} from "./connectionState";
import type {StoreStateHandle} from "./stateHandle";

/**
 * The identity of a document.
 *
 * Ids are positive safe integers, unique within the app, and never reused. A
 * document id is not a connection index: it survives removal of other
 * connections.
 */
export type DocumentId = number;

export type EvaluatePayload = {
    readonly kind: typeof DocumentKind.Evaluate;
    readonly object: EverythingObject;
};

/**
 * The payload of a document.
 *
 * This is a discriminated union: a new document kind adds a member instead of
 * adding an optional field to an existing one.
 */
export type DocumentPayload = EvaluatePayload;

/**
 * The id is not a positive safe integer.
 */
export const InvalidDocumentId = Symbol();

/**
 * The connection key is empty.
 */
export const EmptyConnectionKey = Symbol();

/**
 * One open document.
 *
 * Instances are immutable. Every change returns a new instance, so a
 * `Documents` value can never contain a document that was edited in place.
 */
export class Document {
    /**
     * Creates a document if-and-only-if its id and connection key are valid.
     *
     * Every positive safe integer is a valid id here. The stricter cap that
     * leaves room for a restored `nextId` is a persistence concern and lives in
     * {@link Documents.restore}.
     */
    public static create(
        id: DocumentId,
        connectionKey: string,
        payload: DocumentPayload,
    ): Document | typeof InvalidDocumentId | typeof EmptyConnectionKey {
        if (!isPositiveSafeInteger(id)) return InvalidDocumentId;
        if (!hasConnectionKey(connectionKey)) return EmptyConnectionKey;

        return new Document(id, connectionKey, payload);
    }

    private constructor(
        public readonly id: DocumentId,
        /**
         * `connectionKey` of the knowledge base the document belongs to.
         */
        public readonly connectionKey: string,
        public readonly payload: DocumentPayload,
    ) {}

    public withPayload(payload: DocumentPayload): Document {
        switch (this.payload.kind) {
            case DocumentKind.Evaluate:
                if (
                    payload.kind === DocumentKind.Evaluate
                    && objectsEqual(this.payload.object, payload.object)
                ) {
                    return this;
                }

                return new Document(this.id, this.connectionKey, payload);
            default:
                return assertNever(this.payload.kind);
        }
    }
}

/**
 * Restored ids must leave room for a safe `nextId`, so the largest safe integer
 * itself is not a restorable document id.
 */
const maximumRestorableDocumentId = Number.MAX_SAFE_INTEGER - 1;

const isDocumentId = (value: number): boolean =>
    Number.isSafeInteger(value)
    && value > 0
    && value <= maximumRestorableDocumentId;

const isPositiveSafeInteger = (value: number): boolean =>
    Number.isSafeInteger(value) && value > 0;

const hasConnectionKey = (key: string): boolean =>
    typeof key === "string" && key.length > 0;

/**
 * The open documents of every connection and the remembered active document per
 * connection.
 *
 * Invariants:
 *
 * - Ids are positive safe integers and unique;
 * - `connectionKey` is non-empty;
 * - `nextId` is greater than every open id;
 * - Every `activeByConnection` entry points at an open document of that
 *   connection.
 *
 * `activeByConnection` does not depend on a connection being active: the active
 * document is derived from the active connection key, so a disconnect could
 * hide the documents without touching the list. The disconnect operation still
 * forgets the active document explicitly, so reconnecting returns to the
 * document list with no active document.
 */
export class Documents {
    public static empty(): Documents {
        return new Documents([], {}, 1);
    }

    /**
     * Restores a state from untrusted data.
     *
     * Documents with invalid or duplicate ids, an empty connection key, an
     * unknown kind, or a connection that no longer exists are dropped. `nextId`
     * is repaired so that no id that appears in the input is handed out again,
     * and an active document is never restored.
     */
    public static restore(
        open: readonly Document[],
        nextId: DocumentId,
        liveConnectionKeys: ReadonlySet<string>,
    ): Documents {
        const documents: Document[] = [];
        const ids = new Set<DocumentId>();

        let maximumId = 0;

        for (const candidate of open) {
            if (!(candidate instanceof Document)) continue;
            if (!isDocumentId(candidate.id)) continue;

            // Count every valid id that appears in the input, even if the
            // document itself is dropped below. Reusing an id that was handed
            // out before would violate "never reuse".
            maximumId = Math.max(maximumId, candidate.id);

            if (!hasConnectionKey(candidate.connectionKey)) continue;
            if (!liveConnectionKeys.has(candidate.connectionKey)) continue;
            if (ids.has(candidate.id)) continue;

            if (candidate.payload.kind !== DocumentKind.Evaluate) continue;

            ids.add(candidate.id);
            documents.push(candidate);
        }

        // `maximumId` is at most `maximumRestorableDocumentId`, so
        // `maximumId + 1` is always safe. A safe input `nextId` that is already
        // greater is kept, including `Number.MAX_SAFE_INTEGER`.
        const restoredNextId =
            isPositiveSafeInteger(nextId) && nextId > maximumId
                ? nextId
                : maximumId + 1;

        return new Documents(documents, {}, restoredNextId);
    }

    private constructor(
        public readonly open: readonly Document[],
        /**
         * Connection key → active document; absent = none.
         */
        public readonly activeByConnection: Readonly<
            Record<string, DocumentId>
        >,
        /**
         * Id to hand out next; always greater than every open id.
         */
        public readonly nextId: DocumentId,
    ) {}

    public documentById(id: DocumentId): Document | undefined {
        return this.open.find(document => document.id === id);
    }

    public documentIdsFor(connectionKey: string): readonly DocumentId[] {
        return this.open
            .filter(document => document.connectionKey === connectionKey)
            .map(document => document.id);
    }

    public activeDocumentFor(
        connectionKey: string | undefined,
    ): Document | undefined {
        if (connectionKey === undefined) return undefined;

        const id = this.activeByConnection[connectionKey];
        if (id === undefined) return undefined;

        const document = this.documentById(id);

        return document?.connectionKey === connectionKey ? document : undefined;
    }

    /**
     * Appends and activates; allocates the id internally.
     */
    public withOpenedDocument(
        connectionKey: string,
        payload: DocumentPayload,
    ): Documents {
        if (!hasConnectionKey(connectionKey)) return this;

        const document = Document.create(this.nextId, connectionKey, payload);

        if (document === InvalidDocumentId || document === EmptyConnectionKey) {
            // Proven unreachable: the connection key was checked above, and
            // `nextId` is a positive safe integer by the `Documents` invariant
            // (`nextId` is greater than every open id, which are positive).
            throw new Error(
                "there is a bug in the code; invariant `nextId is a positive safe integer and connectionKey is non-empty` is violated",
            );
        }

        return new Documents(
            [...this.open, document],
            {...this.activeByConnection, [connectionKey]: document.id},
            this.nextId + 1,
        );
    }

    public withClosedDocument(id: DocumentId): Documents {
        const index = this.open.findIndex(document => document.id === id);
        if (index === -1) return this;

        const open = this.open.filter((_, candidate) => candidate !== index);

        const activeEntries = Object.entries(this.activeByConnection);
        const remainingActiveEntries = activeEntries.filter(
            ([, activeId]) => activeId !== id,
        );

        const activeByConnection =
            remainingActiveEntries.length === activeEntries.length
                ? this.activeByConnection
                : Object.fromEntries(remainingActiveEntries);

        return new Documents(open, activeByConnection, this.nextId);
    }

    /**
     * Moves a document within the document list of its own connection.
     *
     * `targetIndex` is the index in that connection's derived document list.
     * The document is removed from its old position before it is inserted, so
     * `0` always means "first" and `length - 1` always means "last" for that
     * connection. Documents of other connections keep both their relative order
     * and their positions in `open`; only the subsequence of the document's
     * connection is replaced.
     *
     * Unknown ids, indices outside that connection's list and moves that do not
     * change the order return `this`.
     */
    public withReorderedDocument(
        id: DocumentId,
        targetIndex: number,
    ): Documents {
        const document = this.documentById(id);
        if (document === undefined) return this;
        if (!Number.isInteger(targetIndex)) return this;

        const connectionDocuments = this.open.filter(
            candidate => candidate.connectionKey === document.connectionKey,
        );
        const sourceIndex = connectionDocuments.indexOf(document);

        if (
            sourceIndex === -1
            || targetIndex < 0
            || targetIndex >= connectionDocuments.length
            || targetIndex === sourceIndex
        ) {
            return this;
        }

        const reordered = [...connectionDocuments];
        reordered.splice(sourceIndex, 1);
        reordered.splice(targetIndex, 0, document);

        // Fill the connection's own slots with the new subsequence. Every other
        // document stays at the same index, so reordering one connection never
        // disturbs another one.
        let next = 0;
        const open = this.open.map(candidate => {
            if (candidate.connectionKey !== document.connectionKey) {
                return candidate;
            }

            const replacement = reordered[next];
            next += 1;

            return replacement ?? candidate;
        });

        return new Documents(open, this.activeByConnection, this.nextId);
    }

    /**
     * Sets or clears the active document of one connection.
     *
     * An id that is not an open document of that connection is ignored.
     */
    public withActiveDocument(
        connectionKey: string,
        id: DocumentId | undefined,
    ): Documents {
        if (!hasConnectionKey(connectionKey)) return this;

        if (id === undefined) {
            if (this.activeByConnection[connectionKey] === undefined)
                return this;

            const activeByConnection = Object.fromEntries(
                Object.entries(this.activeByConnection).filter(
                    ([key]) => key !== connectionKey,
                ),
            );

            return new Documents(this.open, activeByConnection, this.nextId);
        }

        const document = this.documentById(id);
        if (
            document === undefined
            || document.connectionKey !== connectionKey
        ) {
            return this;
        }

        if (this.activeByConnection[connectionKey] === id) return this;

        return new Documents(
            this.open,
            {...this.activeByConnection, [connectionKey]: id},
            this.nextId,
        );
    }

    public withPayload(id: DocumentId, payload: DocumentPayload): Documents {
        const index = this.open.findIndex(document => document.id === id);
        const document = this.open[index];
        if (document === undefined) return this;

        const nextDocument = document.withPayload(payload);
        if (nextDocument === document) return this;

        const open = [...this.open];
        open[index] = nextDocument;

        return new Documents(open, this.activeByConnection, this.nextId);
    }

    /**
     * Drops every document of a connection and its remembered active document.
     * `nextId` stays monotonic, so ids of the dropped documents are never
     * reused.
     */
    public withoutConnection(connectionKey: string): Documents {
        if (!hasConnectionKey(connectionKey)) return this;

        const open = this.open.filter(
            document => document.connectionKey !== connectionKey,
        );
        const removedDocuments = open.length !== this.open.length;

        const hadActive = this.activeByConnection[connectionKey] !== undefined;

        if (!removedDocuments && !hadActive) return this;

        const activeByConnection = hadActive
            ? Object.fromEntries(
                  Object.entries(this.activeByConnection).filter(
                      ([key]) => key !== connectionKey,
                  ),
              )
            : this.activeByConnection;

        return new Documents(
            removedDocuments ? open : this.open,
            activeByConnection,
            this.nextId,
        );
    }
}

/**
 * The accessor/setter pair for the documents state.
 */
export const DocumentsStateContext =
    createContext<StoreStateHandle<Documents>>();

export const useDocumentsState = () => useContext(DocumentsStateContext);

/**
 * The active document id of the active connection, or `undefined` while
 * disconnected or when a view is shown.
 */
export const useActiveDocumentId = () => {
    const [documents] = useDocumentsState();
    const [connections] = useConnectionState();

    return createMemo(() => {
        const key = activeConnectionKey(connections());

        return documents().activeDocumentFor(key)?.id;
    });
};

/**
 * The ids of the open documents of the active connection, in open order.
 */
export const useDocumentIdsOfActiveConnection = () => {
    const [documents] = useDocumentsState();
    const [connections] = useConnectionState();

    return createMemo<readonly DocumentId[]>(() => {
        const key = activeConnectionKey(connections());

        return key === undefined ? [] : documents().documentIdsFor(key);
    });
};
