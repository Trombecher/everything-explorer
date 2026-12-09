import {Match, Switch} from "solid-js";

import {
    PageType,
    tabPageIndexOf,
    type FixedPageType,
    type Page,
} from "@/state/app";

import BlobsPage from "./fixedPages/blobs/BlobsPage";
import ConnectionsPage from "./fixedPages/connections/ConnectionsPage";
import DebugPage from "./fixedPages/debug/DebugPage";
import HomePage from "./fixedPages/HomePage";
import InstancePropertiesPage from "./fixedPages/InstancePropertiesPage";
import SettingsPage from "./fixedPages/settings/SettingsPage";
import ThingsPage from "./fixedPages/things/ThingsPage";
import ValidationPage from "./fixedPages/validation/ValidationPage";
import TabPagePane from "./tabPages/TabPagePane";

const isFixedPage = (page: Page, expected: FixedPageType): boolean =>
    "type" in page && page.type === expected;

/**
 * Renders the current page: either a fixed page or a tab page.
 *
 * The page is a single state field, so this component only dispatches on its
 * discriminant. There is no "tab page wins over fixed page" fallback to
 * evaluate.
 */
export default (props: {readonly page: Page}) => (
    <Switch>
        <Match when={tabPageIndexOf(props.page)} keyed>
            {index => <TabPagePane index={index} />}
        </Match>
        <Match when={isFixedPage(props.page, PageType.Home)}>
            <HomePage />
        </Match>
        <Match when={isFixedPage(props.page, PageType.Things)}>
            <ThingsPage />
        </Match>
        <Match when={isFixedPage(props.page, PageType.Validation)}>
            <ValidationPage />
        </Match>
        <Match when={isFixedPage(props.page, PageType.Blobs)}>
            <BlobsPage />
        </Match>
        <Match when={isFixedPage(props.page, PageType.InstanceProperties)}>
            <InstancePropertiesPage />
        </Match>
        <Match when={isFixedPage(props.page, PageType.Connections)}>
            <ConnectionsPage />
        </Match>
        <Match when={isFixedPage(props.page, PageType.AppSettings)}>
            <SettingsPage />
        </Match>
        <Match when={isFixedPage(props.page, PageType.Debug)}>
            <DebugPage />
        </Match>
    </Switch>
);
