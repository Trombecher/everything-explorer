import {ObjectType, type EverythingObject} from "@/model";
import {nodeToObject, NodeType} from "@/model/nodes";
import {
    type FixedPageType,
    type TabPageId,
    InvalidWorkspace,
    PageType,
    fixedPageFor,
    useWorkspaceState,
} from "@/state/app";
import {TabPageKind} from "@/state/common";

import {useTabPageRuntimes} from "./tabPageRuntimes";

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
            current.withOpenedTabPage({
                kind: TabPageKind.Evaluate,
                object: defaultEvaluateObject(),
            }),
        );
    };
};

/**
 * Closes a tab page and disposes its runtime.
 *
 * Closing the current tab page activates its right neighbour, otherwise its
 * left one. Closing the last tab page of the connection shows `Home`.
 */
export const useCloseTabPage = () => {
    const [, setWorkspace] = useWorkspaceState();
    const runtimes = useTabPageRuntimes();

    return (id: TabPageId) => {
        setWorkspace(current => current.withClosedTabPage(id));
        runtimes.dispose(id);
    };
};

/**
 * Moves a tab page of the active connection to a target index.
 *
 * The index refers to the connection's derived tab page list, so the reorder
 * never touches the tab pages of another connection. Does nothing while
 * disconnected or for a tab page of another connection.
 */
export const useReorderTabPage = () => {
    const [, setWorkspace] = useWorkspaceState();

    return (id: TabPageId, targetIndex: number) => {
        setWorkspace(current =>
            current.tabPageById(id)?.connectionKey
            === current.activeConnectionKey()
                ? current.withReorderedTabPage(id, targetIndex)
                : current,
        );
    };
};

/**
 * Closes every other tab page of the tab page's connection, disposes their
 * runtimes and keeps the tab page current.
 *
 * Tab pages of other connections are never touched.
 */
export const useCloseOtherTabPages = () => {
    const [workspace, setWorkspace] = useWorkspaceState();
    const runtimes = useTabPageRuntimes();

    return (id: TabPageId) => {
        const page = workspace().tabPageById(id);
        if (page === undefined) return;

        for (const otherId of workspace().tabPageIdsFor(page.connectionKey)) {
            if (otherId !== id) runtimes.dispose(otherId);
        }

        setWorkspace(current => current.withClosedOtherTabPages(id));
    };
};

/**
 * Closes every tab page of the active connection, disposes their runtimes and
 * shows `Home`.
 *
 * Tab pages of other connections are never touched.
 */
export const useCloseAllTabPages = () => {
    const [workspace, setWorkspace] = useWorkspaceState();
    const runtimes = useTabPageRuntimes();

    return () => {
        const key = workspace().activeConnectionKey();
        if (key === undefined) return;

        for (const id of workspace().tabPageIdsFor(key)) runtimes.dispose(id);

        setWorkspace(current => current.withClosedTabPages(key));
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

            return next === InvalidWorkspace ? current : next;
        });
    };
};

/**
 * Shows a fixed page.
 */
export const useShowFixedPage = () => {
    const [, setWorkspace] = useWorkspaceState();

    return (page: FixedPageType) => {
        setWorkspace(current => {
            const next = current.withCurrentPage(fixedPageFor(page));

            return next === InvalidWorkspace ? current : next;
        });
    };
};
