import RefreshCwIcon from "@lucide/solid/icons/refresh-cw";
import {createEffect, Errored} from "solid-js";

import * as backend from "@/backend/api";
import {Phrase} from "@/i18n/phrases";
import Button, {ButtonSeverity} from "@/ui/reuse/Button";

import {AppStateContext} from "./context";
import type {InternalAppState} from "./state/app";
import {AppState} from "./state/app";
import {
    localStorageAppStateKey,
    serializeAppState,
    type StoredAppState,
} from "./state/stored";
import App from "./ui/App";
import {AtomNamesContext, createAtomNames} from "./ui/objects/atomNames";

export const loadedInitialState: {state: InternalAppState | undefined} = {
    state: undefined,
};

export default () => {
    if (loadedInitialState.state === undefined) {
        throw new Error("missing initial state");
    }

    const appState = new AppState(loadedInitialState.state);
    loadedInitialState.state = undefined;

    const atomNames = createAtomNames(appState.connections.connectionClient);

    // State sync. Persistence failures must not stop the reactive system, but
    // they are still worth seeing in the console.
    const persist = backend.isApp()
        ? (state: StoredAppState) => {
              void backend
                  .setAppSettings(JSON.stringify(state))
                  .catch(cause =>
                      console.error("failed to persist app settings", cause),
                  );
          }
        : (state: StoredAppState) => {
              try {
                  localStorage.setItem(
                      localStorageAppStateKey,
                      JSON.stringify(state),
                  );
              } catch (cause) {
                  console.error(
                      "failed to persist app settings in localStorage",
                      cause,
                  );
              }
          };

    // Coalesce writes within one flush: the effect still serializes on every
    // tracked change, but only the latest state is persisted. The microtask is
    // intentionally not cancelled on disposal so that a final pending write is
    // not lost.
    let pendingState: StoredAppState | undefined;
    let writeScheduled = false;

    createEffect(
        () => serializeAppState(appState.state),
        state => {
            pendingState = state;
            if (writeScheduled) return;

            writeScheduled = true;
            queueMicrotask(() => {
                writeScheduled = false;

                const latest = pendingState;
                pendingState = undefined;
                if (latest === undefined) return;

                persist(latest);
            });
        },
    );

    return (
        <AppStateContext value={appState}>
            <AtomNamesContext value={atomNames}>
                <Errored
                    fallback={(error, reset) => {
                        // A function fallback suppresses the boundary's own
                        // console log, so keep the error visible there.
                        console.error(error());

                        return (
                            <div class="flex h-dvh w-full flex-col items-center justify-center gap-4 bg-surface-app p-8 text-center">
                                <h1 class="text-2xl font-semibold text-fg-strong">
                                    {appState.preferences.translate(
                                        Phrase.UnexpectedError,
                                        undefined,
                                    )}
                                </h1>
                                <p class="max-w-prose text-fg-muted">
                                    {appState.preferences.translate(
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
                                            {appState.preferences.translate(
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
                                        {appState.preferences.translate(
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
            </AtomNamesContext>
        </AppStateContext>
    );
};
