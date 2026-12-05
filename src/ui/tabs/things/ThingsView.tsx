import RefreshCwIcon from "@lucide/solid/icons/refresh-cw";
import {
    createMemo,
    createSignal,
    Errored,
    For,
    Loading,
    refresh,
    Show,
} from "solid-js";

import {useAppState, useConnections, usePreferences} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {generateAtomId, type Atom} from "@/model/atoms";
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
    const appState = useAppState();
    const connections = useConnections();
    const preferences = usePreferences();

    const {setContainer, maximumPropertiesPanelWidth} =
        createPropertiesPanelResize();
    const {atoms} = createAtomList();

    /**
     * The search field is the single source of truth for the selected atom: an
     * id in the field selects that atom, anything else selects nothing. This
     * keeps typing an id and clicking an atom in sync.
     *
     * The text lives in the app state so it survives tab changes and other tabs
     * can preselect an atom before opening this tab.
     */
    const searchValue = appState.atomsSearchText;
    const setSearchValue = appState.setAtomsSearchText;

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

    return (
        <div
            class="flex min-h-0 min-w-0 grow gap-2 py-2"
            ref={el => setContainer(el)}
        >
            <div class="flex min-h-0 min-w-0 grow flex-col overflow-y-auto rounded-4xl border border-line-subtle bg-surface-panel px-2 pb-2">
                <div class="sticky top-0 z-10 -mx-2 shrink-0 bg-surface-panel px-2 pt-2 pb-4">
                    <ThingsToolbar
                        searchValue={searchValue()}
                        onSearchValueChange={setSearchValue}
                        isSearchExpanded={isSearchExpanded()}
                        onSearchExpandedChange={setIsSearchExpanded}
                        onAddThing={generateAndSearchNewAtom}
                        addThingDisabled={
                            connections.connectionClient() === undefined
                        }
                    />
                </div>

                <div class="flex shrink-0 flex-wrap content-start gap-2">
                    <Loading
                        on={connections.connectionClient()}
                        fallback={preferences.translate(
                            Phrase.Loading,
                            undefined,
                        )}
                    >
                        <Errored
                            fallback={error => {
                                // A function fallback suppresses the
                                // boundary's own console log.
                                console.error(error());

                                return (
                                    <div class="flex w-full flex-col items-start gap-2 px-2">
                                        <p class="text-sm text-fg-muted">
                                            {preferences.translate(
                                                Phrase.AtomsLoadFailed,
                                                undefined,
                                            )}
                                        </p>
                                        <p class="max-w-full overflow-auto font-mono text-xs text-fg-subtle">
                                            {String(error())}
                                        </p>
                                        <Button
                                            onClick={() => {
                                                void refresh(atoms).catch(
                                                    () => {},
                                                );
                                            }}
                                        >
                                            <RefreshCwIcon />
                                            <span class="pr-1">
                                                {preferences.translate(
                                                    Phrase.Retry,
                                                    undefined,
                                                )}
                                            </span>
                                        </Button>
                                    </div>
                                );
                            }}
                        >
                            {/*
                             * Selection is passed as a value to every card.
                             * At the current list size (~100) re-running all
                             * cards on a selection change is cheap; a store
                             * map would add complexity for no measurable win.
                             */}
                            <For each={atoms()}>
                                {atom => (
                                    <AtomCard
                                        atom={atom}
                                        selectedAtom={selectedAtom()}
                                        setSelectedAtom={selectAtom}
                                    />
                                )}
                            </For>
                        </Errored>
                    </Loading>
                </div>
            </div>
            <Show when={selectedAtom()} keyed>
                {selectedAtom => (
                    <>
                        {/*
                         * Negative margin makes the separator occupy the
                         * `gap-2` between the panels instead of adding to it.
                         */}
                        <ResizeSeparator
                            label={preferences.translate(
                                Phrase.ResizePropertiesPanel,
                                undefined,
                            )}
                            width={appState.propertiesPanelWidth}
                            setWidth={appState.setPropertiesPanelWidth}
                            minWidth={MIN_PROPERTIES_PANEL_WIDTH}
                            maxWidth={maximumPropertiesPanelWidth}
                            resizedSide="end"
                            class="-mx-2"
                        />
                        <div
                            class="min-h-0 shrink-0 self-stretch overflow-hidden"
                            style={{
                                width: `${appState.propertiesPanelWidth()}px`,
                            }}
                        >
                            <PropertiesPanel
                                selectedAtom={selectedAtom}
                                close={() => selectAtom(undefined)}
                            />
                        </div>
                    </>
                )}
            </Show>
        </div>
    );
};
