import CableIcon from "@lucide/solid/icons/cable";
import {For, Show} from "solid-js";

import {useConnectionState, useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";

import AddConnectionButton from "./AddConnectionButton";
import ConnectionRow from "./ConnectionRow";

export default () => {
    const [connections] = useConnectionState();
    const translate = useTranslate();

    return (
        <div class="mx-auto my-2 min-h-0 max-w-3xl grow overflow-y-auto rounded-4xl border border-line-subtle bg-surface-panel p-4">
            <div class="mb-4 flex items-center gap-2">
                <CableIcon />
                <h2 class="text-2xl font-semibold tracking-tight text-fg-strong">
                    {translate(Phrase.Connections, undefined)}
                </h2>
            </div>

            <div class="mb-4 flex">
                <AddConnectionButton />
            </div>

            <Show
                when={connections().connections.length > 0}
                fallback={
                    <div class="rounded-3xl border border-dashed border-line-strong p-6 text-center text-sm text-fg-muted">
                        {translate(Phrase.NoConnectionsYet, undefined)}
                    </div>
                }
            >
                <div class="flex flex-col gap-2">
                    <For each={connections().connections} keyed={false}>
                        {(connection, connectionIndex) => (
                            <ConnectionRow
                                connection={connection()}
                                connectionIndex={connectionIndex}
                            />
                        )}
                    </For>
                </div>
            </Show>
        </div>
    );
};
