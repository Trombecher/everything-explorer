import {Button} from "@kobalte/core/button";
import type {Element} from "solid-js";
import {Show} from "solid-js";

import {useActiveDocumentId, useCurrentView, useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {View} from "@/state/common";
import {useShowView} from "@/ui/documents/documentActions";

export const viewToPhrase = {
    [View.Things]: Phrase.Things,
    [View.Validation]: Phrase.Validation,
    [View.Blobs]: Phrase.Blobs,
    [View.InstanceProperties]: Phrase.InstanceProperties,
    [View.Connections]: Phrase.Connections,
    [View.AppSettings]: Phrase.AppSettings,
    [View.Home]: Phrase.Home,
    [View.Debug]: Phrase.Debug,
} as const satisfies Record<View, Phrase>;

export default (props: {
    readonly view: View;
    readonly icon: Element;
    readonly compact?: boolean;
}) => {
    const currentView = useCurrentView();
    const activeDocumentId = useActiveDocumentId();
    const translate = useTranslate();
    const showView = useShowView();

    const label = () => translate(viewToPhrase[props.view], undefined);

    // An active document owns the content area, so no view is selected then.
    const isActive = () =>
        activeDocumentId() === undefined && currentView() === props.view;

    const select = () => {
        showView(props.view);
    };

    // Whether the last pointer press already selected this view. The click that
    // follows a pointer press would otherwise select it a second time.
    let selectedOnPress = false;

    return (
        <Button
            class={`flex touch-manipulation gap-2 rounded-3xl p-2 text-left transition-transform duration-75 ease-in-out select-none active:scale-97 ${props.compact ? "size-10 shrink-0 justify-center self-center" : "w-full"} ${isActive() ? "bg-primary-subtle font-medium text-primary-fg" : "hover:bg-surface-hover"}`}
            title={props.compact ? label() : undefined}
            aria-label={label()}
            aria-current={isActive() ? "page" : undefined}
            onPointerDown={event => {
                selectedOnPress = false;

                // Mouse presses commit right away, so the view feels responsive.
                // Touch and pen presses can turn into a scroll gesture (in which
                // case no click is emitted), so they are handled on click.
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
