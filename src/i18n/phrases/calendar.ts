const Calendar = Symbol();
const CalendarDescription = Symbol();
const CalendarPreviousMonth = Symbol();
const CalendarNextMonth = Symbol();
const CalendarModeDay = Symbol();
const CalendarModeWeek = Symbol();
const CalendarModeMonth = Symbol();
const CalendarViewNotImplemented = Symbol();
const CalendarToday = Symbol();
const CalendarNewEvent = Symbol();
const CalendarRefresh = Symbol();
const CalendarAllDay = Symbol();
const CalendarIcsImport = Symbol();
const CalendarIcsImporting = Symbol();
const CalendarIcsImported = Symbol();
const CalendarIcsSkipped = Symbol();
const CalendarIcsRejectedFiles = Symbol();
const CalendarIcsImportFailed = Symbol();
const CalendarIcsDrop = Symbol();
const CalendarIcsUntitled = Symbol();
const CalendarIcsExport = Symbol();
const CalendarIcsExportFailed = Symbol();
const CalendarLoadFailed = Symbol();
const CalendarModelInvalidTitle = Symbol();
const CalendarModelInvalidDescription = Symbol();
const CalendarModelSetUp = Symbol();
const CalendarModelFix = Symbol();
const CalendarModelRecheck = Symbol();
const CalendarModelRepairing = Symbol();
const CalendarModelRepairConfirmation = Symbol();
const CalendarModelIssueMissing = Symbol();
const CalendarModelIssueIncompatible = Symbol();
const CalendarMalformedTitle = Symbol();
const CalendarMalformedDescription = Symbol();
const CalendarMalformedMissingStart = Symbol();
const CalendarMalformedMissingEnd = Symbol();
const CalendarMalformedAmbiguousStart = Symbol();
const CalendarMalformedAmbiguousEnd = Symbol();
const CalendarMalformedInvalidStart = Symbol();
const CalendarMalformedInvalidEnd = Symbol();
const CalendarMalformedEndBeforeStart = Symbol();
const CalendarDayPanelTitle = Symbol();
const CalendarDayPanelEventCount = Symbol();
const CalendarCloseDayPanel = Symbol();
const CalendarResizeDayPanel = Symbol();
const CalendarNewEventOnDay = Symbol();
const CalendarNewEventTitle = Symbol();
const CalendarEditEventTitle = Symbol();
const CalendarEventTitle = Symbol();
const CalendarEventTitleRequired = Symbol();
const CalendarEventStartsAt = Symbol();
const CalendarEventEndsAt = Symbol();
const CalendarEventDate = Symbol();
const CalendarEventTime = Symbol();
const CalendarEventDuration = Symbol();
const CalendarEventSave = Symbol();
const CalendarEventSaving = Symbol();
const CalendarEventDelete = Symbol();
const CalendarEventDeleting = Symbol();
const CalendarEventDeleteTitle = Symbol();
const CalendarEventDeleteDescription = Symbol();
const CalendarEventDeleteConfirm = Symbol();
const CalendarEventShowInThings = Symbol();
const CalendarEventInvalidDateTime = Symbol();
const CalendarEventEndBeforeStart = Symbol();

export const calendarPhrases = {
    Calendar,
    CalendarDescription,
    CalendarPreviousMonth,
    CalendarNextMonth,
    CalendarModeDay,
    CalendarModeWeek,
    CalendarModeMonth,
    CalendarViewNotImplemented,
    CalendarToday,
    CalendarNewEvent,
    CalendarRefresh,
    CalendarAllDay,
    CalendarIcsImport,
    CalendarIcsImporting,
    CalendarIcsImported,
    CalendarIcsSkipped,
    CalendarIcsRejectedFiles,
    CalendarIcsImportFailed,
    CalendarIcsDrop,
    CalendarIcsUntitled,
    CalendarIcsExport,
    CalendarIcsExportFailed,
    CalendarLoadFailed,
    CalendarModelInvalidTitle,
    CalendarModelInvalidDescription,
    CalendarModelSetUp,
    CalendarModelFix,
    CalendarModelRecheck,
    CalendarModelRepairing,
    CalendarModelRepairConfirmation,
    CalendarModelIssueMissing,
    CalendarModelIssueIncompatible,
    CalendarMalformedTitle,
    CalendarMalformedDescription,
    CalendarMalformedMissingStart,
    CalendarMalformedMissingEnd,
    CalendarMalformedAmbiguousStart,
    CalendarMalformedAmbiguousEnd,
    CalendarMalformedInvalidStart,
    CalendarMalformedInvalidEnd,
    CalendarMalformedEndBeforeStart,
    CalendarDayPanelTitle,
    CalendarDayPanelEventCount,
    CalendarCloseDayPanel,
    CalendarResizeDayPanel,
    CalendarNewEventOnDay,
    CalendarNewEventTitle,
    CalendarEditEventTitle,
    CalendarEventTitle,
    CalendarEventTitleRequired,
    CalendarEventStartsAt,
    CalendarEventEndsAt,
    CalendarEventDate,
    CalendarEventTime,
    CalendarEventDuration,
    CalendarEventSave,
    CalendarEventSaving,
    CalendarEventDelete,
    CalendarEventDeleting,
    CalendarEventDeleteTitle,
    CalendarEventDeleteDescription,
    CalendarEventDeleteConfirm,
    CalendarEventShowInThings,
    CalendarEventInvalidDateTime,
    CalendarEventEndBeforeStart,
} as const;

