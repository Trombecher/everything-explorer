import type {Accessor} from "solid-js";
import {createSignal, createStore, onSettled} from "solid-js";

import {Language, translate} from "@/i18n";
import type {Phrase} from "@/i18n/phrases";
import type {BrowserLanguage} from "@/state/app/language";
import {detectBrowserLanguage} from "@/state/app/language";
import {System} from "@/state/common";
import type {ThemeSetting} from "@/state/theme";

export type LanguageSetting = Language | typeof System;

/**
 * Language and theme preferences as a value.
 *
 * There are no invariants beyond the types: every `LanguageSetting` and every
 * `ThemeSetting` is valid. For untrusted persisted data, the deserializer must
 * map unknown values to {@link System} before constructing this class.
 */
export class Preferences {
    public constructor(
        public readonly languageSetting: LanguageSetting,
        public readonly themeSetting: ThemeSetting,
    ) {}

    public withLanguageSetting(setting: LanguageSetting): Preferences {
        if (setting === this.languageSetting) return this;

        return new Preferences(setting, this.themeSetting);
    }

    public withThemeSetting(setting: ThemeSetting): Preferences {
        if (setting === this.themeSetting) return this;

        return new Preferences(this.languageSetting, setting);
    }
}

export const defaultPreferences = (): Preferences =>
    new Preferences(System, System);

export type PreferencesState = {
    readonly state: Preferences;

    readonly languageSetting: Accessor<LanguageSetting>;
    readonly themeSetting: Accessor<ThemeSetting>;
    readonly browserLanguage: Accessor<BrowserLanguage>;

    /**
     * The language chosen for the app, resolving the system setting.
     */
    language(): Language;

    /**
     * Whether the language setting is "system" but the browser language is not
     * supported.
     */
    languageIsNotAvailable(): boolean;

    translate<P extends Phrase>(
        phrase: P,
        options: Phrase.TranslationArguments[P],
    ): string;

    setLanguageSetting(setting: LanguageSetting): void;
    setThemeSetting(setting: ThemeSetting): void;
};

/**
 * Language and theme preferences.
 *
 * The persisted settings are an immutable class in a store. The browser
 * language is runtime-only and lives next to the resolution logic. The module
 * must be created inside an owner (the app root): it registers a
 * `languagechange` listener.
 */
export const createPreferencesState = (
    initial: Preferences = defaultPreferences(),
): PreferencesState => {
    const [state, setState] = createStore(initial);

    const [browserLanguage, setBrowserLanguage] = createSignal<BrowserLanguage>(
        detectBrowserLanguage(),
    );

    const updateBrowserLanguage = () => {
        setBrowserLanguage(detectBrowserLanguage());
    };

    onSettled(() => {
        window.addEventListener("languagechange", updateBrowserLanguage);

        return () => {
            window.removeEventListener("languagechange", updateBrowserLanguage);
        };
    });

    const language = (): Language => {
        const setting = state.languageSetting;

        if (setting === System) {
            // Fallback when the browser is set to a language we do not have
            // translations for.
            return browserLanguage() ?? Language.English;
        }

        return setting;
    };

    return {
        state,

        languageSetting: () => state.languageSetting,
        themeSetting: () => state.themeSetting,
        browserLanguage,

        language,

        languageIsNotAvailable: () =>
            state.languageSetting === System && browserLanguage() === undefined,

        translate: (phrase, options) => translate(phrase, language(), options),

        setLanguageSetting(setting) {
            setState(current => current.withLanguageSetting(setting));
        },

        setThemeSetting(setting) {
            setState(current => current.withThemeSetting(setting));
        },
    };
};
