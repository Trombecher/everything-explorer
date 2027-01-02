import {Button} from "@kobalte/core/button";
import ClipboardIcon from "@lucide/solid/icons/clipboard";
import KeyboardIcon from "@lucide/solid/icons/keyboard";
import MenuIcon from "@lucide/solid/icons/menu";
import {Show} from "solid-js";

import {useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";

const buttonClass =
    "flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-2xl text-fg transition active:scale-97 hover:bg-surface-raised";

/**
 * The compact shell header.
 *
 * Gives touch devices access to the sidebar, clipboard and keybinds panels,
 * which are temporary drawers instead of permanent columns on narrow screens.
 */
export default (props: {
    readonly sidebarOpen: boolean;
    readonly clipboardOpen: boolean;
    readonly keybindsOpen: boolean;
    readonly showSidePanels: boolean;
    readonly onToggleSidebar: () => void;
    readonly onToggleClipboard: () => void;
    readonly onToggleKeybinds: () => void;
}) => {
    const translate = useTranslate();

    return (
        <header class="flex shrink-0 items-center gap-1 border-b border-surface-panel-line bg-surface-app px-2 py-1">
            <Button
                class={[
                    buttonClass,
                    props.sidebarOpen
                        ? "bg-primary-subtle text-primary-fg"
                        : undefined,
                ]}
                title={translate(Phrase.ToggleSidebar, undefined)}
                aria-label={translate(Phrase.ToggleSidebar, undefined)}
                aria-expanded={props.sidebarOpen ? "true" : "false"}
                aria-controls="app-sidebar"
                onClick={props.onToggleSidebar}
            >
                <MenuIcon />
            </Button>
            <span class="min-w-0 grow truncate px-1 text-sm font-semibold text-fg-strong">
                Everything Explorer
            </span>
            <Show when={props.showSidePanels}>
                <Button
                    class={[
                        buttonClass,
                        props.clipboardOpen
                            ? "bg-primary-subtle text-primary-fg"
                            : undefined,
                    ]}
                    title={translate(Phrase.Clipboard, undefined)}
                    aria-label={translate(Phrase.Clipboard, undefined)}
                    aria-expanded={props.clipboardOpen ? "true" : "false"}
                    onClick={props.onToggleClipboard}
                >
                    <ClipboardIcon />
                </Button>
                <Button
                    class={[
                        buttonClass,
                        props.keybindsOpen
                            ? "bg-primary-subtle text-primary-fg"
                            : undefined,
                    ]}
                    title={translate(Phrase.Keybinds, undefined)}
                    aria-label={translate(Phrase.Keybinds, undefined)}
                    aria-expanded={props.keybindsOpen ? "true" : "false"}
                    onClick={props.onToggleKeybinds}
                >
                    <KeyboardIcon />
                </Button>
            </Show>
        </header>
    );
};
