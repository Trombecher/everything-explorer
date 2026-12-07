const Tabs = Symbol();
const NewEvaluationTab = Symbol();
const CloseTab = Symbol();
const OpenTabs = Symbol();
const NoOpenTabs = Symbol();

export const documentPhrases = {
    Tabs,
    NewEvaluationTab,
    CloseTab,
    OpenTabs,
    NoOpenTabs,
} as const;

export type DocumentTranslationArguments = {
    [Tabs]: undefined;
    [NewEvaluationTab]: undefined;
    [CloseTab]: {title: string};
    [OpenTabs]: undefined;
    [NoOpenTabs]: undefined;
};
