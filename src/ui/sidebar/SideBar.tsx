import {Show} from "solid-js";

import {useConnections, useNavigation} from "@/context";

import AppInfo from "./AppInfo";
import ConnectionStatusView from "./ConnectionStatusView";
import Views from "./Views";

export default () => {
    const connections = useConnections();
    const navigation = useNavigation();

    return (
        <aside
            id="app-sidebar"
            class={`flex min-h-0 shrink-0 flex-col gap-2 overflow-y-auto p-2 transition-[width] duration-150 ${navigation.sidebarCollapsed() ? "w-18.5" : "w-64"}`}
        >
            <AppInfo compact={navigation.sidebarCollapsed()} />
            <ConnectionStatusView compact={navigation.sidebarCollapsed()} />
            <Show when={connections.isConnected()}>
                <Views compact={navigation.sidebarCollapsed()} />
            </Show>
        </aside>
    );
};
