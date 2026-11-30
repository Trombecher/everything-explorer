const Validation = Symbol();
const ValidationDescription = Symbol();
const ValidateKnowledge = Symbol();
const ValidatingKnowledge = Symbol();
const ValidationFailed = Symbol();
const KnowledgeIsValid = Symbol();
const KnowledgeIsInvalid = Symbol();
const ValidationStatementCount = Symbol();
const ValidationProgress = Symbol();
const ValidationShowMore = Symbol();
const ValidationAddMissingStatement = Symbol();
const ValidationAddingStatement = Symbol();

const ValidationSubject = Symbol();
const ValidationProperty = Symbol();
const ValidationObject = Symbol();
const ValidationAtom = Symbol();
const ValidationConstruction = Symbol();
const ValidationConstructor = Symbol();
const ValidationComposite = Symbol();
const ValidationConstraint = Symbol();
const ValidationRequiredConstraint = Symbol();

const IssueBaseAtomNotPropertyConstructor = Symbol();
const IssuePropertyConstructorNotAPropertyConstructor = Symbol();
const IssueNonConstructedPropertyNotAPropertyConstructor = Symbol();
const IssuePropertyConstructorConstraintNotPinned = Symbol();
const IssueNonConstructedPropertyConstraintNotPinned = Symbol();
const IssueBaseConstraintNotPinned = Symbol();
const IssueInvalidStatement = Symbol();
const IssueNotAPropertyConstructor = Symbol();
const IssueInvalidConstructor = Symbol();
const IssueInvalidValue = Symbol();
const IssueInvalidCompositeProperty = Symbol();
const IssuePropertyInvalidObject = Symbol();
const IssueDoesNotBelong = Symbol();
const IssueMissingNonConstructedPropertyConstraint = Symbol();
const IssueRejectedByConstraint = Symbol();

export const validationPhrases = {
    Validation,
    ValidationDescription,
    ValidateKnowledge,
    ValidatingKnowledge,
    ValidationFailed,
    KnowledgeIsValid,
    KnowledgeIsInvalid,
    ValidationStatementCount,
    ValidationProgress,
    ValidationShowMore,
    ValidationAddMissingStatement,
    ValidationAddingStatement,
    ValidationSubject,
    ValidationProperty,
    ValidationObject,
    ValidationAtom,
    ValidationConstruction,
    ValidationConstructor,
    ValidationComposite,
    ValidationConstraint,
    ValidationRequiredConstraint,
    IssueBaseAtomNotPropertyConstructor,
    IssuePropertyConstructorNotAPropertyConstructor,
    IssueNonConstructedPropertyNotAPropertyConstructor,
    IssuePropertyConstructorConstraintNotPinned,
    IssueNonConstructedPropertyConstraintNotPinned,
    IssueBaseConstraintNotPinned,
    IssueInvalidStatement,
    IssueNotAPropertyConstructor,
    IssueInvalidConstructor,
    IssueInvalidValue,
    IssueInvalidCompositeProperty,
    IssuePropertyInvalidObject,
    IssueDoesNotBelong,
    IssueMissingNonConstructedPropertyConstraint,
    IssueRejectedByConstraint,
} as const;

export type ValidationTranslationArguments = {
    [Validation]: undefined;
    [ValidationDescription]: undefined;
    [ValidateKnowledge]: undefined;
    [ValidatingKnowledge]: undefined;
    [ValidationFailed]: undefined;
    [KnowledgeIsValid]: undefined;
    [KnowledgeIsInvalid]: undefined;
    [ValidationStatementCount]: {count: number};
    [ValidationProgress]: {validated: number; total: number};
    [ValidationShowMore]: {count: number};
    [ValidationAddMissingStatement]: undefined;
    [ValidationAddingStatement]: undefined;
    [ValidationSubject]: undefined;
    [ValidationProperty]: undefined;
    [ValidationObject]: undefined;
    [ValidationAtom]: undefined;
    [ValidationConstruction]: undefined;
    [ValidationConstructor]: undefined;
    [ValidationComposite]: undefined;
    [ValidationConstraint]: undefined;
    [ValidationRequiredConstraint]: undefined;
    [IssueBaseAtomNotPropertyConstructor]: undefined;
    [IssuePropertyConstructorNotAPropertyConstructor]: undefined;
    [IssueNonConstructedPropertyNotAPropertyConstructor]: undefined;
    [IssuePropertyConstructorConstraintNotPinned]: undefined;
    [IssueNonConstructedPropertyConstraintNotPinned]: undefined;
    [IssueBaseConstraintNotPinned]: undefined;
    [IssueInvalidStatement]: undefined;
    [IssueNotAPropertyConstructor]: undefined;
    [IssueInvalidConstructor]: undefined;
    [IssueInvalidValue]: undefined;
    [IssueInvalidCompositeProperty]: undefined;
    [IssuePropertyInvalidObject]: undefined;
    [IssueDoesNotBelong]: undefined;
    [IssueMissingNonConstructedPropertyConstraint]: undefined;
    [IssueRejectedByConstraint]: undefined;
};
