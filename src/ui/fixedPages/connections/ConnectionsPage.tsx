import CableIcon from "@lucide/solid/icons/cable";
import {For, Show} from "solid-js";

import {useWorkspaceState, useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import ContentColumn from "@/ui/reuse/ContentColumn";

import AddConnectionButton from "./AddConnectionButton";
import ConnectionRow from "./ConnectionRow";

export default () => {
    const [workspace] = useWorkspaceState();
    const translate = useTranslate();

    return (
        <div class="my-2 min-h-0 w-full min-w-0 grow overflow-y-auto rounded-4xl border border-line-subtle bg-surface-panel p-4">
            <ContentColumn>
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
                    when={workspace().connections.length > 0}
                    fallback={
                        <div class="rounded-3xl border border-dashed border-line-strong p-6 text-center text-sm text-fg-muted">
                            {translate(Phrase.NoConnectionsYet, undefined)}
                        </div>
                    }
                >
                    <div class="flex flex-col gap-2">
                        <For each={workspace().connections} keyed={false}>
                            {(connection, connectionIndex) => (
                                <ConnectionRow
                                    connection={connection()}
                                    connectionIndex={connectionIndex}
                                />
                            )}
                        </For>
                    </div>
                </Show>
            </ContentColumn>
        </div>
    );
};
