import {
    compareRational,
    construction,
    type Construction,
    type EverythingComposite,
    ObjectType,
    objectsEqual,
    type EverythingObject,
    type Rational,
    rationalObject,
    rationalToNumber,
    rationalValueOf,
    subtractRational,
} from "@/model";
import {Atom, type Atom as AtomType} from "@/model/atoms";

import {CalendarAtom} from "./calendarModel";

export type CalendarEvent = {
    readonly atom: AtomType;
    readonly title: string;
    readonly start: Rational;
    readonly end: Rational;
    readonly allDay?: CalendarDateRange;
};

export type CalendarDateRange = {readonly start: string; readonly end: string};

/**
 * Resolves an ISO calendar date at midnight in the viewer's time zone.
 */
export const localDateOfCalendarDate = (value: string): Date | undefined => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
    const utc = new Date(`${value}T00:00:00Z`);
    if (
        !Number.isFinite(utc.getTime())
        || !utc.toISOString().startsWith(value)
    ) {
        return undefined;
    }

    const local = new Date(0);
    local.setFullYear(
        utc.getUTCFullYear(),
        utc.getUTCMonth(),
        utc.getUTCDate(),
    );
    local.setHours(0, 0, 0, 0);
    return local;
};

export namespace CalendarMalformedReason {
    export const MissingStart = Symbol();
    export const MissingEnd = Symbol();
    export const AmbiguousStart = Symbol();
    export const AmbiguousEnd = Symbol();
    export const InvalidStart = Symbol();
    export const InvalidEnd = Symbol();
    export const EndBeforeStart = Symbol();
}

export type CalendarMalformedReason =
    | typeof CalendarMalformedReason.MissingStart
    | typeof CalendarMalformedReason.MissingEnd
    | typeof CalendarMalformedReason.AmbiguousStart
    | typeof CalendarMalformedReason.AmbiguousEnd
    | typeof CalendarMalformedReason.InvalidStart
    | typeof CalendarMalformedReason.InvalidEnd
    | typeof CalendarMalformedReason.EndBeforeStart;

export type CalendarMalformedEvent = {
    readonly atom: AtomType;
    readonly title: string | undefined;
    readonly reason: CalendarMalformedReason;
};

export namespace ParsedCalendarEvent {
    export const Event = Symbol();
    export const Malformed = Symbol();
}

export type ParsedCalendarEvent =
    | {
          readonly kind: typeof ParsedCalendarEvent.Event;
          readonly event: CalendarEvent;
      }
    | {
          readonly kind: typeof ParsedCalendarEvent.Malformed;
          readonly event: CalendarMalformedEvent;
      };

const hasConstructor = (
    property: EverythingObject | undefined,
    constructor: AtomType,
): property is Construction =>
    property?.type === ObjectType.Construction
    && property.constructor.type === ObjectType.Atom
    && property.constructor.value === constructor.value;

const constructionsWithConstructor = (
    properties: readonly EverythingObject[],
    constructor: AtomType,
): Construction[] =>
    properties.filter((property): property is Construction =>
        hasConstructor(property, constructor),
    );

const singlePropertyValueOf = (
    object: EverythingObject,
    constructor: AtomType,
): EverythingObject | undefined => {
    if (
        object.type !== ObjectType.Composite
        || object.properties.length !== 1
    ) {
        return undefined;
    }

    const [property] = object.properties;
    return hasConstructor(property, constructor) ? property.value : undefined;
};

/**
 * Reads the nested duration and both earlier calendar encodings.
 */
const temporalValueOf = (
    dateTime: EverythingObject | undefined,
): Rational | undefined => {
    if (dateTime?.type === ObjectType.Composite) {
        const duration = singlePropertyValueOf(
            dateTime,
            CalendarAtom.DateTimeUnix,
        );
        if (duration === undefined) return undefined;

        // Earlier datetime composites stored rational seconds directly.
        const secondsObject =
            singlePropertyValueOf(duration, CalendarAtom.DurationSeconds)
            ?? duration;
        const seconds = rationalValueOf(secondsObject);
        if (
            seconds !== undefined
            && objectsEqual(secondsObject, rationalObject(seconds))
        ) {
            return seconds;
        }

        return undefined;
    }

    if (
        !hasConstructor(dateTime, CalendarAtom.DateTimeUnix)
        || dateTime.value.type !== ObjectType.Composite
    ) {
        return undefined;
    }

    const durations = constructionsWithConstructor(
        dateTime.value.properties,
        CalendarAtom.LegacyDuration,
    );
    const [duration] = durations;

    return durations.length === 1 && duration !== undefined
        ? rationalValueOf(duration.value)
        : undefined;
};

/**
 * The first `name` construction with a text value, or `undefined`.
 */
