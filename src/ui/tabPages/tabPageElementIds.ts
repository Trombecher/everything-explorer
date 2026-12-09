import type {TabPageIndex} from "@/state/app";

export const tabPageTabId = (index: TabPageIndex): string =>
    `tab-page-tab-${index}`;

export const tabPagePaneId = (index: TabPageIndex): string =>
    `tab-page-pane-${index}`;
