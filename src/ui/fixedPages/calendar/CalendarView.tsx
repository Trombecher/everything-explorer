import CalendarDaysIcon from "@lucide/solid/icons/calendar-days";
import CalendarPlusIcon from "@lucide/solid/icons/calendar-plus";
import ChevronLeftIcon from "@lucide/solid/icons/chevron-left";
import ChevronRightIcon from "@lucide/solid/icons/chevron-right";
import RefreshCwIcon from "@lucide/solid/icons/refresh-cw";
import TriangleExclamationPointIcon from "@lucide/solid/icons/triangle-exclamation-point";
import UploadIcon from "@lucide/solid/icons/upload";
import {
    createEffect,
    createMemo,
    createSignal,
    flush,
    For,
    getOwner,
    isDisposed,
    Match,
    onSettled,
    Show,
    Switch,
} from "solid-js";

import type {ConnectionClient} from "@/connect";
import {requestFailureDetail} from "@/connect/errors";
import {createSerialWriteQueue} from "@/connect/serialWriteQueue";
import {
    useActiveConnectionClient,
    useCompactLayout,
    useIsWorkspaceBusy,
    useLanguage,
    useLayoutState,
    useTranslate,
    useWorkspaceState,
} from "@/context";
import {Language} from "@/i18n";
import {Phrase} from "@/i18n/phrases";
import {InvalidPanelWidth, TransitionType} from "@/state/app";
import CompactPanel from "@/ui/compact/CompactPanel";
import Button, {ButtonSeverity} from "@/ui/reuse/Button";
import {createAsyncAction} from "@/ui/reuse/createAsyncAction";
import ErrorNotice from "@/ui/reuse/ErrorNotice";
import ResizeSeparator from "@/ui/reuse/ResizeSeparator";
import SegmentedControl, {
    type SegmentedControlOption,
} from "@/ui/reuse/SegmentedControl";

import {connectedPage} from "../connectedPage";
import {CalendarModelValidation, repairCalendarModel} from "./calendarModel";
import {
    MIN_DAY_PANEL_WIDTH,
    createDayPanelResize,
} from "./createDayPanelResize";
import DayPanel from "./DayPanel";
import EventEditor, {
    EventEditorMode,
    type EventEditorMode as EventEditorModeType,
} from "./EventEditor";
import {monthLabelFor, weekdayLabelsFor} from "./formatting";
import {InvalidIcsCalendar, parseIcsCalendar} from "./ical";
import {
    CalendarRuntime,
    CalendarStateKind,
    type CalendarEventInput,
    createCalendarEvent,
} from "./knowledge";
import {
    type CalendarEvent,
    type CalendarMalformedEvent,
    CalendarMalformedReason,
    localDayKey,
    localDayKeysOf,
    localMonthParts,
    monthIndexOfLocalDate,
    startOfLocalDay,
} from "./model";
import ModelPanel from "./ModelPanel";
import MonthGrid from "./MonthGrid";

export namespace CalendarMode {
    export const Day = Symbol();
    export const Week = Symbol();
    export const Month = Symbol();
}

export type CalendarMode =
    | typeof CalendarMode.Day
    | typeof CalendarMode.Week
    | typeof CalendarMode.Month;

const calendarModeOptions: readonly {
    readonly mode: CalendarMode;
    readonly phrase: Phrase;
}[] = [
    {mode: CalendarMode.Day, phrase: Phrase.CalendarModeDay},
    {mode: CalendarMode.Week, phrase: Phrase.CalendarModeWeek},
    {mode: CalendarMode.Month, phrase: Phrase.CalendarModeMonth},
];

/**
 * How many months stay mounted above and below the visible month.
 *
 * The scroll position is recentered as the visible month changes, so the
 * calendar behaves like an endless list while only `2 * radius + 1` months
 * exist in the DOM.
 */
const MONTH_WINDOW_RADIUS = 5;

const monthWindowAround = (
    index: number,
): {readonly start: number; readonly end: number} => ({
    start: index - MONTH_WINDOW_RADIUS,
    end: index + MONTH_WINDOW_RADIUS,
});

