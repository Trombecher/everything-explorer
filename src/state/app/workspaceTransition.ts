import type {Accessor} from "solid-js";

import type {RequestFailure} from "@/connect/errors";
import type {EverythingObject} from "@/model";

import type {Connection, ConnectionId} from "./connection";
import type {
    ConnectionRequired,
    Page,
    TabPageDoesNotExist,
    TabPageId,
    TabPageNotInActiveConnection,
    Workspace,
    WorkspaceError,
} from "./workspaceState";

export namespace TransitionType {
    export const ShowHome = Symbol();
    export const ShowPage = Symbol();
    export const ShowTab = Symbol();
    export const OpenEvaluateTab = Symbol();
    export const CloseTab = Symbol();
    export const CloseOtherTabs = Symbol();
    export const CloseAllTabs = Symbol();
    export const ReorderTab = Symbol();
    export const SetAtomSearchText = Symbol();
    export const AddConnection = Symbol();
    export const RenameConnection = Symbol();
    export const Connect = Symbol();
    export const Disconnect = Symbol();
    export const RemoveConnection = Symbol();
    export const ReconnectToLocalServer = Symbol();
}

export namespace TransitionMode {
    export const Immediate = Symbol();
}

/**
 * Payloads that are fully synchronous once they run.
 */
export type SyncTransition =
    | {readonly type: typeof TransitionType.ShowHome}
    | {readonly type: typeof TransitionType.ShowPage; readonly page: Page}
    | {readonly type: typeof TransitionType.ShowTab; readonly id: TabPageId}
    | {
          readonly type: typeof TransitionType.OpenEvaluateTab;
          readonly initialObject: EverythingObject;
      }
    | {readonly type: typeof TransitionType.CloseTab; readonly id: TabPageId}
    | {
          readonly type: typeof TransitionType.CloseOtherTabs;
          readonly id: TabPageId;
      }
    | {readonly type: typeof TransitionType.CloseAllTabs}
    | {
          readonly type: typeof TransitionType.ReorderTab;
          readonly id: TabPageId;
          readonly targetIndex: number;
      }
    | {
          readonly type: typeof TransitionType.SetAtomSearchText;
          readonly text: string;
      }
    | {
          readonly type: typeof TransitionType.AddConnection;
          readonly connection: Connection;
      }
    | {
          readonly type: typeof TransitionType.RenameConnection;
          readonly connectionId: ConnectionId;
          readonly name: string;
      };

/**
 * Payloads that may need the environment (server start/stop/probe).
 */
export type LifecycleTransition =
    | {
          readonly type: typeof TransitionType.Connect;
          readonly connectionId: ConnectionId;
      }
    | {readonly type: typeof TransitionType.Disconnect}
    | {
          readonly type: typeof TransitionType.RemoveConnection;
          readonly connectionId: ConnectionId;
      }
    | {readonly type: typeof TransitionType.ReconnectToLocalServer};

/**
 * Immediate transitions are restricted to synchronous payloads. Requesting
 * immediate execution of a lifecycle transition is a type error.
 */
export type ImmediateTransition = SyncTransition & {
    readonly mode: typeof TransitionMode.Immediate;
};

export type NonImmediateTransition = SyncTransition | LifecycleTransition;

export type Transition = NonImmediateTransition | ImmediateTransition;

export namespace TransitionFailure {
    export const NotInApp = Symbol();
    export const TransitionBusy = Symbol();
    export const AlreadyPending = Symbol();
    export const Cancelled = Symbol();
    export const BackendRequestFailed = Symbol();
    export const ServingPathFailed = Symbol();
}

/**
 * Every reason a requested transition can fail.
 *
 * The value transitions reuse the existing workspace error symbols; the
 * lifecycle transitions add the failures that only the environment can cause.
 */
export type TransitionFailure =
    | WorkspaceError
    | typeof ConnectionRequired
    | typeof TabPageDoesNotExist
    | typeof TabPageNotInActiveConnection
    | typeof TransitionFailure.NotInApp
    | typeof TransitionFailure.TransitionBusy
    | typeof TransitionFailure.AlreadyPending
    | typeof TransitionFailure.Cancelled
    | {
          readonly type: typeof TransitionFailure.BackendRequestFailed;
          readonly cause: unknown;
      }
    | {
          readonly type: typeof TransitionFailure.ServingPathFailed;
          readonly failure: RequestFailure;
      };

export namespace TransitionOutcome {
    export const Applied = Symbol();
    export const AppliedWithFailure = Symbol();
    export const Failed = Symbol();
}

export type TransitionOutcome =
    | {readonly type: typeof TransitionOutcome.Applied}
    | {
          readonly type: typeof TransitionOutcome.AppliedWithFailure;
          readonly failure: TransitionFailure;
      }
    | {
          readonly type: typeof TransitionOutcome.Failed;
          readonly failure: TransitionFailure;
      };

/**
 * Requests a transition.
 *
 * Immediate transitions are applied synchronously and return the outcome
 * directly. Non-immediate transitions always return a promise that resolves
 * when the transition applies or fails; it never rejects for an expected
 * failure.
 */
export type RequestTransition = {
    (transition: ImmediateTransition): TransitionOutcome;
    (transition: NonImmediateTransition): Promise<TransitionOutcome>;
    (transition: Transition): TransitionOutcome | Promise<TransitionOutcome>;
};

export type WorkspaceHandle = readonly [
    workspace: Accessor<Workspace>,
    requestTransition: RequestTransition,
];
