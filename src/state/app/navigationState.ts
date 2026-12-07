import {createContext, createMemo, useContext} from "solid-js";

import {View} from "@/state/common";

import type {ConnectionState} from "./connectionState";
import {useConnectionState} from "./connectionState";
import type {StoreStateHandle} from "./stateHandle";

/**
 * Whether a view shows content of the active knowledge base.
 *
 * Those views cannot be shown while disconnected. They are not overwritten in
 * the navigation state; instead the effective view falls back to
 * {@link View.Home} while no connection is active. Reconnecting therefore
 * returns to the view the user was on, without a reset callback.
 */
export const viewRequiresConnection = (view: View): boolean =>
    view !== View.Home
    && view !== View.Connections
    && view !== View.AppSettings
    && view !== View.Debug;

/**
 * The navigation state as a value.
 *
 * `requestedView` is what the user selected. It is deliberately allowed to be a
 * view that currently cannot be shown; {@link currentViewFor} derives the
 * effective view from the connection state.
 */
export class Navigation {
    public constructor(
        public readonly requestedView: View,
        public readonly sidebarCollapsed: boolean,
    ) {}

    public withRequestedView(view: View): Navigation {
        if (view === this.requestedView) return this;

        return new Navigation(view, this.sidebarCollapsed);
    }

    public withSidebarCollapsed(collapsed: boolean): Navigation {
        if (collapsed === this.sidebarCollapsed) return this;

        return new Navigation(this.requestedView, collapsed);
    }
}

/**
 * The navigation state with the given starting view and an expanded sidebar.
 *
 * The caller decides the starting view; see `providers.tsx` for the app policy.
 */
export const defaultNavigation = (startView: View): Navigation =>
    new Navigation(startView, false);

/**
 * The view that is actually shown.
 *
 * Derived from `requestedView` and the connection state: a knowledge-base view
 * degrades to {@link View.Home} while disconnected and becomes visible again
 * when a connection returns.
 */
export const currentViewFor = (
    navigation: Navigation,
    connections: ConnectionState,
): View =>
    viewRequiresConnection(navigation.requestedView)
    && !connections.isConnected()
        ? View.Home
        : navigation.requestedView;

export const NavigationStateContext =
    createContext<StoreStateHandle<Navigation>>();

export const useNavigationState = () => useContext(NavigationStateContext);

/**
 * The effective current view. Components call this inside their owner; the memo
 * tracks both the navigation state and the connection state.
 */
export const useCurrentView = () => {
    const [navigation] = useNavigationState();
    const [connections] = useConnectionState();

    return createMemo(() => currentViewFor(navigation(), connections()));
};