const titleOfProperties = (
    properties: readonly EverythingObject[],
): string | undefined => {
    for (const property of properties) {
        if (
            property.type === ObjectType.Construction
            && property.constructor.type === ObjectType.Atom
            && property.constructor.value === Atom.Name.value
            && property.value.type === ObjectType.Text
        ) {
            return property.value.text;
        }
    }

    return undefined;
};

/**
 * Reads one candidate atom's properties into the calendar domain model.
 *
 * Malformed events are reported, never thrown: one bad atom must not break the
 * calendar.
 */
export const parseCalendarEvent = (
    atom: AtomType,
    properties: readonly EverythingObject[],
): ParsedCalendarEvent => {
    const title = titleOfProperties(properties);
    const starts = constructionsWithConstructor(
        properties,
        CalendarAtom.StartsAt,
    );
    const ends = constructionsWithConstructor(properties, CalendarAtom.EndsAt);

    const malformed = (
        reason: CalendarMalformedReason,
    ): ParsedCalendarEvent => ({
        kind: ParsedCalendarEvent.Malformed,
        event: {atom, title, reason},
    });

    if (starts.length === 0)
        return malformed(CalendarMalformedReason.MissingStart);
    if (starts.length > 1) {
        return malformed(CalendarMalformedReason.AmbiguousStart);
    }
    if (ends.length === 0) return malformed(CalendarMalformedReason.MissingEnd);
    if (ends.length > 1) return malformed(CalendarMalformedReason.AmbiguousEnd);

    const startValue = starts[0]?.value;
    const endValue = ends[0]?.value;
    const startDate =
        startValue?.type === ObjectType.Text
            ? localDateOfCalendarDate(startValue.text)
            : undefined;
    const endDate =
        endValue?.type === ObjectType.Text
            ? localDateOfCalendarDate(endValue.text)
            : undefined;
    const allDay =
        startDate !== undefined
        && endDate !== undefined
        && startValue?.type === ObjectType.Text
        && endValue?.type === ObjectType.Text
            ? {start: startValue.text, end: endValue.text}
            : undefined;
    const start =
        startDate === undefined
            ? temporalValueOf(startValue)
            : rationalOfLocalDate(startDate);
    if (start === undefined) {
        return malformed(CalendarMalformedReason.InvalidStart);
    }

    const end =
        endDate === undefined
            ? temporalValueOf(endValue)
            : rationalOfLocalDate(endDate);
    if (end === undefined) return malformed(CalendarMalformedReason.InvalidEnd);

    if ((startDate === undefined) !== (endDate === undefined)) {
        return malformed(
            startDate === undefined
                ? CalendarMalformedReason.InvalidStart
                : CalendarMalformedReason.InvalidEnd,
        );
    }

    if (
        compareRational(start, end) === 1
        || (allDay !== undefined && allDay.start >= allDay.end)
    ) {
        return malformed(CalendarMalformedReason.EndBeforeStart);
    }

    return {
        kind: ParsedCalendarEvent.Event,
        event: {
            atom,
            title:
                title === undefined || title.length === 0
                    ? atom.value.toString()
                    : title,
            start,
            end,
            ...(allDay === undefined ? {} : {allDay}),
        },
    };
};

/**
 * A date-time is a composite containing one duration measured from the UNIX
 * epoch.
 */
export const temporalValue = (seconds: Rational): EverythingComposite => ({
    type: ObjectType.Composite,
    properties: [
        construction(CalendarAtom.DateTimeUnix, {
            type: ObjectType.Composite,
            properties: [
                construction(
                    CalendarAtom.DurationSeconds,
                    rationalObject(seconds),
                ),
            ],
        }),
    ],
});

const calendarTimeValue = (value: Rational | string): EverythingObject =>
    typeof value === "string"
        ? {type: ObjectType.Text, text: value}
        : temporalValue(value);

export const startProperty = (value: Rational | string): EverythingObject =>
    construction(CalendarAtom.StartsAt, calendarTimeValue(value));

export const endProperty = (value: Rational | string): EverythingObject =>
    construction(CalendarAtom.EndsAt, calendarTimeValue(value));

export const namePropertyOf = (title: string): EverythingObject =>
    construction(Atom.Name, {type: ObjectType.Text, text: title});

export const isStartProperty = (property: EverythingObject): boolean =>
    property.type === ObjectType.Construction
    && property.constructor.type === ObjectType.Atom
    && property.constructor.value === CalendarAtom.StartsAt.value;

export const isEndProperty = (property: EverythingObject): boolean =>
    property.type === ObjectType.Construction
    && property.constructor.type === ObjectType.Atom
    && property.constructor.value === CalendarAtom.EndsAt.value;

