import CableIcon from "@lucide/solid/icons/cable";
import ChevronRightIcon from "@lucide/solid/icons/chevron-right";
import FlaskConicalIcon from "@lucide/solid/icons/flask-conical";
import PlusIcon from "@lucide/solid/icons/plus";
import UnplugIcon from "@lucide/solid/icons/unplug";
import {createMemo, Loading, Show} from "solid-js";

import * as backend from "@/backend/api";
import {
    useConnectionOperations,
    useWorkspaceState,
    useTranslate,
} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {PageType, isCurrentPageError} from "@/state/app";
import {
    ConnectionOperationFailure,
    describeConnectionOperationFailure,
} from "@/ui/connectionOperations";
import {useOpenEvaluateTabPage} from "@/ui/tabPages/tabPageActions";

import Button, {ButtonSeverity} from "../reuse/Button";
import {createAsyncAction} from "../reuse/createAsyncAction";
import ErrorNotice from "../reuse/ErrorNotice";

/**
 * The user name is unavailable because the IPC request failed.
 *
 * `undefined` is reserved for "not running in the app", where there is no user
 * name to load at all.
 */
const UserNameUnavailable: unique symbol = Symbol();

const isUserNameUnavailable = (value: string | symbol): value is symbol =>
    value === UserNameUnavailable;

export default () => {
    const translate = useTranslate();
    const [workspace, setWorkspace] = useWorkspaceState();
    const connectionOperations = useConnectionOperations();
    const openEvaluateTabPage = useOpenEvaluateTabPage();

    const userName = createMemo<
        string | undefined | typeof UserNameUnavailable
    >(async () => {
        if (!backend.isApp()) return undefined;

        try {
            return await backend.osUserFullName();
        } catch {
            return UserNameUnavailable;
        }
    });

    const isConnected = () => workspace().isConnected();

    const connectionName = () =>
        workspace().lastUsedConnection()?.name
        || translate(Phrase.UnnamedConnection, undefined);

    const connectionLabel = () =>
        translate(isConnected() ? Phrase.DisconnectFrom : Phrase.ConnectTo, {
            forName: connectionName(),
        });

    const showConnections = () => {
        setWorkspace(current => {
            const next = current.withCurrentPage({type: PageType.Connections});

            if (isCurrentPageError(next)) {
                // Proven unreachable: Connections is a fixed page that never
                // requires a connection, and the tab page failures only apply
                // to tab pages.

                throw new Error(
                    "there is a bug in showConnections; invariant `Connections is always showable` is violated",
                );
            }

            return next;
        });
    };

    const connectionAction = createAsyncAction(
        async (): Promise<void | ConnectionOperationFailure> => {
            if (isConnected()) return connectionOperations.disconnect();

            const connectionIndex = workspace().lastUsedConnectionIndex;
            if (connectionIndex === undefined) return;

            return connectionOperations.connect(connectionIndex);
        },
        describeConnectionOperationFailure,
    );

    return (
        <div class="@container flex min-h-0 grow flex-col items-center justify-center gap-8 overflow-y-auto p-8 text-center">
            <h2 class="text-3xl font-semibold tracking-tight text-balance text-fg-strong">
                {translate(Phrase.WelcomeBack, undefined)}
                {/*
                 * Only the name is async; the greeting itself is stable chrome
                 * and stays outside the boundary.
                 */}
                <Loading fallback={null}>
                    <Show when={userName()} keyed>
                        {name =>
                            isUserNameUnavailable(name) ? (
                                <span
                                    class="text-danger-fg"
                                    title={translate(
                                        Phrase.UserNameLoadFailed,
                                        undefined,
                                    )}
                                >
                                    {" "}
                                    (
                                    {translate(
                                        Phrase.UserNameLoadFailed,
                                        undefined,
                                    )}
                                    )
                                </span>
                            ) : (
                                `, ${name}`
                            )
                        }
                    </Show>
                </Loading>
                !
            </h2>

            <div class="grid w-full max-w-xl grid-cols-2 gap-3 @max-sm:grid-cols-1">
                <Button
                    class="flex w-full items-center justify-center gap-2 p-4 text-base leading-tight"
                    severity={
                        isConnected()
                            ? ButtonSeverity.Danger
                            : ButtonSeverity.Primary
                    }
                    disabled={
                        connectionAction.pending()
                        || (!isConnected()
                            && workspace().lastUsedConnectionIndex
                                === undefined)
                    }
                    onClick={() => void connectionAction.run()}
                >
                    <UnplugIcon class="shrink-0" />
                    <span>{connectionLabel()}</span>
                </Button>
                <Button
                    class="flex w-full items-center justify-center gap-2 p-4 text-base leading-tight"
                    severity={ButtonSeverity.Secondary}
                    onClick={showConnections}
                >
                    <CableIcon class="shrink-0" />
                    <span>{translate(Phrase.Connections, undefined)}</span>
                    <ChevronRightIcon class="shrink-0" />
                </Button>
            </div>

            <Show when={isConnected()}>
                <div class="w-full max-w-xl">
                    <Button
                        class="flex w-full items-center justify-center gap-2 p-4 text-base leading-tight"
                        severity={ButtonSeverity.Secondary}
                        onClick={() => openEvaluateTabPage()}
                    >
                        <PlusIcon class="shrink-0" />
                        <FlaskConicalIcon class="shrink-0" />
                        <span>
                            {translate(Phrase.NewEvaluationTab, undefined)}
                        </span>
                    </Button>
                </div>
            </Show>

            <Show when={connectionAction.error()}>
                {message => (
                    <div class="w-full max-w-xl text-left">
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
