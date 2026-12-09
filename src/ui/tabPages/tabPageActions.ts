import {ObjectType, type EverythingObject} from "@/model";
import {nodeToObject, NodeType} from "@/model/nodes";
import {
    type TabPageIndex,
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
 * Closes the tab page at `index` of the active connection.
 *
 * Closing the current tab page activates its right neighbour, otherwise its
 * left one. Closing the last tab page of the connection shows `Home`. The tab
 * page lifetime helper disposes the runtime when it leaves the workspace.
 */
export const useCloseTabPage = () => {
    const [, setWorkspace] = useWorkspaceState();

    return (index: TabPageIndex) => {
        setWorkspace(current => current.withClosedTabPage(index));
    };
};

/**
 * Moves the tab page at `index` of the active connection to `targetIndex`.
 *
 * The index refers to the connection's derived tab page list, so the reorder
 * never touches the tab pages of another connection. Does nothing while
 * disconnected or for an invalid index.
 */
export const useReorderTabPage = () => {
    const [, setWorkspace] = useWorkspaceState();

    return (index: TabPageIndex, targetIndex: number) => {
        setWorkspace(current =>
            current.withReorderedTabPage(index, targetIndex),
        );
    };
};

/**
 * Closes every other tab page of the active connection and keeps the tab page
 * at `index` current.
 *
 * Tab pages of other connections are never touched.
 */
export const useCloseOtherTabPages = () => {
    const [, setWorkspace] = useWorkspaceState();

    return (index: TabPageIndex) => {
        setWorkspace(current => current.withClosedOtherTabPages(index));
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
            const key = current.activeConnectionKey();
            return key === undefined
                ? current
                : current.withClosedTabPages(key);
        });
    };
};

/**
 * Shows an open tab page of the active connection.
 */
export const useActivateTabPage = () => {
    const [, setWorkspace] = useWorkspaceState();

    return (index: TabPageIndex) => {
        setWorkspace(current => {
            const next = current.withCurrentPage({type: PageType.Tab, index});

            // A stale index is an expected no-op. The tab list may refer to a
            // tab page that disappeared in an earlier transition.
            return isCurrentPageError(next) ? current : next;
        });
    };
};
