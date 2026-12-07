export const System = Symbol();

export namespace View {
    export const Home = Symbol();
    export const Things = Symbol();
    export const Validation = Symbol();
    export const Blobs = Symbol();
    export const InstanceProperties = Symbol();
    export const Connections = Symbol();
    export const AppSettings = Symbol();
    export const Debug = Symbol();
}

export type View =
    | typeof View.Home
    | typeof View.Things
    | typeof View.Validation
    | typeof View.Blobs
    | typeof View.InstanceProperties
    | typeof View.Connections
    | typeof View.AppSettings
    | typeof View.Debug;

export namespace DocumentKind {
    export const Evaluate = Symbol();
}

export type DocumentKind = typeof DocumentKind.Evaluate;
