const Things = Symbol();
const CopyId = Symbol();
const SearchByAtomId = Symbol();
const SearchThings = Symbol();
const CloseSearch = Symbol();
const AddThing = Symbol();
const RefreshThings = Symbol();
const LoadingProperties = Symbol();
const ResizePropertiesPanel = Symbol();
const PropertiesOf = Symbol();
const CloseProperties = Symbol();
const AddProperty = Symbol();
const RemoveProperty = Symbol();
const NoProperties = Symbol();
const New = Symbol();
const AtomsLoadFailed = Symbol();
const PropertiesLoadFailed = Symbol();
const PropertiesSyncFailed = Symbol();

export const thingsPhrases = {
    Things,
    CopyId,
    SearchByAtomId,
    SearchThings,
    CloseSearch,
    AddThing,
    RefreshThings,
    LoadingProperties,
    ResizePropertiesPanel,
    PropertiesOf,
    CloseProperties,
    AddProperty,
    RemoveProperty,
    NoProperties,
    New,
    AtomsLoadFailed,
    PropertiesLoadFailed,
    PropertiesSyncFailed,
} as const;

export type ThingsTranslationArguments = {
    [Things]: undefined;
    [CopyId]: undefined;
    [SearchByAtomId]: undefined;
    [SearchThings]: undefined;
    [CloseSearch]: undefined;
    [AddThing]: undefined;
    [RefreshThings]: undefined;
    [LoadingProperties]: undefined;
    [ResizePropertiesPanel]: undefined;
    [PropertiesOf]: undefined;
    [CloseProperties]: undefined;
    [AddProperty]: undefined;
    [RemoveProperty]: undefined;
    [NoProperties]: undefined;
    [New]: undefined;
    [AtomsLoadFailed]: undefined;
    [PropertiesLoadFailed]: undefined;
    [PropertiesSyncFailed]: undefined;
};
