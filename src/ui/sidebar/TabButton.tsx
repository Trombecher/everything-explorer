import {Button} from "@kobalte/core/button";
import type {Element} from "solid-js";
import {Show} from "solid-js";

import {useCurrentTab, useNavigationState, useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {Tab} from "@/state/common";

export const tabToPhrase = {
    [Tab.Things]: Phrase.Things,
    [Tab.Evaluate]: Phrase.Evaluate,
    [Tab.Validation]: Phrase.Validation,
    [Tab.Blobs]: Phrase.Blobs,
    [Tab.InstanceProperties]: Phrase.InstanceProperties,
    [Tab.Connections]: Phrase.Connections,
    [Tab.AppSettings]: Phrase.AppSettings,
    [Tab.Home]: Phrase.Home,
    [Tab.Debug]: Phrase.Debug,
} as const satisfies Record<Tab, Phrase>;

export default (props: {tab: Tab; icon: Element; compact?: boolean}) => {
    const [, setNavigation] = useNavigationState();
    const currentTab = useCurrentTab();
    const translate = useTranslate();

    const label = () => translate(tabToPhrase[props.tab], undefined);

    const isActive = () => currentTab() === props.tab;

    const select = () => {
        setNavigation(current => current.withRequestedTab(props.tab));
    };

    // Whether the last pointer press already selected this tab. The click that
    // follows a pointer press would otherwise select it a second time.
    let selectedOnPress = false;

    return (
        <Button
            class={`flex w-full touch-manipulation gap-2 rounded-3xl p-2 text-left transition-transform duration-75 ease-in-out select-none active:scale-97 ${props.tab === Tab.InstanceProperties ? "mt-auto" : ""} ${props.compact ? "justify-center" : ""} ${isActive() ? "bg-primary-subtle font-medium text-primary-fg" : "hover:bg-surface-hover"}`}
            title={props.compact ? label() : undefined}
            aria-label={label()}
            aria-current={isActive() ? "page" : undefined}
            onPointerDown={event => {
                selectedOnPress = false;

                // Mouse presses commit right away, so the tab feels responsive.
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
