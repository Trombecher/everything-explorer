import {Button as KobalteButton} from "@kobalte/core/button";
import PlusIcon from "@lucide/solid/icons/plus";
import RefreshCwIcon from "@lucide/solid/icons/refresh-cw";
import TablePropertiesIcon from "@lucide/solid/icons/table-properties";
import XIcon from "@lucide/solid/icons/x";
import {
    createDeferred,
    createEffect,
    createMemo,
    For,
    isPending,
    Loading,
    refresh,
    Show,
} from "solid-js";

import type {ConnectionClient} from "@/connect";
import {
    isRequestFailure,
    isRetiredFailure,
    requestFailureDetail,
    type RequestFailure,
} from "@/connect/errors";
import {
    useActiveConnectionClient,
    useIsWorkspaceBusy,
    useWorkspaceState,
    useTranslate,
} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {defaultObject, type EverythingObject} from "@/model";
import type {Atom} from "@/model/atoms";
import {createAtomName} from "@/ui/objects/atoms/createAtomName";
import {nameValuesOfProperties} from "@/ui/objects/atoms/nameValues";
import {NoObjectAtIndex, handleHistoryKeyDown} from "@/ui/objects/history";
import {
    createObjectSelectionFocus,
    ObjectSelectionContext,
} from "@/ui/objects/selection";
import Button from "@/ui/reuse/Button";
import ErrorNotice from "@/ui/reuse/ErrorNotice";
import WidthMeasurer from "@/ui/reuse/WidthMeasurer";

import CopyAtomIdButton from "./CopyAtomIdButton";
import {createPropertySync, waitForPropertyWrites} from "./createPropertySync";
import PropertyRow from "./PropertyRow";

/**
 * Horizontal space taken by the per-property remove button and the gap before
 * it, in px.
 */
const REMOVE_BUTTON_SPACE = 48;

type LoadedProperties = {
    readonly client: ConnectionClient;
    readonly atom: Atom;
    readonly values: readonly EverythingObject[];
};

type PropertiesLoadFailure = {
    readonly atom: Atom;
    readonly failure: RequestFailure;
};

const PropertiesHeading = (props: {readonly atom: Atom}) => {
    const translate = useTranslate();
    const name = createAtomName(() => props.atom);

    return (
        <div class="flex items-center gap-2 py-2 pr-12 pl-2">
            <TablePropertiesIcon class="shrink-0" />
            <h2 class="flex min-w-0 items-center gap-1 text-xl font-semibold text-fg-strong">
                <span class="shrink-0">
                    {translate(Phrase.PropertiesOf, undefined)}
                </span>
                <span class="min-w-0 truncate font-bold text-primary-fg italic">
                    {name() ?? String(props.atom.value)}
                </span>
            </h2>
        </div>
    );
};

