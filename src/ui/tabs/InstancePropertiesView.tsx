import DatabasePlusIcon from "@lucide/solid/icons/database-plus";
import LoaderCircleIcon from "@lucide/solid/icons/loader-circle";
import Settings2Icon from "@lucide/solid/icons/settings-2";
import TagsIcon from "@lucide/solid/icons/tags";
import TrashIcon from "@lucide/solid/icons/trash";
import {type JSX} from "@solidjs/web";
import {createSignal, Show} from "solid-js";

import type {ConnectionClient} from "@/connect";
import {useConnections, usePreferences} from "@/context";
import {baseKnowledge, baseKnowledgeWithNames} from "@/generated/baseKnowledge";
import {Phrase} from "@/i18n/phrases";

import Button, {ButtonSeverity} from "../reuse/Button";
import {createAsyncAction} from "../reuse/createAsyncAction";
import ErrorNotice from "../reuse/ErrorNotice";
import {addBaseKnowledge} from "./addBaseKnowledge";

namespace KnowledgeChange {
    export const AddBase = Symbol();
    export const AddBaseWithNames = Symbol();
    export const Clear = Symbol();
}

type KnowledgeChange =
    | typeof KnowledgeChange.AddBase
    | typeof KnowledgeChange.AddBaseWithNames
    | typeof KnowledgeChange.Clear;

namespace OperationKind {
    export const Change = Symbol();
    export const Compact = Symbol();
}

type Operation =
    | {
          readonly kind: typeof OperationKind.Change;
          readonly change: KnowledgeChange;
          readonly client: ConnectionClient;
      }
    | {
          readonly kind: typeof OperationKind.Compact;
          readonly client: ConnectionClient;
      };

const CompactBusy = Symbol();

type BusyOperation = KnowledgeChange | typeof CompactBusy;

const changeKnowledge = async (
    client: ConnectionClient,
    change: KnowledgeChange,
) => {
    switch (change) {
        case KnowledgeChange.AddBase:
            await addBaseKnowledge(client, baseKnowledge);
            break;
        case KnowledgeChange.AddBaseWithNames:
            await addBaseKnowledge(client, baseKnowledgeWithNames);
            break;
        case KnowledgeChange.Clear:
            await client.clearKnowledge();
            break;
    }
};

const KnowledgeActionButton = (props: {
    change: KnowledgeChange;
    label: Phrase;
    busyLabel: Phrase;
    icon: JSX.Element;
    busy: KnowledgeChange | undefined;
    disabled: boolean;
    severity?: ButtonSeverity;
    onClick: (change: KnowledgeChange) => void;
}) => {
    const preferences = usePreferences();

    const isBusy = () => props.busy === props.change;

    const translatedLabel = () =>
        preferences.translate(
            isBusy() ? props.busyLabel : props.label,
            undefined,
        );

    return (
        <Button
            severity={props.severity}
            disabled={props.disabled || isBusy()}
            onClick={() => props.onClick(props.change)}
            aria-label={translatedLabel()}
            class="flex gap-0.5"
        >
            <Show when={isBusy()} fallback={props.icon}>
                <LoaderCircleIcon class="animate-spin" />
            </Show>
            <span class="px-1">{translatedLabel()}</span>
        </Button>
    );
};

export default () => {
    const connections = useConnections();
    const preferences = usePreferences();

    const [busy, setBusy] = createSignal<BusyOperation | undefined>();

    /**
     * One action serializes every knowledge-base mutation, so the buttons can
     * only ever run one operation at a time. `createAsyncAction` also drops
     * duplicate calls that arrive while a run is still in flight.
     */
    const action = createAsyncAction(async (operation: Operation) => {
        setBusy(
            operation.kind === OperationKind.Change
                ? operation.change
                : CompactBusy,
        );

        try {
            if (operation.kind === OperationKind.Compact) {
                await operation.client.compact();
            } else {
                await changeKnowledge(operation.client, operation.change);
            }
        } finally {
            setBusy(undefined);
        }
    });

    const run = (change: KnowledgeChange) => {
        const connectionClient = connections.connectionClient();
        if (!connectionClient) return;

        void action.run({
            kind: OperationKind.Change,
            change,
            client: connectionClient,
        });
    };

    const compact = () => {
        const connectionClient = connections.connectionClient();
        if (!connectionClient) return;

        void action.run({
            kind: OperationKind.Compact,
            client: connectionClient,
        });
    };

    const disabled = () =>
        connections.connectionClient() === undefined
        || busy() !== undefined
        || action.pending();

    const knowledgeBusy = (): KnowledgeChange | undefined => {
        const current = busy();
        return current === CompactBusy ? undefined : current;
    };

    return (
        <div class="mx-auto my-2 min-h-0 max-w-3xl grow overflow-y-auto rounded-4xl border border-line-subtle bg-surface-panel p-4">
            <div class="mb-4 flex items-center gap-2">
                <Settings2Icon />
                <h2 class="text-2xl font-semibold tracking-tight text-fg-strong">
                    {preferences.translate(
                        Phrase.InstanceProperties,
                        undefined,
                    )}
                </h2>
            </div>
            <div class="flex flex-wrap items-center gap-2">
                <Button disabled={disabled()} onClick={compact}>
                    <Show when={busy() === CompactBusy}>
                        <LoaderCircleIcon class="animate-spin" />
                    </Show>
                    <span class="px-1">
                        {preferences.translate(Phrase.Compact, undefined)}
                    </span>
                </Button>
                <KnowledgeActionButton
                    change={KnowledgeChange.AddBase}
                    label={Phrase.AddBaseKnowledge}
                    busyLabel={Phrase.AddingBaseKnowledge}
                    icon={<DatabasePlusIcon />}
                    busy={knowledgeBusy()}
                    disabled={disabled()}
                    onClick={run}
                />
                <KnowledgeActionButton
                    change={KnowledgeChange.AddBaseWithNames}
                    label={Phrase.AddBaseKnowledgeWithNames}
                    busyLabel={Phrase.AddingBaseKnowledgeWithNames}
                    icon={<TagsIcon />}
                    busy={knowledgeBusy()}
                    disabled={disabled()}
                    onClick={run}
                />
                <KnowledgeActionButton
                    change={KnowledgeChange.Clear}
                    label={Phrase.ClearKnowledge}
                    busyLabel={Phrase.ClearingKnowledge}
                    icon={<TrashIcon />}
                    busy={knowledgeBusy()}
                    disabled={disabled()}
                    severity={ButtonSeverity.Danger}
                    onClick={run}
                />
            </div>

            <Show when={action.error()}>
                {error => (
                    <div class="mt-4">
                        <ErrorNotice
                            error={error()}
                            title={Phrase.KnowledgeOperationFailed}
                        />
                    </div>
                )}
            </Show>
        </div>
    );
};
