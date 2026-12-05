import {createEffect, onSettled} from "solid-js";

import * as backend from "@/backend/api";
import {
    useClipboardState,
    useConnectionState,
    usePreferencesState,
} from "@/state/app";
import {System} from "@/state/common";
import {
    localStorageAppStateKey,
    serializeAppState,
    type StoredAppState,
} from "@/state/stored";
import type {ThemeSetting} from "@/state/theme";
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

    createEffect(
        () => preferences().themeSetting,
        themeSetting => {
            applyTheme(themeSetting);
        },
    );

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
};
