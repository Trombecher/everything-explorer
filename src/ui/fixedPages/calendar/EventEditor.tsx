import {Dialog} from "@kobalte/core/dialog";
import DownloadIcon from "@lucide/solid/icons/download";
import ExternalLinkIcon from "@lucide/solid/icons/external-link";
import LoaderCircleIcon from "@lucide/solid/icons/loader-circle";
import TrashIcon from "@lucide/solid/icons/trash";
import {
    createMemo,
    createSignal,
    getOwner,
    isDisposed,
    Show,
    untrack,
} from "solid-js";

import {requestFailureDetail, RequestFailure} from "@/connect/errors";
import {useActiveConnectionClient, useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {subtractRational} from "@/model";
import Button, {ButtonSeverity} from "@/ui/reuse/Button";
import {createAsyncAction} from "@/ui/reuse/createAsyncAction";
import ErrorNotice from "@/ui/reuse/ErrorNotice";

import {InvalidIcsExportDate, serializeIcsEvent} from "./ical";
import {
    calendarEventPropertyCount,
    createCalendarEvent,
    deleteCalendarEvent,
    updateCalendarEvent,
    type CalendarEventInput,
} from "./knowledge";
import {
    type CalendarEvent,
    formatDuration,
    localDateOf,
    rationalOfLocalDate,
} from "./model";

export namespace EventEditorMode {
    export const Create = Symbol();
    export const Edit = Symbol();
}

export type EventEditorMode =
    | {
          readonly kind: typeof EventEditorMode.Create;
          readonly start: Date;
          readonly end: Date;
      }
    | {
          readonly kind: typeof EventEditorMode.Edit;
          readonly event: CalendarEvent;
      };

const pad = (value: number): string => String(value).padStart(2, "0");

const retiredFailure = (): RequestFailure => ({kind: RequestFailure.Retired});

const dateInputValue = (date: Date): string =>
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const timeInputValue = (date: Date): string =>
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;

const parseLocalDateTime = (
    dateText: string,
    timeText: string,
): Date | undefined => {
    const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateText);
    const timeMatch = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(timeText);

    if (dateMatch === null || timeMatch === null) return undefined;

    const [, yearText, monthText, dayText] = dateMatch;
    const [, hourText, minuteText, secondText] = timeMatch;

    if (
        yearText === undefined
        || monthText === undefined
        || dayText === undefined
        || hourText === undefined
        || minuteText === undefined
    ) {
        return undefined;
    }

    const date = new Date(
        Number(yearText),
        Number(monthText) - 1,
        Number(dayText),
        Number(hourText),
        Number(minuteText),
        secondText === undefined ? 0 : Number(secondText),
    );

    return Number.isNaN(date.getTime()) ? undefined : date;
};

const DateTimeField = (props: {
    readonly label: Phrase;
    readonly date: string;
    readonly time: string;
    readonly disabled?: boolean;
    readonly onDate: (value: string) => void;
    readonly onTime: (value: string) => void;
}) => {
    const translate = useTranslate();

    const inputClass =
        "block w-full rounded-2xl border border-surface-raised-line bg-surface-raised enabled:hover:border-surface-raised-strong-line enabled:hover:bg-surface-raised-strong px-3 py-2 text-base text-fg disabled:opacity-60";

    return (
        <fieldset class="flex flex-col gap-2">
            <legend class="mb-1 text-base font-medium text-fg">
                {translate(props.label, undefined)}
            </legend>
            <div class="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <label class="flex flex-col gap-1 text-sm text-fg-muted">
                    {translate(Phrase.CalendarEventDate, undefined)}
                    <input
                        type="date"
                        value={props.date}
                        disabled={props.disabled}
                        onInput={event =>
                            props.onDate(event.currentTarget.value)
                        }
                        class={inputClass}
                    />
                </label>
                <label class="flex flex-col gap-1 text-sm text-fg-muted">
                    {translate(Phrase.CalendarEventTime, undefined)}
                    <input
                        type="time"
                        step="1"
                        value={props.time}
                        disabled={props.disabled}
                        onInput={event =>
                            props.onTime(event.currentTarget.value)
                        }
                        class={inputClass}
                    />
                </label>
            </div>
        </fieldset>
    );
};

/**
 * Create/edit dialog for one calendar event.
 *
 * The editor owns its draft and action state and is unmounted when it closes,
 * so every opening starts from the passed event or day.
 */
