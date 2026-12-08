import {createContext, createMemo, useContext} from "solid-js";

import type {ConnectionClient, KnowledgeValidationResult} from "@/connect";
import type {RequestFailure} from "@/connect/errors";
import {assertNever} from "@/util";

import type {ConnectionState} from "./connectionState";
import {useConnectionState} from "./connectionState";
import type {SignalStateHandle} from "./stateHandle";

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
    | {
          readonly kind: typeof ValidationStatus.Error;
          readonly failure: RequestFailure;
      };

const idleSnapshot: ValidationSnapshot = {kind: ValidationStatus.Idle};

const visibleResult = (
    snapshot: ValidationSnapshot,
): KnowledgeValidationResult | undefined => {
    switch (snapshot.kind) {
        case ValidationStatus.Result:
            return snapshot.result;
        case ValidationStatus.Validating:
            return snapshot.previousResult;
        case ValidationStatus.Idle:
        case ValidationStatus.Error:
            return undefined;
        default:
            return assertNever(snapshot);
    }
};

/**
 * The last knowledge validation, tagged with the client that produced it.
 *
 * A validation belongs to exactly one connection. Tagging the snapshot instead
 * of clearing it from a connection-change callback lets the visible status
 * derive from the active client: after a reconnect the old snapshot is simply
 * not visible. The transitions only accept writes from the tagged client, so an
 * old in-flight request can never overwrite the new connection's view.
 */
export class Validation {
    public static idle(): Validation {
        return new Validation(undefined, idleSnapshot);
    }

    private constructor(
        public readonly client: ConnectionClient | undefined,
        public readonly snapshot: ValidationSnapshot,
    ) {}

    /**
     * The snapshot to show for `activeClient`, or `Idle`.
     */
    public statusFor(
        activeClient: ConnectionClient | undefined,
    ): ValidationSnapshot {
        return activeClient !== undefined && this.client === activeClient
            ? this.snapshot
            : idleSnapshot;
    }

    public withBegin(client: ConnectionClient, keepResult = false): Validation {
        const previousResult =
            keepResult && this.client === client
                ? visibleResult(this.snapshot)
                : undefined;

        return new Validation(client, {
            kind: ValidationStatus.Validating,
            previousResult,
        });
    }

    public withProgress(
        client: ConnectionClient,
        progress: ValidationProgress,
    ): Validation {
        if (
            this.client !== client
            || this.snapshot.kind !== ValidationStatus.Validating
        ) {
            return this;
        }

        return new Validation(client, {...this.snapshot, progress});
    }

    public withSucceeded(
        client: ConnectionClient,
        result: KnowledgeValidationResult,
    ): Validation {
        if (this.client !== client) return this;

        return new Validation(client, {kind: ValidationStatus.Result, result});
    }

    public withFailed(
        client: ConnectionClient,
        failure: RequestFailure,
    ): Validation {
        if (this.client !== client) return this;

        return new Validation(client, {kind: ValidationStatus.Error, failure});
    }

    public withCleared(): Validation {
        return this.client === undefined
            && this.snapshot.kind === ValidationStatus.Idle
            ? this
            : Validation.idle();
    }
}

/**
 * The visible validation snapshot of the active connection.
 */
export const validationStatusFor = (
    validation: Validation,
    connections: ConnectionState,
): ValidationSnapshot => validation.statusFor(connections.connectionClient);

export const ValidationStateContext =
    createContext<SignalStateHandle<Validation>>();

export const useValidationState = () => useContext(ValidationStateContext);

/**
 * The validation status of the active connection. Components call this inside
 * their owner; the memo tracks both the validation state and the connection
 * state.
 */
export const useValidationStatus = () => {
    const [validation] = useValidationState();
    const [connections] = useConnectionState();

    return createMemo(() => validationStatusFor(validation(), connections()));
};
