import RefreshCwIcon from "@lucide/solid/icons/refresh-cw";
import TriangleExclamationPointIcon from "@lucide/solid/icons/triangle-exclamation-point";
import WrenchIcon from "@lucide/solid/icons/wrench";
import {createSignal, For, Show} from "solid-js";

import {useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import Button, {ButtonSeverity} from "@/ui/reuse/Button";
import ErrorNotice from "@/ui/reuse/ErrorNotice";

import {
    CalendarModelIssueKind,
    CalendarModelValidation,
    type CalendarModelIssue,
} from "./calendarModel";

const sentenceForIssue = (
    issue: CalendarModelIssue,
): {
    readonly phrase:
        | typeof Phrase.CalendarModelIssueMissing
        | typeof Phrase.CalendarModelIssueIncompatible;
    readonly args: {readonly atom: string; readonly property: string};
} => ({
    phrase:
        issue.kind === CalendarModelIssueKind.Missing
            ? Phrase.CalendarModelIssueMissing
            : Phrase.CalendarModelIssueIncompatible,
    args: {atom: issue.atomName, property: issue.propertyName},
});

/**
 * The model-invalid panel: lists every missing or incompatible declaration and
 * offers repair and recheck.
 */
export default (props: {
    readonly model: Extract<
        CalendarModelValidation,
        {readonly kind: typeof CalendarModelValidation.Invalid}
    >;
    readonly repairing: boolean;
    readonly error: string | undefined;
    readonly onRepair: () => void;
    readonly onRecheck: () => void;
}) => {
    const translate = useTranslate();
    const [confirmingRepair, setConfirmingRepair] = createSignal(false);

    const needsSetup = () =>
        props.model.issues.every(
            issue => issue.kind === CalendarModelIssueKind.Missing,
        );

    const hasIncompatibleDeclarations = () =>
        props.model.issues.some(
            issue => issue.kind === CalendarModelIssueKind.Incompatible,
        );

    const requestRepair = () => {
        if (hasIncompatibleDeclarations() && !confirmingRepair()) {
            setConfirmingRepair(true);
            return;
        }

        setConfirmingRepair(false);
        props.onRepair();
    };

    return (
        <div class="flex flex-col gap-3 rounded-3xl border border-danger bg-danger-subtle p-4">
            <div class="flex items-start gap-3">
                <TriangleExclamationPointIcon class="mt-0.5 size-5 shrink-0 text-danger-fg" />
                <div class="min-w-0">
                    <p class="font-medium text-danger-fg">
                        {translate(Phrase.CalendarModelInvalidTitle, undefined)}
                    </p>
                    <p class="mt-1 text-sm text-fg-muted">
                        {translate(
                            Phrase.CalendarModelInvalidDescription,
                            undefined,
                        )}
                    </p>
                </div>
            </div>

            <ul class="flex list-disc flex-col gap-1 pl-9 text-sm wrap-anywhere text-fg-muted">
                <For each={props.model.issues}>
                    {issue => {
                        const sentence = sentenceForIssue(issue);

                        return (
                            <li>
                                {translate(sentence.phrase, sentence.args)}
                                <span class="ml-2 font-mono text-xs text-fg-subtle">
                                    {issue.atom.value.toString()}
                                </span>
                            </li>
                        );
                    }}
                </For>
            </ul>

            <div class="flex flex-wrap items-center gap-2">
                <Button
                    class="flex items-center gap-0.5"
                    disabled={props.repairing}
                    onClick={requestRepair}
                >
                    <WrenchIcon />
                    <span class="pr-1">
                        {translate(
                            props.repairing
                                ? Phrase.CalendarModelRepairing
                                : needsSetup()
                                  ? Phrase.CalendarModelSetUp
                                  : Phrase.CalendarModelFix,
                            undefined,
                        )}
                    </span>
                </Button>
                <Button
                    class="flex items-center gap-0.5"
                    severity={undefined}
                    disabled={props.repairing}
                    onClick={props.onRecheck}
                >
                    <RefreshCwIcon />
                    <span class="pr-1">
                        {translate(Phrase.CalendarModelRecheck, undefined)}
                    </span>
                </Button>
            </div>

            <Show when={confirmingRepair()}>
                <div class="flex flex-col gap-2 rounded-2xl border border-danger bg-surface-panel p-3">
                    <p class="text-sm text-fg-muted">
                        {translate(
                            Phrase.CalendarModelRepairConfirmation,
                            undefined,
                        )}
                    </p>
                    <div class="flex items-center gap-2">
                        <div class="grow" />
                        <Button
                            severity={ButtonSeverity.Secondary}
                            disabled={props.repairing}
                            onClick={() => setConfirmingRepair(false)}
                        >
                            <span class="px-1">
                                {translate(Phrase.Cancel, undefined)}
                            </span>
                        </Button>
                        <Button
                            severity={ButtonSeverity.Danger}
                            disabled={props.repairing}
                            onClick={() => {
                                setConfirmingRepair(false);
                                props.onRepair();
                            }}
                        >
                            <span class="px-1">
                                {translate(Phrase.Confirm, undefined)}
                            </span>
                        </Button>
                    </div>
                </div>
            </Show>

            {props.error === undefined ? null : (
                <ErrorNotice
                    error={props.error}
                    title={Phrase.KnowledgeOperationFailed}
                />
            )}
        </div>
    );
};
