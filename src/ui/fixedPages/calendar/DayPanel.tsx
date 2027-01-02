import CalendarPlusIcon from "@lucide/solid/icons/calendar-plus";
import XIcon from "@lucide/solid/icons/x";
import {
    createMemo,
    createSignal,
    For,
    onCleanup,
    onSettled,
    Show,
} from "solid-js";

import {useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import Button, {ButtonSeverity} from "@/ui/reuse/Button";

import {dayLabelFor, hourLabelFor, timeRangeLabelFor} from "./formatting";
import type {CalendarEvent} from "./model";
import {addLocalDays, localDateOf, localDayKey, startOfLocalDay} from "./model";
import {
    minutesOfLocalTime,
    TIMELINE_HOUR_HEIGHT,
    TIMELINE_HOURS,
    TIMELINE_PADDING,
    timelineBlocksFor,
    timelineTopForMinutes,
} from "./timeline";

const MINUTES_PER_HOUR = 60;

/**
 * How often the current-time indicator is repositioned.
 *
 * It sits on a five minute grid, so the bar moves in the same steps as the
 * clock and no more often than the minute labels change.
 */
const NOW_REFRESH_MS = 5 * 60 * 1000;

/**
 * The auxiliary panel for one selected day.
 *
 * It replaces the old click-to-create behaviour of a day cell: the cell only
 * selects the day, and creating an event remains an explicit action here.
 */
export default (props: {
    readonly date: Date;
    readonly locale: string;
    readonly width?: number;
    readonly events: readonly CalendarEvent[];
    readonly canCreate: boolean;
    readonly onClose: () => void;
    readonly onOpenEvent: (event: CalendarEvent) => void;
    readonly onNewEvent: (date: Date) => void;
}) => {
    const translate = useTranslate();

    let timelineScroller: HTMLDivElement | undefined;

    const hourLabels = createMemo(() =>
        Array.from({length: TIMELINE_HOURS}, (_, hour) =>
            hourLabelFor(props.locale, props.date, hour),
        ),
    );

    /**
     * The label on the closing line of the timeline: midnight of the day after
     * the displayed one.
     */
    const lastHourLabel = createMemo(() =>
        hourLabelFor(props.locale, props.date, TIMELINE_HOURS),
    );

    const blocks = createMemo(() =>
        timelineBlocksFor(props.events, props.date),
    );

    const [now, setNow] = createSignal(new Date());
    let nowTimer: ReturnType<typeof setTimeout> | undefined;

    /**
     * Realigns the refresh with the next five minute boundary, so a new
     * position is published right after the wall clock crosses it.
     */
    const scheduleNowRefresh = () => {
        const delay = NOW_REFRESH_MS - (Date.now() % NOW_REFRESH_MS);

        nowTimer = setTimeout(() => {
            setNow(new Date());
            scheduleNowRefresh();
        }, delay);
    };

    scheduleNowRefresh();
    onCleanup(() => clearTimeout(nowTimer));

    /**
     * The offset of the current time, or `undefined` when the panel shows
     * another day.
     */
    const nowTop = createMemo(() => {
        const current = now();

        if (localDayKey(current) !== localDayKey(props.date)) return undefined;

        return timelineTopForMinutes(minutesOfLocalTime(current));
    });

    /**
     * Opens the timeline at the current time for today, at the first event for
     * other days, and at office hours for an empty day.
     */
    const initialScrollTop = (): number => {
        const now = new Date();
        const dayStart = startOfLocalDay(props.date);
        const dayStartMs = dayStart.getTime();
        const dayEndMs = addLocalDays(dayStart, 1).getTime();

        let earliest: number | undefined;

        for (const event of props.events) {
            const start = localDateOf(event.start);

            if (start.getTime() >= dayEndMs) continue;

            const minutes =
                start.getTime() <= dayStartMs
                    ? 0
                    : start.getHours() * MINUTES_PER_HOUR + start.getMinutes();

            earliest =
                earliest === undefined ? minutes : Math.min(earliest, minutes);
        }

        const minutes =
            localDayKey(now) === localDayKey(props.date)
                ? now.getHours() * MINUTES_PER_HOUR + now.getMinutes() - 30
                : (earliest ?? 8 * MINUTES_PER_HOUR) - 30;

        return Math.max(0, timelineTopForMinutes(minutes));
    };

    onSettled(() => {
        const element = timelineScroller;
        if (element === undefined) return;

        element.scrollTop = Math.min(
            initialScrollTop(),
            Math.max(0, element.scrollHeight - element.clientHeight),
        );
    });

    return (
        <aside
            class={[
                "flex min-h-0 shrink-0 flex-col overflow-hidden rounded-4xl border border-surface-panel-line bg-surface-panel corner-superellipse",
                props.width === undefined ? "w-full" : undefined,
            ]}
            style={
                props.width === undefined
                    ? undefined
                    : {width: `${props.width}px`}
            }
        >
            <div class="flex items-start justify-between gap-2 px-4 pt-4">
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

            <div class="flex flex-wrap items-center gap-2 px-4 py-3">
                <Button
                    class="flex items-center gap-0.5"
                    disabled={!props.canCreate}
                    onClick={() => props.onNewEvent(props.date)}
                >
                    <CalendarPlusIcon />
                    <span class="pr-1">
                        {translate(Phrase.CalendarNewEventOnDay, undefined)}
                    </span>
                </Button>
                <p class="ml-auto text-sm text-fg-muted">
                    {translate(Phrase.CalendarDayPanelEventCount, {
                        count: props.events.length,
                    })}
                </p>
            </div>

            {/*
             * The timeline fills the rest of the panel edge to edge, like the
             * month grid in the calendar view.
             */}
            <div
                ref={element => {
                    timelineScroller = element;
                }}
                class="min-h-0 grow scrollbar-none overflow-y-auto"
            >
                {/*
                 * The padding from the timeline model gives the first and last
                 * labels room; continuing blocks reach through it to the edge.
                 */}
                <div class="flex" style={{padding: `${TIMELINE_PADDING}px 0`}}>
                    <div class="flex w-12 shrink-0 flex-col">
                        <For each={hourLabels()}>
                            {label => (
                                <div
                                    class="relative shrink-0"
                                    style={{
                                        height: `${TIMELINE_HOUR_HEIGHT}px`,
                                    }}
                                >
                                    <span class="absolute top-0 right-1 -translate-y-1/2 text-[0.6875rem] text-fg-subtle">
                                        {label}
                                    </span>
                                </div>
                            )}
                        </For>
                        <div class="relative shrink-0">
                            <span class="absolute top-0 right-1 -translate-y-1/2 text-[0.6875rem] text-fg-subtle">
                                {lastHourLabel()}
                            </span>
                        </div>
                    </div>

                    <div class="relative grow border-l border-surface-panel-line">
                        <For each={hourLabels()}>
                            {() => (
                                <div
                                    class="border-t border-surface-panel-line"
                                    style={{
                                        height: `${TIMELINE_HOUR_HEIGHT}px`,
                                    }}
                                />
                            )}
                        </For>
                        <div class="absolute inset-x-0 top-full h-px bg-surface-panel-line" />

                        <For each={blocks()}>
                            {block => (
                                <button
                                    type="button"
                                    class={[
                                        "absolute z-10 flex cursor-pointer flex-col justify-start overflow-hidden rounded-lg border border-primary/40 bg-primary-subtle px-1.5 py-0.5 text-left text-xs text-primary-fg hover:bg-surface-raised",
                                        block.startsBeforeDay
                                            ? "rounded-t-none border-t-0"
                                            : undefined,
                                        block.endsAfterDay
                                            ? "rounded-b-none border-b-0"
                                            : undefined,
                                    ]}
                                    title={block.event.title}
                                    style={{
                                        top: `${block.top}px`,
                                        height: `${block.height}px`,
                                        left: `calc(${(block.column * 100) / block.columnCount}% + 0.25rem)`,
                                        width: `calc(${100 / block.columnCount}% - 0.5rem)`,
                                    }}
                                    onClick={() =>
                                        props.onOpenEvent(block.event)
                                    }
                                >
                                    <span class="block truncate font-medium">
                                        {block.event.title}
                                    </span>
                                    <span class="block truncate text-[0.6875rem] opacity-80">
                                        {block.event.allDay === undefined
                                            ? timeRangeLabelFor(
                                                  props.locale,
                                                  block.event,
                                              )
                                            : translate(
                                                  Phrase.CalendarAllDay,
                                                  undefined,
                                              )}
                                    </span>
                                </button>
                            )}
                        </For>

                        <Show when={nowTop() !== undefined}>
                            <div
                                class="pointer-events-none absolute inset-x-0 z-20 h-0.5 bg-danger"
                                style={{top: `${nowTop()}px`}}
                                aria-hidden="true"
                            >
                                <span class="absolute -top-1 -left-1 size-2 rounded-full bg-danger" />
                            </div>
                        </Show>
                    </div>
                </div>
            </div>
        </aside>
    );
};
