import BugIcon from "@lucide/solid/icons/bug";
import HouseIcon from "@lucide/solid/icons/house";
import SettingsIcon from "@lucide/solid/icons/settings";
import {Show} from "solid-js";

import * as backend from "@/backend/api";
import {usePreferences} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {Tab} from "@/state/common";

import SideBarToggle from "./SideBarToggle";
import TabButton from "./TabButton";

export default (props: {compact?: boolean}) => {
    const preferences = usePreferences();

    return (
        <div class="rounded-4xl border border-line-subtle bg-surface-panel p-2">
            <Show
                when={!props.compact}
                fallback={
                    <div class="flex justify-center">
                        <SideBarToggle />
                    </div>
                }
            >
                <div class="mb-3 flex items-start justify-between gap-2">
                    <div class="pt-2 pl-2">
                        <h1 class="text-lg font-bold text-fg-strong">
                            Everything
                            <br />
                            Explorer
                        </h1>
                        <div class="flex flex-wrap items-center gap-2">
                            <p class="text-sm">
                                {preferences.translate(
                                    Phrase.Version,
                                    undefined,
                                )}{" "}
                                {APP_VERSION}
                            </p>
                            <Show when={!backend.isApp()}>
                                <span class="rounded-full border border-notice-fg/30 bg-notice-subtle px-2 py-0.5 text-[0.625rem] font-semibold tracking-wide text-notice-fg uppercase">
                                    {preferences.translate(
                                        Phrase.Headless,
                                        undefined,
                                    )}
                                </span>
                            </Show>
                        </div>
                    </div>
                    <SideBarToggle />
                </div>
            </Show>
            <TabButton
                compact={props.compact}
                icon={<HouseIcon />}
                tab={Tab.Home}
            />
            <TabButton
                compact={props.compact}
                icon={<SettingsIcon />}
                tab={Tab.AppSettings}
            />
            <TabButton
                compact={props.compact}
                icon={<BugIcon />}
                tab={Tab.Debug}
            />
        </div>
    );
};
