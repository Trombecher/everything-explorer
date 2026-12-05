import PanelLeftCloseIcon from "@lucide/solid/icons/panel-left-close";
import PanelLeftOpenIcon from "@lucide/solid/icons/panel-left-open";
import {Show} from "solid-js";

import {useNavigationState, useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";

export default () => {
    const [navigation, setNavigation] = useNavigationState();
    const translate = useTranslate();

    const toggleSidebarCollapsed = () => {
        setNavigation(current =>
            current.withSidebarCollapsed(!current.sidebarCollapsed),
        );
    };

    return (
        <button
            type="button"
            class="flex shrink-0 cursor-pointer items-center justify-center rounded-2xl p-2 text-fg hover:bg-surface-hover active:scale-97"
            title={translate(Phrase.ToggleSidebar, undefined)}
            aria-label={translate(Phrase.ToggleSidebar, undefined)}
            aria-expanded={navigation().sidebarCollapsed ? "false" : "true"}
            aria-controls="app-sidebar"
            onClick={toggleSidebarCollapsed}
        >
            <Show
                when={navigation().sidebarCollapsed}
                fallback={<PanelLeftCloseIcon />}
            >
                <PanelLeftOpenIcon />
            </Show>
        </button>
    );
};
