import {ContextMenu} from "@kobalte/core/context-menu";
import CircleXIcon from "@lucide/solid/icons/circle-x";
import FlaskConicalIcon from "@lucide/solid/icons/flask-conical";
import XIcon from "@lucide/solid/icons/x";
import {createSignal, Show} from "solid-js";

import {useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import type {TabPageId} from "@/state/app";

import {tabPagePaneId, tabPageTabId} from "./tabPageElementIds";

/**
 * The drag data type of a tab page row.
 *
 * A custom type keeps foreign drops out of the list: `dragover` can inspect the
 * types while the data itself is still protected.
 */
const tabPageDragType = "application/x-everything-tab-page";

const menuItemClass =
    "flex cursor-pointer items-center gap-2 rounded-xl py-1 pr-3 pl-1 text-left hover:bg-surface-raised-strong active:scale-97";

/**
 * One row of the tab page list.
 *
 * The wrapper is presentational: the inner element is the actual tab and the
 * close control is its sibling, never a nested button. The wrapper is also the
 * drop target and the context-menu trigger, so both work anywhere on the row.
 */
export default (props: {
    readonly id: TabPageId;
    readonly title: string;
    readonly index: number;
    readonly active: boolean;
    readonly tabIndex: number;
    readonly compact?: boolean;
    readonly onActivate: () => void;
    readonly onClose: () => void;
    readonly onCloseOthers: () => void;
    readonly onCloseAll: () => void;
    readonly onReorder: (id: TabPageId, targetIndex: number) => void;
}) => {
    const translate = useTranslate();
    const [dragging, setDragging] = createSignal(false);

    const startDrag = (event: DragEvent) => {
        const transfer = event.dataTransfer;
        if (transfer === null) return;

        transfer.setData(tabPageDragType, props.id);
        transfer.effectAllowed = "move";
        setDragging(true);
    };

    const dragOver = (event: DragEvent) => {
        const transfer = event.dataTransfer;
        if (transfer === null) return;
        if (!transfer.types.includes(tabPageDragType)) return;

        event.preventDefault();
        transfer.dropEffect = "move";
    };

    const drop = (event: DragEvent) => {
        setDragging(false);

        const transfer = event.dataTransfer;
        if (transfer === null) return;

        event.preventDefault();

        const draggedId = transfer.getData(tabPageDragType);
        if (draggedId.length === 0) return;

        props.onReorder(draggedId, props.index);
    };

    const closeOnMiddleClick = (event: MouseEvent) => {
        if (event.button !== 1) return;

        event.preventDefault();
        props.onClose();
    };

    // Whether the last pointer press already activated this tab. The click that
    // follows a pointer press would otherwise activate it a second time.
    let activatedOnPress = false;

    const activateOnPress = (event: PointerEvent) => {
        activatedOnPress = false;

        // Mouse presses commit right away, so the tab feels responsive. Touch
        // and pen presses can turn into a scroll gesture (in which case no
        // click is emitted), so they are handled on click.
        if (event.pointerType !== "mouse" || event.button !== 0) return;

        activatedOnPress = true;
        props.onActivate();
    };

    const activateOnClick = (event: MouseEvent) => {
        if (event.button !== 0) return;

        // Keyboard and assistive tech also end up here, with the press never
        // having been handled above.
        if (activatedOnPress) {
            activatedOnPress = false;
            return;
        }

        props.onActivate();
    };

    return (
        <ContextMenu>
            <ContextMenu.Trigger
                as="div"
                role="presentation"
                draggable="true"
                data-dragging={dragging() ? "" : undefined}
                class={[
                    "group relative flex items-center data-dragging:opacity-50",
                    props.compact ? "flex-col" : "",
                ]}
                onAuxClick={closeOnMiddleClick}
                onDragStart={startDrag}
                onDragOver={dragOver}
                onDrop={drop}
                onDragEnd={() => setDragging(false)}
            >
                <button
                    type="button"
                    role="tab"
                    data-sidebar-navigation=""
                    id={tabPageTabId(props.id)}
                    aria-selected={props.active ? "true" : "false"}
                    aria-controls={tabPagePaneId(props.id)}
                    aria-label={props.title}
                    title={props.compact ? props.title : undefined}
                    tabindex={props.tabIndex}
                    class={[
                        "flex min-w-0 touch-manipulation items-center rounded-3xl text-left transition-transform duration-75 ease-in-out select-none corner-superellipse active:scale-97",
                        props.compact
                            ? "size-10 shrink-0 justify-center p-2"
                            : "grow gap-2 p-2 pr-9",
                        props.active
                            ? "bg-primary-subtle font-medium text-primary-fg"
                            : "group-hover:bg-surface-raised",
                    ]}
                    onClick={activateOnClick}
                    onPointerDown={activateOnPress}
                >
                    <FlaskConicalIcon class="shrink-0" />
                    <Show when={!props.compact}>
                        <span class="truncate">{props.title}</span>
                    </Show>
                </button>
                <button
                    type="button"
                    class={[
                        "pointer-events-none absolute cursor-pointer rounded-2xl text-fg-muted opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 hover:text-fg focus:pointer-events-auto focus:opacity-100 active:scale-97",
                        props.active
                            ? "hover:bg-primary/20"
                            : "hover:bg-surface-raised-strong",
                        props.compact
                            ? "top-0.5 right-0.5 p-0.5"
                            : "top-1/2 right-1.5 -translate-y-1/2 p-1.5",
                    ]}
                    aria-label={translate(Phrase.CloseTab, {
                        title: props.title,
                    })}
                    title={translate(Phrase.CloseTab, {title: props.title})}
                    onClick={event => {
                        if (event.button !== 0) return;

                        props.onClose();
                    }}
                >
                    <XIcon class={props.compact ? "size-3" : "size-4"} />
                </button>
            </ContextMenu.Trigger>
            <ContextMenu.Portal>
                <ContextMenu.Content class="z-50 min-w-56 rounded-3xl border border-surface-raised-line bg-surface-raised p-2 shadow-raised select-none">
                    <ContextMenu.Item
                        class={menuItemClass}
                        onClick={() => props.onCloseOthers()}
                    >
                        <CircleXIcon />
                        <span>
                            {translate(Phrase.CloseOtherTabs, undefined)}
                        </span>
                    </ContextMenu.Item>
                    <ContextMenu.Item
                        class={`${menuItemClass} text-danger-fg`}
                        onClick={() => props.onCloseAll()}
                    >
                        <XIcon />
                        <span>{translate(Phrase.CloseAllTabs, undefined)}</span>
                    </ContextMenu.Item>
                </ContextMenu.Content>
            </ContextMenu.Portal>
        </ContextMenu>
    );
};
