import {createEffect, untrack} from "solid-js";

import {ObjectType, type EverythingObject} from "@/model";
import {nodeToObject, NodeType} from "@/model/nodes";
import {
    activeConnectionKey,
    connectionKey,
    type DocumentId,
    useConnectionState,
    useDocumentsState,
    useNavigationState,
} from "@/state/app";
import {DocumentKind, View} from "@/state/common";

import {useDocumentRuntimes} from "./documentRuntimes";

/**
 * An initial expression that makes it obvious what evaluating does: `1 + 1`.
 */
export const defaultEvaluateObject = (): EverythingObject =>
    nodeToObject({
        type: NodeType.Plus,
        first: nodeToObject({
            type: NodeType.Literal,
            object: {type: ObjectType.Integer, value: 1n},
            rest: [],
        }),
        second: nodeToObject({
            type: NodeType.Literal,
            object: {type: ObjectType.Integer, value: 1n},
            rest: [],
        }),
        rest: [],
    });

/**
 * Opens and activates a new evaluate document for the active connection.
 *
 * Does nothing while disconnected.
 */
export const useOpenEvaluateDocument = () => {
    const [, setDocuments] = useDocumentsState();
    const [connections] = useConnectionState();

    return () => {
        const key = activeConnectionKey(connections());
        if (key === undefined) return;

        setDocuments(current =>
            current.withOpenedDocument(key, {
                kind: DocumentKind.Evaluate,
                object: defaultEvaluateObject(),
            }),
        );
    };
};

/**
 * Closes a document and disposes its runtime.
 *
 * Closing the active document activates its right neighbour, otherwise its left
 * one. Closing the last document of the connection shows `Home`.
 */
export const useCloseDocument = () => {
    const [documents, setDocuments] = useDocumentsState();
    const [connections] = useConnectionState();
    const [, setNavigation] = useNavigationState();
    const runtimes = useDocumentRuntimes();

    return (id: DocumentId) => {
        const document = documents().documentById(id);

        if (document === undefined) {
            runtimes.dispose(id);
            return;
        }

        const documentIds = documents().documentIdsFor(document.connectionKey);
        const closedIndex = documentIds.indexOf(id);
        const wasActive =
            documents().activeDocumentFor(document.connectionKey)?.id === id;

        const neighbour =
            wasActive && documentIds.length > 1
                ? (documentIds[closedIndex + 1] ?? documentIds[closedIndex - 1])
                : undefined;

        setDocuments(current => {
            const closed = current.withClosedDocument(id);

            return neighbour === undefined
                ? closed
                : closed.withActiveDocument(document.connectionKey, neighbour);
        });

        runtimes.dispose(id);

        if (documentIds.length !== 1) return;

        const activeKey = activeConnectionKey(connections());
        if (activeKey !== document.connectionKey) return;

        setNavigation(current => current.withRequestedView(View.Home));
    };
};

/**
 * Moves a document of the active connection to a target index.
 *
 * The index refers to the connection's derived document list, so the reorder
 * never touches the documents of another connection. Does nothing while
 * disconnected or for a document of another connection.
 */
export const useReorderDocument = () => {
    const [, setDocuments] = useDocumentsState();
    const [connections] = useConnectionState();

    return (id: DocumentId, targetIndex: number) => {
        const key = activeConnectionKey(connections());
        if (key === undefined) return;

        setDocuments(current => {
            if (current.documentById(id)?.connectionKey !== key) return current;

            return current.withReorderedDocument(id, targetIndex);
        });
    };
};

/**
 * Closes every other document of the document's connection, disposes their
 * runtimes and keeps the document active.
 *
 * Documents of other connections are never touched.
 */
export const useCloseOtherDocuments = () => {
    const [documents, setDocuments] = useDocumentsState();
    const runtimes = useDocumentRuntimes();

    return (id: DocumentId) => {
        const document = documents().documentById(id);
        if (document === undefined) return;

        const otherIds = documents()
            .documentIdsFor(document.connectionKey)
            .filter(otherId => otherId !== id);

        for (const otherId of otherIds) runtimes.dispose(otherId);

        setDocuments(current => {
            const closed = otherIds.reduce(
                (state, otherId) => state.withClosedDocument(otherId),
                current,
            );

            return closed.withActiveDocument(document.connectionKey, id);
        });
    };
};

/**
 * Closes every document of the active connection, disposes their runtimes,
 * clears the active document and shows `Home`.
 *
 * Documents of other connections are never touched.
 */
export const useCloseAllDocuments = () => {
    const [documents, setDocuments] = useDocumentsState();
    const [connections] = useConnectionState();
    const [, setNavigation] = useNavigationState();
    const runtimes = useDocumentRuntimes();

    return () => {
        const key = activeConnectionKey(connections());
        if (key === undefined) return;

        const ids = documents().documentIdsFor(key);
        for (const id of ids) runtimes.dispose(id);

        setDocuments(current => {
            const closed = ids.reduce(
                (state, id) => state.withClosedDocument(id),
                current,
            );

            return closed.withActiveDocument(key, undefined);
        });

        setNavigation(current => current.withRequestedView(View.Home));
    };
};

/**
 * Makes the document active for the active connection.
 */
export const useActivateDocument = () => {
    const [, setDocuments] = useDocumentsState();
    const [connections] = useConnectionState();

    return (id: DocumentId) => {
        const key = activeConnectionKey(connections());
        if (key === undefined) return;

        setDocuments(current => current.withActiveDocument(key, id));
    };
};

/**
 * Shows a view and clears the active document of the active connection.
 */
export const useShowView = () => {
    const [, setDocuments] = useDocumentsState();
    const [connections] = useConnectionState();
    const [, setNavigation] = useNavigationState();

    return (view: View) => {
        const key = activeConnectionKey(connections());

        if (key !== undefined) {
            setDocuments(current => current.withActiveDocument(key, undefined));
        }

        setNavigation(current => current.withRequestedView(view));
    };
};

/**
 * Forgets the remembered active document of the connection that was just
 * disconnected from.
 *
 * A reconnect must return to the document list with no active document, while
 * switching directly between connections keeps each connection's remembered
 * document. The difference is derived from the client identity: a transition
 * from a defined client to `undefined` is a disconnect, while a transition
 * between two defined clients is a switch. The initial client is read untracked
 * so the first effect run never clears anything.
 */
export const useForgetActiveDocumentOnDisconnect = () => {
    const [connections] = useConnectionState();
    const [, setDocuments] = useDocumentsState();

    let previousClient = untrack(() => connections().connectionClient);

    createEffect(
        () => {
            const state = connections();

            return {
                client: state.connectionClient,
                lastUsedConnection: state.lastUsedConnection(),
            };
        },
        ({client, lastUsedConnection}) => {
            const wasConnected = previousClient !== undefined;
            previousClient = client;

            if (!wasConnected || client !== undefined) return;
            if (lastUsedConnection === undefined) return;

            const key = connectionKey(lastUsedConnection);

            setDocuments(current => current.withActiveDocument(key, undefined));
        },
    );
};
