import {DropdownMenu} from "@kobalte/core/dropdown-menu";
import ChevronDownIcon from "@lucide/solid/icons/chevron-down";
import PlusIcon from "@lucide/solid/icons/plus";
import {createMemo, createSignal, For} from "solid-js";

import * as backend from "@/backend/api";
import {useTranslate, useWorkspaceState} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {
    type Connection,
    LocalConnection,
    RemoteConnection,
    TransitionType,
} from "@/state/app";

import AddRemoteConnectionDialog from "./AddRemoteConnectionDialog";

export default () => {
    const [workspace, requestTransition] = useWorkspaceState();
    const translate = useTranslate();

    const [remoteDialogOpen, setRemoteDialogOpen] = createSignal(false);

    const addConnection = (connection: Connection) => {
        void requestTransition({
            type: TransitionType.AddConnection,
            connection,
        });
    };

    // Local knowledge bases are files on this machine, so they can only be
    // picked when the frontend runs inside the Tauri app.
    const localConnectionsDisabled = !backend.isApp();

    const entries = createMemo(() => {
        const disabledTitle = localConnectionsDisabled
            ? translate(Phrase.LocalConnectionsUnavailable, undefined)
            : undefined;

        return [
            {
                name: translate(Phrase.CreateNewLocal, undefined),
                disabled: localConnectionsDisabled,
                title: disabledTitle,
                handler: async () => {
                    const path =
                        await backend.pickPathForNewKnowledgeBaseFile();
                    if (path === null) return;

                    addConnection(LocalConnection.create("", path));
                },
            },
            {
                name: translate(Phrase.ExistingLocal, undefined),
                disabled: localConnectionsDisabled,
                title: disabledTitle,
                handler: async () => {
                    const path = await backend.pickKnowledgeBaseFile();
                    if (path === null) return;

                    addConnection(LocalConnection.create("", path));
                },
            },
            {
                name: translate(Phrase.RemoteConnection, undefined),
                disabled: false,
                title: undefined,
                handler: () => setRemoteDialogOpen(true),
            },
        ];
    });

    return (
        <>
            <DropdownMenu>
                <DropdownMenu.Trigger
                    class="flex rounded-xl bg-primary py-1 pr-1 pl-3 font-medium text-on-primary transition select-none hover:bg-primary-hover data-disabled:cursor-not-allowed data-disabled:opacity-60 data-expanded:bg-primary-hover"
                    disabled={workspace().isBusy()}
                >
                    <span>{translate(Phrase.AddKnowledgeBase, undefined)}</span>
                    <DropdownMenu.Icon class="origin-center transition-transform data-expanded:-scale-100">
                        <ChevronDownIcon />
                    </DropdownMenu.Icon>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                    <DropdownMenu.Content class="mt-2 rounded-3xl border border-surface-raised-line bg-surface-raised p-2 shadow-raised select-none">
                        <For each={entries()}>
                            {entry => (
                                <DropdownMenu.Item
                                    disabled={
                                        entry.disabled || workspace().isBusy()
                                    }
                                    onClick={entry.handler}
                                    title={entry.title}
                                    class={[
                                        "flex gap-1 rounded-xl py-1 pr-3 pl-1",
                                        entry.disabled || workspace().isBusy()
                                            ? "cursor-not-allowed text-fg-subtle"
                                            : "hover:bg-primary hover:text-on-primary active:scale-97",
                                    ]}
                                >
                                    <PlusIcon /> {entry.name}
                                </DropdownMenu.Item>
                            )}
                        </For>
                    </DropdownMenu.Content>
                </DropdownMenu.Portal>
            </DropdownMenu>

            <AddRemoteConnectionDialog
                open={remoteDialogOpen()}
                onOpenChange={setRemoteDialogOpen}
                onAdd={(url, name) => {
                    addConnection(RemoteConnection.create(name, url));
                }}
            />
        </>
    );
};
