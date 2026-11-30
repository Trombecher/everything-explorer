import {createMemo, createSignal, For, Show} from "solid-js";

import {useAppState, useConnections, usePreferences} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {generateAtomId, type Atom} from "@/model/atoms";
import ResizeSeparator from "@/ui/reuse/ResizeSeparator";

import {addBaseKnowledge} from "./addBaseKnowledge";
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
    const {atoms, displayedAtoms, refetchAtoms} = createAtomList();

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

    const [isAddingBaseKnowledge, setIsAddingBaseKnowledge] =
        createSignal(false);

    const addAllBaseKnowledge = async () => {
        const connectionClient = connections.connectionClient();
        if (!connectionClient || isAddingBaseKnowledge()) return;

        setIsAddingBaseKnowledge(true);
        try {
            await addBaseKnowledge(connectionClient);

            if (connections.connectionClient() === connectionClient) {
                await refetchAtoms();
            }
        } catch (error) {
            console.error("failed to add base knowledge", error);
        } finally {
            setIsAddingBaseKnowledge(false);
        }
    };

    return (
        <div
            class="flex min-h-0 min-w-0 grow gap-2 py-2"
            ref={el => setContainer(el)}
        >
            <div class="flex min-h-0 min-w-0 grow flex-col rounded-4xl border border-line-subtle bg-surface-panel p-2">
                <ThingsToolbar
                    searchValue={searchValue()}
                    onSearchValueChange={setSearchValue}
                    isSearchExpanded={isSearchExpanded()}
                    onSearchExpandedChange={setIsSearchExpanded}
                    onAddThing={generateAndSearchNewAtom}
                    addThingDisabled={
                        connections.connectionClient() === undefined
                    }
                    onAddBaseKnowledge={() => void addAllBaseKnowledge()}
                    addBaseKnowledgeDisabled={
                        connections.connectionClient() === undefined
                        || isAddingBaseKnowledge()
                    }
                    addingBaseKnowledge={isAddingBaseKnowledge()}
                />

                <div class="mt-4 min-h-0 flex-1 overflow-y-auto">
                    <div class="flex flex-wrap content-start gap-2">
                        <Show
                            when={!atoms.loading}
                            fallback={preferences.translate(
                                Phrase.Loading,
                                undefined,
                            )}
                        >
                            <For each={displayedAtoms()}>
                                {atom => (
                                    <AtomCard
                                        atom={atom}
                                        selectedAtom={selectedAtom()}
                                        setSelectedAtom={selectAtom}
                                    />
                                )}
                            </For>
                        </Show>
                    </div>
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
