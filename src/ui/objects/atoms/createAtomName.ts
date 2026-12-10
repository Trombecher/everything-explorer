import {createMemo, isPending, type Accessor} from "solid-js";

import type {ConnectionClient} from "@/connect";
import {isRequestFailure} from "@/connect/errors";
import {
    useActiveConnectionClient,
    useIsWorkspaceBusy,
    useTranslate,
} from "@/context";
import {Phrase} from "@/i18n/phrases";
import type {EverythingObject} from "@/model";
import {Atom} from "@/model/atoms";

import {useAtomNames} from "./atomNames";
import {formatAtomNames} from "./formatAtomNames";

type LoadedNames = {
    readonly connectionClient: ConnectionClient;
    readonly names: readonly EverythingObject[];
};

const isResolvedNames = (
    value: unknown,
): value is readonly EverythingObject[] => Array.isArray(value);

/**
 * Reactive display name of the given atom.
 *
 * Returns `undefined` while the names are loading, when they are unavailable,
 * or when the atom has no names. Callers fall back to the numeric value in that
 * case.
 *
 * Name requests and resolved values are shared per connection (see
 * `AtomNames.nameValues`), so views that show the same atom do not issue
 * duplicate requests. The cache is owned by the app-lifetime `AtomNames`
 * provider, not by the first view that happens to request a name.
 */
export const createAtomName = (
    atom: Accessor<Atom>,
): Accessor<string | undefined> => {
    const connectionClient = useActiveConnectionClient();
    const isWorkspaceBusy = useIsWorkspaceBusy();
    const translate = useTranslate();
    const atomNames = useAtomNames();

    const loadedNames = createMemo<LoadedNames | undefined>(
        previous => {
            const client = connectionClient();
            if (!client) return undefined;

            // Do not start a name request against a client that is being
            // retired. Keep the previous names; once the new client identity
            // lands, the memo re-runs and fetches from it.
            if (isWorkspaceBusy()) return previous;

            // Read the atom outside the fetch error handling: a pending or
            // failed atom read must not be confused with a failed names fetch.
            const atomValue = atom();
            const values = atomNames.nameValues(client, atomValue);

            // Resolved values (including ones another view already fetched)
            // commit synchronously instead of taking the loading path again.
            if (isResolvedNames(values)) {
                return {connectionClient: client, names: values};
            }

            // A failed request is an expected outcome: treat unavailable names
            // as absent, like a failed resource.
            if (isRequestFailure(values)) return undefined;

            return values.then(resolved =>
                isRequestFailure(resolved)
                    ? undefined
                    : {connectionClient: client, names: resolved},
            );
        },
        {
            // Commit #0: the memo is born with a committed `undefined` and
            // does not suspend. `isPending` below still hides the previous
            // atom's names while a refetch is in flight.
            loadingValue: undefined,
            // The cache returns the same array for an unchanged request, so an
            // identical refetch must not invalidate the accessor.
            equals: (previous, next) =>
                previous?.connectionClient === next?.connectionClient
                && previous?.names === next?.names,
        },
    );

    return () => {
        // A changed answer that is still in flight must not show the previous
        // atom's names.
        if (isPending(loadedNames)) return undefined;

        const loaded = loadedNames();

        // The memo keeps its last value when the connection disappears.
        if (!loaded || loaded.connectionClient !== connectionClient()) {
            return undefined;
        }

        return loaded.names.length === 0
            ? undefined
            : formatAtomNames(
                  loaded.names,
                  translate(Phrase.ObjectPlaceholder, undefined),
              );
    };
};
