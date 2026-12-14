import {describe, expect, it} from "vitest";

import {construction, ObjectType, rationalObject} from "@/model";
import {Atom} from "@/model/atoms";

import {CalendarAtom} from "./calendarModel";
import {
    CalendarMalformedReason,
    endProperty,
    localDayKey,
    localMonthParts,
    monthIndexOfLocalDate,
    parseCalendarEvent,
    ParsedCalendarEvent,
    startProperty,
    weeksOfLocalMonth,
} from "./model";

describe("calendar date-times", () => {
    const atom = {type: ObjectType.Atom, value: 123n} as const;
    const start = {numerator: -1n, denominator: 2n};
    const end = {numerator: 0n, denominator: 1n};
    const duration = construction(
        CalendarAtom.DurationSeconds,
        rationalObject(start),
    );
    const timestamp = construction(CalendarAtom.DateTimeUnix, {
        type: ObjectType.Composite,
        properties: [duration],
    });

    it("writes a nested duration and reads exact epoch seconds", () => {
        expect(startProperty(start)).toEqual(
            construction(CalendarAtom.StartsAt, {
                type: ObjectType.Composite,
                properties: [timestamp],
            }),
        );
        expect(
            parseCalendarEvent(atom, [startProperty(start), endProperty(end)]),
        ).toEqual({
            kind: ParsedCalendarEvent.Event,
            event: {atom, title: "123", start, end},
        });
    });

    it.each([
        {properties: []},
        {properties: [Atom.True]},
        {properties: [timestamp, Atom.True]},
        {
            properties: [
                timestamp,
                construction(CalendarAtom.DateTimeUnix, Atom.Zero),
            ],
        },
        {properties: [construction(CalendarAtom.DateTimeUnix, Atom.True)]},
    ])("rejects malformed date-time properties %#", ({properties}) => {
        expect(
            parseCalendarEvent(atom, [
                construction(CalendarAtom.StartsAt, {
                    type: ObjectType.Composite,
                    properties,
                }),
                endProperty(end),
            ]),
        ).toEqual({
            kind: ParsedCalendarEvent.Malformed,
            event: {
                atom,
                title: undefined,
                reason: CalendarMalformedReason.InvalidStart,
            },
        });
    });

    it.each([
        {properties: []},
        {properties: [construction(CalendarAtom.LegacyDuration, Atom.Zero)]},
        {properties: [duration, Atom.True]},
        {
            properties: [
                duration,
                construction(CalendarAtom.DurationSeconds, Atom.Zero),
            ],
        },
        {properties: [construction(CalendarAtom.DurationSeconds, Atom.True)]},
    ])("rejects malformed duration properties %#", ({properties}) => {
        const invalidEnd = construction(CalendarAtom.EndsAt, {
            type: ObjectType.Composite,
            properties: [
                construction(CalendarAtom.DateTimeUnix, {
                    type: ObjectType.Composite,
                    properties,
                }),
            ],
        });

        expect(
            parseCalendarEvent(atom, [startProperty(start), invalidEnd]),
        ).toEqual({
            kind: ParsedCalendarEvent.Malformed,
            event: {
                atom,
                title: undefined,
                reason: CalendarMalformedReason.InvalidEnd,
            },
        });
    });

    it("reads a start saved with rational seconds directly in the datetime", () => {
        const legacyStart = construction(CalendarAtom.StartsAt, {
            type: ObjectType.Composite,
            properties: [
                construction(CalendarAtom.DateTimeUnix, rationalObject(start)),
            ],
        });

        expect(
            parseCalendarEvent(atom, [legacyStart, endProperty(end)]),
        ).toEqual({
            kind: ParsedCalendarEvent.Event,
            event: {atom, title: "123", start, end},
        });
    });

    it("reads a start saved with the original duration wrapper", () => {
        const legacyStart = construction(
            CalendarAtom.StartsAt,
            construction(CalendarAtom.DateTimeUnix, {
                type: ObjectType.Composite,
                properties: [
                    construction(
                        CalendarAtom.LegacyDuration,
                        rationalObject(start),
                    ),
                ],
            }),
        );

        expect(
            parseCalendarEvent(atom, [legacyStart, endProperty(end)]),
        ).toEqual({
            kind: ParsedCalendarEvent.Event,
            event: {atom, title: "123", start, end},
        });
    });
});

describe("monthIndexOfLocalDate", () => {
    it("is linear across year boundaries", () => {
        expect(monthIndexOfLocalDate(new Date(2026, 11, 31))).toBe(
            2026 * 12 + 11,
        );
        expect(monthIndexOfLocalDate(new Date(2027, 0, 1))).toBe(2027 * 12);
    });
});

describe("localMonthParts", () => {
    it("round-trips a month index", () => {
        const index = monthIndexOfLocalDate(new Date(2026, 11, 12));
        const parts = localMonthParts(index);

        expect(parts).toEqual({year: 2026, month: 11});
        expect(
            monthIndexOfLocalDate(new Date(parts.year, parts.month, 1)),
        ).toBe(index);
    });
});

describe("weeksOfLocalMonth", () => {
    it("always starts a month on a fresh row", () => {
        // 2026-01-01 is a Thursday, so the first three Monday-first cells are
        // empty instead of showing the previous month's last days.
        const january = weeksOfLocalMonth(
            monthIndexOfLocalDate(new Date(2026, 0, 1)),
        );
        const firstWeek = january[0];

        expect(firstWeek?.slice(0, 3)).toEqual([
            undefined,
            undefined,
            undefined,
        ]);
        expect(localDayKey(firstWeek?.[3] ?? new Date())).toBe("2026-1-1");
    });

    it("keeps the weekday columns aligned across the month", () => {
        // 2026-02-01 is a Sunday, the last Monday-first column.
        const february = weeksOfLocalMonth(
            monthIndexOfLocalDate(new Date(2026, 1, 1)),
        );
        const firstWeek = february[0];

        expect(firstWeek?.[6]).toBeInstanceOf(Date);
        expect(firstWeek?.[6]?.getDate()).toBe(1);
        expect(firstWeek?.slice(0, 6)).toEqual([
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
        ]);
    });

    it("pads short months to five weeks", () => {
        // 2021-02-01 is a Monday and February has 28 days: four natural weeks.
        const february = weeksOfLocalMonth(
            monthIndexOfLocalDate(new Date(2021, 1, 1)),
        );

        expect(february).toHaveLength(5);
    });
});
