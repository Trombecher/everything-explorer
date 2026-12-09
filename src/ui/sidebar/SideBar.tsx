import HouseIcon from "@lucide/solid/icons/house";
import {Show} from "solid-js";

import {useLayoutState, useWorkspaceState} from "@/context";
import {FixedPage} from "@/state/common";
import TabPageList from "@/ui/tabPages/TabPageList";

import AppInfo from "./AppInfo";
import AppNav from "./AppNav";
import FixedPageButton from "./FixedPageButton";
import FixedPageList from "./FixedPageList";

export default () => {
    const [workspace] = useWorkspaceState();
    const [layout] = useLayoutState();

    return (
        <aside
            id="app-sidebar"
            class={[
                "flex min-h-0 shrink-0 flex-col gap-4 p-2 transition-[width] duration-150",
                layout().sidebarCollapsed ? "w-14" : "w-64",
            ]}
        >
            <AppInfo compact={layout().sidebarCollapsed} />
            <div class="flex shrink-0 flex-col gap-0.5">
                <FixedPageButton
                    compact={layout().sidebarCollapsed}
                    icon={<HouseIcon />}
                    page={FixedPage.Home}
                />
                <AppNav compact={layout().sidebarCollapsed} />
            </div>
            <Show when={workspace().isConnected()}>
                <FixedPageList compact={layout().sidebarCollapsed} />
            </Show>
            <Show when={workspace().isConnected()}>
                <TabPageList compact={layout().sidebarCollapsed} />
            </Show>
        </aside>
    );
};
