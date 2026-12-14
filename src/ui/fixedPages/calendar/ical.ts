import ICAL from "ical.js";

import type {CalendarEventInput} from "./knowledge";
import {
    type CalendarEvent,
    localDateOf,
    localDateOfCalendarDate,
    rationalOfLocalDate,
} from "./model";

const MAX_SERIES_OCCURRENCES = 1000;
const SECONDS_PER_DAY = 86400;

// Some producers reference an IANA zone without including a VTIMEZONE.
class IntlTimezone extends ICAL.Timezone {
    private readonly formatter: Intl.DateTimeFormat;

    public constructor(tzid: string) {
        super({tzid});
        this.formatter = new Intl.DateTimeFormat("en-US", {
            timeZone: tzid,
            timeZoneName: "longOffset",
        });
    }

    private offsetAt(seconds: number): number {
        const label = this.formatter
            .formatToParts(seconds * 1000)
            .find(part => part.type === "timeZoneName")?.value;
        const match = /^GMT([+-])(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(
            label ?? "",
        );
        if (match === null) return 0;
        const [, sign, hours, minutes, secondsText] = match;
        return (
            (sign === "-" ? -1 : 1)
            * (Number(hours) * 3600
                + Number(minutes) * 60
                + Number(secondsText ?? 0))
        );
    }

    public override utcOffset(time: ICAL.Time): number {
        const wallTime = new Date(0);
        wallTime.setUTCFullYear(time.year, time.month - 1, time.day);
        wallTime.setUTCHours(time.hour, time.minute, time.second, 0);
        const seconds = wallTime.getTime() / 1000;
        const before = this.offsetAt(seconds - SECONDS_PER_DAY);
        const after = this.offsetAt(seconds + SECONDS_PER_DAY);

        // Use the first occurrence of a repeated hour, and the offset before
        // the transition for a wall time in a gap (RFC 5545 section 3.3.5).
        if (before === after || this.offsetAt(seconds - before) === before) {
            return before;
        }
        return this.offsetAt(seconds - after) === after ? after : before;
    }
}

class CalendarComponent extends ICAL.Component {
    private readonly fallbackZones = new Map<string, ICAL.Timezone>();

