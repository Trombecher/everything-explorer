import {requestFailureDetail} from "@/connect/errors";
import {
    ConnectionAlreadyExists,
    ConnectionDoesNotExist,
    ConnectionRequired,
    InvalidWorkspace,
    TabPageDoesNotExist,
    TabPageNotInActiveConnection,
} from "@/state/app/workspaceState";
import {
    TransitionFailure,
    TransitionOutcome,
} from "@/state/app/workspaceTransition";
import {assertNever, errorMessage} from "@/util";

/**
 * Formats a transition failure as a technical detail for display.
 *
 * Like `requestFailureDetail`, this is not a user-facing phrase: the view shows
 * it under a translated title.
 *
 * `TransitionFailure` mixes plain symbols with object variants that carry the
 * failure data. Plain symbols have no properties, so the symbol members are
 * compared directly first; only then does the narrowed value have a `type`
 * discriminant to switch on.
 */
export const describeTransitionFailure = (
    failure: TransitionFailure,
): string => {
    if (failure === TransitionFailure.NotInApp) {
        return "this transition requires the desktop app";
    }

    if (failure === TransitionFailure.TransitionBusy) {
        return "the workspace is busy with another transition";
    }

    if (failure === TransitionFailure.AlreadyPending) {
        return "an equivalent transition is already pending";
    }

    if (failure === TransitionFailure.Cancelled) {
        return "the transition was cancelled";
    }

    if (failure === ConnectionDoesNotExist) {
        return "the connection does not exist";
    }

    if (failure === ConnectionAlreadyExists) {
        return "a connection with this id already exists";
    }

    if (failure === InvalidWorkspace) {
        return "the workspace does not allow this transition";
    }

    if (failure === ConnectionRequired) {
        return "the page requires an active connection";
    }

    if (failure === TabPageDoesNotExist) {
        return "the tab page does not exist";
    }

    if (failure === TabPageNotInActiveConnection) {
        return "the tab page belongs to another connection";
    }

    switch (failure.type) {
        case TransitionFailure.BackendRequestFailed:
            return `the backend request failed: ${errorMessage(failure.cause)}`;
        case TransitionFailure.ServingPathFailed:
            return `the path of the local server could not be read: ${requestFailureDetail(
                failure.failure,
            )}`;
        default:
            return assertNever(failure);
    }
};

/**
 * The failure of a transition outcome, or `undefined` when it applied cleanly.
 *
 * `AppliedWithFailure` committed the state change but its follow-up work (for
 * example stopping the local server) failed, so it still maps to a failure: the
 * caller shows it as a warning, matching the previous "disconnect still reports
 * a stop failure" behaviour.
 */
export const transitionFailure = (
    outcome: TransitionOutcome,
): TransitionFailure | undefined => {
    switch (outcome.type) {
        case TransitionOutcome.Applied:
            return undefined;
        case TransitionOutcome.AppliedWithFailure:
        case TransitionOutcome.Failed:
            return outcome.failure;
        default:
            return assertNever(outcome);
    }
};