export type CalendarTranslationArguments = {
    [Calendar]: undefined;
    [CalendarDescription]: undefined;
    [CalendarPreviousMonth]: undefined;
    [CalendarNextMonth]: undefined;
    [CalendarModeDay]: undefined;
    [CalendarModeWeek]: undefined;
    [CalendarModeMonth]: undefined;
    [CalendarViewNotImplemented]: undefined;
    [CalendarToday]: undefined;
    [CalendarNewEvent]: undefined;
    [CalendarRefresh]: undefined;
    [CalendarAllDay]: undefined;
    [CalendarIcsImport]: undefined;
    [CalendarIcsImporting]: undefined;
    [CalendarIcsImported]: {count: number};
    [CalendarIcsSkipped]: {count: number};
    [CalendarIcsRejectedFiles]: {files: string};
    [CalendarIcsImportFailed]: undefined;
    [CalendarIcsDrop]: undefined;
    [CalendarIcsUntitled]: undefined;
    [CalendarIcsExport]: undefined;
    [CalendarIcsExportFailed]: undefined;
    [CalendarLoadFailed]: undefined;
    [CalendarModelInvalidTitle]: undefined;
    [CalendarModelInvalidDescription]: undefined;
    [CalendarModelSetUp]: undefined;
    [CalendarModelFix]: undefined;
    [CalendarModelRecheck]: undefined;
    [CalendarModelRepairing]: undefined;
    [CalendarModelRepairConfirmation]: undefined;
    [CalendarModelIssueMissing]: {atom: string; property: string};
    [CalendarModelIssueIncompatible]: {atom: string; property: string};
    [CalendarMalformedTitle]: undefined;
    [CalendarMalformedDescription]: {count: number};
    [CalendarMalformedMissingStart]: undefined;
    [CalendarMalformedMissingEnd]: undefined;
    [CalendarMalformedAmbiguousStart]: undefined;
    [CalendarMalformedAmbiguousEnd]: undefined;
    [CalendarMalformedInvalidStart]: undefined;
    [CalendarMalformedInvalidEnd]: undefined;
    [CalendarMalformedEndBeforeStart]: undefined;
    [CalendarDayPanelTitle]: undefined;
    [CalendarDayPanelEventCount]: {count: number};
    [CalendarCloseDayPanel]: undefined;
    [CalendarResizeDayPanel]: undefined;
    [CalendarNewEventOnDay]: undefined;
    [CalendarNewEventTitle]: undefined;
    [CalendarEditEventTitle]: undefined;
    [CalendarEventTitle]: undefined;
    [CalendarEventTitleRequired]: undefined;
    [CalendarEventStartsAt]: undefined;
    [CalendarEventEndsAt]: undefined;
    [CalendarEventDate]: undefined;
    [CalendarEventTime]: undefined;
    [CalendarEventDuration]: {duration: string};
    [CalendarEventSave]: undefined;
    [CalendarEventSaving]: undefined;
    [CalendarEventDelete]: undefined;
    [CalendarEventDeleting]: undefined;
    [CalendarEventDeleteTitle]: undefined;
    [CalendarEventDeleteDescription]: {title: string; count: number};
    [CalendarEventDeleteConfirm]: undefined;
    [CalendarEventShowInThings]: undefined;
    [CalendarEventInvalidDateTime]: undefined;
    [CalendarEventEndBeforeStart]: undefined;
};
