import CircleCheckBigIcon from "@lucide/solid/icons/circle-check-big";
import LoaderCircleIcon from "@lucide/solid/icons/loader-circle";
import ShieldCheckIcon from "@lucide/solid/icons/shield-check";
import TriangleExclamationPointIcon from "@lucide/solid/icons/triangle-exclamation-point";
import {createMemo, Show} from "solid-js";

import {KnowledgeValidationResult} from "@/connect";
import {
    isRequestFailure,
    isRetiredFailure,
    requestFailureDetail,
} from "@/connect/errors";
import {
    useWorkspaceState,
    useTranslate,
    useValidationState,
    useValidationStatus,
} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {type ValidationProgress, ValidationStatus} from "@/state/app";
import Button from "@/ui/reuse/Button";
import ContentColumn from "@/ui/reuse/ContentColumn";
import ErrorNotice from "@/ui/reuse/ErrorNotice";
import {assertNever} from "@/util";

import {addMissingStatement, type MissingStatement} from "./missingStatements";
import ValidationIssueView from "./ValidationIssueView";

const validResult = (
    result: KnowledgeValidationResult | undefined,
):
    | Extract<
          KnowledgeValidationResult,
          {kind: typeof KnowledgeValidationResult.Valid}
      >
    | undefined =>
    result?.kind === KnowledgeValidationResult.Valid ? result : undefined;

const invalidResult = (
    result: KnowledgeValidationResult | undefined,
):
    | Extract<
          KnowledgeValidationResult,
          {kind: typeof KnowledgeValidationResult.Invalid}
      >
    | undefined =>
    result?.kind === KnowledgeValidationResult.Invalid ? result : undefined;

