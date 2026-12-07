import ImagesIcon from "@lucide/solid/icons/images";
import LayoutGrid from "@lucide/solid/icons/layout-grid";
import Settings2Icon from "@lucide/solid/icons/settings-2";
import ShieldCheckIcon from "@lucide/solid/icons/shield-check";
import {Show} from "solid-js";

import {useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {View} from "@/state/common";

import ViewButton from "./ViewButton";

export default (props: {compact?: boolean}) => {
    const translate = useTranslate();

    return (
        <div class="flex shrink-0 flex-col rounded-4xl border border-line-subtle bg-surface-panel p-2">
            <Show when={!props.compact}>
                <h2 class="m-2 font-semibold">
                    {translate(Phrase.Views, undefined)}
                </h2>
            </Show>
            {(
                [
                    [View.Things, <LayoutGrid />],
                    [View.Validation, <ShieldCheckIcon />],
                    [View.Blobs, <ImagesIcon />],
                    [View.InstanceProperties, <Settings2Icon />],
                ] as const
            ).map(([view, icon]) => (
                <ViewButton compact={props.compact} icon={icon} view={view} />
            ))}
        </div>
    );
};
