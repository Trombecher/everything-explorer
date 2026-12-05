import CableIcon from "@lucide/solid/icons/cable";
import UnplugIcon from "@lucide/solid/icons/unplug";
import {Show} from "solid-js";

import {
    useConnectionOperations,
    useConnectionState,
    useTranslate,
} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {Tab} from "@/state/common";

import Button, {ButtonSeverity} from "../reuse/Button";
import TabButton from "./TabButton";

export default (props: {compact?: boolean}) => {
    const [connections] = useConnectionState();
    const connectionOperations = useConnectionOperations();
    const translate = useTranslate();

    const isConnected = () => connections().isConnected();

    return (
        <div class="rounded-4xl border border-line-subtle bg-surface-panel p-2">
            <Show when={!props.compact}>
                <h2 class="m-2 font-semibold">
                    {translate(Phrase.Connection, undefined)}
                </h2>
            </Show>
            <Button
                class={`flex items-center justify-center gap-2 text-sm ${props.compact ? "mx-auto px-1.5! py-1.5!" : "w-full"}`}
                severity={
                    isConnected()
                        ? ButtonSeverity.Danger
                        : ButtonSeverity.Primary
                }
                title={
                    props.compact
                        ? translate(
                              isConnected()
                                  ? Phrase.Disconnect
                                  : Phrase.Connect,
                              undefined,
                          )
                        : undefined
                }
                aria-label={
                    props.compact
                        ? translate(
                              isConnected()
                                  ? Phrase.Disconnect
                                  : Phrase.Connect,
                              undefined,
                          )
                        : undefined
                }
                onClick={() => {
                    // The compact sidebar has no room for an inline error, so
                    // report a failed attempt to the console instead of letting
                    // the promise reject unhandled.
                    if (isConnected()) {
                        void connectionOperations
                            .disconnect()
                            .catch(cause =>
                                console.error("failed to disconnect", cause),
                            );
                    } else {
                        const connectionIndex =
                            connections().lastUsedConnectionIndex;

                        if (
                            connectionIndex !== undefined
                            && connections().connections.length > 0
                        ) {
                            void connectionOperations
                                .connect(connectionIndex)
                                .catch(cause =>
                                    console.error("failed to connect", cause),
                                );
                        }
                    }
                }}
            >
                <UnplugIcon class="ml-0.5 shrink-0" />
                <Show when={!props.compact}>
                    <span class="overflow-hidden py-1 pr-2 text-ellipsis whitespace-nowrap">
                        {translate(
                            isConnected()
                                ? Phrase.DisconnectFrom
                                : Phrase.ConnectTo,
                            {
                                forName:
                                    connections().lastUsedConnection()?.name
                                    ?? "",
                            },
                        )}
                    </span>
                </Show>
            </Button>
            <div class="mt-1">
                <TabButton
                    compact={props.compact}
                    icon={<CableIcon />}
                    tab={Tab.Connections}
                />
            </div>
        </div>
    );
};
