import {createEffect, onSettled} from "solid-js";

import * as backend from "@/backend/api";
import {
    TransitionType,
    useClipboardState,
    usePreferencesState,
    useSystemTheme,
    useWorkspaceState,
} from "@/state/app";
import {System} from "@/state/common";
import {localStorageAppStateKey, serializeAppState} from "@/state/stored";
import {Theme} from "@/state/theme";

import {createSettingsWriter} from "./settingsWriter";

/**
 * Synchronizes the app state with the environment: the persisted workspace, the
 * DOM theme, the native window theme and the local knowledge server.
 *
 * This belongs to the shell that stays mounted for the app lifetime, not to a
 * page. The effects are deliberately created above the root error boundary: a
 * page that throws must not stop the theme from being applied (the boundary's
 * fallback uses it) and must not lose a pending persistence write.
 */
export const createEnvironmentSync = () => {
    const [workspace, requestTransition] = useWorkspaceState();
    const [preferences] = usePreferencesState();
    const [clipboard] = useClipboardState();
    const [systemTheme] = useSystemTheme();

    const persist = createSettingsWriter(
        backend.isApp()
            ? state => backend.setAppSettings(JSON.stringify(state))
            : state =>
                  localStorage.setItem(
                      localStorageAppStateKey,
                      JSON.stringify(state),
                  ),
        cause => console.error("failed to persist app settings", cause),
    );

    createEffect(
        () =>
            serializeAppState({
                workspace: workspace(),
                preferences: preferences(),
                clipboard: clipboard(),
            }),
        persist,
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
            // Automatic reconnect is best-effort: at this point no page is
            // mounted to show a failure, and the stored connections are
            // unchanged. The outcome is intentionally dropped; the user can
            // connect from the connections page.
            void requestTransition({
                type: TransitionType.ReconnectToLocalServer,
            });
        });
    }
};
