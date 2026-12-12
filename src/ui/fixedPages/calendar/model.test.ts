import {describe, expect, it} from "vitest";

import {
    localDayKey,
    localMonthParts,
    monthIndexOfLocalDate,
    weeksOfLocalMonth,
} from "./model";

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
