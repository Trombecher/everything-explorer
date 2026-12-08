import {createMemo} from "solid-js";

import {type RequestFailure} from "@/connect/errors";
import {useConnectionState} from "@/context";
import type {Atom} from "@/model/atoms";

export const createAtomList = () => {
    const [connections] = useConnectionState();

    // A failed fetch resolves a failure value; the previous list may belong to
    // another connection, and an empty result would look like an empty
    // knowledge base. `ThingsView` renders the failure and can retry.
    const atoms = createMemo<readonly Atom[] | RequestFailure>(async () => {
        const client = connections().connectionClient;
        if (!client) return [];

        return client.knownAtoms(100);
    });

    return {atoms};
};
