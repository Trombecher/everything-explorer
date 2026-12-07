import {Button} from "@kobalte/core/button";
import type {Element} from "solid-js";
import {Show} from "solid-js";

import {useCurrentView, useNavigationState, useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {View} from "@/state/common";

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

export default (props: {view: View; icon: Element; compact?: boolean}) => {
    const [, setNavigation] = useNavigationState();
    const currentView = useCurrentView();
    const translate = useTranslate();

    const label = () => translate(viewToPhrase[props.view], undefined);

    const isActive = () => currentView() === props.view;

    const select = () => {
        setNavigation(current => current.withRequestedView(props.view));
    };

    // Whether the last pointer press already selected this view. The click that
    // follows a pointer press would otherwise select it a second time.
    let selectedOnPress = false;

    return (
        <Button
            class={`flex w-full touch-manipulation gap-2 rounded-3xl p-2 text-left transition-transform duration-75 ease-in-out select-none active:scale-97 ${props.view === View.InstanceProperties ? "mt-auto" : ""} ${props.compact ? "justify-center" : ""} ${isActive() ? "bg-primary-subtle font-medium text-primary-fg" : "hover:bg-surface-hover"}`}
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
