import {Show} from "solid-js";

import {
    useBrowserLanguage,
    useLanguage,
    usePreferencesState,
    useTranslate,
} from "@/context";
import {Language, translate as translateTo} from "@/i18n";
import {Phrase} from "@/i18n/phrases";
import type {LanguageSetting} from "@/state/app2";
import {System} from "@/state/common";
import Select from "@/ui/reuse/Select";

const languageSettingToPhrase = {
    [System]: Phrase.System,
    [Language.German]: Phrase.German,
    [Language.English]: Phrase.English,
} as const satisfies Record<LanguageSetting, Phrase>;

type LanguageSettingStringId = "german" | "system" | "english";

const languageSettingToStringId = {
    [Language.English]: "english",
    [Language.German]: "german",
    [System]: "system",
} as const satisfies Record<LanguageSetting, LanguageSettingStringId>;

const languageSettingFromStringId = {
    english: Language.English,
    german: Language.German,
    system: System,
} as const satisfies Record<LanguageSettingStringId, LanguageSetting>;

export default () => {
    const [preferences, setPreferences] = usePreferencesState();
    const [browserLanguage] = useBrowserLanguage();
    const language = useLanguage();
    const translate = useTranslate();

    const languageSettingDisplayString = (languageSetting: LanguageSetting) => {
        const nativeLanguageTranslation = translate(
            languageSettingToPhrase[languageSetting],
            undefined,
        );

        if (language() === Language.English) return nativeLanguageTranslation;

        if (languageSetting === System) {
            const browser = browserLanguage();

            return `${nativeLanguageTranslation} (${browser === undefined ? translate(Phrase.UnknownFallbackToEnglish, undefined) : `${translateTo(languageSettingToPhrase[browser], Language.English, undefined)} - ${translate(Phrase.Detected, undefined)}`})`;
        }

        const englishLanguageTranslation = translateTo(
            languageSettingToPhrase[languageSetting],
            Language.English,
            undefined,
        );

        return `${nativeLanguageTranslation} (${englishLanguageTranslation})`;
    };

    return (
        <Select<LanguageSetting, LanguageSettingStringId>
            class="contents"
            options={[System, Language.English, Language.German]}
            value={preferences().languageSetting}
            idFromValue={value => languageSettingToStringId[value]}
            idToValue={id => languageSettingFromStringId[id]}
            onChange={value => {
                setPreferences(current => current.withLanguageSetting(value));
            }}
            stringifyValue={value => languageSettingDisplayString(value)}
            description={
                <>
                    {translate(Phrase.Language, undefined)}
                    <Show when={language() !== Language.English}>
                        {" ("}
                        {translateTo(
                            Phrase.Language,
                            Language.English,
                            undefined,
                        )}
                        {")"}
                    </Show>
                </>
            }
        />
    );
};
