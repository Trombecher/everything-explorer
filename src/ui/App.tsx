import {Match, Switch} from "solid-js";

import {useCurrentTab, useLayoutState, useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {Tab} from "@/state/common";

import ClipboardPanel from "./clipboard/ClipboardPanel";
import {
    MIN_CLIPBOARD_PANEL_WIDTH,
    createClipboardPanelResize,
} from "./clipboard/createClipboardPanelResize";
import KeybindsPanel from "./keybinds/KeybindsPanel";
import ResizeSeparator from "./reuse/ResizeSeparator";
import SideBar from "./sidebar/SideBar";
import BlobsView from "./tabs/blobs/BlobsView";
import ConnectionsView from "./tabs/connections/ConnectionsView";
import DebugView from "./tabs/debug/DebugView";
import EvaluateView from "./tabs/EvaluateView";
import Home from "./tabs/HomeView";
import InstancePropertiesView from "./tabs/InstancePropertiesView";
import SettingsView from "./tabs/settings/SettingsView";
import ThingsView from "./tabs/things/ThingsView";
import ValidationView from "./tabs/validation/ValidationView";

export default () => {
    const [layout, setLayout] = useLayoutState();
    const currentTab = useCurrentTab();
    const translate = useTranslate();

    const {setContainer, maximumClipboardPanelWidth} =
        createClipboardPanelResize();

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
                        <Match when={currentTab() === Tab.Blobs}>
                            <BlobsView />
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
