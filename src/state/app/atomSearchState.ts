import {createContext, createMemo, useContext} from "solid-js";

import type {ConnectionState} from "./connectionState";
import {activeConnectionKey, useConnectionState} from "./connectionState";
import type {StoreStateHandle} from "./stateHandle";

/**
 * A search entry has an empty connection key or a non-string text.
 */
export const InvalidSearchEntry = Symbol();

/**
 * The atom search field of the things tab, one text per knowledge base.
 *
 * The text belongs to one connection key. Instead of resetting a single value
 * when the connection changes, {@link atomSearchTextFor} derives the visible
 * text from the active connection: a connection without an entry reads as `""`.
 * Switching back to a connection restores what was typed there, without any
 * callback mirroring.
 *
 * Invariant: every key is a non-empty connection key and every value is a
 * string. Empty texts are removed instead of stored.
 */
export class AtomSearch {
    public static empty(): AtomSearch {
        return new AtomSearch(Object.freeze({}));
    }

    public static create(
        texts: Readonly<Record<string, string>>,
    ): AtomSearch | typeof InvalidSearchEntry {
        const copy: Record<string, string> = {};

        for (const [key, text] of Object.entries(texts)) {
            if (key.length === 0 || typeof text !== "string") {
                return InvalidSearchEntry;
            }
            if (text.length === 0) continue;

            copy[key] = text;
        }

        return new AtomSearch(Object.freeze(copy));
    }

    private constructor(
        public readonly texts: Readonly<Record<string, string>>,
    ) {}

    public textFor(connectionKey: string | undefined): string {
        return connectionKey === undefined
            ? ""
            : (this.texts[connectionKey] ?? "");
    }

    public withText(connectionKey: string, text: string): AtomSearch {
        if (connectionKey.length === 0) return this;
        if (this.texts[connectionKey] === text) return this;

        if (text.length === 0) return this.withoutConnection(connectionKey);

        return new AtomSearch(
            Object.freeze({...this.texts, [connectionKey]: text}),
        );
    }

    public withoutConnection(connectionKey: string): AtomSearch {
        if (this.texts[connectionKey] === undefined) return this;

        const texts = {...this.texts};
        delete texts[connectionKey];

        return new AtomSearch(Object.freeze(texts));
    }
}

/**
 * The visible search text of the active connection.
 */
export const atomSearchTextFor = (
    search: AtomSearch,
    connections: ConnectionState,
): string => search.textFor(activeConnectionKey(connections));

export const AtomSearchStateContext =
    createContext<StoreStateHandle<AtomSearch>>();

export const useAtomSearchState = () => useContext(AtomSearchStateContext);

/**
 * The search text of the active connection. Components call this inside their
 * owner; the memo tracks both the search state and the connection state.
 */
export const useAtomSearchText = () => {
    const [search] = useAtomSearchState();
    const [connections] = useConnectionState();

    return createMemo(() => atomSearchTextFor(search(), connections()));
};
