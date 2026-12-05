import {createMemo} from "solid-js";

import {useConnectionState} from "@/context";
import type {Atom} from "@/model/atoms";

export const createAtomList = () => {
    const [connections] = useConnectionState();

    // Let a failed fetch throw: the previous list may belong to another
    // connection, and an empty result would look like an empty knowledge base.
    // `ThingsView` shows the error and can retry the same question.
    const atoms = createMemo<Atom[]>(async () => {
        const client = connections().connectionClient;
        if (!client) return [];

        return await client.knownAtoms(100);
    });

    return {atoms};
};
