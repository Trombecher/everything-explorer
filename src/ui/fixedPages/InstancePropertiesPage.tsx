import ArchiveIcon from "@lucide/solid/icons/archive";
import DatabasePlusIcon from "@lucide/solid/icons/database-plus";
import LoaderCircleIcon from "@lucide/solid/icons/loader-circle";
import Settings2Icon from "@lucide/solid/icons/settings-2";
import TagsIcon from "@lucide/solid/icons/tags";
import TrashIcon from "@lucide/solid/icons/trash";
import {type JSX} from "@solidjs/web";
import {createSignal, Show} from "solid-js";

import type {ConnectionClient} from "@/connect";
import {
    isRetiredFailure,
    requestFailureDetail,
    type RequestFailure,
} from "@/connect/errors";
import {useWorkspaceState, useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {assertNever} from "@/util";

import Button, {ButtonSeverity} from "../reuse/Button";
import ConfirmDialog from "../reuse/ConfirmDialog";
import ContentColumn from "../reuse/ContentColumn";
import {createAsyncAction} from "../reuse/createAsyncAction";
import ErrorNotice from "../reuse/ErrorNotice";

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
): Promise<void | RequestFailure> => {
    switch (change) {
        case KnowledgeChange.AddBase:
            return client.addBaseKnowledge(false);
        case KnowledgeChange.AddBaseWithNames:
            return client.addBaseKnowledge(true);
        case KnowledgeChange.Clear:
            return client.clearKnowledge();
        default:
            return assertNever(change);
    }
};

const KnowledgeActionButton = (props: {
    readonly change: KnowledgeChange;
    readonly label: Phrase;
    readonly busyLabel: Phrase;
    readonly icon: JSX.Element;
    readonly busy: KnowledgeChange | undefined;
    readonly disabled: boolean;
    readonly severity?: ButtonSeverity;
    readonly onClick: (change: KnowledgeChange) => void;
}) => {
    const translate = useTranslate();

    const isBusy = () => props.busy === props.change;

    const translatedLabel = () =>
        translate(isBusy() ? props.busyLabel : props.label, undefined);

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
    const [workspace] = useWorkspaceState();
    const translate = useTranslate();

    const [busy, setBusy] = createSignal<BusyOperation | undefined>();
    const [pendingChange, setPendingChange] = createSignal<
        KnowledgeChange | undefined
    >();

    /**
     * One action serializes every knowledge-base mutation, so the buttons can
     * only ever run one operation at a time. `createAsyncAction` also drops
     * duplicate calls that arrive while a run is still in flight.
     */
    const action = createAsyncAction(
        async (operation: Operation): Promise<void | RequestFailure> => {
            setBusy(
                operation.kind === OperationKind.Change
                    ? operation.change
                    : CompactBusy,
            );

            try {
                const result =
                    operation.kind === OperationKind.Compact
                        ? await operation.client.compact()
                        : await changeKnowledge(
                              operation.client,
                              operation.change,
                          );

                // A retired client is stale work from a connection switch: no
                // error notice, the source reload after the switch reseeds the
                // view.
                return isRetiredFailure(result) ? undefined : result;
            } finally {
                setBusy(undefined);
            }
        },
        requestFailureDetail,
    );

    const run = (change: KnowledgeChange) => {
        const current = workspace();
        if (current.isBusy()) return;

        const connectionClient = current.connectionClient;
        if (!connectionClient) return;

        void action.run({
            kind: OperationKind.Change,
            change,
            client: connectionClient,
        });
    };

    /**
     * Every knowledge-base mutation changes data in bulk, so the buttons only
     * arm the operation and the dialog below asks for confirmation first.
     */
    const requestChange = (change: KnowledgeChange) => {
        setPendingChange(change);
    };

    const confirmChange = () => {
        const change = pendingChange();
        if (change === undefined) return;

        run(change);
    };

    const confirmationDescription = () => {
        const change = pendingChange();

        if (change === undefined) return undefined;

        switch (change) {
            case KnowledgeChange.AddBase:
                return Phrase.ConfirmAddBaseKnowledge;
            case KnowledgeChange.AddBaseWithNames:
                return Phrase.ConfirmAddBaseKnowledgeWithNames;
            case KnowledgeChange.Clear:
                return Phrase.ConfirmClearKnowledge;
            default:
                return assertNever(change);
        }
    };

    const compact = () => {
        const current = workspace();
        if (current.isBusy()) return;

        const connectionClient = current.connectionClient;
        if (!connectionClient) return;

        void action.run({
            kind: OperationKind.Compact,
            client: connectionClient,
        });
    };

    const disabled = () =>
        workspace().isBusy()
        || workspace().connectionClient === undefined
        || busy() !== undefined
        || action.pending();

    const knowledgeBusy = (): KnowledgeChange | undefined => {
        const current = busy();
        return current === CompactBusy ? undefined : current;
    };

    return (
        <div class="my-2 min-h-0 w-full min-w-0 grow overflow-y-auto rounded-4xl border border-line-subtle bg-surface-panel p-4 corner-superellipse">
            <ContentColumn>
                <div class="mb-4 flex items-center gap-2">
                    <Settings2Icon />
                    <h2 class="text-2xl font-semibold tracking-tight text-fg-strong">
                        {translate(Phrase.InstanceProperties, undefined)}
                    </h2>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <Button
                        disabled={disabled()}
                        onClick={compact}
                        class="flex gap-0.5"
                    >
                        <Show
                            when={busy() === CompactBusy}
                            fallback={<ArchiveIcon />}
                        >
                            <LoaderCircleIcon class="animate-spin" />
                        </Show>
                        <span class="px-1">
                            {translate(Phrase.Compact, undefined)}
                        </span>
                    </Button>
                    <KnowledgeActionButton
                        change={KnowledgeChange.AddBase}
                        label={Phrase.AddBaseKnowledge}
                        busyLabel={Phrase.AddingBaseKnowledge}
                        icon={<DatabasePlusIcon />}
                        busy={knowledgeBusy()}
                        disabled={disabled()}
                        onClick={requestChange}
                    />
                    <KnowledgeActionButton
                        change={KnowledgeChange.AddBaseWithNames}
                        label={Phrase.AddBaseKnowledgeWithNames}
                        busyLabel={Phrase.AddingBaseKnowledgeWithNames}
                        icon={<TagsIcon />}
                        busy={knowledgeBusy()}
                        disabled={disabled()}
                        onClick={requestChange}
                    />
                    <KnowledgeActionButton
                        change={KnowledgeChange.Clear}
                        label={Phrase.ClearKnowledge}
                        busyLabel={Phrase.ClearingKnowledge}
                        icon={<TrashIcon />}
                        busy={knowledgeBusy()}
                        disabled={disabled()}
                        severity={ButtonSeverity.Danger}
                        onClick={requestChange}
                    />
                </div>

                <ConfirmDialog
                    open={pendingChange() !== undefined}
                    onOpenChange={open => {
                        if (!open) setPendingChange(undefined);
                    }}
                    title={Phrase.ConfirmActionTitle}
                    description={confirmationDescription()}
                    confirmLabel={Phrase.Confirm}
                    severity={
                        pendingChange() === KnowledgeChange.Clear
                            ? ButtonSeverity.Danger
                            : undefined
                    }
                    onConfirm={confirmChange}
                />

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
            </ContentColumn>
        </div>
    );
};
