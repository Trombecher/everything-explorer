import {Match, Switch} from "solid-js";

import {PageKind, tabPageIdOf, type Page} from "@/state/app";
import {FixedPage} from "@/state/common";

import BlobsPage from "./fixedPages/blobs/BlobsPage";
import ConnectionsPage from "./fixedPages/connections/ConnectionsPage";
import DebugPage from "./fixedPages/debug/DebugPage";
import HomePage from "./fixedPages/HomePage";
import InstancePropertiesPage from "./fixedPages/InstancePropertiesPage";
import SettingsPage from "./fixedPages/settings/SettingsPage";
import ThingsPage from "./fixedPages/things/ThingsPage";
import ValidationPage from "./fixedPages/validation/ValidationPage";
import TabPagePane from "./tabPages/TabPagePane";

const isFixedPage = (page: Page, expected: FixedPage): boolean =>
    page.kind === PageKind.Fixed && page.page === expected;

/**
 * Renders the current page: either a fixed page or a tab page.
 *
 * The page is a single state field, so this component only dispatches on its
 * discriminant. There is no "tab page wins over fixed page" fallback to
 * evaluate.
 */
export default (props: {readonly page: Page}) => (
    <Switch>
        <Match when={tabPageIdOf(props.page)} keyed>
            {id => <TabPagePane id={id} />}
        </Match>
        <Match when={isFixedPage(props.page, FixedPage.Home)}>
            <HomePage />
        </Match>
        <Match when={isFixedPage(props.page, FixedPage.Things)}>
            <ThingsPage />
        </Match>
        <Match when={isFixedPage(props.page, FixedPage.Validation)}>
            <ValidationPage />
        </Match>
        <Match when={isFixedPage(props.page, FixedPage.Blobs)}>
            <BlobsPage />
        </Match>
        <Match when={isFixedPage(props.page, FixedPage.InstanceProperties)}>
            <InstancePropertiesPage />
        </Match>
        <Match when={isFixedPage(props.page, FixedPage.Connections)}>
            <ConnectionsPage />
        </Match>
        <Match when={isFixedPage(props.page, FixedPage.AppSettings)}>
            <SettingsPage />
        </Match>
        <Match when={isFixedPage(props.page, FixedPage.Debug)}>
            <DebugPage />
        </Match>
    </Switch>
);
