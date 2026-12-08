export const System = Symbol();

/**
 * A fixed page: a page that is not a tab and has no per-connection content of
 * its own beyond what the fixed page renders.
 */
export namespace FixedPage {
    export const Home = Symbol();
    export const Things = Symbol();
    export const Validation = Symbol();
    export const Blobs = Symbol();
    export const InstanceProperties = Symbol();
    export const Connections = Symbol();
    export const AppSettings = Symbol();
    export const Debug = Symbol();
}

export type FixedPage =
    | typeof FixedPage.Home
    | typeof FixedPage.Things
    | typeof FixedPage.Validation
    | typeof FixedPage.Blobs
    | typeof FixedPage.InstanceProperties
    | typeof FixedPage.Connections
    | typeof FixedPage.AppSettings
    | typeof FixedPage.Debug;

export namespace TabPageKind {
    export const Evaluate = Symbol();
}

export type TabPageKind = typeof TabPageKind.Evaluate;
