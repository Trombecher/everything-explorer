import type {Accessor} from "solid-js";
import {createContext, createEffect, onSettled, useContext} from "solid-js";

import type {ConnectionClient} from "@/connect";
import type {EverythingObject} from "@/model";
import type {DocumentId} from "@/state/app";

import {EvaluateRuntime} from "./evaluate/evaluateRuntime";

type RuntimeEntry = {
    readonly client: ConnectionClient;
    readonly runtime: EvaluateRuntime;
};

export type DocumentRuntimes = {
    /**
     * Returns the runtime for `id`, creating it from `initialObject` on first
     * use.
     *
     * A different client (reconnect, another connection) disposes the old
     * runtime and creates a fresh one.
     */
    runtimeFor(
        id: DocumentId,
        initialObject: EverythingObject,
        client: ConnectionClient,
    ): EvaluateRuntime;

    dispose(id: DocumentId): void;
    disposeAll(): void;
};

/**
 * Creates the registry of document runtimes.
 *
 * The registry is the single owner of document lifetimes: a pane can unmount
 * and remount without losing state, while closing a document, changing the
 * client, a page unload and app teardown release the server-side resources.
 *
 * An effect on the active client releases entries of an old client promptly.
 * The sweep compares client identity instead of disposing everything, because
 * the active pane may already have created a runtime for the new client by the
 * time the effect runs.
 */
export const createDocumentRuntimes = (
    connectionClient: Accessor<ConnectionClient | undefined>,
): DocumentRuntimes => {
    const entries = new Map<DocumentId, RuntimeEntry>();

    const disposeEntry = (entry: RuntimeEntry, keepalive = false) => {
        entry.runtime.dispose({keepalive});
    };

    const runtimeFor = (
        id: DocumentId,
        initialObject: EverythingObject,
        client: ConnectionClient,
    ): EvaluateRuntime => {
        const existing = entries.get(id);

        if (existing?.client === client) return existing.runtime;

        if (existing !== undefined) {
            entries.delete(id);
            disposeEntry(existing);
        }

        const runtime = new EvaluateRuntime(initialObject);
        entries.set(id, {client, runtime});

        return runtime;
    };

    const dispose = (id: DocumentId): void => {
        const entry = entries.get(id);
        if (entry === undefined) return;

        entries.delete(id);
        disposeEntry(entry);
    };

    const disposeAll = (): void => {
        const all = [...entries.values()];
        entries.clear();

        for (const entry of all) disposeEntry(entry, true);
    };

    createEffect(
        () => connectionClient(),
        currentClient => {
            // Do not blindly dispose everything: a pane of the new client may
            // have created its runtime before this effect ran.
            for (const [id, entry] of entries) {
                if (entry.client === currentClient) continue;

                entries.delete(id);
                disposeEntry(entry);
            }
        },
    );

    onSettled(() => {
        const handlePageHide = (event: PageTransitionEvent) => {
            // Entering the back/forward cache keeps the page and its iterators
            // alive; only a real unload needs the sweep.
            if (event.persisted) return;

            disposeAll();
        };

        window.addEventListener("pagehide", handlePageHide);

        return () => {
            window.removeEventListener("pagehide", handlePageHide);
            disposeAll();
        };
    });

    return {runtimeFor, dispose, disposeAll};
};

/**
 * Default-less context. Reading it without a provider throws
 * `ContextNotFoundError`, so no manual presence check is needed.
 */
export const DocumentRuntimesContext = createContext<DocumentRuntimes>();

export const useDocumentRuntimes = (): DocumentRuntimes =>
    useContext(DocumentRuntimesContext);
