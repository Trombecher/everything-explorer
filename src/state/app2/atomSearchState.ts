import type {Accessor} from "solid-js";
import {createMemo, createStore} from "solid-js";

import {connectionKey, type ConnectionStateStore} from "./connectionState";

/**
 * The atom search field of the things tab.
 *
 * The text belongs to one knowledge base. Instead of resetting a single value
 * when the connection changes, the visible text is derived from the active
 * connection: each connection key owns its own text, and a connection without
 * an entry reads as `""`. Switching back to a connection restores what was
 * typed there, without any callback mirroring.
 *
 * This module deliberately keys by {@link connectionKey} rather than by a
 * `ConnectionClient`: reconnecting creates a new client for the same knowledge
 * base, and the search text should survive that.
 *
 * Invariant: `text` is only non-empty while a connection is active. Writes
 * while disconnected are ignored because there is no knowledge base the text
 * could belong to.
 */
export type AtomSearchState = {
    /**
     * The search text of the active connection, or `""` while disconnected.
     */
    readonly text: Accessor<string>;

    /**
     * The key the text currently belongs to, or `undefined` while disconnected.
     */
    readonly activeConnectionKey: Accessor<string | undefined>;

    setText(text: string): void;

    /**
     * Clears the search text of the active connection.
     */
    clear(): void;
};

export const createAtomSearchState = (
    connections: ConnectionStateStore,
): AtomSearchState => {
    // A plain record rather than a `Map`: Solid stores give every key its own
    // reactive node, so typing in one connection does not invalidate readers
    // of another connection's text. (A `Map` is not wrappable by the store.)
    const [texts, setTexts] = createStore<Record<string, string>>({});

    const activeConnectionKey = createMemo(() => {
        const connection = connections.activeConnection();

        return connection === undefined ? undefined : connectionKey(connection);
    });

    const text = createMemo(() => {
        const key = activeConnectionKey();

        return key === undefined ? "" : (texts[key] ?? "");
    });

    const setText = (value: string) => {
        const key = activeConnectionKey();
        if (key === undefined) return;

        setTexts(current => {
            current[key] = value;
        });
    };

    return {text, activeConnectionKey, setText, clear: () => setText("")};
};
