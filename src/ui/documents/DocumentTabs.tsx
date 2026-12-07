import PlusIcon from "@lucide/solid/icons/plus";
import {createMemo, flush, For, Show} from "solid-js";

import {
    useActiveDocumentId,
    useDocumentIdsOfActiveConnection,
    useDocumentsState,
    useTranslate,
} from "@/context";
import {Phrase} from "@/i18n/phrases";
import type {DocumentId} from "@/state/app";
import {DocumentKind, View} from "@/state/common";
import {useAtomNames} from "@/ui/objects/atomNames";

import {
    useActivateDocument,
    useCloseAllDocuments,
    useCloseDocument,
    useCloseOtherDocuments,
    useReorderDocument,
    useShowView,
} from "./documentActions";
import DocumentTabRow from "./DocumentTabRow";
import {documentTitle} from "./documentTitle";

/**
 * The document tab list of the active connection.
 *
 * The card is the only scrolling sidebar group. Its `+` button shows `Home`,
 * which is both the landing page and the launcher for new documents.
 */
export default (props: {compact?: boolean}) => {
    const translate = useTranslate();
    const [documents] = useDocumentsState();
    const atomNames = useAtomNames();
    const documentIds = useDocumentIdsOfActiveConnection();
    const activeDocumentId = useActiveDocumentId();
    const showView = useShowView();
    const activateDocument = useActivateDocument();
    const closeDocument = useCloseDocument();
    const closeOtherDocuments = useCloseOtherDocuments();
    const closeAllDocuments = useCloseAllDocuments();
    const reorderDocument = useReorderDocument();

    let addButton: HTMLButtonElement | undefined;

    /**
     * One title per open document of the active connection.
     *
     * The atom names are read here so the titles update when a name is
     * resolved; the title function itself stays pure.
     */
    const titles = createMemo(() => {
        const state = documents();
        const byId = new Map<DocumentId, string>();

        for (const id of documentIds()) {
            const document = state.documentById(id);
            const title =
                document?.payload.kind === DocumentKind.Evaluate
                    ? documentTitle(document.payload.object, atomNames.name)
                    : undefined;

            byId.set(id, title ?? translate(Phrase.Evaluate, undefined));
        }

        return byId;
    });

    const tabbableId = (): DocumentId | undefined => {
        const active = activeDocumentId();
        const ids = documentIds();

        return active !== undefined && ids.includes(active) ? active : ids[0];
    };

    const focusTab = (id: DocumentId) => {
        document.getElementById(`document-tab-${id}`)?.focus();
    };

    const closeAndFocus = (id: DocumentId) => {
        const ids = documentIds();
        const index = ids.indexOf(id);
        const active = activeDocumentId();
        const wasActive = active === id;

        closeDocument(id);

        const remaining = ids.filter(candidate => candidate !== id);
        const focusTarget = wasActive
            ? (remaining[index] ?? remaining[index - 1])
            : (active ?? remaining[0]);

        // Apply the close (and the neighbour activation) before moving focus.
        flush();

        if (focusTarget === undefined) {
            addButton?.focus();
            return;
        }

        focusTab(focusTarget);
    };

    const closeOthersAndFocus = (id: DocumentId) => {
        closeOtherDocuments(id);

        // The row survives, but re-run the update before moving focus.
        flush();
        focusTab(id);
    };

    const closeAllAndFocus = () => {
        closeAllDocuments();

        flush();
        addButton?.focus();
    };

    /**
     * Moves a document to a target index and keeps focus on it, so a keyboard
     * reorder does not have to be re-found after the DOM moved.
     */
    const reorderAndFocus = (id: DocumentId, targetIndex: number) => {
        reorderDocument(id, targetIndex);

        // Apply the new order before moving focus in the DOM.
        flush();
        focusTab(id);
    };

    /**
     * The document id of the tab that contains the focused element, if any.
     */
    const focusedDocumentId = (
        target: EventTarget | null,
    ): DocumentId | undefined => {
        const focusedTab =
            target instanceof Element ? target.closest('[role="tab"]') : null;

        const prefix = "document-tab-";
        if (focusedTab?.id.startsWith(prefix) !== true) return undefined;

        const id = Number(focusedTab.id.slice(prefix.length));

        return Number.isSafeInteger(id) ? id : undefined;
    };

    const handleKeyDown = (event: KeyboardEvent) => {
        const ids = documentIds();
        if (ids.length === 0) return;

        const active = activeDocumentId();
        const currentIndex = active === undefined ? 0 : ids.indexOf(active);
        const index = currentIndex === -1 ? 0 : currentIndex;
        const focused = focusedDocumentId(event.target) ?? active;

        // Move instead of navigate. Handled before the plain arrow cases so
        // Ctrl+Shift+Arrow never falls through to automatic activation.
        if (
            event.ctrlKey
            && event.shiftKey
            && (event.key === "ArrowUp" || event.key === "ArrowDown")
        ) {
            event.preventDefault();

            if (focused === undefined) return;

            const focusedIndex = ids.indexOf(focused);
            const targetIndex =
                focusedIndex + (event.key === "ArrowUp" ? -1 : 1);

            // Ignore the ends instead of wrapping.
            if (
                focusedIndex === -1
                || targetIndex < 0
                || targetIndex >= ids.length
            ) {
                return;
            }

            reorderAndFocus(focused, targetIndex);
            return;
        }

        switch (event.key) {
            case "ArrowDown": {
                event.preventDefault();

                const next = ids[(index + 1) % ids.length];
                if (next === undefined) return;

                activateDocument(next);
                focusTab(next);
                return;
            }
            case "ArrowUp": {
                event.preventDefault();

                const previous = ids[(index - 1 + ids.length) % ids.length];
                if (previous === undefined) return;

                activateDocument(previous);
                focusTab(previous);
                return;
            }
            case "Home": {
                event.preventDefault();

                const first = ids[0];
                if (first === undefined) return;

                activateDocument(first);
                focusTab(first);
                return;
            }
            case "End": {
                event.preventDefault();

                const last = ids[ids.length - 1];
                if (last === undefined) return;

                activateDocument(last);
                focusTab(last);
                return;
            }
            case "Delete": {
                const id = focusedDocumentId(event.target) ?? active;
                if (id === undefined) return;

                event.preventDefault();
                closeAndFocus(id);
                return;
            }
        }
    };

    return (
        <section
            aria-label={translate(Phrase.OpenTabs, undefined)}
            class="flex min-h-0 flex-1 flex-col rounded-4xl border border-line-subtle bg-surface-panel p-2"
        >
            <div
                class={`flex items-center gap-2 ${props.compact ? "justify-center" : "justify-between"}`}
            >
                <h2
                    id="document-tabs-heading"
                    class={props.compact ? "sr-only" : "m-2 font-semibold"}
                >
                    {translate(Phrase.Tabs, undefined)}
                </h2>
                <button
                    type="button"
                    ref={element => (addButton = element)}
                    class="flex shrink-0 cursor-pointer items-center justify-center rounded-2xl p-2 text-fg hover:bg-surface-hover active:scale-97"
                    title={translate(Phrase.Home, undefined)}
                    aria-label={translate(Phrase.Home, undefined)}
                    onClick={() => showView(View.Home)}
                >
                    <PlusIcon />
                </button>
            </div>
            <Show
                when={documentIds().length > 0}
                fallback={
                    <Show when={!props.compact}>
                        <p class="m-2 text-sm text-fg-muted">
                            {translate(Phrase.NoOpenTabs, undefined)}
                        </p>
                    </Show>
                }
            >
                <div
                    role="tablist"
                    aria-orientation="vertical"
                    aria-labelledby="document-tabs-heading"
                    class="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto"
                    onKeyDown={handleKeyDown}
                >
                    <For each={documentIds()}>
                        {(id, index) => (
                            <DocumentTabRow
                                id={id}
                                title={
                                    titles().get(id)
                                    ?? translate(Phrase.Evaluate, undefined)
                                }
                                ordinal={index() + 1}
                                index={index()}
                                active={id === activeDocumentId()}
                                tabIndex={id === tabbableId() ? 0 : -1}
                                compact={props.compact}
                                onActivate={() => activateDocument(id)}
                                onClose={() => closeAndFocus(id)}
                                onCloseOthers={() => closeOthersAndFocus(id)}
                                onCloseAll={closeAllAndFocus}
                                onReorder={reorderAndFocus}
                            />
                        )}
                    </For>
                </div>
            </Show>
        </section>
    );
};
