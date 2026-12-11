/**
 * The fixed pages of the app and their navigation metadata.
 *
 * Adding a page touches this catalog, the page registry in the UI, and the
 * `FixedPage` union in `workspaceState.ts`. The catalog is the single source of
 * truth for sidebar order, connection scope and optional-view persistence.
 */
export namespace PageType {
    export const Home = Symbol("PageType.Home");
    export const Things = Symbol("PageType.Things");
    export const Validation = Symbol("PageType.Validation");
    export const Blobs = Symbol("PageType.Blobs");
    export const InstanceProperties = Symbol("PageType.InstanceProperties");
    export const Calendar = Symbol("PageType.Calendar");
    export const Connections = Symbol("PageType.Connections");
    export const AppSettings = Symbol("PageType.AppSettings");
    export const Debug = Symbol("PageType.Debug");
    export const Tab = Symbol("PageType.Tab");
}

export type PageType =
    | typeof PageType.Home
    | typeof PageType.Things
    | typeof PageType.Validation
    | typeof PageType.Blobs
    | typeof PageType.InstanceProperties
    | typeof PageType.Calendar
    | typeof PageType.Connections
    | typeof PageType.AppSettings
    | typeof PageType.Debug
    | typeof PageType.Tab;

export type FixedPageType = Exclude<PageType, typeof PageType.Tab>;

export type FixedPageDescriptor = {
    readonly page: FixedPageType;
    /**
     * Stable id used in persisted settings.
     */
    readonly id: string;
    readonly requiresConnection: boolean;
    /**
     * Optional pages are hidden until enabled in the app settings.
     */
    readonly optional: boolean;
};

export const fixedPageOrder: readonly FixedPageType[] = [
    PageType.Home,
    PageType.Things,
    PageType.Validation,
    PageType.Blobs,
    PageType.InstanceProperties,
    PageType.Calendar,
    PageType.Connections,
    PageType.AppSettings,
    PageType.Debug,
];

export const fixedPageDescriptors = {
    [PageType.Home]: {
        page: PageType.Home,
        id: "home",
        requiresConnection: false,
        optional: false,
    },
    [PageType.Things]: {
        page: PageType.Things,
        id: "things",
        requiresConnection: true,
        optional: false,
    },
    [PageType.Validation]: {
        page: PageType.Validation,
        id: "validation",
        requiresConnection: true,
        optional: false,
    },
    [PageType.Blobs]: {
        page: PageType.Blobs,
        id: "blobs",
        requiresConnection: true,
        optional: false,
    },
    [PageType.InstanceProperties]: {
        page: PageType.InstanceProperties,
        id: "instance-properties",
        requiresConnection: true,
        optional: false,
    },
    [PageType.Calendar]: {
        page: PageType.Calendar,
        id: "calendar",
        requiresConnection: true,
        optional: true,
    },
    [PageType.Connections]: {
        page: PageType.Connections,
        id: "connections",
        requiresConnection: false,
        optional: false,
    },
    [PageType.AppSettings]: {
        page: PageType.AppSettings,
        id: "app-settings",
        requiresConnection: false,
        optional: false,
    },
    [PageType.Debug]: {
        page: PageType.Debug,
        id: "debug",
        requiresConnection: false,
        optional: false,
    },
} as const satisfies Record<FixedPageType, FixedPageDescriptor>;

export const fixedPageDescriptor = (page: FixedPageType): FixedPageDescriptor =>
    fixedPageDescriptors[page];

/**
 * Whether a fixed page shows content of the active knowledge base.
 *
 * Those pages cannot be shown while disconnected; selecting one is an invalid
 * transition until a connection is active.
 */
export const fixedPageRequiresConnection = (page: FixedPageType): boolean =>
    fixedPageDescriptor(page).requiresConnection;

export const fixedPageIsOptional = (page: FixedPageType): boolean =>
    fixedPageDescriptor(page).optional;

/**
 * The stored id of an optional page, or `undefined` for a core page.
 *
 * Only optional pages need a stable id because only their enable state is
 * persisted.
 */
export const optionalFixedPageStoredId = (
    page: FixedPageType,
): string | undefined =>
    fixedPageDescriptor(page).optional
        ? fixedPageDescriptor(page).id
        : undefined;

/**
 * Resolves a stored id to a known optional page.
 *
 * Unknown ids and ids of core pages are ignored, so restoring old or foreign
 * settings never enables something that is not an optional page.
 */
export const optionalFixedPageFromStoredId = (
    id: string,
): FixedPageType | undefined => {
    for (const page of fixedPageOrder) {
        const descriptor = fixedPageDescriptors[page];

        if (descriptor.optional && descriptor.id === id) return page;
    }

    return undefined;
};

/**
 * The optional fixed pages in sidebar order.
 */
export const optionalFixedPages: readonly FixedPageType[] =
    fixedPageOrder.filter(fixedPageIsOptional);
