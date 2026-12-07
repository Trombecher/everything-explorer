import {Show} from "solid-js";

import * as backend from "@/backend/api";
import {useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";

import SideBarToggle from "./SideBarToggle";

export default (props: {compact?: boolean}) => {
    const translate = useTranslate();

    return (
        <div class="shrink-0 rounded-4xl border border-line-subtle bg-surface-panel p-2">
            <Show
                when={!props.compact}
                fallback={
                    <div class="flex justify-center">
                        <SideBarToggle />
                    </div>
                }
            >
                <div class="flex items-start justify-between gap-2">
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
        </div>
    );
};
