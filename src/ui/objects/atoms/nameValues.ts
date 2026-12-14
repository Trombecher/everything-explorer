import {createSignal} from "solid-js";

import type {ConnectionClient} from "@/connect";
import {isRequestFailure, type RequestFailure} from "@/connect/errors";
import {ObjectType, type EverythingObject} from "@/model";
import {Atom} from "@/model/atoms";

export type NameValues = readonly EverythingObject[];

/**
 * A pending name-values request.
 *
 * Requests resolve a failure value instead of rejecting, so a view can retry a
 * failed request on a later render.
 */
export type NameValuesRequest = Promise<NameValues | RequestFailure>;

export type NameValuesCache = {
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
 * Creates the request and resolved-value caches for atom names.
 *
 * The connection client is the key, so a reconnect (which creates a new client)
 * starts empty and can never read names from another knowledge base. The weak
 * maps also let names of an old connection be collected. Values stay cached for
 * the lifetime of their client; failures are removed so a later view can
 * retry.
 */
export const createNameValuesCache = (): NameValuesCache => {
    /**
     * Bumped whenever the name values of an atom change locally.
     *
     * The resolved value maps are plain maps (they are not part of the reactive
     * graph), so `nameValues` reads this signal to be invalidated by
     * `setNameValues`.
     */
    const [nameValuesRevision, setNameValuesRevision] = createSignal(0);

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

    return {nameValues, setNameValues};
};
