import {onSettled} from "solid-js";

import * as backend from "@/backend/api";

/**
 * Installs Ctrl+R (Cmd+R on macOS) to reload the app.
 *
 * WebKitGTK does not bind this key itself, unlike WebView2 on Windows, so the
 * Tauri app has to provide it. In the browser the shortcut is already handled
 * natively, so nothing is installed there.
 */
export const createReloadShortcut = () => {
    onSettled(() => {
        if (!backend.isApp()) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (
                event.repeat
                || !(event.ctrlKey || event.metaKey)
                || event.altKey
                || (event.code !== "KeyR" && event.key.toLowerCase() !== "r")
            )
                return;

            event.preventDefault();
            window.location.reload();
        };

        window.addEventListener("keydown", handleKeyDown);

        return () => window.removeEventListener("keydown", handleKeyDown);
    });
};
