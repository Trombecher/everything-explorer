import CalendarPlusIcon from "@lucide/solid/icons/calendar-plus";
import XIcon from "@lucide/solid/icons/x";
import {For, Show} from "solid-js";

import {useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import Button, {ButtonSeverity} from "@/ui/reuse/Button";

import {dayLabelFor, timeLabelFor} from "./formatting";
import type {CalendarEvent} from "./model";

/**
 * The auxiliary panel for one selected day.
 *
 * It replaces the old click-to-create behaviour of a day cell: the cell only
 * selects the day, and creating an event remains an explicit action here.
 */
export default (props: {
    readonly date: Date;
    readonly locale: string;
    readonly events: readonly CalendarEvent[];
    readonly canCreate: boolean;
    readonly onClose: () => void;
    readonly onOpenEvent: (event: CalendarEvent) => void;
    readonly onNewEvent: (date: Date) => void;
}) => {
    const translate = useTranslate();

    return (
        <aside class="flex min-h-0 w-80 shrink-0 flex-col gap-3 overflow-hidden rounded-4xl border border-line-subtle bg-surface-panel p-4">
            <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                    <p class="text-xs font-medium tracking-wide text-fg-muted uppercase">
                        {translate(Phrase.CalendarDayPanelTitle, undefined)}
                    </p>
                    <h3 class="mt-0.5 text-xl font-semibold tracking-tight text-fg-strong">
                        {dayLabelFor(props.locale, props.date)}
                    </h3>
                </div>
                <Button
                    severity={ButtonSeverity.Secondary}
                    class="p-2"
                    title={translate(Phrase.CalendarCloseDayPanel, undefined)}
                    aria-label={translate(
                        Phrase.CalendarCloseDayPanel,
                        undefined,
                    )}
                    onClick={props.onClose}
                >
                    <XIcon />
                </Button>
            </div>

            <p class="text-sm text-fg-muted">
                {translate(Phrase.CalendarDayPanelEventCount, {
                    count: props.events.length,
                })}
            </p>

            <div class="flex min-h-0 grow flex-col gap-1 overflow-y-auto">
                <Show
                    when={props.events.length > 0}
                    fallback={
                        <p class="text-sm text-fg-muted">
                            {translate(
                                Phrase.CalendarDayPanelNoEvents,
                                undefined,
                            )}
                        </p>
                    }
                >
                    <For each={props.events}>
                        {event => (
                            <button
                                type="button"
                                class="flex flex-col gap-0.5 rounded-2xl bg-surface-sunken px-3 py-2 text-left hover:bg-surface-hover"
                                onClick={() => props.onOpenEvent(event)}
                            >
                                <span class="text-xs font-medium text-primary-fg">
                                    {timeLabelFor(props.locale, event)}
                                </span>
                                <span class="truncate font-medium text-fg">
                                    {event.title}
                                </span>
                            </button>
                        )}
                    </For>
                </Show>
            </div>

            <Button
                class="flex items-center gap-0.5 self-start"
                disabled={!props.canCreate}
                onClick={() => props.onNewEvent(props.date)}
            >
                <CalendarPlusIcon />
                <span class="pr-1">
                    {translate(Phrase.CalendarNewEventOnDay, undefined)}
                </span>
            </Button>
        </aside>
    );
};
