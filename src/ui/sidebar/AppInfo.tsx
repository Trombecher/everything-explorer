import BugIcon from "@lucide/solid/icons/bug";
import CableIcon from "@lucide/solid/icons/cable";
import HouseIcon from "@lucide/solid/icons/house";
import SettingsIcon from "@lucide/solid/icons/settings";
import {Show} from "solid-js";

import * as backend from "@/backend/api";
import {useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {View} from "@/state/common";

import SideBarToggle from "./SideBarToggle";
import ViewButton from "./ViewButton";

export default (props: {compact?: boolean}) => {
    const translate = useTranslate();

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
                                {translate(Phrase.Version, undefined)}{" "}
                                {APP_VERSION}
                            </p>
                            <Show when={!backend.isApp()}>
                                <span class="rounded-full border border-notice-fg/30 bg-notice-subtle px-2 py-0.5 text-[0.625rem] font-semibold tracking-wide text-notice-fg uppercase">
                                    {translate(Phrase.Headless, undefined)}
                                </span>
                            </Show>
                        </div>
                    </div>
                    <SideBarToggle />
                </div>
            </Show>
            <ViewButton
                compact={props.compact}
                icon={<HouseIcon />}
                view={View.Home}
            />
            <ViewButton
                compact={props.compact}
                icon={<CableIcon />}
                view={View.Connections}
            />
            <ViewButton
                compact={props.compact}
                icon={<SettingsIcon />}
                view={View.AppSettings}
            />
            <ViewButton
                compact={props.compact}
                icon={<BugIcon />}
                view={View.Debug}
            />
        </div>
    );
};
