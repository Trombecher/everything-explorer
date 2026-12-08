import {TextField} from "@kobalte/core/text-field";
import GlobeIcon from "@lucide/solid/icons/globe";
import MonitorPcIcon from "@lucide/solid/icons/monitor-pc";
import {Match, Show, Switch} from "solid-js";

import {
    useConnectionOperations,
    useConnectionState,
    useTranslate,
} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {type Connection, LocalConnection} from "@/state/app";
import {
    type ConnectionOperationFailure,
    describeConnectionOperationFailure,
} from "@/ui/connectionOperations";
import Button, {ButtonSeverity} from "@/ui/reuse/Button";
import {createAsyncAction} from "@/ui/reuse/createAsyncAction";
import DeleteButton from "@/ui/reuse/DeleteButton";
import ErrorNotice from "@/ui/reuse/ErrorNotice";
import {assertNever} from "@/util";

const connectionPath = (connection: Connection) =>
    connection instanceof LocalConnection
        ? connection.filePath
        : connection.url;

namespace RowOperation {
    export const Connect = Symbol();
    export const Disconnect = Symbol();
    export const Remove = Symbol();
}

type RowOperation =
    | typeof RowOperation.Connect
    | typeof RowOperation.Disconnect
    | typeof RowOperation.Remove;

export default (props: {
    readonly connection: Connection;
    readonly connectionIndex: number;
}) => {
    const [connections] = useConnectionState();
    const connectionOperations = useConnectionOperations();
    const translate = useTranslate();

    const isConnected = () =>
        connections().isConnected()
        && connections().lastUsedConnectionIndex === props.connectionIndex;

    /**
     * One action serializes every operation of this row, so a double click
     * cannot start two connects and the buttons can be disabled together while
     * one operation is pending.
     */
    const rowAction = createAsyncAction(
        async (
            operation: RowOperation,
            connectionIndex: number,
        ): Promise<void | ConnectionOperationFailure> => {
            switch (operation) {
                case RowOperation.Connect:
                    return connectionOperations.connect(connectionIndex);
                case RowOperation.Disconnect:
                    return connectionOperations.disconnect();
                case RowOperation.Remove:
                    return connectionOperations.remove(connectionIndex);
                default:
                    return assertNever(operation);
            }
        },
        describeConnectionOperationFailure,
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
                "flex flex-wrap items-center gap-3 rounded-3xl border p-3 transition",
                {
                    "border-primary bg-primary-subtle": isConnected(),
                    "border-line-subtle hover:border-line-strong":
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

            <div class="flex min-w-0 flex-1 flex-col">
                <TextField
                    class="min-w-0"
                    value={props.connection.name}
                    onChange={newName =>
                        connectionOperations.rename(
                            props.connectionIndex,
                            newName,
                        )
                    }
                >
                    <TextField.Input
                        class="w-full rounded-lg bg-transparent px-1 py-0.5 text-sm font-semibold text-fg outline-none placeholder:font-normal placeholder:text-fg-subtle hover:bg-surface-hover focus:bg-surface-hover"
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
                    // Capture both the operation and the index synchronously.
                    // The list is non-keyed, so this row is reused for another
                    // connection when the list changes; re-reading the index
                    // after an await could target the wrong connection.
                    const connectionIndex = props.connectionIndex;
                    const operation = isConnected()
                        ? RowOperation.Disconnect
                        : RowOperation.Connect;

                    void rowAction.run(operation, connectionIndex);
                }}
                disabled={rowAction.pending()}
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
                    const connectionIndex = props.connectionIndex;
                    void rowAction.run(RowOperation.Remove, connectionIndex);
                }}
                disabled={rowAction.pending()}
            />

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
