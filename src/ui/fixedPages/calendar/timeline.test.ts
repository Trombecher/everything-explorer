import {describe, expect, it} from "vitest";

import {ObjectType} from "@/model";

import type {CalendarEvent} from "./model";
import {rationalOfLocalDate} from "./model";
import {
    minutesOfLocalTime,
    TIMELINE_EDGE_OVERHANG,
    TIMELINE_HEIGHT,
    TIMELINE_HOUR_HEIGHT,
    timelineBlocksFor,
    timelineTopForMinutes,
} from "./timeline";

const eventOn = (
    title: string,
    start: Date,
    end: Date,
    value = 1n,
): CalendarEvent => ({
    atom: {type: ObjectType.Atom, value},
    title,
    start: rationalOfLocalDate(start),
    end: rationalOfLocalDate(end),
});

const day = new Date(2026, 0, 5);

describe("timelineTopForMinutes", () => {
    it("maps a minute of the day onto the hour grid", () => {
        expect(timelineTopForMinutes(0)).toBe(0);
        expect(timelineTopForMinutes(9 * 60)).toBe(9 * TIMELINE_HOUR_HEIGHT);
        expect(timelineTopForMinutes(24 * 60)).toBe(TIMELINE_HEIGHT);
    });

    it("matches the top of an event block", () => {
        const [block] = timelineBlocksFor(
            [
                eventOn(
                    "Standup",
                    new Date(2026, 0, 5, 9, 30),
                    new Date(2026, 0, 5, 10),
                ),
            ],
            day,
        );

        expect(block?.top).toBe(
            timelineTopForMinutes(
                minutesOfLocalTime(new Date(2026, 0, 5, 9, 30)),
            ),
        );
    });
});

describe("minutesOfLocalTime", () => {
    it("includes hours, minutes and seconds", () => {
        expect(minutesOfLocalTime(new Date(2026, 0, 5, 14, 45, 30))).toBe(
            14 * 60 + 45.5,
        );
    });
});

