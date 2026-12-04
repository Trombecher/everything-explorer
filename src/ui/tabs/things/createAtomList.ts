import {createMemo} from "solid-js";

import {useConnections} from "@/context";
import type {Atom} from "@/model/atoms";

export const createAtomList = () => {
    const connections = useConnections();

    const atoms = createMemo<Atom[]>(async previous => {
        const client = connections.connectionClient();
        if (!client) return [];

        try {
            return await client.knownAtoms(100);
        } catch {
            // A failed fetch keeps the last list visible, like the Solid 1
            // resource's `latest`. There is no error UI to replace it with.
            return previous ?? [];
        }
    });

    return {atoms};
};
