import {createMemo, For, Show} from "solid-js";

import {usePreferencesState, useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {
    type FixedPageType,
    fixedPageDescriptors,
    fixedPageOrder,
} from "@/state/app";

import FixedPageButton from "./FixedPageButton";

const connectionPages: readonly FixedPageType[] = fixedPageOrder.filter(
    page => fixedPageDescriptors[page].requiresConnection,
);

export default (props: {readonly compact?: boolean}) => {
    const translate = useTranslate();
    const [preferences] = usePreferencesState();

    const visiblePages = createMemo(() =>
        connectionPages.filter(page =>
            preferences().isOptionalViewEnabled(page),
        ),
    );

    return (
        <div class="flex shrink-0 flex-col gap-0.5">
            <Show when={!props.compact}>
                <h2 class="px-2 py-1 font-semibold">
                    {translate(Phrase.Views, undefined)}
                </h2>
            </Show>
            <For each={visiblePages()}>
                {page => (
                    <FixedPageButton compact={props.compact} page={page} />
                )}
            </For>
        </div>
    );
};
