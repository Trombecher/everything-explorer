import RefreshCwIcon from "@lucide/solid/icons/refresh-cw";
import {createEffect, Errored} from "solid-js";

import {Phrase} from "@/i18n/phrases";
import {
    AppStateProvider,
    type InitialAppStates,
    createWorkspaceController,
    useActiveConnectionId,
    useTranslate,
} from "@/state/app";
import {createEnvironmentSync} from "@/ui/environmentSync";
import Button, {ButtonSeverity} from "@/ui/reuse/Button";
import {createTabPageShortcuts} from "@/ui/tabPages/createTabPageShortcuts";
import {createTabPageLifetimes} from "@/ui/tabPages/tabPageLifetimes";
import {workspaceEnvironment} from "@/ui/workspaceEnvironment";

import App from "./ui/App";
import {AtomNamesContext, createAtomNames} from "./ui/objects/atoms/atomNames";
import {createReloadShortcut} from "./ui/reloadShortcut";

export default (props: {readonly initialState: InitialAppStates}) => {
    // The controller is created once, above the app shell and its error
    // boundary: a page error must not stop the lifecycle executor. It is the
    // only writer of the workspace signal.
    const workspace = createWorkspaceController(
        props.initialState.workspace,
        workspaceEnvironment,
    );

    return (
        <AppStateProvider initial={props.initialState} workspace={workspace}>
            <AppShell />
        </AppStateProvider>
    );
};

/**
 * Fallback for the app-level `<Errored>` boundary.
 *
 * A function fallback suppresses the boundary's own console log, so the
 * component logs the error itself.
 */
const UnexpectedErrorFallback = (props: {
    readonly error: unknown;
    readonly reset: () => void;
}) => {
    const translate = useTranslate();

    createEffect(
        () => props.error,
        error => {
            console.error(error);
        },
    );

    return (
        <div class="flex h-dvh w-full flex-col items-center justify-center gap-4 bg-surface-app p-8 text-center">
            <h1 class="text-2xl font-semibold text-fg-strong">
                {translate(Phrase.UnexpectedError, undefined)}
            </h1>
            <p class="max-w-prose text-fg-muted">
                {translate(Phrase.UnexpectedErrorDescription, undefined)}
            </p>
            <pre class="max-h-64 max-w-full overflow-auto rounded-2xl bg-surface-sunken p-3 text-left font-mono text-xs text-fg-muted">
                {String(props.error)}
            </pre>
            <div class="flex flex-wrap items-center justify-center gap-2">
                <Button class="flex items-center gap-1" onClick={props.reset}>
                    <RefreshCwIcon />
                    <span class="pr-1">
                        {translate(Phrase.Retry, undefined)}
                    </span>
                </Button>
                <Button
                    severity={ButtonSeverity.Secondary}
                    onClick={() => {
                        window.location.reload();
                    }}
                >
                    <span class="px-1">
                        {translate(Phrase.Reload, undefined)}
                    </span>
                </Button>
            </div>
        </div>
    );
};

const AppShell = () => {
    // The atom names only care about the knowledge base identity; the memo
    // keeps a rename, add or remove from invalidating caches for an unchanged
    // connection.
    const connectionId = useActiveConnectionId();

    const atomNames = createAtomNames(connectionId);

    // All state <-> environment syncing (persistence, theme, local server)
    // happens here, in the shell that outlives the pages. See
    // `createEnvironmentSync` for why it must not live in `App`.
    createEnvironmentSync();
    createReloadShortcut();
    createTabPageShortcuts();
    createTabPageLifetimes();

    return (
        <AtomNamesContext value={atomNames}>
            <Errored
                fallback={(error, reset) => (
                    <UnexpectedErrorFallback error={error()} reset={reset} />
                )}
            >
                <App />
            </Errored>
        </AtomNamesContext>
    );
};
