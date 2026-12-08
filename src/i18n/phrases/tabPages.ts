const Tabs = Symbol();
const NewEvaluationTab = Symbol();
const CloseTab = Symbol();
const CloseOtherTabs = Symbol();
const CloseAllTabs = Symbol();
const OpenTabs = Symbol();
const NoOpenTabs = Symbol();

export const tabPagePhrases = {
    Tabs,
    NewEvaluationTab,
    CloseTab,
    CloseOtherTabs,
    CloseAllTabs,
    OpenTabs,
    NoOpenTabs,
} as const;

export type TabPageTranslationArguments = {
    [Tabs]: undefined;
    [NewEvaluationTab]: undefined;
    [CloseTab]: {title: string};
    [CloseOtherTabs]: undefined;
    [CloseAllTabs]: undefined;
    [OpenTabs]: undefined;
    [NoOpenTabs]: undefined;
};
