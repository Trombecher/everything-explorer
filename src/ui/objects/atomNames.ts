import type {Accessor} from "solid-js";
import {createContext, createStore, untrack, useContext} from "solid-js";

import type {ConnectionClient} from "@/connect";

import {defaultBlockLayoutOptions, type LayoutOptions} from "./layout/options";

type AtomNameEntry = {
    /**
     * The connection the name was resolved with.
     */
    client: ConnectionClient;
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
     * The connection is passed in (instead of read here) so that callers can
     * read it in a tracking scope and the write does not depend on an untracked
     * read in an effect callback.
     */
    setName(client: ConnectionClient, value: bigint, name: string): void;
};

/**
 * The atom display names that layout measurement uses.
 *
 * Atom names belong to a specific knowledge base. Every entry remembers the
 * connection it was resolved with and is ignored for another connection, so a
 * connection change cannot leak names between knowledge bases. Old entries are
 * simply never read again; there is no reset to keep in sync.
 *
 * Names are stored per atom. Resolving one name therefore only invalidates the
 * layout computations that actually read that atom.
 */
export const createAtomNames = (
    connectionClient: Accessor<ConnectionClient | undefined>,
): AtomNames => {
    const [entries, setEntries] = createStore<Record<string, AtomNameEntry>>(
        {},
    );

    const name = (value: bigint): string | undefined => {
        const client = connectionClient();
        const entry = entries[String(value)];

        return entry !== undefined && entry.client === client
            ? entry.name
            : undefined;
    };

    const setName = (
        client: ConnectionClient,
        value: bigint,
        atomName: string,
    ) => {
        const key = String(value);

        // Untracked: `setName` is called from a computation that also reads
        // this name, and the cache must not feed back into that computation.
        const unchanged = untrack(() => {
            const current = entries[key];

            return current?.client === client && current.name === atomName;
        });

        if (unchanged) return;

        setEntries(draft => {
            const entry = draft[key];

            // Write the leaves instead of replacing the entry: a fresh object
            // would make every reader of the entry re-run for values that did
            // not change.
            if (entry === undefined) {
                draft[key] = {client, name: atomName};
            } else {
                entry.client = client;
                entry.name = atomName;
            }
        });
    };

    return {
        layoutOptions: {block: defaultBlockLayoutOptions, atomName: name},
        name,
        setName,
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
