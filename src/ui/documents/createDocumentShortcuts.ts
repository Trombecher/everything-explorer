import {onSettled} from "solid-js";

import {useActiveDocumentId} from "@/context";
import {View} from "@/state/common";

import {useCloseDocument, useShowView} from "./documentActions";

/**
 * Installs the document shortcuts:
 *
 * - `Ctrl/Cmd+T` shows `View.Home`, the launcher for new documents.
 * - `Ctrl/Cmd+W` closes the active document; it is a no-op when none is active.
 *
 * Browser chrome may intercept `Ctrl+T`/`Ctrl+W` in a plain browser, but the
 * desktop app can handle them (it defines no menu accelerator). Every action
 * also has a mouse path, so the app does not depend on these chords.
 *
 * Must be called below `DocumentRuntimesContext`, because closing a document
 * disposes its runtime.
 */
export const createDocumentShortcuts = () => {
    const showView = useShowView();
    const closeDocument = useCloseDocument();
    const activeDocumentId = useActiveDocumentId();

    onSettled(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (
                event.repeat
                || event.altKey
                || !(event.ctrlKey || event.metaKey)
            ) {
                return;
            }

            switch (event.code) {
                case "KeyT":
                    event.preventDefault();
                    showView(View.Home);
                    return;
                case "KeyW": {
                    const id = activeDocumentId();
                    if (id === undefined) return;

                    event.preventDefault();
                    closeDocument(id);
                    return;
                }
            }
        };

        window.addEventListener("keydown", handleKeyDown);

        return () => window.removeEventListener("keydown", handleKeyDown);
    });
};
