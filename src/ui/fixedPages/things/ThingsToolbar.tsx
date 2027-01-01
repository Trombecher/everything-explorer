import LayoutGridIcon from "@lucide/solid/icons/layout-grid";
import PlusIcon from "@lucide/solid/icons/plus";
import RefreshCwIcon from "@lucide/solid/icons/refresh-cw";
import SearchIcon from "@lucide/solid/icons/search";
import XIcon from "@lucide/solid/icons/x";
import {Show} from "solid-js";

import {useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import Button, {ButtonSeverity} from "@/ui/reuse/Button";

export default (props: {
    readonly searchValue: string;
    readonly onSearchValueChange: (value: string) => void;
    readonly isSearchExpanded: boolean;
    readonly onSearchExpandedChange: (expanded: boolean) => void;
    readonly onAddThing: () => void;
    readonly addThingDisabled: boolean;
    readonly onRefreshThings: () => void;
    readonly refreshThingsDisabled: boolean;
}) => {
    const translate = useTranslate();

    const searchToggleLabel = () =>
        translate(
            props.isSearchExpanded ? Phrase.CloseSearch : Phrase.SearchThings,
            undefined,
        );

    return (
        <div class="@container">
            <div class="flex flex-wrap items-center gap-2 px-2 text-fg-strong">
                <LayoutGridIcon class="shrink-0" />
                <h2 class="shrink-0 text-xl font-semibold">
                    {translate(Phrase.Things, undefined)}
                </h2>
                <label class="mx-2 flex grow items-center rounded-2xl border border-surface-raised-line bg-surface-raised pl-2 focus-within:outline-2 hover:border-surface-raised-strong-line hover:bg-surface-raised-strong @max-md:hidden">
                    <SearchIcon />
                    <input
                        type="search"
                        placeholder={translate(
                            Phrase.SearchByAtomId,
                            undefined,
                        )}
                        value={props.searchValue}
                        onInput={e => {
                            props.onSearchValueChange(e.currentTarget.value);
                        }}
                        class="block w-0 grow py-2 pr-3 pl-2 outline-none"
                    />
                </label>
                <button
                    onClick={() =>
                        props.onSearchExpandedChange(!props.isSearchExpanded)
                    }
                    aria-label={searchToggleLabel()}
                    title={searchToggleLabel()}
                    class="ml-auto flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-2xl text-fg-muted hover:bg-surface-raised @min-md:hidden"
                >
                    <Show
                        when={props.isSearchExpanded}
                        fallback={<SearchIcon />}
                    >
                        <XIcon />
                    </Show>
                </button>
                <Button
                    severity={ButtonSeverity.Secondary}
                    onClick={props.onRefreshThings}
                    disabled={props.refreshThingsDisabled}
                    aria-label={translate(Phrase.RefreshThings, undefined)}
                    title={translate(Phrase.RefreshThings, undefined)}
                >
                    <RefreshCwIcon />
                </Button>
                <Button
                    onClick={props.onAddThing}
                    disabled={props.addThingDisabled}
                    aria-label={translate(Phrase.AddThing, undefined)}
                    class="flex gap-0.5"
                >
                    <PlusIcon />
                    <span class="pr-1 @max-xs:hidden">
                        {translate(Phrase.AddThing, undefined)}
                    </span>
                </Button>
            </div>
            <Show when={props.isSearchExpanded}>
                <label class="mt-2 flex w-full items-center rounded-2xl border border-surface-raised-line bg-surface-raised pl-2 focus-within:outline-2 hover:border-surface-raised-strong-line hover:bg-surface-raised-strong @min-md:hidden">
                    <SearchIcon />
                    <input
                        type="search"
                        placeholder={translate(
                            Phrase.SearchByAtomId,
                            undefined,
                        )}
                        value={props.searchValue}
                        ref={el => queueMicrotask(() => el.focus())}
                        onInput={e => {
                            props.onSearchValueChange(e.currentTarget.value);
                        }}
                        onKeyDown={e => {
                            if (e.key === "Escape") {
                                props.onSearchExpandedChange(false);
                            }
                        }}
                        class="block min-w-0 grow py-2 pr-3 pl-2 outline-none"
                    />
                </label>
            </Show>
        </div>
    );
};
