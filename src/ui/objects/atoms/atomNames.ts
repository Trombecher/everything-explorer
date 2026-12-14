import type {Accessor} from "solid-js";
import {createContext, createStore, untrack, useContext} from "solid-js";

import type {ConnectionClient} from "@/connect";
import {Atom} from "@/model/atoms";
import type {ConnectionId} from "@/state/app/connection";

import {
    defaultObjectViewLayoutOptions,
    type LayoutOptions,
} from "../layout/options";
import {
    createNameValuesCache,
    type NameValues,
    type NameValuesRequest,
} from "./nameValues";

type AtomNameEntry = {
    /**
     * The id of the connection the name was resolved with.
     *
     * This is a primitive, so storing it in the reactive store cannot be
     * proxied. The client itself must not be stored: a store wraps nested
     * objects in proxies, and reading a stored client back would not be
     * identity-equal to the client held by the workspace.
     */
    connectionId: ConnectionId;
    name: string;
};

export type AtomNames = {
    /**
     * The layout options of all object views. Stable for the app lifetime, so
     * the row width cache is shared by all views.
     */
    readonly layoutOptions: LayoutOptions;

    /**
     * The display name of the atom for the active connection, if it is known.
     */
    name(value: bigint): string | undefined;

    /**
     * Remembers the display name of the atom for the given connection.
     *
     * The connection id is passed in (instead of read here) so that callers can
     * read it in a tracking scope and the write does not depend on an untracked
     * read in an effect callback.
     *
     * Pass `undefined` to forget the name, e.g. when the name property of the
     * atom was removed.
     */
    setName(
        connectionId: ConnectionId,
        value: bigint,
        name: string | undefined,
    ): void;

    /**
     * Returns the values of the `name` construction of the atom for the given
     * connection.
     *
     * Requests and resolved values are shared per connection and atom, so
     * multiple views of the same atom issue one request and reuse its result. A
     * request that is still in flight is represented by the shared promise; a
     * resolved request by the shared array, or by a `RequestFailure` value when
     * the request failed. Failures are not cached, so a later view can retry.
     */
    nameValues(
        client: ConnectionClient,
        atom: Atom,
    ): NameValues | NameValuesRequest;

    /**
     * Replaces the cached name values of the atom with locally edited values.
     *
     * Used by the properties editor so name displays update immediately after
     * an edit without waiting for (or refetching from) the server. Pending
     * requests are superseded so a late response cannot restore the old name.
     */
    setNameValues(
        client: ConnectionClient,
        atom: Atom,
        values: NameValues,
    ): void;
};

/**
 * The atom display names that layout measurement uses.
 *
 * Atom names belong to a specific knowledge base. Every entry remembers the
 * connection id it was resolved with and is ignored for another connection id,
 * so a connection change cannot leak names between knowledge bases. Old entries
 * are simply never read again; there is no reset to keep in sync.
 *
 * Names are stored per atom. Resolving one name therefore only invalidates the
 * layout computations that actually read that atom.
 */
export const createAtomNames = (
    connectionId: Accessor<ConnectionId | undefined>,
): AtomNames => {
    const [entries, setEntries] = createStore<
        Record<string, AtomNameEntry | undefined>
    >({});

    const name = (value: bigint): string | undefined => {
        const activeConnectionId = connectionId();
        if (activeConnectionId === undefined) return undefined;

        const entry = entries[String(value)];

        return entry !== undefined && entry.connectionId === activeConnectionId
            ? entry.name
            : undefined;
    };

    const setName = (
        activeConnectionId: ConnectionId,
        value: bigint,
        atomName: string | undefined,
    ) => {
        const atomKey = String(value);

        // Untracked: `setName` is called from a computation that also reads
        // this name, and the cache must not feed back into that computation.
        const unchanged = untrack(() => {
            const current = entries[atomKey];

            if (current === undefined) return atomName === undefined;

            return (
                current.connectionId === activeConnectionId
                && current.name === atomName
            );
        });

        if (unchanged) return;

        setEntries(draft => {
            if (atomName === undefined) {
                delete draft[atomKey];
                return;
            }

            const entry = draft[atomKey];

            // Write the leaves instead of replacing the entry: a fresh object
            // would make every reader of the entry re-run for values that did
            // not change.
            if (entry === undefined) {
                draft[atomKey] = {
                    connectionId: activeConnectionId,
                    name: atomName,
                };
            } else {
                entry.connectionId = activeConnectionId;
                entry.name = atomName;
            }
        });
    };

    const nameValuesCache = createNameValuesCache();

    return {
        layoutOptions: {
            objectView: defaultObjectViewLayoutOptions,
            atomName: name,
        },
        name,
        nameValues: nameValuesCache.nameValues,
        setName,
        setNameValues: nameValuesCache.setNameValues,
    };
};

/**
 * Default-less context. Reading it without a provider throws
 * `ContextNotFoundError`, so no manual presence check is needed.
 */
export const AtomNamesContext = createContext<AtomNames>();

export const useAtomNames = (): AtomNames => useContext(AtomNamesContext);

/**
 * The layout options shared by all object views.
 */
export const useLayoutOptions = (): LayoutOptions =>
    useAtomNames().layoutOptions;
