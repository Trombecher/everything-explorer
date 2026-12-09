import type {Element} from "solid-js";

/**
 * Centers a page's content inside its full-width panel.
 *
 * Fixed pages keep their panel spanning the whole page so the background and
 * border reach the edges. Settings-like content inside such a panel (selects,
 * buttons, text) reads poorly when it stretches across a very wide window, so
 * this column caps the readable width and centers it.
 *
 * Pass layout classes (e.g. `flex flex-col gap-4`) through `class`; the width
 * cap is fixed so the content columns of all pages line up.
 */
export default (props: {
    readonly class?: string;
    readonly children: Element;
}) => (
    <div class={["mx-auto w-full max-w-3xl", props.class]}>
        {props.children}
    </div>
);
