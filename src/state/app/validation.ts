import type {Accessor} from "solid-js";
import {createSignal} from "solid-js";

import type {KnowledgeValidationResult} from "@/connect";

/**
 * The progress of an ongoing knowledge validation.
 */
export type ValidationProgress = {
    readonly validated: number;
    readonly total: number;
};

export namespace ValidationStatus {
    export const Idle = Symbol();
    export const Validating = Symbol();
    export const Result = Symbol();
    export const Error = Symbol();
}

export type ValidationStatus =
    | typeof ValidationStatus.Idle
    | typeof ValidationStatus.Validating
    | typeof ValidationStatus.Result
    | typeof ValidationStatus.Error;

/**
 * The complete runtime state of a knowledge validation.
 *
 * `Validating` can carry the previous result so that revalidating after a
 * repair keeps the current diagnostics visible until the new result arrives.
 */
export type ValidationSnapshot =
    | {readonly kind: typeof ValidationStatus.Idle}
    | {
          readonly kind: typeof ValidationStatus.Validating;
          readonly progress?: ValidationProgress;
          readonly previousResult?: KnowledgeValidationResult;
      }
    | {
          readonly kind: typeof ValidationStatus.Result;
          readonly result: KnowledgeValidationResult;
      }
    | {readonly kind: typeof ValidationStatus.Error; readonly message: string};

/**
 * The state and actions of the last knowledge validation.
 *
 * This is runtime state, not part of the persisted app state. It lives in the
 * app state so that it survives tab changes.
 *
 * The state is deliberately imperative rather than an async memo: the server
 * streams validation progress through a callback, and that callback writes the
 * signal after each event. `<Errored>` cannot own this operation because the
 * failure has to be associated with the connection that started it, and stale
 * results from a previous connection must be discarded even after the view
 * unmounted.
 */
export type ValidationState = {
    readonly status: Accessor<ValidationSnapshot>;

    /**
     * Starts a validation. When `keepResult` is true, the current result stays
     * visible while the new validation runs.
     */
    begin(keepResult?: boolean): void;

    setProgress(progress: ValidationProgress): void;

    succeed(result: KnowledgeValidationResult): void;

    fail(message: string): void;

    /**
     * Drops the result of a validation that belongs to another knowledge base
     * or is no longer in progress.
     */
    clear(): void;
};

const visibleResult = (
    snapshot: ValidationSnapshot,
): KnowledgeValidationResult | undefined => {
    switch (snapshot.kind) {
        case ValidationStatus.Result:
            return snapshot.result;
        case ValidationStatus.Validating:
            return snapshot.previousResult;
        default:
            return undefined;
    }
};

export const createValidationState = (): ValidationState => {
    const [status, setStatus] = createSignal<ValidationSnapshot>({
        kind: ValidationStatus.Idle,
    });

    return {
        status,
        begin: (keepResult = false) =>
            setStatus(current => ({
                kind: ValidationStatus.Validating,
                previousResult: keepResult ? visibleResult(current) : undefined,
            })),
        setProgress: progress =>
            setStatus(current =>
                current.kind === ValidationStatus.Validating
                    ? {...current, progress}
                    : current,
            ),
        succeed: result => setStatus({kind: ValidationStatus.Result, result}),
        fail: message => setStatus({kind: ValidationStatus.Error, message}),
        clear: () => setStatus({kind: ValidationStatus.Idle}),
    };
};
