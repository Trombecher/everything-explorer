import RefreshCwIcon from "@lucide/solid/icons/refresh-cw";
import {Errored} from "solid-js";

import {Phrase} from "@/i18n/phrases";
import {
    AppStateProvider,
    type InitialAppStates,
    useActiveConnectionClient,
    useTranslate,
    useWorkspaceState,
} from "@/state/app";
import {
    ConnectionOperationsContext,
    createConnectionOperations,
} from "@/ui/connectionOperations";
import {createEnvironmentSync} from "@/ui/environmentSync";
import Button, {ButtonSeverity} from "@/ui/reuse/Button";
import {createTabPageShortcuts} from "@/ui/tabPages/createTabPageShortcuts";
import {
    createTabPageRuntimes,
    TabPageRuntimesContext,
} from "@/ui/tabPages/tabPageRuntimes";

import App from "./ui/App";
import {AtomNamesContext, createAtomNames} from "./ui/objects/atomNames";
import {createReloadShortcut} from "./ui/reloadShortcut";

export default (props: {readonly initialState: InitialAppStates}) => (
    <AppStateProvider initial={props.initialState}>
        <AppShell />
    </AppStateProvider>
);

/**
 * Installs the tab page shortcuts inside the runtime registry.
 *
 * Closing a tab page disposes its runtime, so the shortcuts need
 * `TabPageRuntimesContext`. That context is provided by `AppShell` itself and
 * is only visible to descendants, hence this small child component.
 */
const TabPageShortcuts = () => {
    createTabPageShortcuts();

    return null;
};

const AppShell = () => {
    const [workspace, setWorkspace] = useWorkspaceState();
    const translate = useTranslate();

    // Runtime owners only care about the client identity; the memo keeps a
    // payload edit, rename, add or remove from sweeping runtimes or
    // invalidating layout caches for an unchanged knowledge base.
    const connectionClient = useActiveConnectionClient();

    // The registry owns tab page runtimes for the app lifetime, including the
    // page-unload and teardown sweeps that delete outstanding iterators. It is
    // created before the connection operations because removing a connection
    // disposes that connection's runtimes.
    const tabPageRuntimes = createTabPageRuntimes(connectionClient);

    const connectionOperations = createConnectionOperations(
        [workspace, setWorkspace],
        {tabPageRuntimes},
    );

    const atomNames = createAtomNames(connectionClient);

    // All state <-> environment syncing (persistence, theme, local server)
    // happens here, in the shell that outlives the pages. See
    // `createEnvironmentSync` for why it must not live in `App`.
    createEnvironmentSync(connectionOperations);
    createReloadShortcut();

    return (
        <ConnectionOperationsContext value={connectionOperations}>
            <AtomNamesContext value={atomNames}>
                <TabPageRuntimesContext value={tabPageRuntimes}>
                    <TabPageShortcuts />
                    <Errored
                        fallback={(error, reset) => {
                            // A function fallback suppresses the boundary's own
                            // console log, so keep the error visible there.
                            console.error(error());

                            return (
                                <div class="flex h-dvh w-full flex-col items-center justify-center gap-4 bg-surface-app p-8 text-center">
                                    <h1 class="text-2xl font-semibold text-fg-strong">
                                        {translate(
                                            Phrase.UnexpectedError,
                                            undefined,
                                        )}
                                    </h1>
                                    <p class="max-w-prose text-fg-muted">
                                        {translate(
                                            Phrase.UnexpectedErrorDescription,
                                            undefined,
                                        )}
                                    </p>
                                    <pre class="max-h-64 max-w-full overflow-auto rounded-2xl bg-surface-sunken p-3 text-left font-mono text-xs text-fg-muted">
                                        {String(error())}
                                    </pre>
                                    <div class="flex flex-wrap items-center justify-center gap-2">
                                        <Button onClick={reset}>
                                            <RefreshCwIcon />
                                            <span class="pr-1">
                                                {translate(
                                                    Phrase.Retry,
                                                    undefined,
                                                )}
                                            </span>
                                        </Button>
                                        <Button
                                            severity={ButtonSeverity.Secondary}
                                            onClick={() => {
                                                window.location.reload();
                                            }}
                                        >
                                            {translate(
                                                Phrase.Reload,
                                                undefined,
                                            )}
                                        </Button>
                                    </div>
                                </div>
                            );
                        }}
                    >
                        <App />
                    </Errored>
                </TabPageRuntimesContext>
            </AtomNamesContext>
        </ConnectionOperationsContext>
    );
};
