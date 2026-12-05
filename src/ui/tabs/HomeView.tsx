import {createMemo, Errored, Loading, Show} from "solid-js";

import * as backend from "@/backend/api";
import {usePreferences} from "@/context";
import {Phrase} from "@/i18n/phrases";

export default () => {
    const preferences = usePreferences();

    const userName = createMemo(async () => {
        if (backend.isApp()) return backend.osUserFullName();
        return undefined;
    });

    return (
        <div class="mx-auto my-2 min-h-0 max-w-3xl grow overflow-y-auto rounded-4xl border border-line-subtle bg-surface-panel p-4">
            <h2 class="mb-4 text-2xl font-semibold tracking-tight text-fg-strong">
                {preferences.translate(Phrase.WelcomeBack, undefined)}
                {/*
                 * Only the name is async; the greeting itself is stable chrome
                 * and stays outside the boundary.
                 */}
                <Loading fallback={null}>
                    <Errored
                        fallback={error => {
                            // A function fallback suppresses the boundary's own
                            // console log, so keep the error visible there.
                            console.error(error());

                            return (
                                <span
                                    class="text-danger-fg"
                                    title={String(error())}
                                >
                                    {" "}
                                    (
                                    {preferences.translate(
                                        Phrase.UserNameLoadFailed,
                                        undefined,
                                    )}
                                    )
                                </span>
                            );
                        }}
                    >
                        <Show when={userName()} keyed>
                            {name => `, ${name}`}
                        </Show>
                    </Errored>
                </Loading>
                !
            </h2>
        </div>
    );
};
