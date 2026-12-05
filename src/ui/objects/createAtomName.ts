import {createMemo, isPending, type Accessor} from "solid-js";

import {useConnections, usePreferences} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {Atom} from "@/model/atoms";

import {formatAtomNames} from "./formatAtomNames";

/**
 * Reactive display name of the given atom.
 *
 * Returns `undefined` while the names are loading, when they are unavailable,
 * or when the atom has no names. Callers fall back to the numeric value in that
 * case.
 */
export const createAtomName = (
    atom: Accessor<Atom>,
): Accessor<string | undefined> => {
    const connections = useConnections();
    const preferences = usePreferences();

    const names = createMemo(
        async () => {
            const connectionClient = connections.connectionClient();
            if (!connectionClient) return undefined;

            // Read the atom outside the `try`: a pending or failed atom read
            // must not be confused with a failed names fetch.
            const atomValue = atom();

            try {
                return {
                    connectionClient,
                    names: await connectionClient.constructionValuesOfObject(
                        atomValue,
                        Atom.Name,
                    ),
                };
            } catch {
                // Consider unavailable names as absent, like a failed resource.
                return undefined;
            }
        },
        {loadingValue: undefined},
    );

    return () => {
        // A changed answer that is still in flight must not show the previous
        // atom's names.
        if (isPending(names)) return undefined;

        const loaded = names();

        // The memo keeps its last value when the connection disappears.
        if (
            !loaded
            || loaded.connectionClient !== connections.connectionClient()
        ) {
            return undefined;
        }

        return loaded.names.length === 0
            ? undefined
            : formatAtomNames(
                  loaded.names,
                  preferences.translate(Phrase.ObjectPlaceholder, undefined),
              );
    };
};