export default (props: {
    readonly mode: EventEditorMode;
    readonly serialize: <T>(operation: () => Promise<T>) => Promise<T>;
    readonly onClose: () => void;
    readonly onSaved: () => void;
    readonly onShowAtom?: (atom: CalendarEvent["atom"]) => void;
}) => {
    const translate = useTranslate();
    const connectionClient = useActiveConnectionClient();
    const owner = getOwner();
    const isAlive = () => owner === null || !isDisposed(owner);

    // The editor is mounted per mode (its parent keys it), so the mode is a
    // stable initial draft for the local signals. Snapshot it explicitly so a
    // later parent rerender cannot silently change a half-edited event.
    const mode = untrack(() => props.mode);

    const initialStart =
        mode.kind === EventEditorMode.Create
            ? mode.start
            : localDateOf(mode.event.start);
    const initialEnd =
        mode.kind === EventEditorMode.Create
            ? mode.end
            : localDateOf(mode.event.end);

    const [titleText, setTitleText] = createSignal(
        mode.kind === EventEditorMode.Edit ? mode.event.title : "",
    );
    const [startDate, setStartDate] = createSignal(
        dateInputValue(initialStart),
    );
    const [startTime, setStartTime] = createSignal(
        timeInputValue(initialStart),
    );
    const [endDate, setEndDate] = createSignal(dateInputValue(initialEnd));
    const [endTime, setEndTime] = createSignal(timeInputValue(initialEnd));

    const [deleteCount, setDeleteCount] = createSignal<number | undefined>();
    const [exportFailed, setExportFailed] = createSignal(false);

    const start = createMemo(() =>
        parseLocalDateTime(startDate(), startTime()),
    );
    const end = createMemo(() => parseLocalDateTime(endDate(), endTime()));

    const titleIsValid = () => titleText().trim().length > 0;
    const endBeforeStart = () => {
        const startValue = start();
        const endValue = end();

        return (
            startValue !== undefined
            && endValue !== undefined
            && endValue.getTime() < startValue.getTime()
        );
    };
    const canSave = () =>
        titleIsValid()
        && start() !== undefined
        && end() !== undefined
        && !endBeforeStart();

    const duration = createMemo(() => {
        const startValue = start();
        const endValue = end();
        if (startValue === undefined || endValue === undefined) {
            return undefined;
        }

        return formatDuration(
            subtractRational(
                rationalOfLocalDate(endValue),
                rationalOfLocalDate(startValue),
            ),
        );
    });

    const save = createAsyncAction(async () => {
        const startValue = start();
        const endValue = end();
        const client = connectionClient();
        if (
            startValue === undefined
            || endValue === undefined
            || !titleIsValid()
        ) {
            return;
        }
        if (client === undefined) return retiredFailure();

        const input: CalendarEventInput = {
            title: titleText().trim(),
            start: rationalOfLocalDate(startValue),
            end: rationalOfLocalDate(endValue),
            ...(mode.kind === EventEditorMode.Edit
            && mode.event.allDay !== undefined
            && startTime() === timeInputValue(initialStart)
            && endTime() === timeInputValue(initialEnd)
            && startDate() < endDate()
                ? {allDay: {start: startDate(), end: endDate()}}
                : {}),
        };

        const failure = await props.serialize(() =>
            mode.kind === EventEditorMode.Create
                ? createCalendarEvent(client, input)
                : updateCalendarEvent(client, mode.event, input),
        );

        if (failure !== undefined) return failure;

        if (!isAlive()) return;
        props.onSaved();
        props.onClose();
    }, requestFailureDetail);

    const requestDelete = createAsyncAction(async () => {
        if (mode.kind !== EventEditorMode.Edit) return;

        const event = mode.event;
        const client = connectionClient();
        if (client === undefined) return retiredFailure();

        const count = await calendarEventPropertyCount(client, event.atom);

        if (typeof count === "number") {
            if (isAlive()) setDeleteCount(count);
            return;
        }

        return count;
    }, requestFailureDetail);

    const remove = createAsyncAction(async () => {
        if (mode.kind !== EventEditorMode.Edit) return;

        const event = mode.event;
        const client = connectionClient();
        if (client === undefined) return retiredFailure();

        const failure = await props.serialize(() =>
            deleteCalendarEvent(client, event.atom),
        );

        if (failure !== undefined) return failure;

        if (!isAlive()) return;
        props.onSaved();
        props.onClose();
    }, requestFailureDetail);

    const busy = () => save.pending() || remove.pending();

    const exportEvent = () => {
        if (mode.kind !== EventEditorMode.Edit) return;
        const source = serializeIcsEvent(mode.event, new Date());
        setExportFailed(source === InvalidIcsExportDate);
        if (source === InvalidIcsExportDate) return;

        const url = URL.createObjectURL(
            new Blob([source], {type: "text/calendar;charset=utf-8"}),
        );
        const anchor = document.createElement("a");
        anchor.href = url;
        const filename = mode.event.title
            .replace(/[<>:"/\\|?*\p{Cc}]/gu, "-")
            .trim()
            .slice(0, 100);
        anchor.download = `${filename || mode.event.atom.value}.ics`;
        anchor.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    return (
        <Dialog
            open
            onOpenChange={open => {
                if (!open) props.onClose();
            }}
        >
            <Dialog.Portal>
                <Dialog.Overlay class="fixed inset-0 z-50 bg-scrim" />
                <Dialog.Content class="fixed top-1/2 left-1/2 z-50 flex max-h-[90vh] w-[min(92vw,36rem)] -translate-x-1/2 -translate-y-1/2 flex-col gap-3 overflow-y-auto rounded-4xl border border-surface-raised-line bg-surface-raised p-4 shadow-raised corner-superellipse">
                    <Dialog.Title class="text-2xl font-semibold text-fg-strong">
                        {translate(
                            mode.kind === EventEditorMode.Create
                                ? Phrase.CalendarNewEventTitle
                                : Phrase.CalendarEditEventTitle,
                            undefined,
                        )}
                    </Dialog.Title>

                    <label class="flex flex-col gap-1">
                        <span class="text-base font-medium text-fg">
                            {translate(Phrase.CalendarEventTitle, undefined)}
                        </span>
                        <input
                            ref={element =>
                                queueMicrotask(() => element.focus())
                            }
                            type="text"
                            value={titleText()}
                            disabled={busy()}
                            onInput={event =>
                                setTitleText(event.currentTarget.value)
                            }
                            onKeyDown={event => {
                                if (event.key !== "Enter") return;

                                event.preventDefault();
                                if (canSave()) void save.run();
                            }}
                            class="block w-full rounded-2xl border border-surface-raised-line bg-surface-raised px-3 py-2 text-base text-fg hover:enabled:border-surface-raised-strong-line hover:enabled:bg-surface-raised-strong disabled:opacity-60"
                        />
                        <Show when={!titleIsValid()}>
                            <p class="text-sm text-danger-fg">
                                {translate(
                                    Phrase.CalendarEventTitleRequired,
                                    undefined,
                                )}
                            </p>
                        </Show>
                    </label>

                    <DateTimeField
                        label={Phrase.CalendarEventStartsAt}
                        date={startDate()}
                        time={startTime()}
                        disabled={busy()}
                        onDate={setStartDate}
                        onTime={setStartTime}
                    />
                    <DateTimeField
                        label={Phrase.CalendarEventEndsAt}
                        date={endDate()}
                        time={endTime()}
                        disabled={busy()}
                        onDate={setEndDate}
                        onTime={setEndTime}
                    />

                    <Show when={start() === undefined || end() === undefined}>
                        <p class="text-sm text-danger-fg">
                            {translate(
                                Phrase.CalendarEventInvalidDateTime,
                                undefined,
                            )}
                        </p>
                    </Show>
                    <Show when={endBeforeStart()}>
                        <p class="text-sm text-danger-fg">
                            {translate(
                                Phrase.CalendarEventEndBeforeStart,
                                undefined,
                            )}
                        </p>
                    </Show>
                    <Show when={duration()}>
                        {duration => (
                            <p class="text-sm text-fg-muted">
                                {translate(Phrase.CalendarEventDuration, {
                                    duration: duration(),
                                })}
                            </p>
                        )}
                    </Show>

                    <Show when={save.error()}>
                        {error => (
                            <ErrorNotice
                                error={error()}
                                title={Phrase.KnowledgeOperationFailed}
                            />
                        )}
                    </Show>
                    <Show when={exportFailed()}>
                        <p role="alert" class="text-sm text-danger-fg">
                            {translate(
                                Phrase.CalendarIcsExportFailed,
                                undefined,
                            )}
                        </p>
                    </Show>

                    <Show when={mode.kind === EventEditorMode.Edit}>
                        <Show
                            when={deleteCount()}
                            fallback={
                                <div class="flex flex-col gap-2 border-t border-surface-raised-line pt-3">
                                    <Show when={requestDelete.error()}>
                                        {error => (
                                            <ErrorNotice
                                                error={error()}
                                                title={
                                                    Phrase.KnowledgeOperationFailed
                                                }
                                            />
                                        )}
                                    </Show>
                                    <Button
                                        class="flex items-center gap-0.5 self-start"
                                        severity={ButtonSeverity.Danger}
                                        disabled={
                                            busy() || requestDelete.pending()
                                        }
                                        onClick={() => void requestDelete.run()}
                                    >
                                        <TrashIcon />
                                        <span class="pr-1">
                                            {translate(
                                                Phrase.CalendarEventDelete,
                                                undefined,
                                            )}
                                        </span>
                                    </Button>
                                </div>
                            }
                        >
                            {count => (
                                <div class="flex flex-col gap-2 rounded-3xl border border-danger bg-danger-subtle p-3">
                                    <p class="text-sm text-danger-fg">
                                        {translate(
                                            Phrase.CalendarEventDeleteDescription,
                                            {
                                                title:
                                                    mode.kind
                                                    === EventEditorMode.Edit
                                                        ? mode.event.title
                                                        : "",
                                                count: count(),
                                            },
                                        )}
                                    </p>
                                    <Show when={remove.error()}>
                                        {error => (
                                            <ErrorNotice
                                                error={error()}
                                                title={
                                                    Phrase.KnowledgeOperationFailed
                                                }
                                            />
                                        )}
                                    </Show>
                                    <div class="flex items-center gap-2">
                                        <div class="grow" />
                                        <Button
                                            severity={ButtonSeverity.Secondary}
                                            disabled={busy()}
                                            onClick={() =>
                                                setDeleteCount(undefined)
                                            }
                                        >
                                            <span class="px-1">
                                                {translate(
                                                    Phrase.Cancel,
                                                    undefined,
                                                )}
                                            </span>
                                        </Button>
                                        <Button
                                            severity={ButtonSeverity.Danger}
                                            class="flex items-center gap-0.5"
                                            disabled={busy()}
                                            onClick={() => void remove.run()}
                                        >
                                            <Show
                                                when={remove.pending()}
                                                fallback={<TrashIcon />}
                                            >
                                                <LoaderCircleIcon class="animate-spin" />
                                            </Show>
                                            <span class="pr-1">
                                                {translate(
                                                    remove.pending()
                                                        ? Phrase.CalendarEventDeleting
                                                        : Phrase.CalendarEventDeleteConfirm,
                                                    undefined,
                                                )}
                                            </span>
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </Show>
                    </Show>

                    <div class="mt-1 flex flex-wrap items-center gap-2">
                        <Show when={mode.kind === EventEditorMode.Edit}>
                            <Button
                                class="flex items-center gap-0.5"
                                severity={ButtonSeverity.Secondary}
                                disabled={busy()}
                                onClick={exportEvent}
                            >
                                <DownloadIcon />
                                <span class="pr-1">
                                    {translate(
                                        Phrase.CalendarIcsExport,
                                        undefined,
                                    )}
                                </span>
                            </Button>
                            <Button
                                class="flex items-center gap-0.5"
                                severity={ButtonSeverity.Secondary}
                                disabled={busy()}
                                onClick={() => {
                                    if (mode.kind === EventEditorMode.Edit) {
                                        props.onShowAtom?.(mode.event.atom);
                                    }
                                }}
                            >
                                <ExternalLinkIcon />
                                <span class="pr-1">
                                    {translate(
                                        Phrase.CalendarEventShowInThings,
                                        undefined,
                                    )}
                                </span>
                            </Button>
                        </Show>
                        <div class="grow" />
                        <Dialog.CloseButton class="cursor-pointer rounded-2xl bg-surface-raised px-2 py-1 font-medium text-fg inset-ring inset-ring-surface-raised-line hover:bg-surface-raised-strong hover:inset-ring-surface-raised-strong-line active:scale-97">
                            {translate(Phrase.Cancel, undefined)}
                        </Dialog.CloseButton>
                        <Button
                            class="flex items-center gap-0.5"
                            disabled={!canSave() || busy()}
                            onClick={() => void save.run()}
                        >
                            <Show when={save.pending()} fallback={null}>
                                <LoaderCircleIcon class="animate-spin" />
                            </Show>
                            <span class="pr-1">
                                {translate(
                                    save.pending()
                                        ? Phrase.CalendarEventSaving
                                        : Phrase.CalendarEventSave,
                                    undefined,
                                )}
                            </span>
                        </Button>
                    </div>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog>
    );
};
