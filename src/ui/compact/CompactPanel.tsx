import {Dialog} from "@kobalte/core/dialog";
import type {Element} from "solid-js";

export type CompactPanelSide = "start" | "end";

/**
 * A temporary side panel for the compact (phone / narrow window) layout.
 *
 * It is a modal drawer over the page: the overlay, Escape key and the panel's
 * own close controls all dismiss it. Its content is unmounted while closed
 * because the parent only mounts the panel when it is open.
 */
export default (props: {
    readonly open: boolean;
    readonly onOpenChange: (open: boolean) => void;
    readonly side: CompactPanelSide;
    readonly label: string;
    readonly class?: string;
    readonly children: Element;
}) => (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
        <Dialog.Portal>
            <Dialog.Overlay class="fixed inset-0 z-40 bg-scrim" />
            <Dialog.Content
                class={[
                    "fixed inset-y-0 z-50 flex h-dvh max-w-full flex-col overflow-hidden bg-surface-app shadow-raised",
                    props.side === "start" ? "left-0" : "right-0",
                    props.class,
                ]}
            >
                <Dialog.Title class="sr-only">{props.label}</Dialog.Title>
                {props.children}
            </Dialog.Content>
        </Dialog.Portal>
    </Dialog>
);
