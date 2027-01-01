import type {JSX} from "@solidjs/web";
import {omit} from "solid-js";

/**
 * Renders a single key of a keyboard shortcut.
 */
export default (props: JSX.HTMLAttributes<HTMLElement>) => {
    const otherProps = omit(props, "class");

    return (
        <kbd
            class={[
                "inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-md border border-surface-raised-line bg-surface-raised px-1 font-mono text-[11px] leading-none text-fg-muted",
                props.class,
            ]}
            {...otherProps}
        />
    );
};
