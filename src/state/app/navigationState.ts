import {createContext, createMemo, useContext} from "solid-js";

import {Tab} from "@/state/common";

import type {ConnectionState} from "./connectionState";
import {useConnectionState} from "./connectionState";
import type {StoreStateHandle} from "./stateHandle";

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
    || tab === Tab.Validation
    || tab === Tab.Blobs;

/**
 * The navigation state as a value.
 *
 * `requestedTab` is what the user selected. It is deliberately allowed to be a
 * tab that currently cannot be shown; {@link currentTabFor} derives the
 * effective tab from the connection state.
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
    new Navigation(Tab.Debug, false);

/**
 * The tab that is actually shown.
 *
 * Derived from `requestedTab` and the connection state: a knowledge-base tab
 * degrades to {@link Tab.Home} while disconnected and becomes visible again when
 * a connection returns.
 */
export const currentTabFor = (
    navigation: Navigation,
    connections: ConnectionState,
): Tab =>
    tabRequiresConnection(navigation.requestedTab) && !connections.isConnected()
        ? Tab.Home
        : navigation.requestedTab;

export const NavigationStateContext =
    createContext<StoreStateHandle<Navigation>>();

export const useNavigationState = () => useContext(NavigationStateContext);

/**
 * The effective current tab. Components call this inside their owner; the memo
 * tracks both the navigation state and the connection state.
 */
export const useCurrentTab = () => {
    const [navigation] = useNavigationState();
    const [connections] = useConnectionState();

    return createMemo(() => currentTabFor(navigation(), connections()));
};
