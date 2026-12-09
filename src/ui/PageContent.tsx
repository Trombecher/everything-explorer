import {Match, Switch} from "solid-js";

import {PageType, tabPageIdOf, type Page} from "@/state/app";
import {variant} from "@/util";

import BlobsPage from "./fixedPages/blobs/BlobsPage";
import ConnectionsPage from "./fixedPages/connections/ConnectionsPage";
import DebugPage from "./fixedPages/debug/DebugPage";
import HomePage from "./fixedPages/HomePage";
import InstancePropertiesPage from "./fixedPages/InstancePropertiesPage";
import SettingsPage from "./fixedPages/settings/SettingsPage";
import ThingsPage from "./fixedPages/things/ThingsPage";
import ValidationPage from "./fixedPages/validation/ValidationPage";
import TabPagePane from "./tabPages/TabPagePane";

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
        <Match when={variant(props.page, PageType.Home)}>
            <HomePage />
        </Match>
        <Match when={variant(props.page, PageType.Things)}>
            <ThingsPage />
        </Match>
        <Match when={variant(props.page, PageType.Validation)}>
            <ValidationPage />
        </Match>
        <Match when={variant(props.page, PageType.Blobs)}>
            <BlobsPage />
        </Match>
        <Match when={variant(props.page, PageType.InstanceProperties)}>
            <InstancePropertiesPage />
        </Match>
        <Match when={variant(props.page, PageType.Connections)}>
            <ConnectionsPage />
        </Match>
        <Match when={variant(props.page, PageType.AppSettings)}>
            <SettingsPage />
        </Match>
        <Match when={variant(props.page, PageType.Debug)}>
            <DebugPage />
        </Match>
    </Switch>
);
