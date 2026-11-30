import type {Accessor, Setter} from "solid-js";
import {createSignal} from "solid-js";

import type {KnowledgeValidationResult} from "@/connect";

/**
 * The progress of an ongoing knowledge validation.
 */
export type ValidationProgress = {
    readonly validated: number;
    readonly total: number;
};

/**
 * The result and progress of the last knowledge validation.
 *
 * This is runtime state, not part of the persisted app state. It lives in the
 * app state so that it survives tab changes.
 */
export type ValidationState = {
    readonly result: Accessor<KnowledgeValidationResult | undefined>;
    readonly setResult: Setter<KnowledgeValidationResult | undefined>;

    readonly progress: Accessor<ValidationProgress | undefined>;
    readonly setProgress: Setter<ValidationProgress | undefined>;

    readonly transportError: Accessor<string | undefined>;
    readonly setTransportError: Setter<string | undefined>;

    readonly validating: Accessor<boolean>;
    readonly setValidating: Setter<boolean>;

    /**
     * Drops the result of a validation that belongs to another knowledge base
     * or is no longer in progress.
     */
    clear(): void;
};

export const createValidationState = (): ValidationState => {
    const [result, setResult] = createSignal<
        KnowledgeValidationResult | undefined
    >();
    const [progress, setProgress] = createSignal<
        ValidationProgress | undefined
    >();
    const [transportError, setTransportError] = createSignal<
        string | undefined
    >();
    const [validating, setValidating] = createSignal(false);

    const clear = () => {
        setResult(undefined);
        setProgress(undefined);
        setTransportError(undefined);
        setValidating(false);
    };

    return {
        result,
        setResult,
        progress,
        setProgress,
        transportError,
        setTransportError,
        validating,
        setValidating,
        clear,
    };
};
