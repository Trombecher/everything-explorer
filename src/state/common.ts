export const System = Symbol();

export namespace Tab {
    export const Things = Symbol();
    export const Evaluate = Symbol();
    export const Validation = Symbol();
    export const Blobs = Symbol();
    export const InstanceProperties = Symbol();
    export const Connections = Symbol();
    export const AppSettings = Symbol();
    export const Home = Symbol();
    export const Debug = Symbol();
}

export type Tab =
    | typeof Tab.Things
    | typeof Tab.Evaluate
    | typeof Tab.Validation
    | typeof Tab.Blobs
    | typeof Tab.InstanceProperties
    | typeof Tab.Connections
    | typeof Tab.AppSettings
    | typeof Tab.Home
    | typeof Tab.Debug;
