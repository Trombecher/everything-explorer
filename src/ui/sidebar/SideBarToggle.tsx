import {Button} from "@kobalte/core/button";
import PanelLeftCloseIcon from "@lucide/solid/icons/panel-left-close";
import PanelLeftOpenIcon from "@lucide/solid/icons/panel-left-open";
import {Show} from "solid-js";

import {useLayoutState, useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";

export default () => {
    const [layout, setLayout] = useLayoutState();
    const translate = useTranslate();

    const toggleSidebarCollapsed = () => {
        setLayout(current =>
            current.withSidebarCollapsed(!current.sidebarCollapsed),
        );
    };

    return (
        <Button
            class="flex shrink-0 cursor-pointer items-center justify-center rounded-2xl p-2 text-fg hover:bg-surface-raised active:scale-97"
            title={translate(Phrase.ToggleSidebar, undefined)}
            aria-label={translate(Phrase.ToggleSidebar, undefined)}
            aria-expanded={layout().sidebarCollapsed ? "false" : "true"}
            aria-controls="app-sidebar"
            onClick={toggleSidebarCollapsed}
        >
            <Show
                when={layout().sidebarCollapsed}
                fallback={<PanelLeftCloseIcon />}
            >
                <PanelLeftOpenIcon />
            </Show>
        </Button>
    );
};
