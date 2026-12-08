import ImagesIcon from "@lucide/solid/icons/images";
import LayoutGrid from "@lucide/solid/icons/layout-grid";
import Settings2Icon from "@lucide/solid/icons/settings-2";
import ShieldCheckIcon from "@lucide/solid/icons/shield-check";
import {For, Show} from "solid-js";

import {useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {FixedPage} from "@/state/common";

import FixedPageButton from "./FixedPageButton";

export default (props: {readonly compact?: boolean}) => {
    const translate = useTranslate();

    return (
        <div class="flex shrink-0 flex-col gap-0.5">
            <Show when={!props.compact}>
                <h2 class="px-2 py-1 font-semibold">
                    {translate(Phrase.Views, undefined)}
                </h2>
            </Show>
            <For
                each={
                    [
                        [FixedPage.Things, <LayoutGrid />],
                        [FixedPage.Validation, <ShieldCheckIcon />],
                        [FixedPage.Blobs, <ImagesIcon />],
                        [FixedPage.InstanceProperties, <Settings2Icon />],
                    ] as const
                }
            >
                {([page, icon]) => (
                    <FixedPageButton
                        compact={props.compact}
                        icon={icon}
                        page={page}
                    />
                )}
            </For>
        </div>
    );
};