    public override getTimeZoneByID(tzid: string): ICAL.Timezone {
        const zone =
            super.getTimeZoneByID(tzid) ?? this.fallbackZones.get(tzid);
        if (zone !== undefined) return zone;

        const fallback = new IntlTimezone(tzid);
        this.fallbackZones.set(tzid, fallback);
        return fallback;
    }
}

export const InvalidIcsCalendar = Symbol();

const eventInput = (
    event: ICAL.Event,
    start: ICAL.Time,
    end: ICAL.Time,
    fallbackTitle: string,
): CalendarEventInput | undefined => {
    const allDay = start.isDate
        ? {start: start.toString(), end: end.toString()}
        : undefined;
    if (
        start.isDate !== end.isDate
        || (allDay !== undefined && allDay.start >= allDay.end)
    ) {
        return undefined;
    }
    const startDate =
        allDay === undefined
            ? start.toJSDate()
            : localDateOfCalendarDate(allDay.start);
    const endDate =
        allDay === undefined
            ? end.toJSDate()
            : localDateOfCalendarDate(allDay.end);
    if (
        startDate === undefined
        || endDate === undefined
        || !Number.isFinite(startDate.getTime())
        || !Number.isFinite(endDate.getTime())
        || endDate.getTime() < startDate.getTime()
    ) {
        return undefined;
    }
    return {
        title: event.summary?.trim() || fallbackTitle,
        start: rationalOfLocalDate(startDate),
        end: rationalOfLocalDate(endDate),
        ...(allDay === undefined ? {} : {allDay}),
    };
};

const isCancelled = (event: ICAL.Event): boolean =>
    event.component.getFirstPropertyValue("status") === "CANCELLED";

const inputsOf = (
    event: ICAL.Event,
    fallbackTitle: string,
): readonly CalendarEventInput[] | undefined => {
    if (isCancelled(event)) return [];
    if (!(event.startDate instanceof ICAL.Time)) return undefined;
    if (!event.isRecurring()) {
        const input = eventInput(
            event,
            event.startDate,
            event.endDate,
            fallbackTitle,
        );
        return input === undefined ? undefined : [input];
    }

    for (const property of event.component.getAllProperties("rrule")) {
        const rule: unknown = property.getFirstValue();
        if (
            !(rule instanceof ICAL.Recur)
            || (!rule.count && !rule.until)
            || (rule.count ?? 0) > MAX_SERIES_OCCURRENCES
        ) {
            return undefined;
        }
    }

    // The recurrence set includes DTSTART, even for an RDATE-only series.
    event.component.addPropertyWithValue("rdate", event.startDate);
    const inputs: CalendarEventInput[] = [];
    const seen = new Set<number>();
    const iterator = event.iterator();
    for (let count = 0; count <= MAX_SERIES_OCCURRENCES * 2; count += 1) {
        const occurrence = iterator.next();
        if (occurrence === undefined) return inputs;
        const key = occurrence.toUnixTime();
        if (seen.has(key)) continue;
        if (seen.size === MAX_SERIES_OCCURRENCES) return undefined;
        seen.add(key);
        const {item, startDate, endDate} =
            event.getOccurrenceDetails(occurrence);
        if (isCancelled(item)) continue;
        const input = eventInput(
            item,
            startDate,
            endDate,
            event.summary?.trim() || fallbackTitle,
        );
        if (input === undefined) return undefined;
        inputs.push(input);
    }
    return undefined;
};

export const parseIcsCalendar = (
    source: string,
    fallbackTitle: string,
):
    | {readonly events: readonly CalendarEventInput[]; readonly skipped: number}
    | typeof InvalidIcsCalendar => {
    const events: CalendarEventInput[] = [];
    let skipped = 0;
    try {
        const calendar = new CalendarComponent(
            ICAL.parse(source.replace(/^\uFEFF/, "")),
        );
        if (calendar.name !== "vcalendar") return InvalidIcsCalendar;
        const components = calendar.getAllSubcomponents("vevent");
        const exceptions = new Map<string, ICAL.Component[]>();
        const masters = new Set<string>();
        for (const component of components) {
            const uid: unknown = component.getFirstPropertyValue("uid");
            if (typeof uid !== "string") continue;
            if (component.hasProperty("recurrence-id")) {
                const related = exceptions.get(uid) ?? [];
                related.push(component);
                exceptions.set(uid, related);
            } else {
                masters.add(uid);
            }
        }
        for (const component of components) {
            const uid: unknown = component.getFirstPropertyValue("uid");
            const hasMaster = typeof uid === "string" && masters.has(uid);
            if (hasMaster && component.hasProperty("recurrence-id")) continue;
            try {
                const event = new ICAL.Event(component, {
                    exceptions:
                        typeof uid === "string"
                            ? (exceptions.get(uid) ?? [])
                            : [],
                });
                const inputs = inputsOf(event, fallbackTitle);
                if (inputs === undefined) {
                    skipped += 1;
                } else {
                    for (const input of inputs) events.push(input);
                }
            } catch {
                skipped += 1;
            }
        }
        return {events, skipped};
    } catch {
        return InvalidIcsCalendar;
    }
};

export const InvalidIcsExportDate = Symbol();

export const serializeIcsEvent = (
    event: CalendarEvent,
    stamp: Date,
): string | typeof InvalidIcsExportDate => {
    const start = localDateOf(event.start);
    const end = localDateOf(event.end);
    if (
        [start, end, stamp].some(
            date =>
                !Number.isFinite(date.getTime())
                || date.getUTCFullYear() < 0
                || date.getUTCFullYear() > 9999,
        )
    ) {
        return InvalidIcsExportDate;
    }

    const calendar = new ICAL.Component("vcalendar");
    calendar.addPropertyWithValue("version", "2.0");
    calendar.addPropertyWithValue(
        "prodid",
        "-//Everything Explorer//Calendar//EN",
    );
    const component = new ICAL.Component("vevent");
    calendar.addSubcomponent(component);
    const entry = new ICAL.Event(component);
    entry.uid = `${event.atom.value}@everything-explorer`;
    entry.summary = event.title;
    entry.startDate =
        event.allDay === undefined
            ? ICAL.Time.fromJSDate(start, true)
            : ICAL.Time.fromDateString(event.allDay.start);
    if (event.allDay !== undefined) {
        entry.endDate = ICAL.Time.fromDateString(event.allDay.end);
    } else {
        const endTime = ICAL.Time.fromJSDate(end, true);
        if (endTime.compare(entry.startDate) > 0) entry.endDate = endTime;
    }
    component.addPropertyWithValue(
        "dtstamp",
        ICAL.Time.fromJSDate(stamp, true),
    );
    return `${calendar.toString()}\r\n`;
};
