import {describe, expect, it} from "vitest";

import {ObjectType} from "@/model";

import {InvalidIcsCalendar, parseIcsCalendar, serializeIcsEvent} from "./ical";
import {
    endProperty,
    localDateOf,
    localDayKeysOf,
    namePropertyOf,
    parseCalendarEvent,
    ParsedCalendarEvent,
    startProperty,
} from "./model";

const calendar = (...lines: readonly string[]): string =>
    ["BEGIN:VCALENDAR", "VERSION:2.0", ...lines, "END:VCALENDAR", ""].join(
        "\r\n",
    );

const event = (...lines: readonly string[]): readonly string[] => [
    "BEGIN:VEVENT",
    ...lines,
    "END:VEVENT",
];

describe("iCalendar", () => {
    it("includes the start date in an RDATE-only series and deduplicates dates", () => {
        const parsed = parseIcsCalendar(
            calendar(
                ...event(
                    "UID:dates",
                    "DTSTART:20260201T120000Z",
                    "RDATE:20260203T120000Z,20260203T120000Z",
                ),
            ),
            "Untitled",
        );
        if (parsed === InvalidIcsCalendar)
            throw new Error("Expected an iCalendar");
        expect(parsed.skipped).toBe(0);
        expect(
            parsed.events.map(({start}) => localDateOf(start).toISOString()),
        ).toEqual(["2026-02-01T12:00:00.000Z", "2026-02-03T12:00:00.000Z"]);
    });

    it("exports a timed event with an escaped title and no end for an instant", () => {
        const parsed = parseIcsCalendar(
            calendar(
                ...event(
                    "UID:instant",
                    "DTSTART:20260201T120000Z",
                    "SUMMARY:A\\, B",
                ),
            ),
            "Untitled",
        );
        if (parsed === InvalidIcsCalendar)
            throw new Error("Expected an iCalendar");
        const [input] = parsed.events;
        if (input === undefined) throw new Error("Expected a timed event");
        const exported = serializeIcsEvent(
            {...input, atom: {type: ObjectType.Atom, value: 123n}},
            new Date("2026-01-01T00:00:00Z"),
        );
        if (typeof exported !== "string") throw new Error("Expected an export");
        expect(exported).not.toContain("DTEND");
        expect(exported).toContain("DTSTART:20260201T120000Z");
        expect(parseIcsCalendar(exported, "Untitled")).toEqual(parsed);
    });

    it("round-trips an all-day event through the knowledge model", () => {
        const parsed = parseIcsCalendar(
            calendar(
                ...event(
                    "UID:vacation@example.com",
                    "DTSTART;VALUE=DATE:20260328",
                    "DTEND;VALUE=DATE:20260330",
                    "SUMMARY:Urlaub\\, Tag 1\\; Pause",
                ),
            ),
            "Untitled",
        );
        if (parsed === InvalidIcsCalendar)
            throw new Error("Expected an iCalendar");
        const [input] = parsed.events;
        if (input?.allDay === undefined)
            throw new Error("Expected an all-day event");
        const stored = parseCalendarEvent(
            {type: ObjectType.Atom, value: 123n},
            [
                startProperty(input.allDay.start),
                endProperty(input.allDay.end),
                namePropertyOf(input.title),
            ],
        );
        if (stored.kind !== ParsedCalendarEvent.Event)
            throw new Error("Expected a calendar event");
        expect([...localDayKeysOf(stored.event)]).toEqual([
            "2026-3-28",
            "2026-3-29",
        ]);

        const exported = serializeIcsEvent(
            stored.event,
            new Date("2026-01-01T00:00:00Z"),
        );
        expect(exported).toContain("DTSTART;VALUE=DATE:20260328");
        expect(exported).toContain("DTEND;VALUE=DATE:20260330");
        expect(exported).toContain("DTSTAMP:20260101T000000Z");
        if (typeof exported !== "string") throw new Error("Expected an export");
        expect(parseIcsCalendar(exported, "Untitled")).toEqual(parsed);
    });

    it("imports finite recurring events with time zones, exclusions, and overrides", () => {
        const parsed = parseIcsCalendar(
            calendar(
                ...event(
                    "UID:weekly@example.com",
                    "DTSTART;TZID=Europe/Berlin:20260322T090000",
                    "DURATION:PT1H",
                    "RRULE:FREQ=WEEKLY;COUNT=4",
                    "EXDATE;TZID=Europe/Berlin:20260405T090000",
                    "SUMMARY:Weekly",
                ),
                ...event(
                    "UID:weekly@example.com",
                    "RECURRENCE-ID;TZID=Europe/Berlin:20260412T090000",
                    "DTSTART:20260412T110000Z",
                    "SUMMARY:Moved",
                ),
            ),
            "Untitled",
        );
        if (parsed === InvalidIcsCalendar)
            throw new Error("Expected an iCalendar");
        expect(parsed.skipped).toBe(0);
        expect(
            parsed.events.map(({title, start, end}) => [
                title,
                localDateOf(start).toISOString(),
                localDateOf(end).toISOString(),
            ]),
        ).toEqual([
            ["Weekly", "2026-03-22T08:00:00.000Z", "2026-03-22T09:00:00.000Z"],
            ["Weekly", "2026-03-29T07:00:00.000Z", "2026-03-29T08:00:00.000Z"],
            ["Moved", "2026-04-12T11:00:00.000Z", "2026-04-12T11:00:00.000Z"],
        ]);
    });

    it("keeps valid events when a file contains an open-ended series or invalid event", () => {
        const parsed = parseIcsCalendar(
            calendar(
                ...event(
                    "UID:unbounded",
                    "DTSTART:20260201T120000Z",
                    "RRULE:FREQ=DAILY",
                ),
                ...event("UID:missing-date", "SUMMARY:Missing start"),
                ...event("UID:valid", "DTSTART:20260201T080000Z"),
            ),
            "Untitled",
        );
        if (parsed === InvalidIcsCalendar)
            throw new Error("Expected an iCalendar");
        expect(parsed.skipped).toBe(2);
        expect(
            parsed.events.map(({title, start}) => [
                title,
                localDateOf(start).toISOString(),
            ]),
        ).toEqual([["Untitled", "2026-02-01T08:00:00.000Z"]]);
        expect(parseIcsCalendar("not a calendar", "Untitled")).toBe(
            InvalidIcsCalendar,
        );
    });
});
