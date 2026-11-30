const Things = Symbol();
const CopyId = Symbol();
const SearchByAtomId = Symbol();
const SearchThings = Symbol();
const CloseSearch = Symbol();
const AddThing = Symbol();
const AddBaseKnowledge = Symbol();
const AddingBaseKnowledge = Symbol();
const LoadingProperties = Symbol();
const ResizePropertiesPanel = Symbol();
const PropertiesOf = Symbol();
const CloseProperties = Symbol();
const AddProperty = Symbol();
const RemoveProperty = Symbol();
const NoProperties = Symbol();
const New = Symbol();

export const thingsPhrases = {
    Things,
    CopyId,
    SearchByAtomId,
    SearchThings,
    CloseSearch,
    AddThing,
    AddBaseKnowledge,
    AddingBaseKnowledge,
    LoadingProperties,
    ResizePropertiesPanel,
    PropertiesOf,
    CloseProperties,
    AddProperty,
    RemoveProperty,
    NoProperties,
    New,
} as const;

export type ThingsTranslationArguments = {
    [Things]: undefined;
    [CopyId]: undefined;
    [SearchByAtomId]: undefined;
    [SearchThings]: undefined;
    [CloseSearch]: undefined;
    [AddThing]: undefined;
    [AddBaseKnowledge]: undefined;
    [AddingBaseKnowledge]: undefined;
    [LoadingProperties]: undefined;
    [ResizePropertiesPanel]: undefined;
    [PropertiesOf]: undefined;
    [CloseProperties]: undefined;
    [AddProperty]: undefined;
    [RemoveProperty]: undefined;
    [NoProperties]: undefined;
    [New]: undefined;
};
