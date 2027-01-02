import {Button} from "@kobalte/core/button";
import KeyboardIcon from "@lucide/solid/icons/keyboard";
import SearchIcon from "@lucide/solid/icons/search";
import XIcon from "@lucide/solid/icons/x";
import Fuse from "fuse.js";
import {createMemo, createSignal, For, Show} from "solid-js";

import {useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import Kbd from "@/ui/reuse/Kbd";

import {keybindGroups, type KeybindRow} from "./keybindGroups";

type SearchEntry = {
    readonly row: KeybindRow;
    readonly label: string;
    readonly groupTitle: string;
};

const KeybindRowView = (props: {readonly row: KeybindRow}) => {
    const translate = useTranslate();

    return (
        <div class="flex items-baseline justify-between gap-3 py-0.5">
            <span class="min-w-0 text-xs leading-relaxed text-fg">
                {translate(props.row.label, undefined)}
            </span>
            <span class="flex shrink-0 items-center gap-1">
                <For each={props.row.chords} keyed={false}>
                    {(chord, chordIndex) => (
                        <>
                            <Show when={chordIndex > 0}>
                                <span class="text-[11px] text-fg-muted">/</span>
                            </Show>
                            <span class="flex items-center gap-0.5">
                                <For each={chord()}>
                                    {key => <Kbd>{key}</Kbd>}
                                </For>
                            </span>
                        </>
                    )}
                </For>
            </span>
        </div>
    );
};

export default (props: {readonly onClose?: () => void}) => {
    const translate = useTranslate();
    const [searchQuery, setSearchQuery] = createSignal("");

    const searchEntries = createMemo<readonly SearchEntry[]>(() =>
        keybindGroups.flatMap(group => {
            const groupTitle = translate(group.title, undefined);

            return group.rows.map(row => ({
                row,
                label: translate(row.label, undefined),
                groupTitle,
            }));
        }),
    );

    const fuse = createMemo(
        () =>
            new Fuse(searchEntries(), {
                keys: ["label", "groupTitle"],
                threshold: 0.35,
                ignoreLocation: true,
            }),
    );

    const visibleGroups = createMemo(() => {
        const query = searchQuery().trim();

        if (query.length === 0)
            return keybindGroups.map(group => ({group, rows: group.rows}));

        const matchingRows = new Set(
            fuse()
                .search(query)
                .map(result => result.item.row),
        );

        return keybindGroups
            .map(group => ({
                group,
                rows: group.rows.filter(row => matchingRows.has(row)),
            }))
            .filter(group => group.rows.length > 0);
    });

    return (
        <div class="flex size-full min-h-0 flex-col overflow-y-auto rounded-4xl border border-surface-panel-line bg-surface-panel px-2 pb-2 corner-superellipse">
            <div class="sticky top-0 z-10 -mx-2 shrink-0 bg-surface-panel p-2">
                <div class="flex items-center gap-2 p-2">
                    <KeyboardIcon class="shrink-0" />
                    <h2 class="min-w-0 truncate text-xl font-semibold text-fg-strong">
                        {translate(Phrase.Keybinds, undefined)}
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

                <p class="px-2 pb-2 text-xs leading-relaxed text-fg-muted">
                    {translate(Phrase.KeybindsHint, undefined)}
                </p>

                <label class="flex items-center gap-2 rounded-2xl border border-surface-raised-line bg-surface-raised px-2 focus-within:outline-2 hover:border-surface-raised-strong-line hover:bg-surface-raised-strong">
                    <SearchIcon class="shrink-0" />
                    <input
                        type="search"
                        placeholder={translate(
                            Phrase.SearchKeybinds,
                            undefined,
                        )}
                        aria-label={translate(Phrase.SearchKeybinds, undefined)}
                        value={searchQuery()}
                        onInput={event => {
                            setSearchQuery(event.currentTarget.value);
                        }}
                        onKeyDown={event => {
                            if (event.key === "Escape") setSearchQuery("");
                        }}
                        class="block w-0 grow py-1.5 text-sm outline-none"
                    />
                </label>
            </div>

            <div class="shrink-0 px-2 pb-1">
                <Show
                    when={visibleGroups().length > 0}
                    fallback={
                        <p class="mt-2 text-center text-sm text-fg-muted italic">
                            {translate(Phrase.NoKeybindsFound, undefined)}
                        </p>
                    }
                >
                    {/*
                     * Key by the group definition, not by the filtered wrapper:
                     * otherwise every keystroke recreates all wrappers and
                     * destroys/rebuilds the unchanged rows.
                     */}
                    <For each={visibleGroups()} keyed={group => group.group}>
                        {group => (
                            <section class="mb-3 last:mb-0">
                                <h3 class="mb-1 text-[11px] font-semibold tracking-wide text-fg-muted uppercase">
                                    {translate(group().group.title, undefined)}
                                </h3>
                                <div class="flex flex-col">
                                    <For each={group().rows}>
                                        {row => <KeybindRowView row={row} />}
                                    </For>
                                </div>
                            </section>
                        )}
                    </For>
                </Show>
            </div>
        </div>
    );
};
