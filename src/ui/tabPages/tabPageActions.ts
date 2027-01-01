import {type EverythingObject, ObjectType} from "@/model";
import {NodeType} from "@/model/nodes";
import {
    PageType,
    type TabPageId,
    TransitionType,
    useWorkspaceState,
} from "@/state/app";

/**
 * An initial expression that makes it obvious what evaluating does: `1 + 1`.
 */
export const defaultEvaluateObject = (): EverythingObject => ({
    type: NodeType.Plus,
    first: {
        type: NodeType.Literal,
        object: {type: ObjectType.Integer, value: 1n},
        rest: [],
    },
    second: {
        type: NodeType.Literal,
        object: {type: ObjectType.Integer, value: 1n},
        rest: [],
    },
    rest: [],
});

/**
 * Opens the tab launcher, including from the Validation segment.
 */
export const useShowTabLauncher = () => {
    const [workspace, requestTransition] = useWorkspaceState();
    return () => {
        void requestTransition(
            workspace().isConnected()
                ? {
                      type: TransitionType.ShowPage,
                      page: {type: PageType.Instance},
                  }
                : {type: TransitionType.ShowHome},
        );
    };
};

/**
 * Opens and shows a new evaluate tab page for the active connection.
 *
 * Does nothing while disconnected.
 */
export const useOpenEvaluateTabPage = () => {
    const [, requestTransition] = useWorkspaceState();

    return () => {
        void requestTransition({
            type: TransitionType.OpenEvaluateTab,
            initialObject: defaultEvaluateObject(),
        });
    };
};

/**
 * Closes a tab page.
 *
 * Closing the current tab page activates its right neighbour, otherwise its
 * left one. Closing the last tab page of the connection shows `Instance`. The
 * tab page lifetime helper disposes the runtime when it leaves the workspace.
 */
export const useCloseTabPage = () => {
    const [, requestTransition] = useWorkspaceState();

    return (id: TabPageId) => {
        void requestTransition({type: TransitionType.CloseTab, id});
    };
};

/**
 * Moves a tab page to a target index in its connection's tab page list.
 *
 * The index refers to the connection's derived tab page list, so the reorder
 * never touches the tab pages of another connection. Does nothing for an
 * unknown tab page or an invalid index.
 */
export const useReorderTabPage = () => {
    const [, requestTransition] = useWorkspaceState();

    return (id: TabPageId, targetIndex: number) => {
        void requestTransition({
            type: TransitionType.ReorderTab,
            id,
            targetIndex,
        });
    };
};

/**
 * Closes every other tab page of the tab page's connection and keeps it
 * current.
 *
 * Tab pages of other connections are never touched.
 */
export const useCloseOtherTabPages = () => {
    const [, requestTransition] = useWorkspaceState();

    return (id: TabPageId) => {
        void requestTransition({type: TransitionType.CloseOtherTabs, id});
    };
};

/**
 * Closes every tab page of the active connection and shows `Instance`.
 *
 * Tab pages of other connections are never touched.
 */
export const useCloseAllTabPages = () => {
    const [, requestTransition] = useWorkspaceState();

    return () => {
        void requestTransition({type: TransitionType.CloseAllTabs});
    };
};

/**
 * Shows an open tab page of the active connection.
 */
export const useActivateTabPage = () => {
    const [, requestTransition] = useWorkspaceState();

    return (id: TabPageId) => {
        // A stale id is an expected no-op. The tab list may refer to a tab page
        // that disappeared in an earlier transition.
        void requestTransition({type: TransitionType.ShowTab, id});
    };
};
