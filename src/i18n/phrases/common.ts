const AppSettings = Symbol();
const ToggleSidebar = Symbol();
const Close = Symbol();
const Compact = Symbol();
const AddBaseKnowledge = Symbol();
const AddingBaseKnowledge = Symbol();
const AddBaseKnowledgeWithNames = Symbol();
const AddingBaseKnowledgeWithNames = Symbol();
const ClearKnowledge = Symbol();
const ClearingKnowledge = Symbol();
const Greeting = Symbol();
const Instance = Symbol();
const Overview = Symbol();
const DangerZone = Symbol();
const InstanceProperties = Symbol();
const Add = Symbol();
const Cancel = Symbol();
const Version = Symbol();
const Headless = Symbol();
const Home = Symbol();
const WelcomeBack = Symbol();
const Debug = Symbol();
const Loading = Symbol();
const Reload = Symbol();
const Retry = Symbol();
const UnexpectedError = Symbol();
const UnexpectedErrorDescription = Symbol();
const UserNameLoadFailed = Symbol();
const KnowledgeOperationFailed = Symbol();
const ConfirmActionTitle = Symbol();
const Confirm = Symbol();
const ConfirmAddBaseKnowledge = Symbol();
const ConfirmAddBaseKnowledgeWithNames = Symbol();
const ConfirmClearKnowledge = Symbol();
const Views = Symbol();
const SidePanel = Symbol();

export const commonPhrases = {
    AppSettings,
    ToggleSidebar,
    Close,
    Compact,
    AddBaseKnowledge,
    AddingBaseKnowledge,
    AddBaseKnowledgeWithNames,
    AddingBaseKnowledgeWithNames,
    ClearKnowledge,
    ClearingKnowledge,
    Greeting,
    Instance,
    Overview,
    DangerZone,
    InstanceProperties,
    Add,
    Cancel,
    Version,
    Headless,
    Home,
    WelcomeBack,
    Debug,
    Loading,
    Reload,
    Retry,
    UnexpectedError,
    UnexpectedErrorDescription,
    UserNameLoadFailed,
    KnowledgeOperationFailed,
    ConfirmActionTitle,
    Confirm,
    ConfirmAddBaseKnowledge,
    ConfirmAddBaseKnowledgeWithNames,
    ConfirmClearKnowledge,
    Views,
    SidePanel,
} as const;

export type CommonTranslationArguments = {
    [AppSettings]: undefined;
    [ToggleSidebar]: undefined;
    [Close]: undefined;
    [Compact]: undefined;
    [AddBaseKnowledge]: undefined;
    [AddingBaseKnowledge]: undefined;
    [AddBaseKnowledgeWithNames]: undefined;
    [AddingBaseKnowledgeWithNames]: undefined;
    [ClearKnowledge]: undefined;
    [ClearingKnowledge]: undefined;
    [Greeting]: {forName: string};
    [Instance]: undefined;
    [Overview]: undefined;
    [DangerZone]: undefined;
    [InstanceProperties]: undefined;
    [Add]: undefined;
    [Cancel]: undefined;
    [Version]: undefined;
    [Headless]: undefined;
    [Home]: undefined;
    [WelcomeBack]: undefined;
    [Debug]: undefined;
    [Loading]: undefined;
    [Reload]: undefined;
    [Retry]: undefined;
    [UnexpectedError]: undefined;
    [UnexpectedErrorDescription]: undefined;
    [UserNameLoadFailed]: undefined;
    [KnowledgeOperationFailed]: undefined;
    [ConfirmActionTitle]: undefined;
    [Confirm]: undefined;
    [ConfirmAddBaseKnowledge]: undefined;
    [ConfirmAddBaseKnowledgeWithNames]: undefined;
    [ConfirmClearKnowledge]: undefined;
    [Views]: undefined;
    [SidePanel]: undefined;
};
