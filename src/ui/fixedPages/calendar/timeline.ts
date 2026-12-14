import {
    addLocalDays,
    type CalendarEvent,
    localDateOf,
    startOfLocalDay,
} from "./model";

/**
 * Height of one hour in the day timeline.
 */
export const TIMELINE_HOUR_HEIGHT = 56;

export const TIMELINE_HOURS = 24;

export const TIMELINE_HEIGHT = TIMELINE_HOUR_HEIGHT * TIMELINE_HOURS;

/**
 * The minimum height of a block, so zero-length events stay clickable.
 */
const TIMELINE_MIN_BLOCK_HEIGHT = 18;

/**
 * Vertical padding above the first and below the last hour line.
 *
 * It leaves room for those labels, which are centered on their line and
 * otherwise stick out of the scroll area.
 */
export const TIMELINE_PADDING = 12;

/**
 * How far a block reaches past midnight when its event continues on another
 * day.
 *
 * The timeline is padded by {@link TIMELINE_PADDING}, so a continuing block
 * reaches through that padding to the edge of the visible timeline instead of
 * stopping short of it. This makes it read as coming from the previous or
 * running into the next day.
 */
export const TIMELINE_EDGE_OVERHANG = TIMELINE_PADDING;

const MINUTES_PER_DAY = TIMELINE_HOURS * 60;

/**
 * Minutes of the local wall clock time of `date`, including seconds.
 */
export const minutesOfLocalTime = (date: Date): number =>
    date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60;

/**
 * Vertical offset of a minute-of-day position on the timeline.
 *
 * Used for block starts and for the current-time indicator, so both line up
 * with the hour grid.
 */
export const timelineTopForMinutes = (minutes: number): number =>
    (minutes / 60) * TIMELINE_HOUR_HEIGHT;

/**
 * A block placed on one day's timeline.
 *
 * `column` and `columnCount` split overlapping events into side-by-side
 * columns, so concurrent events stay readable instead of stacking on top of
 * each other.
 *
 * `startsBeforeDay` and `endsAfterDay` say whether the event reaches beyond the
 * displayed day. Such a side of the block has no border or rounding, and it
 * overhangs the midnight line by {@link TIMELINE_EDGE_OVERHANG}, which
 * distinguishes it from an event that really begins or ends at midnight.
 */
export type TimelineBlock = {
    readonly event: CalendarEvent;
    readonly startMinutes: number;
    readonly endMinutes: number;
    readonly top: number;
    readonly height: number;
    readonly column: number;
    readonly columnCount: number;
    readonly startsBeforeDay: boolean;
    readonly endsAfterDay: boolean;
};

type DraftBlock = {
    event: CalendarEvent;
    startMinutes: number;
    endMinutes: number;
    top: number;
    height: number;
    column: number;
    columnCount: number;
    startsBeforeDay: boolean;
    endsAfterDay: boolean;
};

/**
 * Clamps an event's span to `date` and converts it to timeline blocks.
 *
 * Events may span multiple days: their block starts at the top and/or ends at
 * the bottom of the day. Zero-length events still get a visible minimum
 * height.
 */
export const timelineBlocksFor = (
    events: readonly CalendarEvent[],
    date: Date,
): readonly TimelineBlock[] => {
    const dayStart = startOfLocalDay(date);
    const dayStartMs = dayStart.getTime();
    const dayEndMs = addLocalDays(dayStart, 1).getTime();

    const drafts: DraftBlock[] = [];

    for (const event of events) {
        const start = localDateOf(event.start);
        const end = localDateOf(event.end);
        const startMs = start.getTime();
        const endMs = end.getTime();

        if (endMs < dayStartMs || startMs >= dayEndMs) continue;

        const rawStart = startMs <= dayStartMs ? 0 : minutesOfLocalTime(start);
        const rawEnd =
            endMs >= dayEndMs ? MINUTES_PER_DAY : minutesOfLocalTime(end);

        const startMinutes = Math.max(0, Math.min(MINUTES_PER_DAY, rawStart));
        const endMinutes = Math.max(
            startMinutes,
            Math.min(MINUTES_PER_DAY, rawEnd),
        );

        const startsBeforeDay = startMs < dayStartMs;
        const endsAfterDay = endMs > dayEndMs;

        const baseHeight = Math.max(
            TIMELINE_MIN_BLOCK_HEIGHT,
            timelineTopForMinutes(endMinutes - startMinutes),
        );
        const baseTop = Math.min(
            timelineTopForMinutes(startMinutes),
            Math.max(0, TIMELINE_HEIGHT - baseHeight),
        );

        const overhangBefore = startsBeforeDay ? TIMELINE_EDGE_OVERHANG : 0;
        const overhangAfter = endsAfterDay ? TIMELINE_EDGE_OVERHANG : 0;

        drafts.push({
            event,
            startMinutes,
            endMinutes,
            top: baseTop - overhangBefore,
            height: baseHeight + overhangBefore + overhangAfter,
            column: 0,
            columnCount: 1,
            startsBeforeDay,
            endsAfterDay,
        });
    }

    drafts.sort(
        (a, b) =>
            a.startMinutes - b.startMinutes || b.endMinutes - a.endMinutes,
    );

    let cluster: DraftBlock[] = [];
    let columnEnds: number[] = [];
    let clusterEnd = Number.NEGATIVE_INFINITY;

    const flushCluster = () => {
        const columnCount = Math.max(1, columnEnds.length);

        for (const block of cluster) block.columnCount = columnCount;

        cluster = [];
        columnEnds = [];
        clusterEnd = Number.NEGATIVE_INFINITY;
    };

    for (const block of drafts) {
        if (block.startMinutes >= clusterEnd) flushCluster();

        const effectiveEnd = Math.max(block.endMinutes, block.startMinutes + 1);
        let column = columnEnds.findIndex(end => end <= block.startMinutes);

        if (column === -1) {
            column = columnEnds.length;
            columnEnds.push(effectiveEnd);
        } else {
            columnEnds[column] = effectiveEnd;
        }

        block.column = column;
        cluster.push(block);
        clusterEnd = Math.max(clusterEnd, effectiveEnd);
    }

    flushCluster();

    return drafts;
};
