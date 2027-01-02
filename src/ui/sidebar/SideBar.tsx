import {Show} from "solid-js";

import {useLayoutState, useWorkspaceState} from "@/context";
import {PageType} from "@/state/app";
import TabPageList from "@/ui/tabPages/TabPageList";

import AppInfo from "./AppInfo";
import AppNav from "./AppNav";
import FixedPageButton from "./FixedPageButton";
import FixedPageList from "./FixedPageList";

export default (props: {
    /**
     * Render as the full-width content of the compact layout's sidebar drawer.
     * The desktop collapsed state is ignored and the drawer close control is
     * shown instead of the collapse toggle.
     */
    readonly mobile?: boolean;
    readonly onClose?: () => void;
    readonly onNavigate?: () => void;
}) => {
    const [workspace] = useWorkspaceState();
    const [layout] = useLayoutState();

    const collapsed = () => !props.mobile && layout().sidebarCollapsed;

    const handleClick = (event: MouseEvent) => {
        if (props.onNavigate === undefined) return;
        if (!(event.target instanceof Element)) return;
        if (event.target.closest("[data-sidebar-navigation]") === null) return;

        props.onNavigate();
    };

    return (
        <aside
            id="app-sidebar"
            class={[
                "flex min-h-0 shrink-0 flex-col gap-4 p-2",
                props.mobile
                    ? "size-full"
                    : [
                          "transition-[width] duration-150",
                          collapsed() ? "w-14" : "w-64",
                      ],
            ]}
            onClick={handleClick}
        >
            <AppInfo compact={collapsed()} onClose={props.onClose} />
            <div class="flex shrink-0 flex-col gap-0.5">
                <FixedPageButton compact={collapsed()} page={PageType.Home} />
                <AppNav compact={collapsed()} />
            </div>
            <Show when={workspace().isConnected()}>
                <FixedPageList compact={collapsed()} />
            </Show>
            <Show when={workspace().isConnected()}>
                <TabPageList compact={collapsed()} />
            </Show>
        </aside>
    );
};
