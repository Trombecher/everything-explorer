import {createEffect, Match, onSettled, Switch} from "solid-js";

import * as backend from "@/backend/api";
import {
    useConnectionOperations,
    useCurrentTab,
    useLayoutState,
    usePreferencesState,
    useTranslate,
} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {System, Tab} from "@/state/common";
import type {ThemeSetting} from "@/state/theme";
import {Theme} from "@/state/theme";

import ClipboardPanel from "./clipboard/ClipboardPanel";
import {
    MIN_CLIPBOARD_PANEL_WIDTH,
    createClipboardPanelResize,
} from "./clipboard/createClipboardPanelResize";
import KeybindsPanel from "./keybinds/KeybindsPanel";
import ResizeSeparator from "./reuse/ResizeSeparator";
import SideBar from "./sidebar/SideBar";
import ConnectionsView from "./tabs/connections/ConnectionsView";
import DebugView from "./tabs/debug/DebugView";
import EvaluateView from "./tabs/EvaluateView";
import Home from "./tabs/HomeView";
import InstancePropertiesView from "./tabs/InstancePropertiesView";
import SettingsView from "./tabs/settings/SettingsView";
import ThingsView from "./tabs/things/ThingsView";
import ValidationView from "./tabs/validation/ValidationView";

export default () => {
    const [preferences] = usePreferencesState();
    const [layout, setLayout] = useLayoutState();
    const currentTab = useCurrentTab();
    const translate = useTranslate();
    const connectionOperations = useConnectionOperations();

    const {setContainer, maximumClipboardPanelWidth} =
        createClipboardPanelResize();

    const darkModeMediaQuery = window.matchMedia(
        "(prefers-color-scheme: dark)",
    );

    const applyTheme = (themeSetting: ThemeSetting) => {
        const resolvedTheme =
            themeSetting === System
                ? darkModeMediaQuery.matches
                    ? Theme.Dark
                    : Theme.Light
                : themeSetting;

        document.documentElement.style.colorScheme =
            document.documentElement.dataset.theme =
                resolvedTheme === Theme.Dark ? "dark" : "light";
    };

    onSettled(() => {
        const listener = () => {
            if (preferences().themeSetting === System) {
                applyTheme(System);
            }
        };

        darkModeMediaQuery.addEventListener("change", listener);

        return () => darkModeMediaQuery.removeEventListener("change", listener);
    });

    if (backend.isApp()) {
        createEffect(
            () => preferences().themeSetting,
            themeSetting => {
                backend.applyThemeSetting(themeSetting);
            },
        );

        onSettled(() => {
            void connectionOperations
                .tryReconnectToLocalServer()
                .catch(cause =>
                    console.error(
                        "failed to reconnect to the local server",
                        cause,
                    ),
                );
        });
    }

    createEffect(
        () => preferences().themeSetting,
        themeSetting => {
            applyTheme(themeSetting);
        },
    );

    return (
        <>
            <SideBar />
            <div
                class="flex min-h-0 min-w-0 grow gap-2"
                ref={element => setContainer(element)}
            >
                <div class="flex min-h-0 min-w-0 grow">
                    <Switch>
                        <Match when={currentTab() === Tab.Things}>
                            <ThingsView />
                        </Match>
                        <Match when={currentTab() === Tab.Evaluate}>
                            <EvaluateView />
                        </Match>
                        <Match when={currentTab() === Tab.Validation}>
                            <ValidationView />
                        </Match>
                        <Match when={currentTab() === Tab.InstanceProperties}>
                            <InstancePropertiesView />
                        </Match>
                        <Match when={currentTab() === Tab.Connections}>
                            <ConnectionsView />
                        </Match>
                        <Match when={currentTab() === Tab.AppSettings}>
                            <SettingsView />
                        </Match>
                        <Match when={currentTab() === Tab.Home}>
                            <Home />
                        </Match>
                        <Match when={currentTab() === Tab.Debug}>
                            <DebugView />
                        </Match>
                    </Switch>
                </div>

                <ResizeSeparator
                    label={translate(Phrase.ResizeClipboardPanel, undefined)}
                    width={() => layout().clipboardPanelWidth}
                    setWidth={width => {
                        setLayout(
                            current =>
                                current.withClipboardPanelWidth(width)
                                ?? current,
                        );
                    }}
                    minWidth={MIN_CLIPBOARD_PANEL_WIDTH}
                    maxWidth={maximumClipboardPanelWidth}
                    resizedSide="end"
                    class="-mx-2"
                />

                <aside
                    class="flex min-h-0 shrink-0 flex-col gap-2 py-2"
                    aria-label={translate(Phrase.SidePanel, undefined)}
                    style={{width: `${layout().clipboardPanelWidth}px`}}
                >
                    <div class="min-h-0 flex-1">
                        <ClipboardPanel />
                    </div>
                    <div class="min-h-0 flex-1">
                        <KeybindsPanel />
                    </div>
                </aside>
            </div>
        </>
    );
};
