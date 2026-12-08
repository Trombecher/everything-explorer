import RefreshCwIcon from "@lucide/solid/icons/refresh-cw";
import {createMemo, Errored} from "solid-js";

import {Phrase} from "@/i18n/phrases";
import {
    AppStateProvider,
    type InitialAppStates,
    useConnectionState,
    useDocumentsState,
    useTranslate,
} from "@/state/app";
import {
    ConnectionOperationsContext,
    createConnectionOperations,
} from "@/ui/connectionOperations";
import {createDocumentShortcuts} from "@/ui/documents/createDocumentShortcuts";
import {useForgetActiveDocumentOnDisconnect} from "@/ui/documents/documentActions";
import {
    createDocumentRuntimes,
    DocumentRuntimesContext,
} from "@/ui/documents/documentRuntimes";
import {createEnvironmentSync} from "@/ui/environmentSync";
import Button, {ButtonSeverity} from "@/ui/reuse/Button";

import App from "./ui/App";
import {AtomNamesContext, createAtomNames} from "./ui/objects/atomNames";
import {createReloadShortcut} from "./ui/reloadShortcut";

export default (props: {readonly initialState: InitialAppStates}) => (
    <AppStateProvider initial={props.initialState}>
        <AppShell />
    </AppStateProvider>
);

/**
 * Installs the document shortcuts inside the runtime registry.
 *
 * Closing a document disposes its runtime, so the shortcuts need
 * `DocumentRuntimesContext`. That context is provided by `AppShell` itself and
 * is only visible to descendants, hence this small child component.
 */
const DocumentShortcuts = () => {
    createDocumentShortcuts();

    return null;
};

const AppShell = () => {
    const [connections, setConnections] = useConnectionState();
    const [documents, setDocuments] = useDocumentsState();
    const translate = useTranslate();

    // The connection state is a signal, so readers of `connections()` re-run on
    // every transition. Runtime owners only care about the client identity;
    // this memo keeps a rename, add or remove from sweeping runtimes or
    // invalidating layout caches for an unchanged knowledge base.
    const connectionClient = createMemo(() => connections().connectionClient);

    // The registry owns document runtimes for the app lifetime, including the
    // page-unload and teardown sweeps that delete outstanding iterators. It is
    // created before the connection operations because removing a connection
    // disposes that connection's runtimes.
    const documentRuntimes = createDocumentRuntimes(connectionClient);

    const connectionOperations = createConnectionOperations(
        [connections, setConnections],
        {documents, setDocuments, documentRuntimes},
    );

    const atomNames = createAtomNames(connectionClient);

    useForgetActiveDocumentOnDisconnect();

    // All state <-> environment syncing (persistence, theme, local server)
    // happens here, in the shell that outlives the views. See
    // `createEnvironmentSync` for why it must not live in `App`.
    createEnvironmentSync(connectionOperations);
    createReloadShortcut();

    return (
        <ConnectionOperationsContext value={connectionOperations}>
            <AtomNamesContext value={atomNames}>
                <DocumentRuntimesContext value={documentRuntimes}>
                    <DocumentShortcuts />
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
                </DocumentRuntimesContext>
            </AtomNamesContext>
        </ConnectionOperationsContext>
    );
};
