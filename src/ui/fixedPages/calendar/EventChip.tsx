import {useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";

import {timeLabelFor} from "./formatting";
import type {CalendarEvent} from "./model";

export default (props: {
    readonly event: CalendarEvent;
    readonly locale: string;
    readonly onOpen: (event: CalendarEvent) => void;
}) => {
    const translate = useTranslate();

    return (
        <button
            type="button"
            class="w-full truncate rounded-lg bg-primary-subtle px-1.5 py-0.5 text-left text-xs text-primary-fg hover:bg-surface-raised"
            title={props.event.title}
            onClick={event => {
                event.stopPropagation();
                props.onOpen(props.event);
            }}
        >
            <span class="font-medium">
                {props.event.allDay === undefined
                    ? timeLabelFor(props.locale, props.event)
                    : translate(Phrase.CalendarAllDay, undefined)}
            </span>{" "}
            <span class="opacity-90">{props.event.title}</span>
            <span class="sr-only">
                {translate(Phrase.CalendarEditEventTitle, undefined)}
            </span>
        </button>
    );
};
