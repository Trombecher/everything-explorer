import {Button as KobalteButton} from "@kobalte/core/button";
import PlusIcon from "@lucide/solid/icons/plus";
import RefreshCwIcon from "@lucide/solid/icons/refresh-cw";
import TablePropertiesIcon from "@lucide/solid/icons/table-properties";
import XIcon from "@lucide/solid/icons/x";
import {createMemo, Errored, For, Loading, refresh, Show} from "solid-js";

import {useConnections, usePreferences} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {defaultObject, type EverythingObject} from "@/model";
import type {Atom} from "@/model/atoms";
import {createAtomName} from "@/ui/objects/createAtomName";
import {createObjectSelectionFocus} from "@/ui/objects/focus";
import {ObjectSelectionContext} from "@/ui/objects/selection";
import {handleHistoryKeyDown} from "@/ui/objects/undoRedoKeys";
import Button from "@/ui/reuse/Button";
import ErrorNotice from "@/ui/reuse/ErrorNotice";
import WidthMeasurer from "@/ui/reuse/WidthMeasurer";

import CopyAtomIdButton from "./CopyAtomIdButton";
import {createPropertySync} from "./createPropertySync";
import PropertyRow from "./PropertyRow";

/**
 * Horizontal space taken by the per-property remove button and the gap before
 * it, in px.
 */
const REMOVE_BUTTON_SPACE = 48;

