import CableIcon from "@lucide/solid/icons/cable";
import ChevronRightIcon from "@lucide/solid/icons/chevron-right";
import FlaskConicalIcon from "@lucide/solid/icons/flask-conical";
import PlusIcon from "@lucide/solid/icons/plus";
import UnplugIcon from "@lucide/solid/icons/unplug";
import {createMemo, Errored, Loading, Show} from "solid-js";

import * as backend from "@/backend/api";
import {
    useConnectionOperations,
    useConnectionState,
    useTranslate,
} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {View} from "@/state/common";
import {
    useOpenEvaluateDocument,
    useShowView,
} from "@/ui/documents/documentActions";

import Button, {ButtonSeverity} from "../reuse/Button";
import {createAsyncAction} from "../reuse/createAsyncAction";
import ErrorNotice from "../reuse/ErrorNotice";

export default () => {
    const translate = useTranslate();
    const [connections] = useConnectionState();
    const connectionOperations = useConnectionOperations();
    const openEvaluateDocument = useOpenEvaluateDocument();
    const showView = useShowView();

    const userName = createMemo(async () => {
        if (backend.isApp()) return backend.osUserFullName();
        return undefined;
    });

    const isConnected = () => connections().isConnected();

    const connectionName = () =>
        connections().lastUsedConnection()?.name
        || translate(Phrase.UnnamedConnection, undefined);

    const connectionLabel = () =>
        translate(isConnected() ? Phrase.DisconnectFrom : Phrase.ConnectTo, {
            forName: connectionName(),
        });

    const connectionAction = createAsyncAction(async () => {
        if (isConnected()) {
            await connectionOperations.disconnect();
            return;
        }

        const connectionIndex = connections().lastUsedConnectionIndex;
        if (connectionIndex === undefined) return;

        await connectionOperations.connect(connectionIndex);
    });

    return (
        <div class="@container flex min-h-0 grow flex-col items-center justify-center gap-8 overflow-y-auto p-8 text-center">
            <h2 class="text-3xl font-semibold tracking-tight text-balance text-fg-strong">
                {translate(Phrase.WelcomeBack, undefined)}
                {/*
                 * Only the name is async; the greeting itself is stable chrome
                 * and stays outside the boundary.
                 */}
                <Loading fallback={null}>
                    <Errored
                        fallback={error => {
                            // A function fallback suppresses the boundary's own
                            // console log, so keep the error visible there.
                            console.error(error());

                            return (
                                <span
                                    class="text-danger-fg"
                                    title={String(error())}
                                >
                                    {" "}
                                    (
                                    {translate(
                                        Phrase.UserNameLoadFailed,
                                        undefined,
                                    )}
                                    )
                                </span>
                            );
                        }}
                    >
                        <Show when={userName()} keyed>
                            {name => `, ${name}`}
                        </Show>
                    </Errored>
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
                            && connections().lastUsedConnectionIndex
                                === undefined)
                    }
                    onClick={() => void connectionAction.run()}
                >
                    <UnplugIcon class="shrink-0" />
                    <span>{connectionLabel()}</span>
                </Button>
                <Button
                    class="relative flex w-full items-center justify-center gap-2 p-4 text-base leading-tight"
                    severity={ButtonSeverity.Secondary}
                    onClick={() => showView(View.Connections)}
                >
                    <CableIcon class="shrink-0" />
                    <span>{translate(Phrase.Connections, undefined)}</span>
                    <ChevronRightIcon class="absolute top-1/2 right-4 shrink-0 -translate-y-1/2" />
                </Button>
            </div>

            <Show when={isConnected()}>
                <div class="w-full max-w-xl">
                    <Button
                        class="flex w-full items-center justify-center gap-2 p-4 text-base leading-tight"
                        severity={ButtonSeverity.Secondary}
                        onClick={() => openEvaluateDocument()}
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
