import {createMemo} from "solid-js";

import * as backend from "@/backend/api";
import {usePreferences} from "@/context";
import {Phrase} from "@/i18n/phrases";

export default () => {
    const preferences = usePreferences();

    const userName = createMemo(
        async () => {
            if (backend.isApp()) return backend.osUserFullName();
            return undefined;
        },
        {loadingValue: undefined},
    );

    return (
        <div class="mx-auto my-2 min-h-0 max-w-3xl grow overflow-y-auto rounded-4xl border border-line-subtle bg-surface-panel p-4">
            <h2 class="mb-4 text-2xl font-semibold tracking-tight text-fg-strong">
                {preferences.translate(Phrase.WelcomeBack, undefined)}
                {userName() && `, ${userName()}`}!
            </h2>
        </div>
    );
};
