import {describe, expect, it} from "vitest";

import {Language} from "@/i18n";
import {Phrase} from "@/i18n/phrases";
import {System} from "@/state/common";
import {Theme} from "@/state/theme";

import {PageType} from "./pageCatalog";
import {
    languageIsNotAvailableFor,
    Preferences,
    resolvedLanguageFor,
    translateFor,
} from "./preferencesState";

describe("resolvedLanguageFor", () => {
    it("prefers an explicit language setting", () => {
        expect(
            resolvedLanguageFor(
                new Preferences(Language.German, System),
                Language.English,
            ),
        ).toBe(Language.German);
        expect(
            resolvedLanguageFor(
                new Preferences(Language.English, System),
                undefined,
            ),
        ).toBe(Language.English);
    });

    it("uses the supported browser language for the system setting", () => {
        expect(
            resolvedLanguageFor(
                new Preferences(System, System),
                Language.German,
            ),
        ).toBe(Language.German);
    });

    it("falls back to English for an unsupported browser language", () => {
        expect(
            resolvedLanguageFor(new Preferences(System, System), undefined),
        ).toBe(Language.English);
    });
});

describe("languageIsNotAvailableFor", () => {
    it("is true only for system plus an unsupported browser language", () => {
        expect(
            languageIsNotAvailableFor(
                new Preferences(System, System),
                undefined,
            ),
        ).toBe(true);
        expect(
            languageIsNotAvailableFor(
                new Preferences(System, System),
                Language.German,
            ),
        ).toBe(false);
        expect(
            languageIsNotAvailableFor(
                new Preferences(Language.English, System),
                undefined,
            ),
        ).toBe(false);
    });
});

describe("Preferences transitions", () => {
    const preferences = new Preferences(Language.English, Theme.Light);

    it("changes the language and preserves the theme", () => {
        const changed = preferences.withLanguageSetting(Language.German);

        expect(changed).toEqual(new Preferences(Language.German, Theme.Light));
    });

    it("changes the theme and preserves the language", () => {
        const changed = preferences.withThemeSetting(Theme.Dark);

        expect(changed).toEqual(new Preferences(Language.English, Theme.Dark));
    });

    it("returns the same instance for unchanged values", () => {
        expect(preferences.withLanguageSetting(Language.English)).toBe(
            preferences,
        );
        expect(preferences.withThemeSetting(Theme.Light)).toBe(preferences);
    });
});

describe("Preferences optional views", () => {
    const preferences = new Preferences(Language.English, Theme.Light);

    it("hides optional views by default and always enables core views", () => {
        expect(preferences.isOptionalViewEnabled(PageType.Calendar)).toBe(
            false,
        );
        expect(preferences.isOptionalViewEnabled(PageType.Things)).toBe(true);
    });

    it("enables and disables an optional view", () => {
        const enabled = preferences.withOptionalViewEnabled(
            PageType.Calendar,
            true,
        );
        expect(enabled.isOptionalViewEnabled(PageType.Calendar)).toBe(true);
        expect(enabled.withOptionalViewEnabled(PageType.Calendar, true)).toBe(
            enabled,
        );

        const disabled = enabled.withOptionalViewEnabled(
            PageType.Calendar,
            false,
        );
        expect(disabled.isOptionalViewEnabled(PageType.Calendar)).toBe(false);
    });

    it("preserves the enabled set when language or theme changes", () => {
        const enabled = preferences.withOptionalViewEnabled(
            PageType.Calendar,
            true,
        );

        expect(
            enabled
                .withLanguageSetting(Language.German)
                .isOptionalViewEnabled(PageType.Calendar),
        ).toBe(true);
        expect(
            enabled
                .withThemeSetting(Theme.Dark)
                .isOptionalViewEnabled(PageType.Calendar),
        ).toBe(true);
    });

    it("ignores core pages", () => {
        expect(preferences.withOptionalViewEnabled(PageType.Things, true)).toBe(
            preferences,
        );
    });
});

describe("translateFor", () => {
    it("translates through the resolved English language", () => {
        expect(
            translateFor(
                new Preferences(Language.English, System),
                undefined,
                Phrase.FunctionDepth,
                {depth: "3"},
            ),
        ).toBe("function 3");
    });

    it("translates through the resolved German language", () => {
        expect(
            translateFor(
                new Preferences(Language.German, System),
                undefined,
                Phrase.ValidationProgress,
                {validated: 2, total: 5},
            ),
        ).toBe("Validierte Aussagen: 2 von 5");
    });

    it("uses the browser language for the system setting", () => {
        expect(
            translateFor(
                new Preferences(System, System),
                Language.German,
                Phrase.FunctionDepth,
                {depth: "7"},
            ),
        ).toBe("Funktion 7");
    });
});
