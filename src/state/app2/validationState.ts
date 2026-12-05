import type {Accessor} from "solid-js";
import {createMemo, createSignal} from "solid-js";

import type {ConnectionClient, KnowledgeValidationResult} from "@/connect";

import type {ConnectionStateStore} from "./connectionState";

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

const idleSnapshot: ValidationSnapshot = {kind: ValidationStatus.Idle};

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

type TaggedValidation = {
    /**
     * The client the snapshot was produced for.
     *
     * A validation belongs to exactly one connection. Tagging the snapshot
     * instead of clearing it from a connection-change callback lets the visible
     * status derive from the active client: after a reconnect, the old snapshot
     * is simply not visible.
     */
    readonly client: ConnectionClient;
    readonly snapshot: ValidationSnapshot;
};

/**
 * The state and actions of the last knowledge validation.
 *
 * This module derives from the connection state; it does not need to be
 * notified about connection changes:
 *
 * - `status` is the snapshot of the active client, or `Idle` when the active
 *   client has no snapshot (including while disconnected).
 * - Every action takes the client it belongs to. Progress and results from a
 *   request that was started for an old connection can therefore never be shown
 *   for the new one, without a manual identity check in the view.
 *
 * The snapshot is stored as a tagged value rather than per-client state: the
 * old app cleared validation on every connection change, and a tagged value
 * reproduces that semantics without retaining old knowledge-base results. If
 * per-connection retention becomes desirable, this module can key its store by
 * `ConnectionClient` or by `connectionKey` without changing the view contract.
 *
 * The state remains imperative rather than an async memo: the server streams
 * progress through a callback, and a result has to remain visible even if the
 * view that started the request unmounts.
 */
export type ValidationState = {
    /**
     * The validation snapshot of the active connection, or `Idle`.
     */
    readonly status: Accessor<ValidationSnapshot>;

    /**
     * Starts a validation for `client`. `keepResult` keeps the previous result
     * of the same client visible until the new result arrives.
     */
    begin(client: ConnectionClient, keepResult?: boolean): void;

    setProgress(client: ConnectionClient, progress: ValidationProgress): void;

    succeed(client: ConnectionClient, result: KnowledgeValidationResult): void;

    fail(client: ConnectionClient, message: string): void;

    /**
     * Drops the current snapshot. Since visibility is derived from the
     * connection, this is only needed for an explicit reset, not for a
     * connection change.
     */
    clear(): void;
};

export const createValidationState = (
    connections: ConnectionStateStore,
): ValidationState => {
    const [tagged, setTagged] = createSignal<TaggedValidation | undefined>(
        undefined,
    );

    const status = createMemo<ValidationSnapshot>(() => {
        const client = connections.connectionClient();
        const current = tagged();

        return client !== undefined && current?.client === client
            ? current.snapshot
            : idleSnapshot;
    });

    return {
        status,

        begin(client, keepResult = false) {
            setTagged(previous => {
                const previousResult =
                    keepResult && previous?.client === client
                        ? visibleResult(previous.snapshot)
                        : undefined;

                return {
                    client,
                    snapshot: {
                        kind: ValidationStatus.Validating,
                        previousResult,
                    },
                };
            });
        },

        setProgress(client, progress) {
            setTagged(previous => {
                if (
                    previous?.client !== client
                    || previous.snapshot.kind !== ValidationStatus.Validating
                ) {
                    return previous;
                }

                return {client, snapshot: {...previous.snapshot, progress}};
            });
        },

        succeed(client, result) {
            setTagged(previous =>
                previous?.client === client
                    ? {
                          client,
                          snapshot: {kind: ValidationStatus.Result, result},
                      }
                    : previous,
            );
        },

        fail(client, message) {
            setTagged(previous =>
                previous?.client === client
                    ? {
                          client,
                          snapshot: {kind: ValidationStatus.Error, message},
                      }
                    : previous,
            );
        },

        clear: () => setTagged(undefined),
    };
};