describe("timelineBlocksFor", () => {
    it("places an event at its start time with its duration", () => {
        const [block] = timelineBlocksFor(
            [
                eventOn(
                    "Standup",
                    new Date(2026, 0, 5, 9),
                    new Date(2026, 0, 5, 10),
                ),
            ],
            day,
        );

        expect(block?.startMinutes).toBe(9 * 60);
        expect(block?.endMinutes).toBe(10 * 60);
        expect(block?.top).toBe(9 * TIMELINE_HOUR_HEIGHT);
        expect(block?.height).toBe(TIMELINE_HOUR_HEIGHT);
        expect(block?.columnCount).toBe(1);
    });

    it("splits overlapping events into columns", () => {
        const blocks = timelineBlocksFor(
            [
                eventOn(
                    "First",
                    new Date(2026, 0, 5, 9),
                    new Date(2026, 0, 5, 10),
                    1n,
                ),
                eventOn(
                    "Second",
                    new Date(2026, 0, 5, 9, 30),
                    new Date(2026, 0, 5, 10, 30),
                    2n,
                ),
            ],
            day,
        );

        expect(blocks.map(block => block.column)).toEqual([0, 1]);
        expect(blocks.map(block => block.columnCount)).toEqual([2, 2]);
    });

    it("keeps non-overlapping events in a single column", () => {
        const blocks = timelineBlocksFor(
            [
                eventOn(
                    "First",
                    new Date(2026, 0, 5, 9),
                    new Date(2026, 0, 5, 10),
                    1n,
                ),
                eventOn(
                    "Second",
                    new Date(2026, 0, 5, 10),
                    new Date(2026, 0, 5, 11),
                    2n,
                ),
            ],
            day,
        );

        expect(blocks.map(block => block.column)).toEqual([0, 0]);
        expect(blocks.map(block => block.columnCount)).toEqual([1, 1]);
    });

    it("clamps multi-day events to the day", () => {
        const [block] = timelineBlocksFor(
            [
                eventOn(
                    "Conference",
                    new Date(2026, 0, 4, 14),
                    new Date(2026, 0, 6, 10),
                ),
            ],
            day,
        );

        expect(block?.startMinutes).toBe(0);
        expect(block?.endMinutes).toBe(24 * 60);
        expect(block?.top).toBe(-TIMELINE_EDGE_OVERHANG);
        expect(block?.height).toBe(
            TIMELINE_HEIGHT + 2 * TIMELINE_EDGE_OVERHANG,
        );
        expect(block?.startsBeforeDay).toBe(true);
        expect(block?.endsAfterDay).toBe(true);
    });

    it("opens only the sides that continue beyond the day", () => {
        const [fromPrevious] = timelineBlocksFor(
            [
                eventOn(
                    "Night shift",
                    new Date(2026, 0, 4, 22),
                    new Date(2026, 0, 5, 10),
                ),
            ],
            day,
        );
        const [intoNext] = timelineBlocksFor(
            [
                eventOn(
                    "Night shift",
                    new Date(2026, 0, 5, 22),
                    new Date(2026, 0, 6, 10),
                ),
            ],
            day,
        );

        expect(fromPrevious?.startsBeforeDay).toBe(true);
        expect(fromPrevious?.endsAfterDay).toBe(false);
        expect(intoNext?.startsBeforeDay).toBe(false);
        expect(intoNext?.endsAfterDay).toBe(true);
    });

    it("overhangs the midnight line only on continuing sides", () => {
        const [fromPrevious] = timelineBlocksFor(
            [
                eventOn(
                    "Night shift",
                    new Date(2026, 0, 4, 22),
                    new Date(2026, 0, 5, 10),
                ),
            ],
            day,
        );
        const [intoNext] = timelineBlocksFor(
            [
                eventOn(
                    "Night shift",
                    new Date(2026, 0, 5, 22),
                    new Date(2026, 0, 6, 10),
                ),
            ],
            day,
        );
        const [closed] = timelineBlocksFor(
            [
                eventOn(
                    "Wrap up",
                    new Date(2026, 0, 5, 22),
                    new Date(2026, 0, 6, 0),
                ),
            ],
            day,
        );

        expect(fromPrevious?.top).toBe(-TIMELINE_EDGE_OVERHANG);
        expect(fromPrevious?.height).toBe(
            10 * TIMELINE_HOUR_HEIGHT + TIMELINE_EDGE_OVERHANG,
        );
        expect(intoNext?.top).toBe(22 * TIMELINE_HOUR_HEIGHT);
        expect(intoNext?.height).toBe(
            2 * TIMELINE_HOUR_HEIGHT + TIMELINE_EDGE_OVERHANG,
        );
        expect(closed?.top).toBe(22 * TIMELINE_HOUR_HEIGHT);
        expect(closed?.height).toBe(2 * TIMELINE_HOUR_HEIGHT);
    });

    it("closes events that touch midnight from inside the day", () => {
        const [fromMidnight] = timelineBlocksFor(
            [
                eventOn(
                    "Early",
                    new Date(2026, 0, 5, 0),
                    new Date(2026, 0, 5, 10),
                ),
            ],
            day,
        );
        const [toMidnight] = timelineBlocksFor(
            [
                eventOn(
                    "Late",
                    new Date(2026, 0, 5, 22),
                    new Date(2026, 0, 6, 0),
                ),
            ],
            day,
        );

        expect(fromMidnight?.startsBeforeDay).toBe(false);
        expect(toMidnight?.endsAfterDay).toBe(false);
        expect(toMidnight?.endMinutes).toBe(24 * 60);
    });

    it("ignores events outside the day", () => {
        const blocks = timelineBlocksFor(
            [
                eventOn(
                    "Later",
                    new Date(2026, 0, 6, 9),
                    new Date(2026, 0, 6, 10),
                ),
            ],
            day,
        );

        expect(blocks).toEqual([]);
    });

    it("gives zero-length events a minimum height", () => {
        const [block] = timelineBlocksFor(
            [
                eventOn(
                    "Reminder",
                    new Date(2026, 0, 5, 12),
                    new Date(2026, 0, 5, 12),
                ),
            ],
            day,
        );

        expect(block?.height).toBeGreaterThan(0);
        expect(block?.top).toBe(12 * TIMELINE_HOUR_HEIGHT);
    });
});
