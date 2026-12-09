export const System = Symbol();

export namespace TabPageKind {
    export const Evaluate = Symbol();
}

export type TabPageKind = typeof TabPageKind.Evaluate;
