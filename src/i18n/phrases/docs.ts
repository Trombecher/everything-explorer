const Documentation = Symbol();
const DocumentationIntroduction = Symbol();
const DocumentationGuide = Symbol();
const DocumentationSpecifications = Symbol();
const DocumentationAgent = Symbol();
const DocumentationDesign = Symbol();
const DocumentationOther = Symbol();
const DocumentationOpenLinkFailed = Symbol();
const DocumentationEmpty = Symbol();

export const docsPhrases = {
    Documentation,
    DocumentationIntroduction,
    DocumentationGuide,
    DocumentationSpecifications,
    DocumentationAgent,
    DocumentationDesign,
    DocumentationOther,
    DocumentationOpenLinkFailed,
    DocumentationEmpty,
} as const;

export type DocsTranslationArguments = {
    [Documentation]: undefined;
    [DocumentationIntroduction]: undefined;
    [DocumentationGuide]: undefined;
    [DocumentationSpecifications]: undefined;
    [DocumentationAgent]: undefined;
    [DocumentationDesign]: undefined;
    [DocumentationOther]: undefined;
    [DocumentationOpenLinkFailed]: undefined;
    [DocumentationEmpty]: undefined;
};
