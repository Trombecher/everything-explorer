import BookOpenIcon from "@lucide/solid/icons/book-open";
import {openUrl} from "@tauri-apps/plugin-opener";
import {createEffect, createMemo, createSignal, Show} from "solid-js";

import * as backend from "@/backend/api";
import {useTranslate} from "@/context";
import {renderDocMarkdown} from "@/docs/markdown";
import {
    DocGroup,
    DocLinkKind,
    defaultDocId,
    docById,
    docGroupOf,
    docNavGroups,
    resolveDocLink,
    type Doc,
} from "@/docs/navigation";
import {Phrase} from "@/i18n/phrases";
import ContentColumn from "@/ui/reuse/ContentColumn";
import ErrorNotice from "@/ui/reuse/ErrorNotice";
import SegmentedControl, {
    type SegmentedControlOption,
} from "@/ui/reuse/SegmentedControl";
import {errorMessage} from "@/util";

const groupPhrase: Record<DocGroup, Phrase> = {
    [DocGroup.Introduction]: Phrase.DocumentationIntroduction,
    [DocGroup.Guide]: Phrase.DocumentationGuide,
    [DocGroup.Specifications]: Phrase.DocumentationSpecifications,
    [DocGroup.Agent]: Phrase.DocumentationAgent,
    [DocGroup.Design]: Phrase.DocumentationDesign,
    [DocGroup.Other]: Phrase.DocumentationOther,
};

type DocLocation = {
    readonly docId: string | undefined;
    readonly anchor: string | undefined;
};

export default () => {
    const translate = useTranslate();
    const [location, setLocation] = createSignal<DocLocation>({
        docId: defaultDocId,
        anchor: undefined,
    });
    const [openError, setOpenError] = createSignal<string | undefined>();

    let scrollElement: HTMLDivElement | undefined;
    let articleElement: HTMLElement | undefined;

    const selectedDoc = createMemo<Doc | undefined>(() => {
        const id = location().docId;
        return id === undefined ? undefined : docById.get(id);
    });

    const selectedGroup = createMemo<DocGroup | undefined>(() => {
        const doc = selectedDoc();
        return doc === undefined ? undefined : docGroupOf(doc.id);
    });

    const sectionOptions = createMemo<
        readonly SegmentedControlOption<DocGroup>[]
    >(() =>
        docNavGroups.map(entry => ({
            value: entry.group,
            label: translate(groupPhrase[entry.group], undefined),
        })),
    );

    const renderedHtml = createMemo(() => {
        const doc = selectedDoc();
        return doc === undefined ? "" : renderDocMarkdown(doc.id, doc.content);
    });

    const scrollToAnchor = (anchor: string | undefined) => {
        if (articleElement === undefined) return;

        if (anchor !== undefined && anchor.length > 0) {
            const target = articleElement.querySelector(
                `#${CSS.escape(anchor)}`,
            );
            if (target instanceof HTMLElement) {
                target.scrollIntoView({block: "start"});
                return;
            }
        }

        if (scrollElement !== undefined) scrollElement.scrollTop = 0;
    };

    // The rendered HTML lives outside the reactive JSX so the DOM is complete
    // before an anchor target is scrolled into view.
    createEffect(
        () => ({html: renderedHtml(), anchor: location().anchor}),
        ({html, anchor}) => {
            if (articleElement === undefined) return;

            articleElement.innerHTML = html;
            scrollToAnchor(anchor);
        },
    );

    const openExternal = async (url: string) => {
        setOpenError(undefined);

        try {
            if (backend.isApp()) {
                await openUrl(url);
            } else {
                window.open(url, "_blank", "noopener,noreferrer");
            }
        } catch (error) {
            setOpenError(errorMessage(error));
        }
    };

    const selectDoc = (docId: string) => {
        setOpenError(undefined);
        setLocation({docId, anchor: undefined});
    };

    const selectGroup = (group: DocGroup) => {
        const first = docNavGroups.find(entry => entry.group === group)
            ?.docs[0];
        if (first !== undefined) selectDoc(first.id);
    };

    const handleContentClick = (event: MouseEvent) => {
        if (!(event.target instanceof Element)) return;

        const anchor = event.target.closest("a");
        const doc = selectedDoc();
        if (anchor === null || doc === undefined) return;

        const href = anchor.getAttribute("href");
        if (href === null) return;

        const link = resolveDocLink(doc.id, href);

        switch (link.kind) {
            case DocLinkKind.Document:
                event.preventDefault();
                setOpenError(undefined);
                setLocation({docId: link.docId, anchor: link.anchor});
                return;
            case DocLinkKind.Anchor:
                event.preventDefault();
                setOpenError(undefined);
                setLocation({docId: doc.id, anchor: link.anchor});
                return;
            case DocLinkKind.External:
            case DocLinkKind.Source:
                event.preventDefault();
                void openExternal(link.url);
                return;
            case DocLinkKind.Unresolved:
                event.preventDefault();
                return;
        }
    };

    return (
        <div class="my-2 flex min-h-0 w-full min-w-0 grow flex-col overflow-hidden rounded-4xl border border-surface-panel-line bg-surface-panel corner-superellipse">
            <div class="shrink-0 border-b border-surface-panel-line p-4">
                <ContentColumn class="flex flex-col gap-3">
                    <div class="flex items-center gap-2">
                        <BookOpenIcon class="shrink-0" />
                        <h2 class="text-2xl font-semibold tracking-tight text-fg-strong">
                            {translate(Phrase.Documentation, undefined)}
                        </h2>
                    </div>
                    <Show when={selectedGroup()}>
                        <SegmentedControl<DocGroup>
                            class="self-start"
                            options={sectionOptions()}
                            value={selectedGroup() ?? DocGroup.Introduction}
                            onChange={selectGroup}
                            ariaLabel={translate(
                                Phrase.Documentation,
                                undefined,
                            )}
                        />
                    </Show>
                    <Show when={selectedGroup()} keyed>
                        {group => (
                            <Show when={location().docId}>
                                <SegmentedControl<string>
                                    class="self-start"
                                    options={
                                        docNavGroups
                                            .find(
                                                entry => entry.group === group,
                                            )
                                            ?.docs.map(doc => ({
                                                value: doc.id,
                                                label: doc.title,
                                            })) ?? []
                                    }
                                    value={location().docId ?? ""}
                                    onChange={selectDoc}
                                    ariaLabel={translate(
                                        Phrase.Documentation,
                                        undefined,
                                    )}
                                />
                            </Show>
                        )}
                    </Show>
                </ContentColumn>
            </div>
            <div
                class="min-h-0 min-w-0 grow overflow-y-auto p-4"
                ref={element => {
                    scrollElement = element;
                }}
            >
                <ContentColumn>
                    <Show when={openError()}>
                        {message => (
                            <div class="mb-4">
                                <ErrorNotice
                                    error={message()}
                                    title={Phrase.DocumentationOpenLinkFailed}
                                />
                            </div>
                        )}
                    </Show>
                    <Show
                        when={selectedDoc()}
                        fallback={
                            <p class="text-fg-muted">
                                {translate(
                                    Phrase.DocumentationEmpty,
                                    undefined,
                                )}
                            </p>
                        }
                    >
                        <article
                            class="doc-markdown"
                            ref={element => {
                                articleElement = element;
                            }}
                            onClick={handleContentClick}
                        />
                    </Show>
                </ContentColumn>
            </div>
        </div>
    );
};
