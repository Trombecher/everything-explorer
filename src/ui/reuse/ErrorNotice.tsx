import RefreshCwIcon from "@lucide/solid/icons/refresh-cw";
import TriangleExclamationPointIcon from "@lucide/solid/icons/triangle-exclamation-point";
import {Show} from "solid-js";

import {usePreferences} from "@/context";
import {Phrase} from "@/i18n/phrases";
import Button from "@/ui/reuse/Button";

/**
 * Displays an error raised outside a reactive boundary, such as from an event
 * handler, together with the raw technical detail and an optional retry.
 *
 * The error is a plain string so the caller controls whether it is live (pass
 * `action.error()`) and can keep rendering the component under its own `Show`.
 */
export default (props: {
    error: string;
    title?: Phrase;
    onRetry?: () => void;
}) => {
    const preferences = usePreferences();

    return (
        <div class="rounded-3xl border border-danger bg-danger-subtle p-4">
            <div class="flex items-start gap-3">
                <TriangleExclamationPointIcon class="mt-0.5 size-5 shrink-0 text-danger-fg" />
                <div class="min-w-0">
                    <p class="font-medium text-danger-fg">
                        {preferences.translate(
                            props.title ?? Phrase.UnexpectedError,
                            undefined,
                        )}
                    </p>
                    <p class="mt-1 font-mono text-xs wrap-break-word whitespace-pre-wrap text-fg-muted">
                        {props.error}
                    </p>
                    <Show when={props.onRetry}>
                        <Button
                            class="mt-2 flex items-center gap-0.5"
                            onClick={() => props.onRetry?.()}
                        >
                            <RefreshCwIcon />
                            <span class="pr-1">
                                {preferences.translate(Phrase.Retry, undefined)}
                            </span>
                        </Button>
                    </Show>
                </div>
            </div>
        </div>
    );
};
