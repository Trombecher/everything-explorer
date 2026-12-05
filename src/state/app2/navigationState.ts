import type {Accessor} from "solid-js";
import {createMemo, createStore} from "solid-js";

import {Tab} from "@/state/common";

import type {ConnectionStateStore} from "./connectionState";

/**
 * Whether a tab shows content of the active knowledge base.
 *
 * Those tabs cannot be shown while disconnected. They are not overwritten in
 * the navigation state; instead the effective tab falls back to {@link Tab.Home}
 * while no connection is active. Reconnecting therefore returns to the tab the
 * user was on, without a reset callback.
 */
export const tabRequiresConnection = (tab: Tab): boolean =>
    tab === Tab.InstanceProperties
    || tab === Tab.Things
    || tab === Tab.Evaluate
    || tab === Tab.Validation;

/**
 * The navigation state as a value.
 *
 * `requestedTab` is what the user selected. It is deliberately allowed to be a
 * tab that currently cannot be shown; {@link NavigationState.currentTab} derives
 * the effective tab from the connection state.
 */
export class Navigation {
    public constructor(
        public readonly requestedTab: Tab,
        public readonly sidebarCollapsed: boolean,
    ) {}

    public withRequestedTab(tab: Tab): Navigation {
        if (tab === this.requestedTab) return this;

        return new Navigation(tab, this.sidebarCollapsed);
    }

    public withSidebarCollapsed(collapsed: boolean): Navigation {
        if (collapsed === this.sidebarCollapsed) return this;

        return new Navigation(this.requestedTab, collapsed);
    }
}

export const defaultNavigation = (): Navigation =>
    new Navigation(Tab.Home, false);

export type NavigationState = {
    /**
     * The tab the user selected, regardless of whether it can be shown right
     * now. Persisted parts of the app state may want to store this value.
     */
    readonly requestedTab: Accessor<Tab>;

    /**
     * The tab that is actually shown.
     *
     * Derived from `requestedTab` and the connection state: a knowledge-base
     * tab degrades to {@link Tab.Home} while disconnected and becomes visible
     * again when a connection returns.
     */
    readonly currentTab: Accessor<Tab>;

    readonly sidebarCollapsed: Accessor<boolean>;

    /**
     * Selects a tab.
     *
     * Selecting a knowledge-base tab while disconnected is allowed and
     * remembered; it becomes visible after the next connect. UI that must not
     * navigate there should disable the control instead of relying on this
     * method to reject the write.
     */
    setCurrentTab(tab: Tab): void;

    setSidebarCollapsed(collapsed: boolean): void;
    toggleSidebarCollapsed(): void;
};

export const createNavigationState = (
    initial: Navigation,
    connections: ConnectionStateStore,
): NavigationState => {
    const [state, setState] = createStore(initial);

    const currentTab = createMemo<Tab>(() => {
        const requested = state.requestedTab;

        return tabRequiresConnection(requested) && !connections.isConnected()
            ? Tab.Home
            : requested;
    });

    return {
        requestedTab: () => state.requestedTab,
        currentTab,
        sidebarCollapsed: () => state.sidebarCollapsed,

        setCurrentTab(tab) {
            setState(current => current.withRequestedTab(tab));
        },

        setSidebarCollapsed(collapsed) {
            setState(current => current.withSidebarCollapsed(collapsed));
        },

        toggleSidebarCollapsed() {
            setState(current =>
                current.withSidebarCollapsed(!current.sidebarCollapsed),
            );
        },
    };
};