const malformedReasonPhrase = (reason: CalendarMalformedReason): Phrase => {
    switch (reason) {
        case CalendarMalformedReason.MissingStart:
            return Phrase.CalendarMalformedMissingStart;
        case CalendarMalformedReason.MissingEnd:
            return Phrase.CalendarMalformedMissingEnd;
        case CalendarMalformedReason.AmbiguousStart:
            return Phrase.CalendarMalformedAmbiguousStart;
        case CalendarMalformedReason.AmbiguousEnd:
            return Phrase.CalendarMalformedAmbiguousEnd;
        case CalendarMalformedReason.InvalidStart:
            return Phrase.CalendarMalformedInvalidStart;
        case CalendarMalformedReason.InvalidEnd:
            return Phrase.CalendarMalformedInvalidEnd;
        case CalendarMalformedReason.EndBeforeStart:
            return Phrase.CalendarMalformedEndBeforeStart;
    }
};

const invalidModelOf = (model: CalendarModelValidation) =>
    model.kind === CalendarModelValidation.Invalid ? model : undefined;

const MalformedPanel = (props: {
    readonly malformed: readonly CalendarMalformedEvent[];
}) => {
    const translate = useTranslate();

    return (
        <div class="flex flex-col gap-2 rounded-3xl border border-notice bg-notice-subtle p-3">
            <div class="flex items-start gap-2">
                <TriangleExclamationPointIcon class="mt-0.5 size-5 shrink-0 text-notice-fg" />
                <div class="min-w-0">
                    <p class="font-medium text-notice-fg">
                        {translate(Phrase.CalendarMalformedTitle, undefined)}
                    </p>
                    <p class="mt-1 text-sm text-fg-muted">
                        {translate(Phrase.CalendarMalformedDescription, {
                            count: props.malformed.length,
                        })}
                    </p>
                </div>
            </div>
            <ul class="flex list-disc flex-col gap-1 pl-9 text-sm wrap-anywhere text-fg-muted">
                <For each={props.malformed}>
                    {item => (
                        <li>
                            <span class="font-medium text-fg">
                                {item.title ?? item.atom.value.toString()}
                            </span>
                            {" — "}
                            {translate(
                                malformedReasonPhrase(item.reason),
                                undefined,
                            )}
                        </li>
                    )}
                </For>
            </ul>
        </div>
    );
};

