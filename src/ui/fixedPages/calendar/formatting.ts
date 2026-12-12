import {addLocalDays, type CalendarEvent, localDateOf} from "./model";

export const weekdayLabelsFor = (locale: string): readonly string[] => {
    const formatter = new Intl.DateTimeFormat(locale, {weekday: "short"});
    // 2024-01-01 is a Monday; the grid starts on Monday.
    const monday = new Date(2024, 0, 1);

    return Array.from({length: 7}, (_, index) =>
        formatter.format(addLocalDays(monday, index)),
    );
};

export const monthLabelFor = (
    locale: string,
    year: number,
    month: number,
): string =>
    new Intl.DateTimeFormat(locale, {month: "long", year: "numeric"}).format(
        new Date(year, month, 1),
    );

export const dayLabelFor = (locale: string, date: Date): string =>
    new Intl.DateTimeFormat(locale, {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
    }).format(date);

export const timeLabelFor = (locale: string, event: CalendarEvent): string =>
    new Intl.DateTimeFormat(locale, {
        hour: "2-digit",
        minute: "2-digit",
    }).format(localDateOf(event.start));

export const timeRangeLabelFor = (
    locale: string,
    event: CalendarEvent,
): string => {
    const formatter = new Intl.DateTimeFormat(locale, {
        hour: "2-digit",
        minute: "2-digit",
    });

    return `${formatter.format(localDateOf(event.start))} – ${formatter.format(localDateOf(event.end))}`;
};

export const hourLabelFor = (
    locale: string,
    date: Date,
    hour: number,
): string =>
    new Intl.DateTimeFormat(locale, {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
    }).format(
        new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour),
    );
