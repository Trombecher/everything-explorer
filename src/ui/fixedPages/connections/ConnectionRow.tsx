import {TextField} from "@kobalte/core/text-field";
import GlobeIcon from "@lucide/solid/icons/globe";
import MonitorPcIcon from "@lucide/solid/icons/monitor-pc";
import {Match, Show, Switch} from "solid-js";

import {useTranslate, useWorkspaceState} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {
    connectionPath,
    type Connection,
    type ConnectionId,
    LocalConnection,
    TransitionType,
    type TransitionFailure,
} from "@/state/app";
import Button, {ButtonSeverity} from "@/ui/reuse/Button";
import {createAsyncAction} from "@/ui/reuse/createAsyncAction";
import DeleteButton from "@/ui/reuse/DeleteButton";
import ErrorNotice from "@/ui/reuse/ErrorNotice";
import {
    describeTransitionFailure,
    transitionFailure,
} from "@/ui/workspaceTransitions";
import {assertNever} from "@/util";

namespace RowOperation {
    export const Connect = Symbol();
    export const Disconnect = Symbol();
    export const Remove = Symbol();
}

type RowOperation =
    | typeof RowOperation.Connect
    | typeof RowOperation.Disconnect
    | typeof RowOperation.Remove;

export default (props: {readonly connection: Connection}) => {
    const [workspace, requestTransition] = useWorkspaceState();
    const translate = useTranslate();

    const isConnected = () =>
        workspace().isConnected()
        && workspace().activeConnectionId() === props.connection.id;

    /**
     * One action serializes every operation of this row, so a double click
     * cannot start two connects and the buttons can be disabled together while
     * one operation is pending.
     */
    const rowAction = createAsyncAction(
        async (
            operation: RowOperation,
            connectionId: ConnectionId,
        ): Promise<TransitionFailure | undefined> => {
            switch (operation) {
                case RowOperation.Connect:
                    return transitionFailure(
                        await requestTransition({
                            type: TransitionType.Connect,
                            connectionId,
                        }),
                    );
                case RowOperation.Disconnect:
                    return transitionFailure(
                        await requestTransition({
                            type: TransitionType.Disconnect,
                        }),
                    );
                case RowOperation.Remove:
                    return transitionFailure(
                        await requestTransition({
                            type: TransitionType.RemoveConnection,
                            connectionId,
                        }),
                    );
                default:
                    return assertNever(operation);
            }
        },
        describeTransitionFailure,
    );

    const typeLabel = () =>
        translate(
            props.connection instanceof LocalConnection
                ? Phrase.Local
                : Phrase.Remote,
            undefined,
        );

    return (
        <div
            class={[
                "flex flex-wrap items-center gap-3 rounded-3xl border p-3 transition corner-superellipse",
                {
                    "border-primary bg-primary-subtle": isConnected(),
                    "border-surface-panel-line hover:border-surface-raised-strong-line":
                        !isConnected(),
                },
            ]}
        >
            <div class="flex shrink-0 flex-col items-center gap-0.5">
                <Switch>
                    <Match when={props.connection instanceof LocalConnection}>
                        <MonitorPcIcon
                            class="size-5 shrink-0 text-fg-muted"
                            aria-hidden="true"
                        />
                    </Match>
                    <Match
                        when={!(props.connection instanceof LocalConnection)}
                    >
                        <GlobeIcon
                            class="size-5 shrink-0 text-fg-muted"
                            aria-hidden="true"
                        />
                    </Match>
                </Switch>
                <span class="text-xs font-medium whitespace-nowrap text-fg-muted">
                    {typeLabel()}
                </span>
            </div>

            <div class="flex min-w-32 flex-1 flex-col">
                <TextField
                    class="min-w-0"
                    value={props.connection.name}
                    onChange={newName => {
                        void requestTransition({
                            type: TransitionType.RenameConnection,
                            connectionId: props.connection.id,
                            name: newName,
                        });
                    }}
                >
                    <TextField.Input
                        class="w-full rounded-lg bg-transparent px-1 py-0.5 text-sm font-semibold text-fg outline-none placeholder:font-normal placeholder:text-fg-subtle hover:bg-surface-raised focus:bg-surface-raised"
                        disabled={workspace().isBusy()}
                        placeholder={translate(
                            Phrase.UnnamedConnection,
                            undefined,
                        )}
                    />
                </TextField>

                <p
                    class="mt-1.5 truncate px-1 font-mono text-xs text-fg-muted"
                    title={connectionPath(props.connection)}
                >
                    {connectionPath(props.connection)}
                </p>
            </div>

            <div class="ml-auto flex shrink-0 flex-wrap items-center gap-2">
                <Show when={isConnected()}>
                    <span class="flex shrink-0 items-center gap-1 text-xs font-medium whitespace-nowrap text-primary-fg">
                        <span class="size-1.5 rounded-full bg-primary" />
                        {translate(Phrase.Connected, undefined)}
                    </span>
                </Show>

                <Button
                    class="shrink-0 text-sm"
                    severity={
                        isConnected()
                            ? ButtonSeverity.Danger
                            : ButtonSeverity.Primary
                    }
                    onClick={() => {
                        const operation = isConnected()
                            ? RowOperation.Disconnect
                            : RowOperation.Connect;

                        void rowAction.run(operation, props.connection.id);
                    }}
                    disabled={workspace().isBusy() || rowAction.pending()}
                >
                    <span class="px-2">
                        {translate(
                            isConnected() ? Phrase.Disconnect : Phrase.Connect,
                            undefined,
                        )}
                    </span>
                </Button>

                <DeleteButton
                    label={Phrase.DeleteConnection}
                    onClick={() => {
                        void rowAction.run(
                            RowOperation.Remove,
                            props.connection.id,
                        );
                    }}
                    disabled={workspace().isBusy() || rowAction.pending()}
                />
            </div>

            <Show when={rowAction.error()}>
                {message => (
                    <div class="basis-full">
                        <ErrorNotice
                            error={message()}
                            title={Phrase.ConnectionOperationFailed}
                        />
                    </div>
                )}
            </Show>
        </div>
    );
};
