import CircleCheckBigIcon from "@lucide/solid/icons/circle-check-big";
import LoaderCircleIcon from "@lucide/solid/icons/loader-circle";
import ShieldCheckIcon from "@lucide/solid/icons/shield-check";
import TriangleExclamationPointIcon from "@lucide/solid/icons/triangle-exclamation-point";
import {Show} from "solid-js";

import {KnowledgeValidationResult} from "@/connect";
import {useAppState, useConnections, usePreferences} from "@/context";
import {Phrase} from "@/i18n/phrases";
import type {ValidationProgress} from "@/state/app/validation";
import Button from "@/ui/reuse/Button";

import {addMissingStatement, type MissingStatement} from "./missingStatements";
import ValidationIssueView from "./ValidationIssueView";

const errorMessage = (error: unknown): string =>
    error instanceof Error ? error.message : String(error);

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
    const appState = useAppState();
    const connections = useConnections();
    const preferences = usePreferences();

    const validation = appState.validation;
    const result = validation.result;
    const progress = validation.progress;
    const transportError = validation.transportError;
    const validating = validation.validating;

    const progressPercentage = (
        progress: ValidationProgress | undefined,
    ): number =>
        progress && progress.total > 0
            ? Math.min(100, (progress.validated / progress.total) * 100)
            : 0;

    const validate = async (keepResult = false) => {
        const connectionClient = connections.connectionClient();
        if (!connectionClient || validating()) return;

        validation.setValidating(true);
        validation.setProgress(undefined);
        if (!keepResult) validation.setResult(undefined);
        validation.setTransportError(undefined);

        try {
            const validated = await connectionClient.validateKnowledge(
                (validated, total) =>
                    validation.setProgress({validated, total}),
            );

            if (connections.connectionClient() === connectionClient) {
                validation.setResult(validated);
            }
        } catch (error) {
            console.error("failed to validate knowledge", error);

            if (connections.connectionClient() === connectionClient) {
                validation.setTransportError(errorMessage(error));
            }
        } finally {
            if (connections.connectionClient() === connectionClient) {
                validation.setValidating(false);
            }
        }
    };

    const addStatement = async (statement: MissingStatement) => {
        const connectionClient = connections.connectionClient();
        if (!connectionClient) return;

        try {
            await addMissingStatement(connectionClient, statement);
        } catch (error) {
            console.error("failed to add the missing statement", error);

            if (connections.connectionClient() === connectionClient) {
                validation.setTransportError(errorMessage(error));
            }

            throw error;
        }

        // The diagnostic belonged to the previous knowledge, so replace it
        // with a fresh validation instead of leaving a stale issue behind.
        if (connections.connectionClient() === connectionClient) {
            await validate(true);
        }
    };

    return (
        <div class="mx-auto my-2 flex min-h-0 w-full max-w-3xl min-w-0 grow flex-col gap-4 overflow-y-auto rounded-4xl border border-line-subtle bg-surface-panel p-4">
            <div class="flex items-center gap-2">
                <ShieldCheckIcon />
                <h2 class="text-2xl font-semibold tracking-tight text-fg-strong">
                    {preferences.translate(Phrase.Validation, undefined)}
                </h2>
            </div>

            <p class="text-fg-muted">
                {preferences.translate(Phrase.ValidationDescription, undefined)}
            </p>

            <div class="flex items-center gap-2">
                <Button
                    class="flex items-center gap-0.5"
                    disabled={validating() || !connections.isConnected()}
                    onClick={() => void validate()}
                >
                    <Show when={validating()} fallback={<ShieldCheckIcon />}>
                        <LoaderCircleIcon class="animate-spin" />
                    </Show>
                    <span class="pr-1">
                        {preferences.translate(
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
                            {preferences.translate(Phrase.ValidationProgress, {
                                validated: progress().validated,
                                total: progress().total,
                            })}
                        </p>
                    </div>
                )}
            </Show>

            <Show when={transportError()}>
                {error => (
                    <div class="rounded-3xl border border-danger bg-danger-subtle p-4">
                        <div class="flex items-start gap-3">
                            <TriangleExclamationPointIcon class="mt-0.5 size-5 shrink-0 text-danger-fg" />
                            <div class="min-w-0">
                                <p class="font-medium text-danger-fg">
                                    {preferences.translate(
                                        Phrase.ValidationFailed,
                                        undefined,
                                    )}
                                </p>
                                <p class="mt-1 font-mono text-xs wrap-break-word whitespace-pre-wrap text-fg-muted">
                                    {error()}
                                </p>
                            </div>
                        </div>
                    </div>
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
                                            {preferences.translate(
                                                Phrase.KnowledgeIsValid,
                                                undefined,
                                            )}
                                        </p>
                                        <p class="mt-1 text-sm text-fg-muted">
                                            {preferences.translate(
                                                Phrase.ValidationStatementCount,
                                                {count: valid().statementCount},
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
                                                {preferences.translate(
                                                    Phrase.KnowledgeIsInvalid,
                                                    undefined,
                                                )}
                                            </p>
                                            <p class="mt-1 text-sm text-fg-muted">
                                                {preferences.translate(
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
        </div>
    );
};