export default (props: {selectedAtom: Atom; close: () => void}) => {
    const connections = useConnections();
    const preferences = usePreferences();
    const name = createAtomName(() => props.selectedAtom);

    const properties = createMemo(async () => {
        const connectionClient = connections.connectionClient();
        if (!connectionClient) return [];

        return connectionClient.propertiesOfObject(props.selectedAtom);
    });

    return (
        <div class="relative flex size-full min-h-0 flex-col gap-2 rounded-4xl border border-line-subtle bg-surface-panel p-2">
            <div class="flex items-center gap-2 py-2 pr-12 pl-2">
                <TablePropertiesIcon class="shrink-0" />
                <h2 class="flex min-w-0 items-center gap-1 text-xl font-semibold text-fg-strong">
                    <span class="shrink-0">
                        {preferences.translate(Phrase.PropertiesOf, undefined)}
                    </span>
                    <span class="min-w-0 truncate font-bold text-primary-fg italic">
                        {name() ?? String(props.selectedAtom.value)}
                    </span>
                </h2>
            </div>
            <KobalteButton
                class="absolute top-2 right-2 rounded-2xl p-2 hover:bg-surface-hover"
                aria-label={preferences.translate(
                    Phrase.CloseProperties,
                    undefined,
                )}
                title={preferences.translate(Phrase.CloseProperties, undefined)}
                onClick={() => {
                    props.close();
                }}
            >
                <XIcon />
            </KobalteButton>

            <Loading
                on={[props.selectedAtom, connections.connectionClient()]}
                fallback={
                    <p class="px-2 text-sm text-fg-muted">
                        {preferences.translate(
                            Phrase.LoadingProperties,
                            undefined,
                        )}
                    </p>
                }
            >
                <Errored
                    fallback={error => {
                        // A function fallback suppresses the boundary's own
                        // console log.
                        console.error(error());

                        return (
                            <div class="flex flex-col items-start gap-2 px-2">
                                <p class="text-sm text-fg-muted">
                                    {preferences.translate(
                                        Phrase.PropertiesLoadFailed,
                                        undefined,
                                    )}
                                </p>
                                <p class="max-w-full overflow-auto font-mono text-xs text-fg-subtle">
                                    {String(error())}
                                </p>
                                <Button
                                    onClick={() => {
                                        void refresh(properties).catch(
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
                    <Show when={properties()}>
                        {properties => (
                            <PropertiesContent
                                selectedAtom={props.selectedAtom}
                                properties={properties()}
                            />
                        )}
                    </Show>
                </Errored>
            </Loading>
        </div>
    );
};

const PropertiesContent = (props: {
    selectedAtom: Atom;
    properties: readonly EverythingObject[];
}) => {
    const connections = useConnections();
    const preferences = usePreferences();
    const {
        history,
        error: syncError,
        retrySync,
    } = createPropertySync(
        () => props.selectedAtom,
        () => props.properties,
    );

    let focusContainer: HTMLDivElement | undefined;

    createObjectSelectionFocus(history.objectSelection, () => focusContainer);

    const addProperty = () => {
        if (!connections.connectionClient()) return;

        // A fresh object so it is not confused with any other property.
        history.pushObjects([...history.objects(), {...defaultObject}]);
    };

    const removeProperty = (index: number) => {
        history.pushObjects(history.objects().filter((_, i) => i !== index));
    };

    return (
        <div
            class="flex min-h-0 grow flex-col gap-2"
            ref={element => (focusContainer = element)}
            tabindex={0}
            onKeyDown={event => {
                handleHistoryKeyDown(event, history);

                // Up/down navigation from the panel itself (e.g. right after
                // opening it) selects the first/last property. Navigation
                // between selected properties is handled by the object views.
                if (
                    event.target !== event.currentTarget
                    || event.ctrlKey
                    || event.metaKey
                    || event.altKey
                )
                    return;

                const propertyCount = history.objects().length;
                if (propertyCount === 0) return;

                if (event.key === "ArrowDown") {
                    event.preventDefault();
                    history.objectSelection.focusPath([0]);
                } else if (event.key === "ArrowUp") {
                    event.preventDefault();
                    history.objectSelection.focusPath([propertyCount - 1]);
                }
            }}
        >
            <div class="flex flex-wrap items-center gap-2 px-2">
                <Button
                    class="flex w-fit gap-0.5"
                    disabled={connections.connectionClient() === undefined}
                    onClick={addProperty}
                >
                    <PlusIcon />
                    <span class="pr-1">
                        {preferences.translate(Phrase.AddProperty, undefined)}
                    </span>
                </Button>
                <CopyAtomIdButton atom={props.selectedAtom} />
            </div>

            <Show when={syncError()}>
                {message => (
                    <div class="px-2">
                        <ErrorNotice
                            error={message()}
                            title={Phrase.PropertiesSyncFailed}
                            onRetry={retrySync}
                        />
                    </div>
                )}
            </Show>

            <div class="mt-2 min-h-0 flex-1 overflow-y-auto">
                <WidthMeasurer class="flex flex-col gap-2 px-2">
                    {widthBudgetInPixels => (
                        <ObjectSelectionContext value={history.objectSelection}>
                            <Show
                                when={history.objects().length > 0}
                                fallback={
                                    <p class="rounded-2xl border border-line-subtle bg-surface-sunken p-3 text-sm text-fg-muted">
                                        {preferences.translate(
                                            Phrase.NoProperties,
                                            undefined,
                                        )}
                                    </p>
                                }
                            >
                                <For each={history.objects()} keyed={false}>
                                    {(object, index) => (
                                        <PropertyRow
                                            object={object()}
                                            index={index}
                                            siblingCount={
                                                history.objects().length
                                            }
                                            widthBudgetInPixels={Math.max(
                                                widthBudgetInPixels()
                                                    - REMOVE_BUTTON_SPACE,
                                                0,
                                            )}
                                            setObject={newObject => {
                                                if (newObject === undefined) {
                                                    removeProperty(index);
                                                    return;
                                                }

                                                history.pushObject(
                                                    index,
                                                    newObject,
                                                );
                                            }}
                                            remove={() => removeProperty(index)}
                                        />
                                    )}
                                </For>
                            </Show>
                        </ObjectSelectionContext>
                    )}
                </WidthMeasurer>
            </div>
        </div>
    );
};
