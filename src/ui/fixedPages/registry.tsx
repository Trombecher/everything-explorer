import BookOpenIcon from "@lucide/solid/icons/book-open";
import BugIcon from "@lucide/solid/icons/bug";
import CableIcon from "@lucide/solid/icons/cable";
import CalendarDaysIcon from "@lucide/solid/icons/calendar-days";
import DatabaseIcon from "@lucide/solid/icons/database";
import HouseIcon from "@lucide/solid/icons/house";
import ImagesIcon from "@lucide/solid/icons/images";
import LayoutGridIcon from "@lucide/solid/icons/layout-grid";
import SettingsIcon from "@lucide/solid/icons/settings";
import {type Component, lazy} from "solid-js";

import {Phrase} from "@/i18n/phrases";
import {PageType, type FixedPageType} from "@/state/app";

import BlobsPage from "./blobs/BlobsPage";
import ConnectionsPage from "./connections/ConnectionsPage";
import DebugPage from "./debug/DebugPage";
import HomePage from "./HomePage";
import InstancePage from "./InstancePage";
import SettingsPage from "./settings/SettingsPage";
import ThingsPage from "./things/ThingsPage";

type FixedPageIcon = Component<{readonly class?: string}>;

/**
 * Metadata for one fixed page: its label, sidebar icon, component and optional
 * settings description.
 *
 * The calendar and documentation pages are lazy entries, so their domain code
 * (including the bundled documentation) is not part of the initial bundle.
 */
export type FixedPageRegistryEntry = {
    readonly phrase: Phrase;
    readonly icon: FixedPageIcon;
    readonly component: Component;
    readonly optionalDescription?: Phrase;
    /**
     * Starts loading a lazy component, if it has one.
     */
    readonly preload?: () => Promise<unknown>;
};

const loadCalendarView = () => import("./calendar/CalendarView");
const loadDocsPage = () => import("./docs/DocsPage");

const CalendarView = lazy(loadCalendarView);
const DocsPage = lazy(loadDocsPage);

export const fixedPageRegistry: Record<FixedPageType, FixedPageRegistryEntry> =
    {
        [PageType.Home]: {
            phrase: Phrase.Home,
            icon: HouseIcon,
            component: HomePage,
        },
        [PageType.Documentation]: {
            phrase: Phrase.Documentation,
            icon: BookOpenIcon,
            component: DocsPage,
            preload: loadDocsPage,
        },
        [PageType.Things]: {
            phrase: Phrase.Things,
            icon: LayoutGridIcon,
            component: ThingsPage,
        },
        [PageType.Blobs]: {
            phrase: Phrase.Blobs,
            icon: ImagesIcon,
            component: BlobsPage,
        },
        [PageType.Instance]: {
            phrase: Phrase.Instance,
            icon: DatabaseIcon,
            component: InstancePage,
        },
        [PageType.Calendar]: {
            phrase: Phrase.Calendar,
            icon: CalendarDaysIcon,
            component: CalendarView,
            optionalDescription: Phrase.CalendarDescription,
            preload: loadCalendarView,
        },
        [PageType.Connections]: {
            phrase: Phrase.Connections,
            icon: CableIcon,
            component: ConnectionsPage,
        },
        [PageType.AppSettings]: {
            phrase: Phrase.AppSettings,
            icon: SettingsIcon,
            component: SettingsPage,
        },
        [PageType.Debug]: {
            phrase: Phrase.Debug,
            icon: BugIcon,
            component: DebugPage,
        },
    };
