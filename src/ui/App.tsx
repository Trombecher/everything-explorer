import {Match, Show, Switch} from "solid-js";

import {
    useActiveDocumentId,
    useCurrentView,
    useLayoutState,
    useTranslate,
} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {InvalidPanelWidth} from "@/state/app";
import {View} from "@/state/common";

import ClipboardPanel from "./clipboard/ClipboardPanel";
import {
    MIN_CLIPBOARD_PANEL_WIDTH,
    createClipboardPanelResize,
} from "./clipboard/createClipboardPanelResize";
import DocumentPane from "./documents/DocumentPane";
import KeybindsPanel from "./keybinds/KeybindsPanel";
import ResizeSeparator from "./reuse/ResizeSeparator";
import SideBar from "./sidebar/SideBar";
import BlobsView from "./tabs/blobs/BlobsView";
import ConnectionsView from "./tabs/connections/ConnectionsView";
import DebugView from "./tabs/debug/DebugView";
import Home from "./tabs/HomeView";
import InstancePropertiesView from "./tabs/InstancePropertiesView";
import SettingsView from "./tabs/settings/SettingsView";
import ThingsView from "./tabs/things/ThingsView";
import ValidationView from "./tabs/validation/ValidationView";

export default () => {
    const [layout, setLayout] = useLayoutState();
    const currentView = useCurrentView();
    const activeDocumentId = useActiveDocumentId();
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
                <Show
                    when={activeDocumentId()}
                    keyed
                    fallback={
                        <div class="flex min-h-0 min-w-0 grow">
                            <Switch>
                                <Match when={currentView() === View.Things}>
                                    <ThingsView />
                                </Match>
                                <Match when={currentView() === View.Validation}>
                                    <ValidationView />
                                </Match>
                                <Match when={currentView() === View.Blobs}>
                                    <BlobsView />
                                </Match>
                                <Match
                                    when={
                                        currentView()
                                        === View.InstanceProperties
                                    }
                                >
                                    <InstancePropertiesView />
                                </Match>
                                <Match
                                    when={currentView() === View.Connections}
                                >
                                    <ConnectionsView />
                                </Match>
                                <Match
                                    when={currentView() === View.AppSettings}
                                >
                                    <SettingsView />
                                </Match>
                                <Match when={currentView() === View.Home}>
                                    <Home />
                                </Match>
                                <Match when={currentView() === View.Debug}>
                                    <DebugView />
                                </Match>
                            </Switch>
                        </div>
                    }
                >
                    {id => <DocumentPane id={id} />}
                </Show>

                <ResizeSeparator
                    label={translate(Phrase.ResizeClipboardPanel, undefined)}
                    width={() => layout().clipboardPanelWidth}
                    setWidth={width => {
                        setLayout(current => {
                            const next = current.withClipboardPanelWidth(width);

                            if (next === InvalidPanelWidth) {
                                console.error(
                                    "invalid clipboard panel width",
                                    width,
                                );

                                return current;
                            }

                            return next;
                        });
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
