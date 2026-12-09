import {ObjectType, type EverythingObject} from "@/model";
import {nodeToObject, NodeType} from "@/model/nodes";
import {
    type TabPageId,
    PageType,
    isCurrentPageError,
    useWorkspaceState,
} from "@/state/app";

/**
 * An initial expression that makes it obvious what evaluating does: `1 + 1`.
 */
export const defaultEvaluateObject = (): EverythingObject =>
    nodeToObject({
        type: NodeType.Plus,
        first: nodeToObject({
            type: NodeType.Literal,
            object: {type: ObjectType.Integer, value: 1n},
            rest: [],
        }),
        second: nodeToObject({
            type: NodeType.Literal,
            object: {type: ObjectType.Integer, value: 1n},
            rest: [],
        }),
        rest: [],
    });

/**
 * Opens and shows a new evaluate tab page for the active connection.
 *
 * Does nothing while disconnected.
 */
export const useOpenEvaluateTabPage = () => {
    const [, setWorkspace] = useWorkspaceState();

    return () => {
        setWorkspace(current =>
            current.withOpenedEvaluateTabPage(defaultEvaluateObject()),
        );
    };
};

/**
 * Closes a tab page.
 *
 * Closing the current tab page activates its right neighbour, otherwise its
 * left one. Closing the last tab page of the connection shows `Home`. The tab
 * page lifetime helper disposes the runtime when it leaves the workspace.
 */
export const useCloseTabPage = () => {
    const [, setWorkspace] = useWorkspaceState();

    return (id: TabPageId) => {
        setWorkspace(current => current.withClosedTabPage(id));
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
    const [, setWorkspace] = useWorkspaceState();

    return (id: TabPageId, targetIndex: number) => {
        setWorkspace(current => current.withReorderedTabPage(id, targetIndex));
    };
};

/**
 * Closes every other tab page of the tab page's connection and keeps it
 * current.
 *
 * Tab pages of other connections are never touched.
 */
export const useCloseOtherTabPages = () => {
    const [, setWorkspace] = useWorkspaceState();

    return (id: TabPageId) => {
        setWorkspace(current => current.withClosedOtherTabPages(id));
    };
};

/**
 * Closes every tab page of the active connection and shows `Home`.
 *
 * Tab pages of other connections are never touched.
 */
export const useCloseAllTabPages = () => {
    const [, setWorkspace] = useWorkspaceState();

    return () => {
        setWorkspace(current => {
            const connectionId = current.activeConnectionId();
            return connectionId === undefined
                ? current
                : current.withClosedTabPages(connectionId);
        });
    };
};

/**
 * Shows an open tab page of the active connection.
 */
export const useActivateTabPage = () => {
    const [, setWorkspace] = useWorkspaceState();

    return (id: TabPageId) => {
        setWorkspace(current => {
            const next = current.withCurrentPage({type: PageType.Tab, id});

            // A stale id is an expected no-op. The tab list may refer to a tab
            // page that disappeared in an earlier transition.
            return isCurrentPageError(next) ? current : next;
        });
    };
};
