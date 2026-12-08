import {createEffect, onSettled} from "solid-js";

import * as backend from "@/backend/api";
import {
    useClipboardState,
    useConnectionState,
    useDocumentsState,
    usePreferencesState,
    useSystemTheme,
} from "@/state/app";
import {System} from "@/state/common";
import {
    localStorageAppStateKey,
    serializeAppState,
    type StoredAppState,
} from "@/state/stored";
import {Theme} from "@/state/theme";

import type {ConnectionOperations} from "./connectionOperations";

/**
 * Synchronizes the app state with the environment: the persisted document, the
 * DOM theme, the native window theme and the local knowledge server.
 *
 * This belongs to the shell that stays mounted for the app lifetime, not to a
 * view. The effects are deliberately created above the root error boundary: a
 * view that throws must not stop the theme from being applied (the boundary's
 * fallback uses it) and must not lose a pending persistence write.
 *
 * The connection operations are passed in instead of read from their context
 * because the component that calls this creates and provides that context; a
 * context is only visible to descendants, not to the provider itself.
 */
export const createEnvironmentSync = (
    connectionOperations: ConnectionOperations,
) => {
    const [connections] = useConnectionState();
    const [preferences] = usePreferencesState();
    const [clipboard] = useClipboardState();
    const [documents] = useDocumentsState();
    const [systemTheme] = useSystemTheme();

    // Persistence failures must not stop the reactive system, but they are
    // still worth seeing in the console.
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
        () =>
            serializeAppState({
                connectionState: connections(),
                preferences: preferences(),
                clipboard: clipboard(),
                documents: documents(),
            }),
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

    const applyTheme = (theme: Theme) => {
        document.documentElement.style.colorScheme =
            document.documentElement.dataset.theme =
                theme === Theme.Dark ? "dark" : "light";
    };

    // The OS theme is read in the compute so that it is tracked: while the
    // setting is `System`, a change of the OS theme must update the DOM too.
    createEffect(() => {
        const themeSetting = preferences().themeSetting;
        return themeSetting === System ? systemTheme() : themeSetting;
    }, applyTheme);

    if (backend.isApp()) {
        createEffect(
            () => preferences().themeSetting,
            themeSetting => {
                void backend.applyThemeSetting(themeSetting);
            },
        );

        onSettled(() => {
            void connectionOperations
                .tryReconnectToLocalServer()
                .then(failure => {
                    if (failure === undefined) return;

                    // Automatic reconnect is best-effort: at this point no
                    // view is mounted to show a failure, and the stored
                    // connections are unchanged. The failure is intentionally
                    // dropped; the user can connect from the connections view.
                    // (`NotInApp` is impossible because this block only runs
                    // inside the app.)
                });
        });
    }
};