const CalendarContent = (props: {readonly client: ConnectionClient}) => {
    const owner = getOwner();
    const isAlive = () => owner === null || !isDisposed(owner);
    const translate = useTranslate();
    const language = useLanguage();
    const connectionClient = useActiveConnectionClient();
    const isWorkspaceBusy = useIsWorkspaceBusy();
    const [, requestTransition] = useWorkspaceState();
    const [layout, setLayout] = useLayoutState();
    const compact = useCompactLayout();

    const {setContainer, maximumDayPanelWidth} = createDayPanelResize();

    const runtime = new CalendarRuntime();
    const serialize = createSerialWriteQueue();

    const locale = () => (language() === Language.German ? "de-DE" : "en-US");

    const now = new Date();
    const initialMonthIndex = monthIndexOfLocalDate(now);
    const todayKey = localDayKey(now);

    const initialMonthWindow = monthWindowAround(initialMonthIndex);

    const [mode, setMode] = createSignal<CalendarMode>(CalendarMode.Month);

    const modeOptions = createMemo<
        readonly SegmentedControlOption<CalendarMode>[]
    >(() =>
        calendarModeOptions.map(option => ({
            value: option.mode,
            label: translate(option.phrase, undefined),
        })),
    );
    const [monthWindow, setMonthWindow] = createSignal(initialMonthWindow);
    const [visibleMonthIndex, setVisibleMonthIndex] =
        createSignal(initialMonthIndex);
    const [selectedDay, setSelectedDay] = createSignal<Date | undefined>();

    // The mount-time scroll runs outside a tracking scope, so it reads these
    // plain snapshots instead of the reactive month signals.
    let lastMonthWindow = initialMonthWindow;
    let lastVisibleMonthIndex = initialMonthIndex;

    let scrollerElement: HTMLDivElement | undefined;
    let headerObserver: ResizeObserver | undefined;
    let headerHeight = 0;
    const sectionElements = new Map<number, HTMLElement>();

    const [editor, setEditor] = createSignal<EventEditorModeType | undefined>();

    const setVisibleMonth = (index: number) => {
        lastVisibleMonthIndex = index;
        setVisibleMonthIndex(index);
    };

    const applyMonthWindow = (window: {
        readonly start: number;
        readonly end: number;
    }) => {
        lastMonthWindow = window;
        setMonthWindow(window);
    };

    onSettled(() => {
        runtime.load(props.client);
        return () => runtime.dispose();
    });

    const reload = () => runtime.load(props.client);

    const repair = createAsyncAction(async () => {
        const client = props.client;
        if (isWorkspaceBusy()) return;

        const failure = await serialize(() => repairCalendarModel(client));

        if (failure !== undefined) return failure;

        runtime.load(client);
    }, requestFailureDetail);

    const state = () => runtime.state();

    const loaded = createMemo(() => {
        const current = state();

        return current.kind === CalendarStateKind.Loaded ? current : undefined;
    });

    const errorState = createMemo(() => {
        const current = state();

        return current.kind === CalendarStateKind.Error ? current : undefined;
    });

    const modelIsInvalid = () => {
        const current = loaded();

        return (
            current !== undefined
            && current.model.kind === CalendarModelValidation.Invalid
        );
    };

    const events = createMemo<readonly CalendarEvent[]>(
        () => loaded()?.events ?? [],
    );

    const eventsByDay = createMemo(() => {
        const byDay = new Map<string, CalendarEvent[]>();

        for (const event of events()) {
            for (const key of localDayKeysOf(event)) {
                const dayEvents = byDay.get(key);
                if (dayEvents === undefined) {
                    byDay.set(key, [event]);
                } else {
                    dayEvents.push(event);
                }
            }
        }

        return byDay;
    });

    const eventsForDay = (day: Date): readonly CalendarEvent[] =>
        eventsByDay().get(localDayKey(day)) ?? [];

    const monthIndexes = createMemo(() => {
        const {start, end} = monthWindow();

        return Array.from(
            {length: end - start + 1},
            (_, offset) => start + offset,
        );
    });

    const weekdays = createMemo(() => weekdayLabelsFor(locale()));

    const visibleMonthLabel = createMemo(() => {
        const {year, month} = localMonthParts(visibleMonthIndex());

        return monthLabelFor(locale(), year, month);
    });

    const selectedKey = createMemo(() => {
        const day = selectedDay();

        return day === undefined ? undefined : localDayKey(day);
    });

    const dayPanelDay = createMemo(() => {
        const day = selectedDay();
        if (day === undefined) return undefined;

        if (
            mode() !== CalendarMode.Month
            || loaded() === undefined
            || modelIsInvalid()
        ) {
            return undefined;
        }

        return day;
    });

    const sectionOffset = (
        element: HTMLDivElement,
        section: HTMLElement,
    ): number =>
        section.getBoundingClientRect().top
        - element.getBoundingClientRect().top;

    const registerMonthSection = (
        index: number,
        element: HTMLElement,
    ): (() => void) => {
        sectionElements.set(index, element);

        return () => {
            if (sectionElements.get(index) === element) {
                sectionElements.delete(index);
            }
        };
    };

    const updateVisibleMonth = (
        element: HTMLDivElement,
    ): number | undefined => {
        // The floating header covers the top of the scroll container, so the
        // month that is actually readable starts below it.
        const top = element.getBoundingClientRect().top + headerHeight;

        for (const index of monthIndexes()) {
            const section = sectionElements.get(index);
            if (section === undefined) continue;

            if (section.getBoundingClientRect().bottom > top + 1) {
                if (index !== lastVisibleMonthIndex) setVisibleMonth(index);

                return index;
            }
        }

        return undefined;
    };

    /**
     * Keeps the visible month centered in the mounted window.
     *
     * When the window shifts, months are dropped on one side and mounted on the
     * other. The scroll offset is corrected by the same amount, so the content
     * under the viewport does not move.
     */
    const recenterMonthWindow = (
        element: HTMLDivElement,
        visibleIndex: number,
    ) => {
        const current = monthWindow();
        const next = monthWindowAround(visibleIndex);

        if (next.start === current.start && next.end === current.end) return;

        const previousSection = sectionElements.get(visibleIndex);
        const previousOffset =
            previousSection === undefined
                ? undefined
                : sectionOffset(element, previousSection);

        applyMonthWindow(next);
        flush();

        const nextSection = sectionElements.get(visibleIndex);
        if (previousOffset === undefined || nextSection === undefined) return;

        element.scrollTop +=
            sectionOffset(element, nextSection) - previousOffset;
    };

    const scrollToMonth = (
        element: HTMLDivElement,
        target: number,
        window: {readonly start: number; readonly end: number},
    ) => {
        const next = monthWindowAround(target);

        if (next.start !== window.start || next.end !== window.end) {
            applyMonthWindow(next);
            flush();
        }

        const section = sectionElements.get(target);
        if (section === undefined) return;

        // Align the month below the floating header, not below the panel edge.
        element.scrollTop += sectionOffset(element, section) - headerHeight;
        setVisibleMonth(target);
    };

    const scrollToMonthIndex = (target: number) => {
        const element = scrollerElement;
        if (element === undefined) return;

        scrollToMonth(element, target, monthWindow());
    };

    const handleScroll = () => {
        const element = scrollerElement;
        if (element === undefined) return;

        const visibleIndex = updateVisibleMonth(element);
        if (visibleIndex === undefined) return;

        recenterMonthWindow(element, visibleIndex);
    };

    const attachScroller = (element: HTMLDivElement | undefined) => {
        scrollerElement = element;
        if (element === undefined) return;

        // The ref runs before the browser has a usable layout. A microtask
        // lets the month sections and their refs settle before measuring them.
        queueMicrotask(() => {
            if (scrollerElement !== element) return;

            scrollToMonth(element, lastVisibleMonthIndex, lastMonthWindow);
        });
    };

    /**
     * Publishes the floating header's height to the scroller.
     *
     * The month sections are as tall as the panel minus the header, so a
     * scrolled month fills the viewport without hiding behind the header.
     */
    const attachHeader = (element: HTMLDivElement | undefined) => {
        headerObserver?.disconnect();
        headerObserver = undefined;
        if (element === undefined) return;

        const scroller = element.parentElement;
        if (scroller === null) return;

        const publishHeight = () => {
            // getBoundingClientRect forces a layout, so this is already right
            // during the ref pass before the first paint.
            const next = element.getBoundingClientRect().height;
            const changed = Math.abs(next - headerHeight) > 0.5;

            headerHeight = next;
            scroller.style.setProperty(
                "--calendar-header-height",
                `${headerHeight}px`,
            );

            if (!changed || next === 0) return;

            // A wrapped header changes how much of a month is visible. Keep the
            // current month aligned below it instead of leaving it clipped.
            const scrollElement = scrollerElement;
            if (scrollElement !== scroller) return;

            queueMicrotask(() => {
                if (scrollerElement !== scrollElement) return;

                scrollToMonth(
                    scrollElement,
                    lastVisibleMonthIndex,
                    lastMonthWindow,
                );
            });
        };

        publishHeight();

        const observer = new ResizeObserver(publishHeight);
        observer.observe(element);
        headerObserver = observer;
    };

    onSettled(() => () => headerObserver?.disconnect());

    // The panel itself is the scroll container, so it survives mode switches.
    // Re-position to the remembered month whenever the month grid mounts.
    createEffect(
        () => ({
            month: mode() === CalendarMode.Month,
            ready: loaded() !== undefined && !modelIsInvalid(),
        }),
        ({month, ready}) => {
            if (!month || !ready) return;

            const element = scrollerElement;
            if (element === undefined) return;

            queueMicrotask(() => {
                if (scrollerElement !== element) return;

                scrollToMonth(element, lastVisibleMonthIndex, lastMonthWindow);
            });
        },
    );

    const changeMonth = (delta: number) => {
        scrollToMonthIndex(visibleMonthIndex() + delta);
    };

    const goToToday = () => {
        scrollToMonthIndex(initialMonthIndex);
        setSelectedDay(startOfLocalDay(now));
    };

    const defaultNewEventDay = (): Date => {
        const selected = selectedDay();
        if (selected !== undefined) return selected;

        const {year, month} = localMonthParts(visibleMonthIndex());
        const today = new Date();

        if (today.getFullYear() === year && today.getMonth() === month) {
            return today;
        }

        return new Date(year, month, 1);
    };

    const startForNewEvent = (day: Date): Date => {
        const start = startOfLocalDay(day);

        return new Date(
            start.getFullYear(),
            start.getMonth(),
            start.getDate(),
            9,
            0,
            0,
        );
    };

    const openNewEvent = (day?: Date) => {
        const start = startForNewEvent(day ?? defaultNewEventDay());
        const end = new Date(
            start.getFullYear(),
            start.getMonth(),
            start.getDate(),
            start.getHours() + 1,
            0,
            0,
        );

        setEditor({kind: EventEditorMode.Create, start, end});
    };

    const openEvent = (event: CalendarEvent) => {
        setEditor({kind: EventEditorMode.Edit, event});
    };

    const selectDay = (day: Date) => {
        const next = startOfLocalDay(day);

        if (selectedKey() === localDayKey(next)) {
            setSelectedDay(undefined);
        } else {
            setSelectedDay(next);
        }
    };

    const showAtomInThings = (atom: CalendarEvent["atom"]) => {
        setEditor(undefined);
        void requestTransition({
            type: TransitionType.SetAtomSearchText,
            text: atom.value.toString(),
        });
    };

    const canEdit = () =>
        loaded() !== undefined && !modelIsInvalid() && !isWorkspaceBusy();

    let fileInput: HTMLInputElement | undefined;
    const [draggingFiles, setDraggingFiles] = createSignal(false);
    const [importResult, setImportResult] = createSignal<{
        readonly imported: number;
        readonly skipped: number;
        readonly rejectedFiles: readonly string[];
    }>();
    const importFiles = createAsyncAction(async (files: readonly File[]) => {
        const client = connectionClient();
        if (client === undefined || !canEdit()) return;

        setImportResult(undefined);
        const rejectedFiles: string[] = [];
        const inputs: CalendarEventInput[] = [];
        let skipped = 0;
        for (const file of files) {
            if (!file.name.toLowerCase().endsWith(".ics")) {
                rejectedFiles.push(file.name);
                continue;
            }
            const source = await file.text().catch(() => undefined);
            const parsed =
                source === undefined
                    ? InvalidIcsCalendar
                    : parseIcsCalendar(
                          source,
                          translate(Phrase.CalendarIcsUntitled, undefined),
                      );
            if (parsed === InvalidIcsCalendar) {
                rejectedFiles.push(file.name);
                continue;
            }
            for (const input of parsed.events) inputs.push(input);
            skipped += parsed.skipped;
        }

        return serialize(async () => {
            let imported = 0;
            try {
                for (const input of inputs) {
                    if (
                        !isAlive()
                        || connectionClient() !== client
                        || isWorkspaceBusy()
                    )
                        break;
                    const failure = await createCalendarEvent(client, input);
                    if (failure !== undefined) return failure;
                    imported += 1;
                }
            } finally {
                if (isAlive() && connectionClient() === client) {
                    setImportResult({
                        imported,
                        skipped: skipped + inputs.length - imported,
                        rejectedFiles,
                    });
                    if (imported > 0) runtime.load(client);
                }
            }
        });
    }, requestFailureDetail);

    const canImport = () => canEdit() && !importFiles.pending();
    const dragOver = (event: DragEvent) => {
        const transfer = event.dataTransfer;
        if (transfer === null || !transfer.types.includes("Files")) return;
        event.preventDefault();
        const allowed = canImport();
        transfer.dropEffect = allowed ? "copy" : "none";
        setDraggingFiles(allowed);
    };

    const drop = (event: DragEvent) => {
        const transfer = event.dataTransfer;
        setDraggingFiles(false);
        if (transfer === null || !transfer.types.includes("Files")) return;
        event.preventDefault();
        if (canImport()) void importFiles.run(Array.from(transfer.files));
    };

    return (
        <div
            ref={element => setContainer(element)}
            class="my-2 flex min-h-0 w-full min-w-0 grow gap-3"
            onDragOver={dragOver}
            onDragLeave={event => {
                if (
                    !(event.relatedTarget instanceof Node)
                    || !event.currentTarget.contains(event.relatedTarget)
                ) {
                    setDraggingFiles(false);
                }
            }}
            onDrop={drop}
        >
            <div
                class="relative flex min-h-0 min-w-0 grow flex-col overflow-hidden rounded-4xl border border-surface-panel-line bg-surface-panel corner-superellipse"
                style={{"container-type": "size"}}
            >
                <div
                    ref={attachScroller}
                    class="flex min-h-0 grow scrollbar-none flex-col overflow-y-auto"
                    onScroll={handleScroll}
                >
                    <div
                        ref={attachHeader}
                        class="sticky top-0 z-20 flex flex-wrap items-center gap-2 border-b border-surface-panel-line bg-surface-panel/95 px-3 py-2 backdrop-blur-md sm:px-4 sm:py-3"
                    >
                        <CalendarDaysIcon class="shrink-0" />
                        <h2 class="text-2xl font-semibold tracking-tight text-fg-strong">
                            {translate(Phrase.Calendar, undefined)}
                        </h2>

                        <div class="ml-auto flex flex-wrap items-center gap-2">
                            <SegmentedControl<CalendarMode>
                                options={modeOptions()}
                                value={mode()}
                                onChange={newMode => setMode(newMode)}
                            />

                            <Show when={mode() === CalendarMode.Month}>
                                <Button
                                    severity={ButtonSeverity.Secondary}
                                    class="p-2"
                                    title={translate(
                                        Phrase.CalendarPreviousMonth,
                                        undefined,
                                    )}
                                    aria-label={translate(
                                        Phrase.CalendarPreviousMonth,
                                        undefined,
                                    )}
                                    onClick={() => changeMonth(-1)}
                                >
                                    <ChevronLeftIcon />
                                </Button>
                                <p class="min-w-32 px-1 text-center font-medium text-fg sm:min-w-44">
                                    {visibleMonthLabel()}
                                </p>
                                <Button
                                    severity={ButtonSeverity.Secondary}
                                    class="p-2"
                                    title={translate(
                                        Phrase.CalendarNextMonth,
                                        undefined,
                                    )}
                                    aria-label={translate(
                                        Phrase.CalendarNextMonth,
                                        undefined,
                                    )}
                                    onClick={() => changeMonth(1)}
                                >
                                    <ChevronRightIcon />
                                </Button>
                                <Button
                                    severity={ButtonSeverity.Secondary}
                                    onClick={goToToday}
                                >
                                    <span class="px-1">
                                        {translate(
                                            Phrase.CalendarToday,
                                            undefined,
                                        )}
                                    </span>
                                </Button>
                                <Button
                                    severity={ButtonSeverity.Secondary}
                                    class="p-2"
                                    title={translate(
                                        Phrase.CalendarRefresh,
                                        undefined,
                                    )}
                                    aria-label={translate(
                                        Phrase.CalendarRefresh,
                                        undefined,
                                    )}
                                    disabled={
                                        isWorkspaceBusy() || !connectionClient()
                                    }
                                    onClick={reload}
                                >
                                    <RefreshCwIcon />
                                </Button>
                                <Button
                                    severity={ButtonSeverity.Secondary}
                                    class="flex items-center gap-0.5"
                                    disabled={!canImport()}
                                    title={translate(
                                        Phrase.CalendarIcsImport,
                                        undefined,
                                    )}
                                    aria-label={translate(
                                        Phrase.CalendarIcsImport,
                                        undefined,
                                    )}
                                    onClick={() => fileInput?.click()}
                                >
                                    <UploadIcon />
                                    <span class="pr-1 max-sm:hidden">
                                        {translate(
                                            Phrase.CalendarIcsImport,
                                            undefined,
                                        )}
                                    </span>
                                </Button>
                                <input
                                    ref={element => {
                                        fileInput = element;
                                    }}
                                    type="file"
                                    accept=".ics,text/calendar"
                                    multiple
                                    hidden
                                    onChange={event => {
                                        const files = Array.from(
                                            event.currentTarget.files ?? [],
                                        );
                                        event.currentTarget.value = "";
                                        if (files.length > 0 && canImport())
                                            void importFiles.run(files);
                                    }}
                                />
                                <Button
                                    class="flex items-center gap-0.5"
                                    disabled={!canEdit()}
                                    title={translate(
                                        Phrase.CalendarNewEvent,
                                        undefined,
                                    )}
                                    aria-label={translate(
                                        Phrase.CalendarNewEvent,
                                        undefined,
                                    )}
                                    onClick={() => openNewEvent()}
                                >
                                    <CalendarPlusIcon />
                                    <span class="pr-1 max-sm:hidden">
                                        {translate(
                                            Phrase.CalendarNewEvent,
                                            undefined,
                                        )}
                                    </span>
                                </Button>
                            </Show>
                        </div>
                    </div>

                    <Show
                        when={
                            importFiles.pending()
                            || importResult() !== undefined
                            || importFiles.error() !== undefined
                        }
                    >
                        <div class="space-y-1 px-4 py-2 text-sm text-fg-muted">
                            <Show when={importFiles.pending()}>
                                <p role="status">
                                    {translate(
                                        Phrase.CalendarIcsImporting,
                                        undefined,
                                    )}
                                </p>
                            </Show>
                            <Show when={importResult()} keyed>
                                {result => (
                                    <div role="status">
                                        <p>
                                            {translate(
                                                Phrase.CalendarIcsImported,
                                                {count: result.imported},
                                            )}
                                        </p>
                                        <Show when={result.skipped > 0}>
                                            <p>
                                                {translate(
                                                    Phrase.CalendarIcsSkipped,
                                                    {count: result.skipped},
                                                )}
                                            </p>
                                        </Show>
                                        <Show
                                            when={
                                                result.rejectedFiles.length > 0
                                            }
                                        >
                                            <p>
                                                {translate(
                                                    Phrase.CalendarIcsRejectedFiles,
                                                    {
                                                        files: result.rejectedFiles.join(
                                                            ", ",
                                                        ),
                                                    },
                                                )}
                                            </p>
                                        </Show>
                                    </div>
                                )}
                            </Show>
                            <Show when={importFiles.error()}>
                                {error => (
                                    <ErrorNotice
                                        error={error()}
                                        title={Phrase.CalendarIcsImportFailed}
                                    />
                                )}
                            </Show>
                        </div>
                    </Show>

                    <div class="flex min-h-0 grow flex-col">
                        <Switch>
                            <Match
                                when={
                                    state().kind === CalendarStateKind.Loading
                                }
                            >
                                <p class="p-4 text-fg-muted">
                                    {translate(Phrase.Loading, undefined)}
                                </p>
                            </Match>

                            <Match when={errorState()} keyed>
                                {current => (
                                    <div class="p-4">
                                        <ErrorNotice
                                            error={requestFailureDetail(
                                                current.failure,
                                            )}
                                            title={Phrase.CalendarLoadFailed}
                                            onRetry={reload}
                                        />
                                    </div>
                                )}
                            </Match>

                            <Match when={loaded()} keyed>
                                {current => (
                                    <Show
                                        when={invalidModelOf(current.model)}
                                        keyed
                                        fallback={
                                            <Show
                                                when={
                                                    mode()
                                                    === CalendarMode.Month
                                                }
                                                fallback={
                                                    <div class="flex min-h-0 grow items-center justify-center p-4">
                                                        <p class="text-fg-muted">
                                                            {translate(
                                                                Phrase.CalendarViewNotImplemented,
                                                                undefined,
                                                            )}
                                                        </p>
                                                    </div>
                                                }
                                            >
                                                <div class="flex min-h-0 grow flex-col">
                                                    <Show
                                                        when={
                                                            current.malformed
                                                                .length > 0
                                                        }
                                                    >
                                                        <div class="px-4 pt-3">
                                                            <MalformedPanel
                                                                malformed={
                                                                    current.malformed
                                                                }
                                                            />
                                                        </div>
                                                    </Show>

                                                    <For each={monthIndexes()}>
                                                        {index => (
                                                            <MonthGrid
                                                                index={index}
                                                                locale={locale()}
                                                                weekdays={weekdays()}
                                                                todayKey={
                                                                    todayKey
                                                                }
                                                                selectedKey={selectedKey()}
                                                                eventsForDay={
                                                                    eventsForDay
                                                                }
                                                                onSelectDay={
                                                                    selectDay
                                                                }
                                                                onOpenEvent={
                                                                    openEvent
                                                                }
                                                                registerSection={element =>
                                                                    registerMonthSection(
                                                                        index,
                                                                        element,
                                                                    )
                                                                }
                                                            />
                                                        )}
                                                    </For>
                                                </div>
                                            </Show>
                                        }
                                    >
                                        {model => (
                                            <div class="p-4">
                                                <ModelPanel
                                                    model={model}
                                                    repairing={repair.pending()}
                                                    error={repair.error()}
                                                    onRepair={() =>
                                                        void repair.run()
                                                    }
                                                    onRecheck={reload}
                                                />
                                            </div>
                                        )}
                                    </Show>
                                )}
                            </Match>
                        </Switch>
                    </div>
                </div>
                <Show when={draggingFiles() && canImport()}>
                    <div class="pointer-events-none absolute inset-0 z-30 grid place-items-center border-2 border-dashed border-primary bg-surface-panel/90 text-lg font-medium text-fg">
                        {translate(Phrase.CalendarIcsDrop, undefined)}
                    </div>
                </Show>
            </div>

            <Show when={dayPanelDay()} keyed>
                {day => (
                    <Show
                        when={!compact()}
                        fallback={
                            <CompactPanel
                                open
                                onOpenChange={open => {
                                    if (!open) setSelectedDay(undefined);
                                }}
                                side="end"
                                label={translate(
                                    Phrase.CalendarDayPanelTitle,
                                    undefined,
                                )}
                                class="w-[min(28rem,calc(100vw-1rem))] p-2"
                            >
                                <DayPanel
                                    date={day}
                                    locale={locale()}
                                    events={eventsForDay(day)}
                                    canCreate={canEdit()}
                                    onClose={() => setSelectedDay(undefined)}
                                    onOpenEvent={openEvent}
                                    onNewEvent={selected =>
                                        openNewEvent(selected)
                                    }
                                />
                            </CompactPanel>
                        }
                    >
                        {/*
                         * Negative margin makes the separator occupy the
                         * `gap-3` between the panels instead of adding to it.
                         */}
                        <ResizeSeparator
                            label={translate(
                                Phrase.CalendarResizeDayPanel,
                                undefined,
                            )}
                            width={() => layout().calendarDayPanelWidth}
                            setWidth={width => {
                                setLayout(current => {
                                    const next =
                                        current.withCalendarDayPanelWidth(
                                            width,
                                        );

                                    if (next === InvalidPanelWidth) {
                                        console.error(
                                            "invalid calendar day panel width",
                                            width,
                                        );

                                        return current;
                                    }

                                    return next;
                                });
                            }}
                            minWidth={MIN_DAY_PANEL_WIDTH}
                            maxWidth={maximumDayPanelWidth}
                            resizedSide="end"
                            class="-mx-2.5"
                        />
                        <DayPanel
                            date={day}
                            locale={locale()}
                            width={layout().calendarDayPanelWidth}
                            events={eventsForDay(day)}
                            canCreate={canEdit()}
                            onClose={() => setSelectedDay(undefined)}
                            onOpenEvent={openEvent}
                            onNewEvent={selected => openNewEvent(selected)}
                        />
                    </Show>
                )}
            </Show>

            <Show when={editor()} keyed>
                {mode => (
                    <EventEditor
                        mode={mode}
                        serialize={serialize}
                        onClose={() => setEditor(undefined)}
                        onSaved={reload}
                        onShowAtom={showAtomInThings}
                    />
                )}
            </Show>
        </div>
    );
};

export default connectedPage(CalendarContent);
