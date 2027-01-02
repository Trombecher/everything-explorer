import {blobPhrases, type BlobsTranslationArguments} from "./blobs";
import {calendarPhrases, type CalendarTranslationArguments} from "./calendar";
import {
    clipboardPhrases,
    type ClipboardTranslationArguments,
} from "./clipboard";
import {commonPhrases, type CommonTranslationArguments} from "./common";
import {
    connectionPhrases,
    type ConnectionTranslationArguments,
} from "./connections";
import {docsPhrases, type DocsTranslationArguments} from "./docs";
import {evaluatePhrases, type EvaluateTranslationArguments} from "./evaluate";
import {keybindPhrases, type KeybindTranslationArguments} from "./keybinds";
import {objectsPhrases, type ObjectsTranslationArguments} from "./objects";
import {settingsPhrases, type SettingsTranslationArguments} from "./settings";
import {tabPagePhrases, type TabPageTranslationArguments} from "./tabPages";
import {thingsPhrases, type ThingsTranslationArguments} from "./things";
import {
    validationPhrases,
    type ValidationTranslationArguments,
} from "./validation";

const phrases = {
    ...commonPhrases,
    ...connectionPhrases,
    ...docsPhrases,
    ...blobPhrases,
    ...calendarPhrases,
    ...thingsPhrases,
    ...evaluatePhrases,
    ...settingsPhrases,
    ...objectsPhrases,
    ...clipboardPhrases,
    ...keybindPhrases,
    ...validationPhrases,
    ...tabPagePhrases,
} as const;

export const Phrase = phrases;
export type Phrase = (typeof phrases)[keyof typeof phrases];

export namespace Phrase {
    type RequireArgsForEveryPhrase<
        A extends Record<Phrase, object | undefined>,
    > = A;

    export type TranslationArguments = RequireArgsForEveryPhrase<
        CommonTranslationArguments
            & ConnectionTranslationArguments
            & DocsTranslationArguments
            & BlobsTranslationArguments
            & CalendarTranslationArguments
            & ThingsTranslationArguments
            & EvaluateTranslationArguments
            & SettingsTranslationArguments
            & ObjectsTranslationArguments
            & ClipboardTranslationArguments
            & KeybindTranslationArguments
            & ValidationTranslationArguments
            & TabPageTranslationArguments
    >;
}