export default (props: {
    readonly selectedAtom: Atom;
    readonly close: () => void;
}) => {
    const connectionClient = useActiveConnectionClient();
    const isWorkspaceBusy = useIsWorkspaceBusy();
    const translate = useTranslate();

    // Keep the displayed atom and its properties together while the selection
    // advances. Wait for the active client before querying after a switch.
    const properties = createDeferred<
        LoadedProperties | PropertiesLoadFailure | undefined
    >(async previous => {
        if (isWorkspaceBusy()) return previous;

        const client = connectionClient();
        if (!client) return undefined;

        const atom = props.selectedAtom;
        await waitForPropertyWrites(client, atom);
        const result = await client.propertiesOfObject(atom);

        if (isRetiredFailure(result)) return previous;
        return isRequestFailure(result)
            ? {atom, failure: result}
            : {client, atom, values: result};
    });

    const propertiesFailure = createMemo(() => {
        const current = properties();
        return current && "failure" in current ? current.failure : undefined;
    });

    const loadedProperties = createMemo(() => {
        const current = properties();
        return current && "values" in current ? current : undefined;
    });

    return (
        <div class="relative flex size-full min-h-0 flex-col gap-2 rounded-4xl border border-line-subtle bg-surface-panel p-2 corner-superellipse">
            <KobalteButton
                class="absolute top-2 right-2 rounded-2xl p-2 hover:bg-surface-hover"
                aria-label={translate(Phrase.CloseProperties, undefined)}
                title={translate(Phrase.CloseProperties, undefined)}
                onClick={() => {
                    props.close();
                }}
            >
                <XIcon />
            </KobalteButton>

            <Loading
                fallback={
                    <>
                        <PropertiesHeading atom={props.selectedAtom} />
                        <p class="px-2 text-sm text-fg-muted">
                            {translate(Phrase.LoadingProperties, undefined)}
                        </p>
                    </>
                }
            >
                <PropertiesHeading
                    atom={properties()?.atom ?? props.selectedAtom}
                />
                <Show when={propertiesFailure()} keyed>
                    {failure => (
                        <div class="flex flex-col items-start gap-2 px-2">
                            <p class="text-sm text-fg-muted">
                                {translate(
                                    Phrase.PropertiesLoadFailed,
                                    undefined,
                                )}
                            </p>
                            <p class="max-w-full overflow-auto font-mono text-xs text-fg-subtle">
                                {requestFailureDetail(failure)}
                            </p>
                            <Button
                                disabled={
                                    isWorkspaceBusy() || isPending(properties)
                                }
                                onClick={() => {
                                    void refresh(properties).catch(() => {});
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
                <Show when={loadedProperties()}>
                    {loaded => (
                        <PropertiesContent
                            properties={loaded()}
                            readOnly={
                                isWorkspaceBusy() || isPending(properties)
                            }
                        />
                    )}
                </Show>
            </Loading>
        </div>
    );
};

const PropertiesContent = (props: {
    readonly properties: LoadedProperties;
    readonly readOnly: boolean;
}) => {
    const [workspace] = useWorkspaceState();
    const translate = useTranslate();
    const {
        history,
        error: syncError,
        retrySync,
    } = createPropertySync(
        () => props.properties.atom,
        () => props.properties.values,
    );

    /**
     * Mirrors local property edits into the shared name cache, so the name of
     * the atom updates in the things view and in the panel header immediately
     * instead of only after a refetch.
     */
    createEffect(
        () => {
            const {client, atom} = props.properties;
            if (client !== workspace().connectionClient) return undefined;

            return {
                client,
                atomId: atom.value,
                values: nameValuesOfProperties(history().objects()),
            };
        },
        source => {
            if (!source) return;
            source.client.setAtomNameValues(source.atomId, source.values);
        },
    );

    let focusContainer: HTMLDivElement | undefined;

    createObjectSelectionFocus(
        () => history().objectSelection,
        () => focusContainer,
    );

    const addProperty = () => {
        if (!workspace().connectionClient) return;

        // A fresh object so it is not confused with any other property.
        history().pushObjects([...history().objects(), {...defaultObject}]);
    };

    const removeProperty = (index: number) => {
        history().pushObjects(
            history()
                .objects()
                .filter((_, i) => i !== index),
        );
    };

    return (
        <div
            class="flex min-h-0 grow flex-col gap-2"
            ref={element => (focusContainer = element)}
            inert={props.readOnly}
            tabindex={0}
            onKeyDown={event => {
                handleHistoryKeyDown(event, history());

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

                const propertyCount = history().objects().length;
                if (propertyCount === 0) return;

                if (event.key === "ArrowDown") {
                    event.preventDefault();
                    history().objectSelection.focusPath([0]);
                } else if (event.key === "ArrowUp") {
                    event.preventDefault();
                    history().objectSelection.focusPath([propertyCount - 1]);
                }
            }}
        >
            <div class="flex flex-wrap items-center gap-2 px-2">
                <Button
                    class="flex w-fit gap-0.5"
                    disabled={workspace().connectionClient === undefined}
                    onClick={addProperty}
                >
                    <PlusIcon />
                    <span class="pr-1">
                        {translate(Phrase.AddProperty, undefined)}
                    </span>
                </Button>
                <CopyAtomIdButton atom={props.properties.atom} />
            </div>

            <Show when={syncError()}>
                {failure => (
                    <div class="px-2">
                        <ErrorNotice
                            error={requestFailureDetail(failure())}
                            title={Phrase.PropertiesSyncFailed}
                            onRetry={retrySync}
                        />
                    </div>
                )}
            </Show>

            <div class="mt-2 min-h-0 flex-1 overflow-y-auto">
                <WidthMeasurer class="flex flex-col gap-2 px-2">
                    {widthBudgetInPixels => (
                        <Show when={history()} keyed>
                            {currentHistory => (
                                <ObjectSelectionContext
                                    value={currentHistory.objectSelection}
                                >
                                    <Show
                                        when={
                                            currentHistory.objects().length > 0
                                        }
                                        fallback={
                                            <p class="rounded-2xl border border-line-subtle bg-surface-sunken p-3 text-sm text-fg-muted">
                                                {translate(
                                                    Phrase.NoProperties,
                                                    undefined,
                                                )}
                                            </p>
                                        }
                                    >
                                        <For
                                            each={currentHistory.objects()}
                                            keyed={false}
                                        >
                                            {(object, index) => (
                                                <PropertyRow
                                                    object={object()}
                                                    index={index}
                                                    siblingCount={
                                                        currentHistory.objects()
                                                            .length
                                                    }
                                                    widthBudgetInPixels={Math.max(
                                                        widthBudgetInPixels()
                                                            - REMOVE_BUTTON_SPACE,
                                                        0,
                                                    )}
                                                    setObject={newObject => {
                                                        if (
                                                            newObject
                                                            === undefined
                                                        ) {
                                                            removeProperty(
                                                                index,
                                                            );
                                                            return;
                                                        }

                                                        const result =
                                                            currentHistory.pushObject(
                                                                index,
                                                                newObject,
                                                            );

                                                        if (
                                                            result
                                                            === NoObjectAtIndex
                                                        ) {
                                                            // The non-keyed row can
                                                            // outlive its index when the
                                                            // property list changes
                                                            // under it. That is a stale
                                                            // row, so its edit is
                                                            // ignored.
                                                            return;
                                                        }
                                                    }}
                                                    remove={() =>
                                                        removeProperty(index)
                                                    }
                                                />
                                            )}
                                        </For>
                                    </Show>
                                </ObjectSelectionContext>
                            )}
                        </Show>
                    )}
                </WidthMeasurer>
            </div>
        </div>
    );
};