export default () => {
    const [workspace] = useWorkspaceState();
    const [, setValidation] = useValidationState();
    const status = useValidationStatus();
    const translate = useTranslate();

    const validating = createMemo(
        () => status().kind === ValidationStatus.Validating,
    );

    const progress = createMemo(() => {
        const current = status();
        return current.kind === ValidationStatus.Validating
            ? current.progress
            : undefined;
    });

    const transportError = createMemo(() => {
        const current = status();
        return current.kind === ValidationStatus.Error
            ? current.failure
            : undefined;
    });

    const result = createMemo(() => {
        const current = status();

        switch (current.kind) {
            case ValidationStatus.Result:
                return current.result;
            case ValidationStatus.Validating:
                return current.previousResult;
            case ValidationStatus.Idle:
            case ValidationStatus.Error:
                return undefined;
            default:
                return assertNever(current);
        }
    });

    const progressPercentage = (
        progress: ValidationProgress | undefined,
    ): number =>
        progress && progress.total > 0
            ? Math.min(100, (progress.validated / progress.total) * 100)
            : 0;

    const validate = async (keepResult = false) => {
        const workspaceValue = workspace();
        if (workspaceValue.isBusy()) return;

        const connectionClient = workspaceValue.connectionClient;
        if (!connectionClient || status().kind === ValidationStatus.Validating)
            return;

        setValidation(current =>
            current.withBegin(connectionClient, keepResult),
        );

        const validated = await connectionClient.validateKnowledge(
            (validated, total) =>
                setValidation(current =>
                    current.withProgress(connectionClient, {validated, total}),
                ),
        );

        if (isRetiredFailure(validated)) {
            // Stale work from a connection switch: do not render an error
            // snapshot for the retired client.
            return;
        }

        if (isRequestFailure(validated)) {
            setValidation(current =>
                current.withFailed(connectionClient, validated),
            );
            return;
        }

        setValidation(current =>
            current.withSucceeded(connectionClient, validated),
        );
    };

    const addStatement = async (
        statement: MissingStatement,
    ): Promise<boolean> => {
        const workspaceValue = workspace();
        if (workspaceValue.isBusy()) return false;

        const connectionClient = workspaceValue.connectionClient;
        if (!connectionClient) return false;

        const failure = await addMissingStatement(connectionClient, statement);

        if (isRetiredFailure(failure)) {
            // Stale work from a connection switch: drop it without an error
            // snapshot. The source reload after the switch reseeds the result.
            return false;
        }

        if (isRequestFailure(failure)) {
            // The error has already been reported; do not reject, so the
            // repair button only has to reset its local busy state.
            setValidation(current =>
                current.withFailed(connectionClient, failure),
            );
            return false;
        }

        // The diagnostic belonged to the previous knowledge, so replace it
        // with a fresh validation instead of leaving a stale issue behind.
        await validate(true);

        return true;
    };

    return (
        <div class="my-2 flex min-h-0 w-full min-w-0 grow flex-col overflow-y-auto rounded-4xl border border-line-subtle bg-surface-panel p-4 corner-superellipse">
            <ContentColumn class="flex flex-col gap-4">
                <div class="flex items-center gap-2">
                    <ShieldCheckIcon />
                    <h2 class="text-2xl font-semibold tracking-tight text-fg-strong">
                        {translate(Phrase.Validation, undefined)}
                    </h2>
                </div>

                <p class="text-fg-muted">
                    {translate(Phrase.ValidationDescription, undefined)}
                </p>

                <div class="flex items-center gap-2">
                    <Button
                        class="flex items-center gap-0.5"
                        disabled={
                            validating()
                            || workspace().isBusy()
                            || !workspace().isConnected()
                        }
                        onClick={() => void validate()}
                    >
                        <Show
                            when={validating()}
                            fallback={<ShieldCheckIcon />}
                        >
                            <LoaderCircleIcon class="animate-spin" />
                        </Show>
                        <span class="pr-1">
                            {translate(
                                validating()
                                    ? Phrase.ValidatingKnowledge
                                    : Phrase.ValidateKnowledge,
                                undefined,
                            )}
                        </span>
                    </Button>
                </div>

                <Show when={validating() ? progress() : undefined}>
                    {progress => (
                        <div class="flex flex-col gap-1.5">
                            <div
                                class="h-2 w-full overflow-hidden rounded-full bg-surface-sunken"
                                role="progressbar"
                                aria-valuemin={0}
                                aria-valuemax={progress().total}
                                aria-valuenow={progress().validated}
                            >
                                <div
                                    class="h-full rounded-full bg-primary transition-[width] duration-150"
                                    style={{
                                        width: `${progressPercentage(progress())}%`,
                                    }}
                                />
                            </div>
                            <p class="text-sm text-fg-muted">
                                {translate(Phrase.ValidationProgress, {
                                    validated: progress().validated,
                                    total: progress().total,
                                })}
                            </p>
                        </div>
                    )}
                </Show>

                <Show when={transportError()}>
                    {failure => (
                        <ErrorNotice
                            error={requestFailureDetail(failure())}
                            title={Phrase.ValidationFailed}
                        />
                    )}
                </Show>

                <Show when={result()} keyed>
                    {result => (
                        <>
                            <Show when={validResult(result)}>
                                {valid => (
                                    <div class="flex items-start gap-3 rounded-3xl border border-success bg-success-subtle p-4">
                                        <CircleCheckBigIcon class="mt-0.5 size-5 shrink-0 text-success-fg" />
                                        <div class="min-w-0">
                                            <p class="font-medium text-success-fg">
                                                {translate(
                                                    Phrase.KnowledgeIsValid,
                                                    undefined,
                                                )}
                                            </p>
                                            <p class="mt-1 text-sm text-fg-muted">
                                                {translate(
                                                    Phrase.ValidationStatementCount,
                                                    {
                                                        count: valid()
                                                            .statementCount,
                                                    },
                                                )}
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </Show>

                            <Show when={invalidResult(result)}>
                                {invalid => (
                                    <div class="flex flex-col gap-3 rounded-3xl border border-danger bg-danger-subtle p-4">
                                        <div class="flex items-start gap-3">
                                            <TriangleExclamationPointIcon class="mt-0.5 size-5 shrink-0 text-danger-fg" />
                                            <div class="min-w-0">
                                                <p class="font-medium text-danger-fg">
                                                    {translate(
                                                        Phrase.KnowledgeIsInvalid,
                                                        undefined,
                                                    )}
                                                </p>
                                                <p class="mt-1 text-sm text-fg-muted">
                                                    {translate(
                                                        Phrase.ValidationStatementCount,
                                                        {
                                                            count: invalid()
                                                                .statementCount,
                                                        },
                                                    )}
                                                </p>
                                            </div>
                                        </div>
                                        <ValidationIssueView
                                            issue={invalid().error}
                                            addStatement={addStatement}
                                        />
                                    </div>
                                )}
                            </Show>
                        </>
                    )}
                </Show>
            </ContentColumn>
        </div>
    );
};
