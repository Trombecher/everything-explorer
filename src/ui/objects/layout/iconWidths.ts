export const blockIconWidthInPixels = {
    atom: 24,
    atomsWithConstructor: 56,
    atomsWithProperty: 56,
    compositeFromSet: 72,
    construction: 24,
    countBar: 2,
    dot: 24,
    elementOf: 24,
    colon: 12,
    prefix: 24,
    equals: 24,
    filter: 48,
    fold: 24,
    squarePlay: 24,
    map: 48,
    plus: 24,
    queryConstructionValues: 72,
    queryConstructions: 48,
    constructionConstructor: 24,
    constructionValue: 24,
    quote: 24,
    union: 24,
    intersection: 24,
    difference: 24,
    unwrap: 80,
    propertiesOf: 32,
    hasASetItem: 24,
    hasProperty: 36,
    isAtom: 48,
    isConstruction: 48,
    isComposite: 48,
    isInteger: 48,
    isCharacter: 48,
    isText: 48,
    isByte: 48,
    isBytes: 72,
    isNode: 48,
    isCanonicalList: 48,
    listLength: 48,
    vee: 24,
    wedge: 24,
    x: 24,
    xor: 24,
    brace: 12,
    angleBracket: 12,
    blackboardZ: 24,
    mapsTo: 32,
    call: 40,
    not: 24,
    check: 24,
    lessThan: 24,
    functionSelf: 24,
    hammer: 24,
} as const satisfies Record<string, number>;

/**
 * Horizontal margin on each side of a count bar, corresponding to Tailwind's
 * `mx-0.5`.
 */
export const countBarMarginXInPixels = 2;

/**
 * Width of the editable function parameter name field, excluding the function
 * block's own padding and gaps.
 */
export const functionParameterNameFieldWidthInPixels = 80;
