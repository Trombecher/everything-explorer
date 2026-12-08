import {english} from "./english";
import {german} from "./german";
import type {Phrase} from "./phrases";

export namespace Language {
    export const English = Symbol();
    export const German = Symbol();
}

export type Language = typeof Language.English | typeof Language.German;

/**
 * The translations of every phrase in one language.
 *
 * Every entry is called with the phrase's translation arguments. Phrases
 * without arguments are declared as zero-parameter functions, which are
 * assignable to this shape because a function may ignore its arguments, so a
 * single call shape works for all phrases.
 */
export type TranslationTable = {
    [P in Phrase]: (template: Phrase.TranslationArguments[P]) => string;
};

const languageTable = {
    [Language.English]: english,
    [Language.German]: german,
} as const satisfies Record<Language, TranslationTable>;

/**
 * Translates a phrase in the given language.
 *
 * The `satisfies Record<Language, TranslationTable>` check above proves that
 * every table entry accepts exactly the arguments that `Phrase` declares for
 * its phrase, so the call is type-safe for every `P`.
 */
export const translate = <P extends Phrase>(
    phrase: P,
    language: Language,
    template: Phrase.TranslationArguments[P],
): string => {
    const table: TranslationTable = languageTable[language];

    return table[phrase](template);
};
