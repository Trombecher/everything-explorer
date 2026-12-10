import {createMemo} from "solid-js";

import {isRetiredFailure, type RequestFailure} from "@/connect/errors";
import {useActiveConnectionClient, useIsWorkspaceBusy} from "@/context";
import type {Atom} from "@/model/atoms";

export const createAtomList = () => {
    const connectionClient = useActiveConnectionClient();
    const isWorkspaceBusy = useIsWorkspaceBusy();

    // A failed fetch resolves a failure value; the previous list may belong to
    // another connection, and an empty result would look like an empty
    // knowledge base. `ThingsPage` renders the failure and can retry.
    //
    // While a connection transition is in flight, keep the previous list
    // instead of starting a request against the retiring client. When the new
    // client identity lands, this memo re-runs and fetches from it. A retired
    // failure that slips through is stale work and must not replace the list.
    const atoms = createMemo<readonly Atom[] | RequestFailure>(
        async previous => {
            if (isWorkspaceBusy()) return previous ?? [];

            const client = connectionClient();
            if (!client) return [];

            const result = await client.knownAtoms(100);

            return isRetiredFailure(result) ? (previous ?? []) : result;
        },
    );

    return {atoms};
};
