import {createContext, createMemo, useContext} from "solid-js";

import {Language, translate} from "@/i18n";
import type {Phrase} from "@/i18n/phrases";
import {System} from "@/state/common";
import type {ThemeSetting} from "@/state/theme";

import {type BrowserLanguage, useBrowserLanguage} from "./browserLanguage";
import {fixedPageIsOptional, type FixedPageType} from "./pageCatalog";
import type {StoreStateHandle} from "./stateHandle";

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
        /**
         * The optional fixed pages the user has enabled. Every optional page is
         * hidden by default.
         */
        public readonly enabledOptionalViews: ReadonlySet<FixedPageType> = new Set(),
    ) {}

    public withLanguageSetting(setting: LanguageSetting): Preferences {
        if (setting === this.languageSetting) return this;

        return new Preferences(
            setting,
            this.themeSetting,
            this.enabledOptionalViews,
        );
    }

    public withThemeSetting(setting: ThemeSetting): Preferences {
        if (setting === this.themeSetting) return this;

        return new Preferences(
            this.languageSetting,
            setting,
            this.enabledOptionalViews,
        );
    }

    /**
     * Whether an optional page is enabled. Core pages are always available.
     */
    public isOptionalViewEnabled(view: FixedPageType): boolean {
        if (!fixedPageIsOptional(view)) return true;

        return this.enabledOptionalViews.has(view);
    }

    public withOptionalViewEnabled(
        view: FixedPageType,
        enabled: boolean,
    ): Preferences {
        if (!fixedPageIsOptional(view)) return this;
        if (this.enabledOptionalViews.has(view) === enabled) return this;

        const enabledOptionalViews = new Set(this.enabledOptionalViews);

        if (enabled) {
            enabledOptionalViews.add(view);
        } else {
            enabledOptionalViews.delete(view);
        }

        return new Preferences(
            this.languageSetting,
            this.themeSetting,
            enabledOptionalViews,
        );
    }
}

export const defaultPreferences = (): Preferences =>
    new Preferences(System, System);

/**
 * The language chosen for the app, resolving the system setting.
 */
export const resolvedLanguageFor = (
    preferences: Preferences,
    browserLanguage: BrowserLanguage,
): Language => {
    const setting = preferences.languageSetting;

    if (setting === System) {
        // Fallback when the browser is set to a language we do not have
        // translations for.
        return browserLanguage ?? Language.English;
    }

    return setting;
};

/**
 * Whether the language setting is "system" but the browser language is not
 * supported.
 */
export const languageIsNotAvailableFor = (
    preferences: Preferences,
    browserLanguage: BrowserLanguage,
): boolean =>
    preferences.languageSetting === System && browserLanguage === undefined;

export const translateFor = <P extends Phrase>(
    preferences: Preferences,
    browserLanguage: BrowserLanguage,
    phrase: P,
    options: Phrase.TranslationArguments[P],
): string =>
    translate(
        phrase,
        resolvedLanguageFor(preferences, browserLanguage),
        options,
    );

export const PreferencesStateContext =
    createContext<StoreStateHandle<Preferences>>();

export const usePreferencesState = () => useContext(PreferencesStateContext);

/**
 * The resolved language of the app.
 */
export const useLanguage = () => {
    const [preferences] = usePreferencesState();
    const [browserLanguage] = useBrowserLanguage();

    return createMemo(() =>
        resolvedLanguageFor(preferences(), browserLanguage()),
    );
};

export const useTranslate = () => {
    const [preferences] = usePreferencesState();
    const [browserLanguage] = useBrowserLanguage();

    return <P extends Phrase>(
        phrase: P,
        options: Phrase.TranslationArguments[P],
    ): string =>
        translate(
            phrase,
            resolvedLanguageFor(preferences(), browserLanguage()),
            options,
        );
};
