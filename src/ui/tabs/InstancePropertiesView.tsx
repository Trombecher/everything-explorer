import DatabasePlusIcon from "@lucide/solid/icons/database-plus";
import LoaderCircleIcon from "@lucide/solid/icons/loader-circle";
import Settings2Icon from "@lucide/solid/icons/settings-2";
import TagsIcon from "@lucide/solid/icons/tags";
import TrashIcon from "@lucide/solid/icons/trash";
import {type JSX} from "@solidjs/web";
import {createSignal, Show} from "solid-js";

import {useConnections, usePreferences} from "@/context";
import {baseKnowledge, baseKnowledgeWithNames} from "@/generated/baseKnowledge";
import {Phrase} from "@/i18n/phrases";

import Button, {ButtonSeverity} from "../reuse/Button";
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

    const [busy, setBusy] = createSignal<KnowledgeChange | undefined>();

    const run = async (change: KnowledgeChange) => {
        const connectionClient = connections.connectionClient();
        if (!connectionClient || busy()) return;

        setBusy(change);
        try {
            switch (change) {
                case KnowledgeChange.AddBase:
                    await addBaseKnowledge(connectionClient, baseKnowledge);
                    break;
                case KnowledgeChange.AddBaseWithNames:
                    await addBaseKnowledge(
                        connectionClient,
                        baseKnowledgeWithNames,
                    );
                    break;
                case KnowledgeChange.Clear:
                    await connectionClient.clearKnowledge();
                    break;
            }
        } catch (error) {
            console.error("failed to change knowledge base", error);
        } finally {
            setBusy(undefined);
        }
    };

    const disabled = () =>
        connections.connectionClient() === undefined || busy() !== undefined;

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
                <Button
                    disabled={disabled()}
                    onClick={() => {
                        const connectionClient = connections.connectionClient();
                        if (!connectionClient) return;

                        void connectionClient.compact().catch(error => {
                            console.error(
                                "failed to compact knowledge base",
                                error,
                            );
                        });
                    }}
                >
                    <span class="px-1">
                        {preferences.translate(Phrase.Compact, undefined)}
                    </span>
                </Button>
                <KnowledgeActionButton
                    change={KnowledgeChange.AddBase}
                    label={Phrase.AddBaseKnowledge}
                    busyLabel={Phrase.AddingBaseKnowledge}
                    icon={<DatabasePlusIcon />}
                    busy={busy()}
                    disabled={disabled()}
                    onClick={change => void run(change)}
                />
                <KnowledgeActionButton
                    change={KnowledgeChange.AddBaseWithNames}
                    label={Phrase.AddBaseKnowledgeWithNames}
                    busyLabel={Phrase.AddingBaseKnowledgeWithNames}
                    icon={<TagsIcon />}
                    busy={busy()}
                    disabled={disabled()}
                    onClick={change => void run(change)}
                />
                <KnowledgeActionButton
                    change={KnowledgeChange.Clear}
                    label={Phrase.ClearKnowledge}
                    busyLabel={Phrase.ClearingKnowledge}
                    icon={<TrashIcon />}
                    busy={busy()}
                    disabled={disabled()}
                    severity={ButtonSeverity.Danger}
                    onClick={change => void run(change)}
                />
            </div>
        </div>
    );
};
