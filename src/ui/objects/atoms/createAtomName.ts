import {createEffect, type Accessor} from "solid-js";

import {
    useActiveConnectionClient,
    useIsWorkspaceBusy,
    useTranslate,
} from "@/context";
import {Phrase} from "@/i18n/phrases";
import type {Atom} from "@/model/atoms";

import {formatAtomNames} from "./formatAtomNames";

/**
 * Loads names for the current atom and renders the client cache reactively.
 */
export const createAtomName = (
    atom: Accessor<Atom>,
): Accessor<string | undefined> => {
    const connectionClient = useActiveConnectionClient();
    const isWorkspaceBusy = useIsWorkspaceBusy();
    const translate = useTranslate();

    createEffect(
        () => {
            const client = connectionClient();
            if (!client || isWorkspaceBusy()) return undefined;
            return {client, atomId: atom().value};
        },
        request => {
            if (request) void request.client.loadAtomNameValues(request.atomId);
        },
    );

    return () => {
        const values = connectionClient()?.cachedAtomNameValues(atom().value);
        return values?.length
            ? formatAtomNames(
                  values,
                  translate(Phrase.ObjectPlaceholder, undefined),
              )
            : undefined;
    };
};
