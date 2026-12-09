import {describe, expect, it} from "vitest";

import {ConnectionClient} from "@/connect";
import {RequestFailure} from "@/connect/errors";
import {KnowledgeValidationResult} from "@/connect/validation";

import {RemoteConnection} from "./connection";
import {
    Validation,
    ValidationStatus,
    validationStatusFor,
    type ValidationProgress,
} from "./validationState";
import {ConnectionDoesNotExist, Workspace} from "./workspaceState";

const clientA = new ConnectionClient("http://a");
const clientB = new ConnectionClient("http://b");

const validResult = {
    kind: KnowledgeValidationResult.Valid,
    statementCount: 4,
} as const;

const failure: RequestFailure = {
    kind: RequestFailure.Network,
    cause: "offline",
};

const progress: ValidationProgress = {validated: 1, total: 3};

describe("Validation.idle", () => {
    it("is idle for every client", () => {
        const idle = Validation.idle();

        expect(idle.statusFor(clientA)).toEqual({kind: ValidationStatus.Idle});
        expect(idle.statusFor(undefined)).toEqual({
            kind: ValidationStatus.Idle,
        });
    });
});

describe("Validation.statusFor", () => {
    it("only exposes a snapshot for the same client identity", () => {
        const validation = Validation.idle().withBegin(clientA);

        expect(validation.statusFor(clientA).kind).toBe(
            ValidationStatus.Validating,
        );
        expect(validation.statusFor(clientB)).toEqual({
            kind: ValidationStatus.Idle,
        });
        expect(validation.statusFor(undefined)).toEqual({
            kind: ValidationStatus.Idle,
        });
    });
});

describe("Validation.withBegin", () => {
    it("creates a validating snapshot", () => {
        const validation = Validation.idle().withBegin(clientA);

        expect(validation.client).toBe(clientA);
        expect(validation.snapshot).toEqual({
            kind: ValidationStatus.Validating,
        });
    });

    it("keeps the previous visible result only for the same client", () => {
        const succeeded = Validation.idle()
            .withBegin(clientA)
            .withSucceeded(clientA, validResult);

        expect(succeeded.withBegin(clientA, true).snapshot).toEqual({
            kind: ValidationStatus.Validating,
            previousResult: validResult,
        });
        expect(succeeded.withBegin(clientB, true).snapshot).toEqual({
            kind: ValidationStatus.Validating,
        });
        expect(succeeded.withBegin(clientA).snapshot).toEqual({
            kind: ValidationStatus.Validating,
        });
    });
});

describe("Validation.withProgress", () => {
    it("updates progress for the same client while validating", () => {
        const validation = Validation.idle()
            .withBegin(clientA)
            .withProgress(clientA, progress);

        expect(validation.snapshot).toEqual({
            kind: ValidationStatus.Validating,
            progress,
        });
    });

    it("ignores other clients and non-validating snapshots", () => {
        const validating = Validation.idle().withBegin(clientA);

        expect(validating.withProgress(clientB, progress)).toBe(validating);

        const succeeded = validating.withSucceeded(clientA, validResult);
        expect(succeeded.withProgress(clientA, progress)).toBe(succeeded);
    });
});

describe("Validation results", () => {
    it("replaces the snapshot for the tagged client", () => {
        const validating = Validation.idle().withBegin(clientA);

        expect(validating.withSucceeded(clientA, validResult).snapshot).toEqual(
            {kind: ValidationStatus.Result, result: validResult},
        );
        expect(validating.withFailed(clientA, failure).snapshot).toEqual({
            kind: ValidationStatus.Error,
            failure,
        });
    });

    it("ignores stale clients", () => {
        const validating = Validation.idle().withBegin(clientA);

        expect(validating.withSucceeded(clientB, validResult)).toBe(validating);
        expect(validating.withFailed(clientB, failure)).toBe(validating);
    });
});

describe("Validation.withCleared", () => {
    it("is idempotent for the idle state", () => {
        const idle = Validation.idle();

        expect(idle.withCleared()).toBe(idle);
    });

    it("clears a tagged snapshot", () => {
        const cleared = Validation.idle().withBegin(clientA).withCleared();

        expect(cleared.client).toBeUndefined();
        expect(cleared.snapshot).toEqual({kind: ValidationStatus.Idle});
        expect(cleared.withCleared()).toBe(cleared);
    });
});

describe("validationStatusFor", () => {
    const remote = new RemoteConnection("connection-a", "Remote", "http://a");

    it("derives the status from the active client", () => {
        const workspace = Workspace.restore([remote], undefined, []);
        const connected = workspace.withActiveConnection(remote.id, clientA);
        if (connected === ConnectionDoesNotExist) {
            throw new Error("test connection failed");
        }

        const validation = Validation.idle().withBegin(clientA);

        expect(validationStatusFor(validation, connected).kind).toBe(
            ValidationStatus.Validating,
        );
        expect(validationStatusFor(Validation.idle(), connected)).toEqual({
            kind: ValidationStatus.Idle,
        });
        expect(validationStatusFor(validation, workspace)).toEqual({
            kind: ValidationStatus.Idle,
        });
    });
});
