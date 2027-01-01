const Tabs = Symbol();
const NewTab = Symbol();
const NewEvaluationTab = Symbol();
const CloseTab = Symbol();
const CloseOtherTabs = Symbol();
const CloseAllTabs = Symbol();
const OpenTabs = Symbol();
const NoOpenTabs = Symbol();

export const tabPagePhrases = {
    Tabs,
    NewTab,
    NewEvaluationTab,
    CloseTab,
    CloseOtherTabs,
    CloseAllTabs,
    OpenTabs,
    NoOpenTabs,
} as const;

export type TabPageTranslationArguments = {
    [Tabs]: undefined;
    [NewTab]: undefined;
    [NewEvaluationTab]: undefined;
    [CloseTab]: {title: string};
    [CloseOtherTabs]: undefined;
    [CloseAllTabs]: undefined;
    [OpenTabs]: undefined;
    [NoOpenTabs]: undefined;
};
