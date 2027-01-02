import {Button} from "@kobalte/core/button";
import {Dynamic} from "@solidjs/web";
import {Show} from "solid-js";

import {useCurrentPage, useTranslate, useWorkspaceState} from "@/context";
import {
    PageType,
    TransitionType,
    fixedPageOf,
    type FixedPageType,
} from "@/state/app";
import {fixedPageRegistry} from "@/ui/fixedPages/registry";

export default (props: {
    readonly page: FixedPageType;
    readonly compact?: boolean;
}) => {
    const currentPage = useCurrentPage();
    const translate = useTranslate();
    const [, requestTransition] = useWorkspaceState();

    const entry = () => fixedPageRegistry[props.page];

    const label = () => translate(entry().phrase, undefined);

    const preload = () => {
        void entry()
            .preload?.()
            .catch(() => {});
    };

    const isActive = () => fixedPageOf(currentPage())?.type === props.page;

    const select = () => {
        const page = props.page;

        if (page === PageType.Home) {
            void requestTransition({type: TransitionType.ShowHome});
            return;
        }

        // A page that requires a connection fails while disconnected; the
        // promise is ignored because the current page simply stays as it is.
        void requestTransition({
            type: TransitionType.ShowPage,
            page:
                page === PageType.Things
                    ? {type: PageType.Things, searchText: ""}
                    : {type: page},
        });
    };

    // Whether the last pointer press already selected this page. The click that
    // follows a pointer press would otherwise select it a second time.
    let selectedOnPress = false;

    return (
        <Button
            data-sidebar-navigation=""
            class={[
                "flex touch-manipulation gap-2 rounded-3xl p-2 text-left transition-transform duration-75 ease-in-out select-none corner-superellipse active:scale-97",
                props.compact
                    ? "size-10 shrink-0 justify-center self-center"
                    : "w-full",
                isActive()
                    ? "bg-primary-subtle font-medium text-primary-fg"
                    : "hover:bg-surface-raised",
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
            onPointerEnter={preload}
            onFocus={preload}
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
            <Dynamic component={entry().icon} />
            <Show when={!props.compact}>{label()}</Show>
        </Button>
    );
};
