const Tabs = Symbol();
const NewEvaluationTab = Symbol();
const CloseTab = Symbol();
const CloseOtherTabs = Symbol();
const CloseAllTabs = Symbol();
const OpenTabs = Symbol();
const NoOpenTabs = Symbol();

export const documentPhrases = {
    Tabs,
    NewEvaluationTab,
    CloseTab,
    CloseOtherTabs,
    CloseAllTabs,
    OpenTabs,
    NoOpenTabs,
} as const;

export type DocumentTranslationArguments = {
    [Tabs]: undefined;
    [NewEvaluationTab]: undefined;
    [CloseTab]: {title: string};
    [CloseOtherTabs]: undefined;
    [CloseAllTabs]: undefined;
    [OpenTabs]: undefined;
    [NoOpenTabs]: undefined;
};
