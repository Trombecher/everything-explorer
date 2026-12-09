import type {TabPageId} from "@/state/app";

export const tabPageTabId = (id: TabPageId): string => `tab-page-tab-${id}`;

export const tabPagePaneId = (id: TabPageId): string => `tab-page-pane-${id}`;
