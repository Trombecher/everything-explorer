import {Button} from "@kobalte/core/button";
import ClipboardIcon from "@lucide/solid/icons/clipboard";
import XIcon from "@lucide/solid/icons/x";
import {For, Show} from "solid-js";

import {useClipboardState, useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";

import ClipboardSlotRow from "./ClipboardSlotRow";

export default (props: {readonly onClose?: () => void}) => {
    const [clipboard] = useClipboardState();
    const translate = useTranslate();

    return (
        <div class="flex size-full min-h-0 flex-col gap-2 rounded-4xl border border-surface-panel-line bg-surface-panel p-2 corner-superellipse">
            <div class="flex items-center gap-2 p-2">
                <ClipboardIcon class="shrink-0" />
                <h2 class="min-w-0 truncate text-xl font-semibold text-fg-strong">
                    {translate(Phrase.Clipboard, undefined)}
                </h2>
                <Show when={props.onClose}>
                    <Button
                        class="ml-auto flex shrink-0 cursor-pointer items-center justify-center rounded-2xl p-2 text-fg hover:bg-surface-raised active:scale-97"
                        title={translate(Phrase.Close, undefined)}
                        aria-label={translate(Phrase.Close, undefined)}
                        onClick={() => props.onClose?.()}
                    >
                        <XIcon />
                    </Button>
                </Show>
            </div>

            <p class="px-2 text-xs leading-relaxed text-fg-muted">
                {translate(Phrase.ClipboardShortcutHint, undefined)}
            </p>

            <div class="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-1">
                <Show
                    when={clipboard().slots.length > 0}
                    fallback={
                        <p class="mt-2 text-center text-sm text-fg-muted italic">
                            {translate(Phrase.EmptyClipboard, undefined)}
                        </p>
                    }
                >
                    <div class="flex flex-col gap-2" role="list">
                        <For each={clipboard().slots}>
                            {(slot, index) => (
                                <ClipboardSlotRow slot={slot} index={index} />
                            )}
                        </For>
                    </div>
                </Show>
            </div>
        </div>
    );
};
