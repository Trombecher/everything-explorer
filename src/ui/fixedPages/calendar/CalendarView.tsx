import CalendarDaysIcon from "@lucide/solid/icons/calendar-days";
import CalendarPlusIcon from "@lucide/solid/icons/calendar-plus";
import ChevronLeftIcon from "@lucide/solid/icons/chevron-left";
import ChevronRightIcon from "@lucide/solid/icons/chevron-right";
import RefreshCwIcon from "@lucide/solid/icons/refresh-cw";
import TriangleExclamationPointIcon from "@lucide/solid/icons/triangle-exclamation-point";
import {
    createEffect,
    createMemo,
    createSignal,
    For,
    Match,
    onCleanup,
    Show,
    Switch,
} from "solid-js";

import {requestFailureDetail} from "@/connect/errors";
import {
    useActiveConnectionClient,
    useIsWorkspaceBusy,
    useLanguage,
    useTranslate,
    useWorkspaceState,
} from "@/context";
import {Language} from "@/i18n";
import {Phrase} from "@/i18n/phrases";
import {TransitionType} from "@/state/app";
import Button, {ButtonSeverity} from "@/ui/reuse/Button";
import {createAsyncAction} from "@/ui/reuse/createAsyncAction";
import ErrorNotice from "@/ui/reuse/ErrorNotice";

import {CalendarModelValidation, repairCalendarModel} from "./calendarModel";
import EventEditor, {
    EventEditorMode,
    type EventEditorMode as EventEditorModeType,
} from "./EventEditor";
import {
    CalendarRuntime,
    CalendarStateKind,
    createSerialWriteQueue,
} from "./knowledge";
import {
    addLocalDays,
    type CalendarEvent,
    type CalendarMalformedEvent,
    CalendarMalformedReason,
    localDateOf,
    localDayKey,
    localDayKeysOf,
    startOfLocalDay,
} from "./model";
import ModelPanel from "./ModelPanel";

const weekdayLabelsFor = (locale: string): readonly string[] => {
    const formatter = new Intl.DateTimeFormat(locale, {weekday: "short"});
    // 2024-01-01 is a Monday; the grid starts on Monday.
    const monday = new Date(2024, 0, 1);

    return Array.from({length: 7}, (_, index) =>
        formatter.format(addLocalDays(monday, index)),
    );
};

const monthLabelFor = (locale: string, year: number, month: number): string =>
    new Intl.DateTimeFormat(locale, {month: "long", year: "numeric"}).format(
        new Date(year, month, 1),
    );

const timeLabelFor = (locale: string, event: CalendarEvent): string =>
    new Intl.DateTimeFormat(locale, {
        hour: "2-digit",
        minute: "2-digit",
    }).format(localDateOf(event.start));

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

const EventChip = (props: {
    readonly event: CalendarEvent;
    readonly locale: string;
    readonly onOpen: (event: CalendarEvent) => void;
}) => {
    const translate = useTranslate();

    return (
        <button
            type="button"
            class="w-full truncate rounded-lg bg-primary-subtle px-1.5 py-0.5 text-left text-xs text-primary-fg hover:bg-surface-hover"
            title={props.event.title}
            onClick={event => {
                event.stopPropagation();
                props.onOpen(props.event);
            }}
        >
            <span class="font-medium">
                {timeLabelFor(props.locale, props.event)}
            </span>{" "}
            <span class="opacity-90">{props.event.title}</span>
            <span class="sr-only">
                {translate(Phrase.CalendarEditEventTitle, undefined)}
            </span>
        </button>
    );
};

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
            <ul class="flex list-disc flex-col gap-1 pl-9 text-sm text-fg-muted">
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

