import type {Accessor} from "solid-js";
import {
    createContext,
    createSignal,
    createStore,
    untrack,
    useContext,
} from "solid-js";

import type {ConnectionClient} from "@/connect";
import {isRequestFailure, type RequestFailure} from "@/connect/errors";
import {ObjectType, type EverythingObject} from "@/model";
import {Atom} from "@/model/atoms";
import type {ConnectionId} from "@/state/app/connection";

import {defaultBlockLayoutOptions, type LayoutOptions} from "../layout/options";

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

type NameValues = readonly EverythingObject[];

/**
 * A pending name-values request.
 *
 * Requests resolve a failure value instead of rejecting, so a view can retry a
 * failed request on a later render.
 */
type NameValuesRequest = Promise<NameValues | RequestFailure>;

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
 * Returns the values of the `name` construction properties of the given
 * property list.
 *
 * This mirrors `ConnectionClient.constructionValuesOfObject(atom, Atom.Name)`
 * for properties that are already known locally, so edited names can be shown
 * without a server round trip.
 */
export const nameValuesOfProperties = (
    properties: readonly EverythingObject[],
): EverythingObject[] =>
    properties.flatMap(property =>
        property.type === ObjectType.Construction
        && property.constructor.type === ObjectType.Atom
        && property.constructor.value === Atom.Name.value
            ? [property.value]
            : [],
    );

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

    /**
     * Bumped whenever the name values of an atom change locally.
     *
     * The resolved value maps are plain maps (they are not part of the reactive
     * graph), so `nameValues` reads this signal to be invalidated by
     * `setNameValues`.
     */
    const [nameValuesRevision, setNameValuesRevision] = createSignal(0);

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

    /**
     * Requests and resolved name values, owned by this app-lifetime cache.
     *
     * The connection client is the key, so a reconnect (which creates a new
     * client) starts empty and can never read names from another knowledge
     * base. The weak maps also let names of an old connection be collected.
     * Values stay cached for the lifetime of their client; failures are removed
     * so a later view can retry.
     */
    const resolvedNames = new WeakMap<
        ConnectionClient,
        Map<string, NameValues>
    >();
    const pendingNames = new WeakMap<
        ConnectionClient,
        Map<string, NameValuesRequest>
    >();

    const nameValues = (
        client: ConnectionClient,
        atom: Atom,
    ): NameValues | NameValuesRequest => {
        // Track local replacements. Without this read, an update to the plain
        // maps below would not invalidate `createAtomName` readers.
        nameValuesRevision();

        const key = String(atom.value);

        const resolved = resolvedNames.get(client)?.get(key);
        if (resolved !== undefined) return resolved;

        let pendingByAtom = pendingNames.get(client);
        if (pendingByAtom === undefined) {
            pendingByAtom = new Map();
            pendingNames.set(client, pendingByAtom);
        }

        const pending = pendingByAtom.get(key);
        if (pending !== undefined) return pending;

        let request: NameValuesRequest;
        request = client
            .constructionValuesOfObject(atom, Atom.Name)
            .then(values => {
                // The request was superseded by a local edit, or replaced by
                // another request. Do not overwrite newer values, but still
                // resolve the value the caller is waiting for.
                if (pendingByAtom.get(key) !== request) return values;

                // Do not cache failures so a later view can retry. Only drop
                // the entry if it still belongs to this request.
                pendingByAtom.delete(key);

                if (isRequestFailure(values)) return values;

                let resolvedByAtom = resolvedNames.get(client);
                if (resolvedByAtom === undefined) {
                    resolvedByAtom = new Map();
                    resolvedNames.set(client, resolvedByAtom);
                }

                resolvedByAtom.set(key, values);

                return values;
            });

        pendingByAtom.set(key, request);
        return request;
    };

    const setNameValues = (
        client: ConnectionClient,
        atom: Atom,
        values: NameValues,
    ) => {
        const key = String(atom.value);

        let resolvedByAtom = resolvedNames.get(client);
        if (resolvedByAtom === undefined) {
            resolvedByAtom = new Map();
            resolvedNames.set(client, resolvedByAtom);
        }

        resolvedByAtom.set(key, values);

        // A request started before the edit must not restore the old name.
        pendingNames.get(client)?.delete(key);

        setNameValuesRevision(revision => revision + 1);
    };

    return {
        layoutOptions: {block: defaultBlockLayoutOptions, atomName: name},
        name,
        nameValues,
        setName,
        setNameValues,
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
