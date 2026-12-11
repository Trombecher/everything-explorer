const German = Symbol();
const English = Symbol();
const System = Symbol();
const Language = Symbol();
const Light = Symbol();
const Dark = Symbol();
const Theme = Symbol();
const UnknownFallbackToEnglish = Symbol();
const Detected = Symbol();
const AppSettingsFile = Symbol();
const OpenSettingsFile = Symbol();
const OpenSettingsFileFailed = Symbol();
const SettingsFilePathLoadFailed = Symbol();
const AppSettingsFileNotForManualEditing = Symbol();
const OptionalViewsDescription = Symbol();

export const settingsPhrases = {
    German,
    English,
    System,
    Language,
    Light,
    Dark,
    Theme,
    UnknownFallbackToEnglish,
    Detected,
    AppSettingsFile,
    OpenSettingsFile,
    OpenSettingsFileFailed,
    SettingsFilePathLoadFailed,
    AppSettingsFileNotForManualEditing,
    OptionalViewsDescription,
} as const;

export type SettingsTranslationArguments = {
    [German]: undefined;
    [English]: undefined;
    [System]: undefined;
    [Language]: undefined;
    [Light]: undefined;
    [Dark]: undefined;
    [Theme]: undefined;
    [UnknownFallbackToEnglish]: undefined;
    [Detected]: undefined;
    [AppSettingsFile]: undefined;
    [OpenSettingsFile]: undefined;
    [OpenSettingsFileFailed]: undefined;
    [SettingsFilePathLoadFailed]: undefined;
    [AppSettingsFileNotForManualEditing]: undefined;
    [OptionalViewsDescription]: undefined;
};
