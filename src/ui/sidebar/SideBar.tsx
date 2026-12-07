import HouseIcon from "@lucide/solid/icons/house";
import {Show} from "solid-js";

import {useConnectionState, useNavigationState} from "@/context";
import {View} from "@/state/common";
import DocumentTabs from "@/ui/documents/DocumentTabs";

import AppInfo from "./AppInfo";
import AppNav from "./AppNav";
import ViewButton from "./ViewButton";
import ViewList from "./ViewList";

export default () => {
    const [connections] = useConnectionState();
    const [navigation] = useNavigationState();

    return (
        <aside
            id="app-sidebar"
            class={`flex min-h-0 shrink-0 flex-col gap-2 p-2 transition-[width] duration-150 ${navigation().sidebarCollapsed ? "w-18.5" : "w-64"}`}
        >
            <div class="flex shrink-0 flex-col rounded-4xl border border-line-subtle bg-surface-panel p-2">
                <AppInfo compact={navigation().sidebarCollapsed} />
                <ViewButton
                    compact={navigation().sidebarCollapsed}
                    icon={<HouseIcon />}
                    view={View.Home}
                />
                <AppNav compact={navigation().sidebarCollapsed} />
            </div>
            <Show when={connections().isConnected()}>
                <ViewList compact={navigation().sidebarCollapsed} />
            </Show>
            <Show when={connections().isConnected()}>
                <DocumentTabs compact={navigation().sidebarCollapsed} />
            </Show>
        </aside>
    );
};
