import {describe, expect, it} from "vitest";

import {RequestFailure} from "@/connect/errors";
import {
    ConnectionAlreadyExists,
    ConnectionDoesNotExist,
    ConnectionRequired,
    InvalidWorkspace,
    TabPageDoesNotExist,
    TabPageNotInActiveConnection,
} from "@/state/app/workspaceState";
import {TransitionFailure} from "@/state/app/workspaceTransition";

import {describeTransitionFailure} from "./workspaceTransitions";

describe("describeTransitionFailure", () => {
    it("describes a transition that needs the desktop app", () => {
        expect(describeTransitionFailure(TransitionFailure.NotInApp)).toBe(
            "this transition requires the desktop app",
        );
    });

    it("describes a busy workspace", () => {
        expect(
            describeTransitionFailure(TransitionFailure.TransitionBusy),
        ).toBe("the workspace is busy with another transition");
    });

    it("describes an equivalent transition that is already pending", () => {
        expect(
            describeTransitionFailure(TransitionFailure.AlreadyPending),
        ).toBe("an equivalent transition is already pending");
    });

    it("describes a cancelled transition", () => {
        expect(describeTransitionFailure(TransitionFailure.Cancelled)).toBe(
            "the transition was cancelled",
        );
    });

    it("describes a missing connection", () => {
        expect(describeTransitionFailure(ConnectionDoesNotExist)).toBe(
            "the connection does not exist",
        );
    });

    it("describes a duplicate connection", () => {
        expect(describeTransitionFailure(ConnectionAlreadyExists)).toBe(
            "a connection with this id already exists",
        );
    });

    it("describes an invalid workspace transition", () => {
        expect(describeTransitionFailure(InvalidWorkspace)).toBe(
            "the workspace does not allow this transition",
        );
    });

    it("describes a page that requires a connection", () => {
        expect(describeTransitionFailure(ConnectionRequired)).toBe(
            "the page requires an active connection",
        );
    });

    it("describes a missing tab page", () => {
        expect(describeTransitionFailure(TabPageDoesNotExist)).toBe(
            "the tab page does not exist",
        );
    });

    it("describes a tab page of another connection", () => {
        expect(describeTransitionFailure(TabPageNotInActiveConnection)).toBe(
            "the tab page belongs to another connection",
        );
    });

    it("describes a failed backend request", () => {
        const failure: TransitionFailure = {
            type: TransitionFailure.BackendRequestFailed,
            cause: new Error("server unavailable"),
        };

        expect(describeTransitionFailure(failure)).toBe(
            "the backend request failed: server unavailable",
        );
    });

    it("describes a serving path that could not be read", () => {
        const failure: TransitionFailure = {
            type: TransitionFailure.ServingPathFailed,
            failure: {kind: RequestFailure.HttpStatus, status: 503, body: ""},
        };

        expect(describeTransitionFailure(failure)).toBe(
            "the path of the local server could not be read: the server responded with status 503",
        );
    });
});
