import {Button} from "@kobalte/core/button";
import type {Element} from "solid-js";
import {Show} from "solid-js";

import {useCurrentPage, useTranslate, useWorkspaceState} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {
    ConnectionRequired,
    PageType,
    fixedPageOf,
    isCurrentPageError,
    type FixedPageType,
} from "@/state/app";

export const fixedPageToPhrase = {
    [PageType.Things]: Phrase.Things,
    [PageType.Validation]: Phrase.Validation,
    [PageType.Blobs]: Phrase.Blobs,
    [PageType.InstanceProperties]: Phrase.InstanceProperties,
    [PageType.Connections]: Phrase.Connections,
    [PageType.AppSettings]: Phrase.AppSettings,
    [PageType.Home]: Phrase.Home,
    [PageType.Debug]: Phrase.Debug,
} as const satisfies Record<FixedPageType, Phrase>;

export default (props: {
    readonly page: FixedPageType;
    readonly icon: Element;
    readonly compact?: boolean;
}) => {
    const currentPage = useCurrentPage();
    const translate = useTranslate();
    const [, setWorkspace] = useWorkspaceState();

    const label = () => translate(fixedPageToPhrase[props.page], undefined);

    const isActive = () => fixedPageOf(currentPage())?.type === props.page;

    const select = () => {
        const page = props.page;

        setWorkspace(current => {
            if (page === PageType.Home) return current.withHomePage();

            const next = current.withCurrentPage(
                page === PageType.Things
                    ? {type: PageType.Things, searchText: ""}
                    : {type: page},
            );

            if (next === ConnectionRequired) return current;

            if (isCurrentPageError(next)) {
                // Proven unreachable: `page` is a fixed page.

                throw new Error(
                    "there is a bug in FixedPageButton; invariant `a fixed page transition cannot fail with a tab page error` is violated",
                );
            }

            return next;
        });
    };

    // Whether the last pointer press already selected this page. The click that
    // follows a pointer press would otherwise select it a second time.
    let selectedOnPress = false;

    return (
        <Button
            class={[
                "flex touch-manipulation gap-2 rounded-3xl p-2 text-left transition-transform duration-75 ease-in-out select-none active:scale-97",
                props.compact
                    ? "size-10 shrink-0 justify-center self-center"
                    : "w-full",
                isActive()
                    ? "bg-primary-subtle font-medium text-primary-fg"
                    : "hover:bg-surface-hover",
            ]}
            title={props.compact ? label() : undefined}
            aria-label={label()}
            aria-current={isActive() ? "page" : undefined}
            onPointerDown={event => {
                selectedOnPress = false;

                // Mouse presses commit right away, so the page feels
                // responsive. Touch and pen presses can turn into a scroll
                // gesture (in which case no click is emitted), so they are
                // handled on click.
                if (event.pointerType !== "mouse" || event.button !== 0) return;

                selectedOnPress = true;
                select();
            }}
            onClick={() => {
                // Keyboard and assistive tech also end up here, with the press
                // never having been handled above.
                if (selectedOnPress) {
                    selectedOnPress = false;
                    return;
                }

                select();
            }}
        >
            {props.icon}
            <Show when={!props.compact}>{label()}</Show>
        </Button>
    );
};
