import {Dynamic} from "@solidjs/web";
import {For} from "solid-js";

import {usePreferencesState, useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {optionalFixedPages} from "@/state/app";
import Switch from "@/ui/reuse/Switch";

import {fixedPageRegistry} from "../registry";

export default () => {
    const [preferences, setPreferences] = usePreferencesState();
    const translate = useTranslate();

    return (
        <section class="mt-6 border-t border-surface-panel-line pt-4">
            <h3 class="mb-3 text-lg font-semibold text-fg-strong">
                {translate(Phrase.Views, undefined)}
            </h3>
            <p class="mb-4 text-sm text-fg-muted">
                {translate(Phrase.OptionalViewsDescription, undefined)}
            </p>
            <div class="flex flex-col gap-2">
                <For each={optionalFixedPages}>
                    {page => {
                        const entry = fixedPageRegistry[page];

                        return (
                            <div class="flex items-center gap-3 rounded-3xl border border-surface-raised-line bg-surface-raised p-3">
                                <Dynamic component={entry.icon} />
                                <div class="min-w-0 flex-1">
                                    <p class="font-medium text-fg">
                                        {translate(entry.phrase, undefined)}
                                    </p>
                                    <p class="text-sm text-fg-muted">
                                        {translate(
                                            entry.optionalDescription
                                                ?? entry.phrase,
                                            undefined,
                                        )}
                                    </p>
                                </div>
                                <Switch
                                    label={translate(entry.phrase, undefined)}
                                    checked={preferences().isOptionalViewEnabled(
                                        page,
                                    )}
                                    onChange={checked => {
                                        setPreferences(current =>
                                            current.withOptionalViewEnabled(
                                                page,
                                                checked,
                                            ),
                                        );
                                    }}
                                />
                            </div>
                        );
                    }}
                </For>
            </div>
        </section>
    );
};