export default () => {
    const translate = useTranslate();
    const language = useLanguage();
    const connectionClient = useActiveConnectionClient();
    const isWorkspaceBusy = useIsWorkspaceBusy();
    const [, requestTransition] = useWorkspaceState();

    const runtime = new CalendarRuntime();
    const serialize = createSerialWriteQueue();

    const locale = () => (language() === Language.German ? "de-DE" : "en-US");

    const now = new Date();
    const [month, setMonth] = createSignal({
        year: now.getFullYear(),
        month: now.getMonth(),
    });
    const [editor, setEditor] = createSignal<EventEditorModeType | undefined>();

    createEffect(
        () => ({client: connectionClient(), busy: isWorkspaceBusy()}),
        ({client, busy}) => {
            if (busy || client === undefined) return;

            runtime.load(client);
        },
    );

    onCleanup(() => runtime.dispose());

    const reload = () => {
        const client = connectionClient();
        if (client === undefined) return;

        runtime.load(client);
    };

    const repair = createAsyncAction(async () => {
        const client = connectionClient();
        if (client === undefined) return;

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

    const monthDate = () => new Date(month().year, month().month, 1);

    const changeMonth = (delta: number) => {
        setMonth(current => {
            const date = new Date(current.year, current.month + delta, 1);

            return {year: date.getFullYear(), month: date.getMonth()};
        });
    };

    const goToToday = () => {
        const today = new Date();
        setMonth({year: today.getFullYear(), month: today.getMonth()});
    };

    const weekdays = createMemo(() => weekdayLabelsFor(locale()));

    const monthDays = createMemo(() => {
        const first = monthDate();
        const weekdayIndex = (first.getDay() + 6) % 7;
        const gridStart = addLocalDays(first, -weekdayIndex);
        const todayKey = localDayKey(new Date());

        return Array.from({length: 42}, (_, index) => {
            const date = addLocalDays(gridStart, index);

            return {
                date,
                key: localDayKey(date),
                inMonth: date.getMonth() === first.getMonth(),
                isToday: localDayKey(date) === todayKey,
            };
        });
    });

    const startForNewEvent = (day: Date | undefined): Date => {
        const base = day ?? new Date(month().year, month().month, 1);
        const start = startOfLocalDay(base);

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
        const start = startForNewEvent(day);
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

    const showAtomInThings = (atom: CalendarEvent["atom"]) => {
        setEditor(undefined);
        void requestTransition({
            type: TransitionType.SetAtomSearchText,
            text: atom.value.toString(),
        });
    };

    const canEdit = () =>
        loaded() !== undefined && !modelIsInvalid() && !isWorkspaceBusy();

    return (
        <div class="my-2 flex min-h-0 w-full min-w-0 grow flex-col gap-3 overflow-y-auto rounded-4xl border border-line-subtle bg-surface-panel p-4">
            <div class="flex flex-wrap items-center gap-2">
                <CalendarDaysIcon class="shrink-0" />
                <h2 class="text-2xl font-semibold tracking-tight text-fg-strong">
                    {translate(Phrase.Calendar, undefined)}
                </h2>

                <div class="ml-auto flex flex-wrap items-center gap-1">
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
                    <p class="min-w-44 px-1 text-center font-medium text-fg">
                        {monthLabelFor(locale(), month().year, month().month)}
                    </p>
                    <Button
                        severity={ButtonSeverity.Secondary}
                        class="p-2"
                        title={translate(Phrase.CalendarNextMonth, undefined)}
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
                            {translate(Phrase.CalendarToday, undefined)}
                        </span>
                    </Button>
                    <Button
                        severity={ButtonSeverity.Secondary}
                        class="p-2"
                        title={translate(Phrase.CalendarRefresh, undefined)}
                        aria-label={translate(
                            Phrase.CalendarRefresh,
                            undefined,
                        )}
                        disabled={isWorkspaceBusy() || !connectionClient()}
                        onClick={reload}
                    >
                        <RefreshCwIcon />
                    </Button>
                    <Button
                        class="flex items-center gap-0.5"
                        disabled={!canEdit()}
                        onClick={() => openNewEvent()}
                    >
                        <CalendarPlusIcon />
                        <span class="pr-1">
                            {translate(Phrase.CalendarNewEvent, undefined)}
                        </span>
                    </Button>
                </div>
            </div>

            <Switch>
                <Match when={state().kind === CalendarStateKind.Loading}>
                    <p class="text-fg-muted">
                        {translate(Phrase.Loading, undefined)}
                    </p>
                </Match>

                <Match when={errorState()} keyed>
                    {current => (
                        <ErrorNotice
                            error={requestFailureDetail(current.failure)}
                            title={Phrase.CalendarLoadFailed}
                            onRetry={reload}
                        />
                    )}
                </Match>

                <Match when={loaded()} keyed>
                    {current => (
                        <Show
                            when={invalidModelOf(current.model)}
                            keyed
                            fallback={
                                <div class="flex flex-col gap-3">
                                    <Show when={current.malformed.length > 0}>
                                        <MalformedPanel
                                            malformed={current.malformed}
                                        />
                                    </Show>

                                    <div class="grid grid-cols-7 gap-1">
                                        <For each={weekdays()}>
                                            {label => (
                                                <div class="px-1 pb-1 text-center text-xs font-medium tracking-wide text-fg-muted uppercase">
                                                    {label}
                                                </div>
                                            )}
                                        </For>

                                        <For each={monthDays()}>
                                            {day => {
                                                const dayEvents = () =>
                                                    eventsForDay(day.date);

                                                return (
                                                    <div
                                                        class={[
                                                            "flex min-h-24 min-w-0 cursor-pointer flex-col gap-1 rounded-2xl border p-1 transition-colors",
                                                            day.inMonth
                                                                ? "border-line-subtle bg-surface-sunken hover:bg-surface-hover"
                                                                : "border-transparent bg-surface-app/40 text-fg-subtle",
                                                            day.isToday
                                                                ? "ring-2 ring-primary"
                                                                : "",
                                                        ]}
                                                        onClick={() =>
                                                            openNewEvent(
                                                                day.date,
                                                            )
                                                        }
                                                    >
                                                        <div class="flex items-center justify-between">
                                                            <span
                                                                class={[
                                                                    "text-xs font-medium",
                                                                    day.isToday
                                                                        ? "text-primary-fg"
                                                                        : "text-fg-muted",
                                                                ]}
                                                            >
                                                                {day.date.getDate()}
                                                            </span>
                                                        </div>
                                                        <div class="flex min-h-0 flex-col gap-1">
                                                            <For
                                                                each={dayEvents()}
                                                                keyed={event =>
                                                                    event.atom
                                                                        .value
                                                                }
                                                            >
                                                                {event => (
                                                                    <EventChip
                                                                        event={event()}
                                                                        locale={locale()}
                                                                        onOpen={
                                                                            openEvent
                                                                        }
                                                                    />
                                                                )}
                                                            </For>
                                                        </div>
                                                    </div>
                                                );
                                            }}
                                        </For>
                                    </div>

                                    <Show when={events().length === 0}>
                                        <p class="text-sm text-fg-muted">
                                            {translate(
                                                Phrase.CalendarNoEvents,
                                                undefined,
                                            )}
                                        </p>
                                    </Show>
                                </div>
                            }
                        >
                            {model => (
                                <ModelPanel
                                    model={model}
                                    repairing={repair.pending()}
                                    error={repair.error()}
                                    onRepair={() => void repair.run()}
                                    onRecheck={reload}
                                />
                            )}
                        </Show>
                    )}
                </Match>
            </Switch>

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
