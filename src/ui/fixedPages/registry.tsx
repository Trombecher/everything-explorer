import BugIcon from "@lucide/solid/icons/bug";
import CableIcon from "@lucide/solid/icons/cable";
import CalendarDaysIcon from "@lucide/solid/icons/calendar-days";
import HouseIcon from "@lucide/solid/icons/house";
import ImagesIcon from "@lucide/solid/icons/images";
import LayoutGridIcon from "@lucide/solid/icons/layout-grid";
import SettingsIcon from "@lucide/solid/icons/settings";
import Settings2Icon from "@lucide/solid/icons/settings-2";
import ShieldCheckIcon from "@lucide/solid/icons/shield-check";
import {type Component, lazy} from "solid-js";

import {Phrase} from "@/i18n/phrases";
import {PageType, type FixedPageType} from "@/state/app";

import BlobsPage from "./blobs/BlobsPage";
import ConnectionsPage from "./connections/ConnectionsPage";
import DebugPage from "./debug/DebugPage";
import HomePage from "./HomePage";
import InstancePropertiesPage from "./InstancePropertiesPage";
import SettingsPage from "./settings/SettingsPage";
import ThingsPage from "./things/ThingsPage";
import ValidationPage from "./validation/ValidationPage";

type FixedPageIcon = Component<{readonly class?: string}>;

/**
 * Metadata for one fixed page: its label, sidebar icon, component and optional
 * settings description.
 *
 * The calendar is the only lazy entry, so its domain code is not part of the
 * initial bundle.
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

const CalendarView = lazy(loadCalendarView);

export const fixedPageRegistry: Record<FixedPageType, FixedPageRegistryEntry> =
    {
        [PageType.Home]: {
            phrase: Phrase.Home,
            icon: HouseIcon,
            component: HomePage,
        },
        [PageType.Things]: {
            phrase: Phrase.Things,
            icon: LayoutGridIcon,
            component: ThingsPage,
        },
        [PageType.Validation]: {
            phrase: Phrase.Validation,
            icon: ShieldCheckIcon,
            component: ValidationPage,
        },
        [PageType.Blobs]: {
            phrase: Phrase.Blobs,
            icon: ImagesIcon,
            component: BlobsPage,
        },
        [PageType.InstanceProperties]: {
            phrase: Phrase.InstanceProperties,
            icon: Settings2Icon,
            component: InstancePropertiesPage,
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