export const isTextNameProperty = (property: EverythingObject): boolean =>
    property.type === ObjectType.Construction
    && property.constructor.type === ObjectType.Atom
    && property.constructor.value === Atom.Name.value
    && property.value.type === ObjectType.Text;

export const compareEvents = (a: CalendarEvent, b: CalendarEvent): number => {
    const byStart = compareRational(a.start, b.start);
    if (byStart !== 0) return byStart;

    if (a.atom.value < b.atom.value) return -1;
    if (a.atom.value > b.atom.value) return 1;

    return 0;
};

/**
 * Converts rational epoch seconds to a local `Date` at the display boundary.
 */
export const localDateOf = (seconds: Rational): Date =>
    new Date(rationalToNumber(seconds) * 1000);

/**
 * Converts a `Date` (milliseconds since the epoch) to exact rational seconds.
 */
export const rationalOfLocalDate = (date: Date): Rational => ({
    numerator: BigInt(date.getTime()),
    denominator: 1000n,
});

export const localDayKey = (date: Date): string =>
    `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

export const startOfLocalDay = (date: Date): Date =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate());

export const addLocalDays = (date: Date, days: number): Date => {
    const next = new Date(date);
    next.setDate(next.getDate() + days);

    return next;
};

/**
 * A month as a single comparable integer (`year * 12 + month`).
 *
 * Month-index arithmetic is linear across year boundaries, so scrolling and
 * navigation do not need separate year and month bookkeeping.
 */
export const monthIndexOfLocalDate = (date: Date): number =>
    date.getFullYear() * 12 + date.getMonth();

export const localMonthParts = (
    index: number,
): {readonly year: number; readonly month: number} => {
    const year = Math.floor(index / 12);

    return {year, month: index - year * 12};
};

/**
 * The weeks of one local month, Monday first.
 *
 * Cells outside the month are `undefined`, so a month always begins on a fresh
 * row and its days stay in their weekday columns. The five-week minimum keeps
 * short months from stretching into unusually tall rows.
 */
export const weeksOfLocalMonth = (
    index: number,
): readonly (readonly (Date | undefined)[])[] => {
    const {year, month} = localMonthParts(index);
    const first = new Date(year, month, 1);
    const leading = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const weekCount = Math.max(5, Math.ceil((leading + daysInMonth) / 7));
    const weeks: (Date | undefined)[][] = [];

    for (let week = 0; week < weekCount; week += 1) {
        const days: (Date | undefined)[] = [];

        for (let weekday = 0; weekday < 7; weekday += 1) {
            const dayOfMonth = week * 7 + weekday - leading + 1;
            days.push(
                dayOfMonth >= 1 && dayOfMonth <= daysInMonth
                    ? new Date(year, month, dayOfMonth)
                    : undefined,
            );
        }

        weeks.push(days);
    }

    return weeks;
};

const isLocalMidnight = (date: Date): boolean =>
    date.getHours() === 0
    && date.getMinutes() === 0
    && date.getSeconds() === 0
    && date.getMilliseconds() === 0;

/**
 * Every local day an event overlaps, treating its span as half-open `[start,
 * end)`.
 *
 * Multi-day iteration uses calendar-day increments so DST changes do not add or
 * drop a day. An event ending exactly at local midnight does not appear on the
 * next day; a zero-length event appears on its start day.
 */
export const localDayKeysOf = (event: CalendarEvent): ReadonlySet<string> => {
    const startDate = localDateOf(event.start);
    const endDate = localDateOf(event.end);
    const startDay = startOfLocalDay(startDate);

    let lastDay = startOfLocalDay(endDate);

    if (compareRational(event.start, event.end) === 0) {
        lastDay = startDay;
    } else if (isLocalMidnight(endDate)) {
        lastDay = addLocalDays(lastDay, -1);
    }

    if (lastDay.getTime() < startDay.getTime()) lastDay = startDay;

    const keys = new Set<string>();

    for (
        let day = startDay;
        day.getTime() <= lastDay.getTime();
        day = addLocalDays(day, 1)
    ) {
        keys.add(localDayKey(day));
    }

    return keys;
};

export const durationOf = (event: CalendarEvent): Rational =>
    subtractRational(event.end, event.start);

/**
 * Formats a duration as whole hours, minutes and seconds.
 *
 * This is a display helper; callers keep the exact rational for comparisons.
 */
export const formatDuration = (duration: Rational): string => {
    const totalSeconds = Math.max(0, Math.round(rationalToNumber(duration)));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (hours > 0) {
        return `${hours} h ${minutes} min`;
    }

    if (minutes > 0) {
        return seconds > 0 ? `${minutes} min ${seconds} s` : `${minutes} min`;
    }

    return `${seconds} s`;
};
