import {type Component, createMemo, Show} from "solid-js";

import type {ConnectionClient} from "@/connect";
import {useActiveConnectionClient, useIsWorkspaceBusy} from "@/context";

/**
 * Own a page's drafts, write queue and runtime for exactly one client. Keep the
 * mounted page during a pending transition (which can fail), but only start a
 * new one once its connection is ready.
 */
export const connectedPage =
    (Content: Component<{readonly client: ConnectionClient}>) => () => {
        const active = useActiveConnectionClient();
        const busy = useIsWorkspaceBusy();
        const ready = createMemo<ConnectionClient | undefined>(previous => {
            const client = active();
            return busy() && previous !== client ? undefined : client;
        });

        return (
            <Show when={ready()} keyed>
                {client => <Content client={client} />}
            </Show>
        );
    };
