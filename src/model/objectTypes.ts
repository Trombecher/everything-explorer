/**
 * The discriminated object types of the Everything object model.
 *
 * This lives in its own module so value modules such as the rational model can
 * use the symbols without importing the `@/model` barrel (which would create a
 * runtime cycle through the generated atoms).
 */
export namespace ObjectType {
    export const Atom = Symbol("ObjectType.Atom");
    export const Composite = Symbol("ObjectType.Composite");
    export const Set = Symbol("ObjectType.Set");
    export const Construction = Symbol("ObjectType.Construction");
    export const Text = Symbol("ObjectType.Text");
    export const Integer = Symbol("ObjectType.Integer");
    export const Fraction = Symbol("ObjectType.Fraction");
    export const Character = Symbol("ObjectType.Character");
    export const Byte = Symbol("ObjectType.Byte");
}

export type ObjectType =
    | typeof ObjectType.Atom
    | typeof ObjectType.Composite
    | typeof ObjectType.Set
    | typeof ObjectType.Construction
    | typeof ObjectType.Text
    | typeof ObjectType.Integer
    | typeof ObjectType.Fraction
    | typeof ObjectType.Character
    | typeof ObjectType.Byte;
