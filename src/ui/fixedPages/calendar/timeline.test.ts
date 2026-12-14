import {describe, expect, it} from "vitest";

import {ObjectType} from "@/model";

import type {CalendarEvent} from "./model";
import {rationalOfLocalDate} from "./model";
import {
    minutesOfLocalTime,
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
        expect(block?.top).toBe(0);
        expect(block?.height).toBe(TIMELINE_HEIGHT);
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
