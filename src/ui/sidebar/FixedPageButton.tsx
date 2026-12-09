import {Button} from "@kobalte/core/button";
import type {Element} from "solid-js";
import {Show} from "solid-js";

import {useCurrentPage, useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {fixedPageOf} from "@/state/app";
import {FixedPage} from "@/state/common";
import {useShowFixedPage} from "@/ui/tabPages/tabPageActions";

export const fixedPageToPhrase = {
    [FixedPage.Things]: Phrase.Things,
    [FixedPage.Validation]: Phrase.Validation,
    [FixedPage.Blobs]: Phrase.Blobs,
    [FixedPage.InstanceProperties]: Phrase.InstanceProperties,
    [FixedPage.Connections]: Phrase.Connections,
    [FixedPage.AppSettings]: Phrase.AppSettings,
    [FixedPage.Home]: Phrase.Home,
    [FixedPage.Debug]: Phrase.Debug,
} as const satisfies Record<FixedPage, Phrase>;

export default (props: {
    readonly page: FixedPage;
    readonly icon: Element;
    readonly compact?: boolean;
}) => {
    const currentPage = useCurrentPage();
    const translate = useTranslate();
    const showFixedPage = useShowFixedPage();

    const label = () => translate(fixedPageToPhrase[props.page], undefined);

    const isActive = () => fixedPageOf(currentPage()) === props.page;

    const select = () => {
        showFixedPage(props.page);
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
