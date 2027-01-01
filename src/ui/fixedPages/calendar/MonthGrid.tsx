import {createMemo, For, onCleanup, Show} from "solid-js";

import EventChip from "./EventChip";
import {monthLabelFor} from "./formatting";
import {
    type CalendarEvent,
    localDayKey,
    localMonthParts,
    weeksOfLocalMonth,
} from "./model";

type MonthCell = {
    readonly date: Date | undefined;
    readonly key: string | undefined;
};

/**
 * One month of the infinite calendar.
 *
 * The month is its own grid, so a new month always starts on a fresh row
 * instead of reusing the remaining cells of the previous month. Empty leading
 * and trailing cells keep the days in their weekday columns.
 */
export default (props: {
    readonly index: number;
    readonly locale: string;
    readonly weekdays: readonly string[];
    readonly todayKey: string;
    readonly selectedKey: string | undefined;
    readonly eventsForDay: (date: Date) => readonly CalendarEvent[];
    readonly onSelectDay: (date: Date) => void;
    readonly onOpenEvent: (event: CalendarEvent) => void;
    readonly registerSection: (element: HTMLElement) => () => void;
}) => {
    let unregisterSection = () => {};

    onCleanup(() => unregisterSection());

    const cells = createMemo<readonly MonthCell[]>(() =>
        weeksOfLocalMonth(props.index).flatMap(week =>
            week.map(date => ({
                date,
                key: date === undefined ? undefined : localDayKey(date),
            })),
        ),
    );

    const label = createMemo(() => {
        const {year, month} = localMonthParts(props.index);

        return monthLabelFor(props.locale, year, month);
    });

    const rowCount = createMemo(() => cells().length / 7);

    return (
        <section
            ref={element => {
                unregisterSection = props.registerSection(element);
            }}
            class="flex min-w-0 flex-col pt-3"
            style={{
                "min-height":
                    "calc(100cqh - var(--calendar-header-height, 0px))",
            }}
        >
            <div class="flex items-baseline gap-2 px-4 pb-1.5">
                <h3 class="text-lg font-semibold tracking-tight text-fg-strong">
                    {label()}
                </h3>
            </div>

            <div
                class="grid min-h-0 flex-1 grid-cols-7 gap-px overflow-hidden bg-surface-panel-line"
                style={{
                    "grid-template-rows": `auto repeat(${rowCount()}, minmax(4rem, 1fr))`,
                }}
            >
                <For each={props.weekdays}>
                    {weekday => (
                        <div class="bg-surface-panel px-2 py-1.5 text-center text-xs font-medium tracking-wide text-fg-muted uppercase">
                            {weekday}
                        </div>
                    )}
                </For>

                <For each={cells()}>
                    {cell => {
                        const isToday = () => cell.key === props.todayKey;
                        const isSelected = () =>
                            cell.key !== undefined
                            && cell.key === props.selectedKey;

                        return (
                            <div
                                class={[
                                    "group relative flex min-h-0 min-w-0 flex-col overflow-hidden p-1.5 transition-colors",
                                    cell.date === undefined
                                        ? "bg-surface-app/40"
                                        : isSelected()
                                          ? "cursor-pointer bg-primary-subtle"
                                          : "cursor-pointer bg-surface-panel hover:bg-surface-raised",
                                ]}
                                role={
                                    cell.date === undefined
                                        ? undefined
                                        : "button"
                                }
                                tabindex={
                                    cell.date === undefined ? undefined : 0
                                }
                                onClick={() => {
                                    if (cell.date !== undefined) {
                                        props.onSelectDay(cell.date);
                                    }
                                }}
                                onKeyDown={event => {
                                    if (cell.date === undefined) return;
                                    if (
                                        event.key !== "Enter"
                                        && event.key !== " "
                                    ) {
                                        return;
                                    }

                                    event.preventDefault();
                                    props.onSelectDay(cell.date);
                                }}
                            >
                                <Show when={cell.date}>
                                    {date => (
                                        <>
                                            <div class="flex items-start justify-end">
                                                <span
                                                    class={[
                                                        "flex min-w-7 items-center justify-center rounded-full px-1 text-xl leading-7 font-semibold",
                                                        isToday()
                                                            ? "bg-primary text-on-primary"
                                                            : isSelected()
                                                              ? "text-primary-fg"
                                                              : "text-fg-muted",
                                                    ]}
                                                >
                                                    {date().getDate()}
                                                </span>
                                            </div>

                                            <div class="flex min-h-0 flex-col gap-1 overflow-hidden">
                                                <For
                                                    each={props.eventsForDay(
                                                        date(),
                                                    )}
                                                    keyed={event =>
                                                        event.atom.value
                                                    }
                                                >
                                                    {event => (
                                                        <EventChip
                                                            event={event()}
                                                            locale={
                                                                props.locale
                                                            }
                                                            onOpen={
                                                                props.onOpenEvent
                                                            }
                                                        />
                                                    )}
                                                </For>
                                            </div>
                                        </>
                                    )}
                                </Show>
                            </div>
                        );
                    }}
                </For>
            </div>
        </section>
    );
};
