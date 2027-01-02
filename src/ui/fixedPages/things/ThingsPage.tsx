import RefreshCwIcon from "@lucide/solid/icons/refresh-cw";
import {createMemo, createSignal, For, Loading, refresh, Show} from "solid-js";

import {isRequestFailure, requestFailureDetail} from "@/connect/errors";
import {
    useCompactLayout,
    useLayoutState,
    useTranslate,
    useWorkspaceState,
} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {generateAtomId, type Atom} from "@/model/atoms";
import {InvalidPanelWidth, TransitionType} from "@/state/app";
import CompactPanel from "@/ui/compact/CompactPanel";
import Button from "@/ui/reuse/Button";
import ResizeSeparator from "@/ui/reuse/ResizeSeparator";

import AtomCard from "./AtomCard";
import {parseAtomId} from "./atomSearch";
import {createAtomList} from "./createAtomList";
import {
    MIN_PROPERTIES_PANEL_WIDTH,
    createPropertiesPanelResize,
} from "./createPropertiesPanelResize";
import PropertiesPanel from "./properties/PropertiesPanel";
import ThingsToolbar from "./ThingsToolbar";

export default () => {
    const [workspace, requestTransition] = useWorkspaceState();
    const [layout, setLayout] = useLayoutState();
    const compact = useCompactLayout();
    const searchValue = createMemo(() => workspace().atomSearchText());
    const translate = useTranslate();

    const {setContainer, maximumPropertiesPanelWidth} =
        createPropertiesPanelResize();
    const {atoms} = createAtomList();

    const atomsFailure = createMemo(() => {
        const current = atoms();
        return isRequestFailure(current) ? current : undefined;
    });

    const loadedAtoms = createMemo<readonly Atom[]>(() => {
        const current = atoms();
        return isRequestFailure(current) ? [] : current;
    });

    /**
     * The search field is the single source of truth for the selected atom: an
     * id in the field selects that atom, anything else selects nothing. This
     * keeps typing an id and clicking an atom in sync.
     *
     * The text is part of the Things fixed page state, so it disappears when
     * another page is shown. Other pages can still preselect an atom by opening
     * the Things page with that text.
     */
    const setSearchValue = (value: string) => {
        void requestTransition({
            type: TransitionType.SetAtomSearchText,
            text: value,
        });
    };

    const selectedAtom = createMemo<Atom | undefined>(previous => {
        const atom = parseAtomId(searchValue());

        // Keep the object identity stable while the parsed id does not change,
        // e.g. when the search text only gains leading zeros or whitespace.
        if (previous && atom && previous.value === atom.value) return previous;

        return atom;
    });

    const selectAtom = (atom: Atom | undefined) =>
        setSearchValue(atom ? atom.value.toString() : "");

    /**
     * On narrow containers the search field is collapsed into a button and only
     * shown in an extra row once expanded.
     */
    const [isSearchExpanded, setIsSearchExpanded] = createSignal(false);

    const generateAndSearchNewAtom = () => {
        setSearchValue(generateAtomId().toString());
    };

    const refreshAtoms = () => {
        void refresh(atoms).catch(() => {});
    };

    return (
        <div
            class="flex min-h-0 min-w-0 grow gap-2 py-2"
            ref={el => setContainer(el)}
        >
            <div class="flex min-h-0 min-w-0 grow flex-col overflow-y-auto rounded-4xl border border-surface-panel-line bg-surface-panel px-2 pb-2 corner-superellipse">
                <div class="sticky top-0 z-10 -mx-2 shrink-0 bg-surface-panel px-2 pt-2 pb-4">
                    <ThingsToolbar
                        searchValue={searchValue()}
                        onSearchValueChange={setSearchValue}
                        isSearchExpanded={isSearchExpanded()}
                        onSearchExpandedChange={setIsSearchExpanded}
                        onAddThing={generateAndSearchNewAtom}
                        addThingDisabled={
                            workspace().isBusy()
                            || workspace().connectionClient === undefined
                        }
                        onRefreshThings={refreshAtoms}
                        refreshThingsDisabled={
                            workspace().isBusy()
                            || workspace().connectionClient === undefined
                        }
                    />
                </div>

                <div class="flex shrink-0 flex-wrap content-start gap-2">
                    <Loading
                        on={workspace().connectionClient}
                        fallback={translate(Phrase.Loading, undefined)}
                    >
                        <Show when={atomsFailure()} keyed>
                            {failure => (
                                <div class="flex w-full flex-col items-start gap-2 px-2">
                                    <p class="text-sm text-fg-muted">
                                        {translate(
                                            Phrase.AtomsLoadFailed,
                                            undefined,
                                        )}
                                    </p>
                                    <p class="max-w-full overflow-auto font-mono text-xs text-fg-subtle">
                                        {requestFailureDetail(failure)}
                                    </p>
                                    <Button
                                        onClick={() => {
                                            void refresh(atoms).catch(() => {});
                                        }}
                                    >
                                        <RefreshCwIcon />
                                        <span class="pr-1">
                                            {translate(Phrase.Retry, undefined)}
                                        </span>
                                    </Button>
                                </div>
                            )}
                        </Show>
                        <Show when={!atomsFailure()}>
                            {/*
                             * Keyed by atom value so a refresh that returns
                             * the same atoms keeps their cards instead of
                             * rebuilding every row.
                             */}
                            <For
                                each={loadedAtoms()}
                                keyed={atom => atom.value}
                            >
                                {atom => (
                                    <AtomCard
                                        atom={atom()}
                                        selectedAtom={selectedAtom()}
                                        setSelectedAtom={selectAtom}
                                    />
                                )}
                            </For>
                        </Show>
                    </Loading>
                </div>
            </div>
            <Show when={selectedAtom()}>
                {atom => (
                    <Show
                        when={!compact()}
                        fallback={
                            <CompactPanel
                                open
                                onOpenChange={open => {
                                    if (!open) selectAtom(undefined);
                                }}
                                side="end"
                                label={translate(
                                    Phrase.PropertiesOf,
                                    undefined,
                                )}
                                class="w-[min(28rem,calc(100vw-1rem))] p-2"
                            >
                                <PropertiesPanel
                                    selectedAtom={atom()}
                                    close={() => selectAtom(undefined)}
                                />
                            </CompactPanel>
                        }
                    >
                        {/*
                         * Negative margin makes the separator occupy the
                         * `gap-2` between the panels instead of adding to it.
                         */}
                        <ResizeSeparator
                            label={translate(
                                Phrase.ResizePropertiesPanel,
                                undefined,
                            )}
                            width={() => layout().propertiesPanelWidth}
                            setWidth={width => {
                                setLayout(current => {
                                    const next =
                                        current.withPropertiesPanelWidth(width);

                                    if (next === InvalidPanelWidth) {
                                        console.error(
                                            "invalid properties panel width",
                                            width,
                                        );

                                        return current;
                                    }

                                    return next;
                                });
                            }}
                            minWidth={MIN_PROPERTIES_PANEL_WIDTH}
                            maxWidth={maximumPropertiesPanelWidth}
                            resizedSide="end"
                            class="-mx-2"
                        />
                        <div
                            class="min-h-0 shrink-0 self-stretch overflow-hidden"
                            style={{
                                width: `${layout().propertiesPanelWidth}px`,
                            }}
                        >
                            <PropertiesPanel
                                selectedAtom={atom()}
                                close={() => selectAtom(undefined)}
                            />
                        </div>
                    </Show>
                )}
            </Show>
        </div>
    );
};
