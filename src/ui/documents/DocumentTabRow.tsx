import {ContextMenu} from "@kobalte/core/context-menu";
import CircleXIcon from "@lucide/solid/icons/circle-x";
import FlaskConicalIcon from "@lucide/solid/icons/flask-conical";
import XIcon from "@lucide/solid/icons/x";
import {createSignal, Show} from "solid-js";

import {useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import type {DocumentId} from "@/state/app";

/**
 * The drag data type of a document row.
 *
 * A custom type keeps foreign drops out of the list: `dragover` can inspect the
 * types while the data itself is still protected.
 */
const documentDragType = "application/x-everything-document";

const menuItemClass =
    "flex cursor-pointer items-center gap-2 rounded-xl py-1 pr-3 pl-1 text-left hover:bg-surface-hover active:scale-97";

/**
 * One row of the document tab list.
 *
 * The wrapper is presentational: the inner element is the actual tab and the
 * close control is its sibling, never a nested button. The wrapper is also the
 * drop target and the context-menu trigger, so both work anywhere on the row.
 */
export default (props: {
    id: DocumentId;
    title: string;
    ordinal: number;
    index: number;
    active: boolean;
    tabIndex: number;
    compact?: boolean;
    onActivate: () => void;
    onClose: () => void;
    onCloseOthers: () => void;
    onCloseAll: () => void;
    onReorder: (id: DocumentId, targetIndex: number) => void;
}) => {
    const translate = useTranslate();
    const [dragging, setDragging] = createSignal(false);
    const [closeAreaHovered, setCloseAreaHovered] = createSignal(false);

    let closeZone: HTMLSpanElement | undefined;
    let closeButton: HTMLButtonElement | undefined;

    /**
     * Whether a pointer target is still inside the close region (the last fifth
     * of the tab or the close button itself). Moving between the zone and the
     * button must not hide the button before the pointer can reach it.
     */
    const isInCloseRegion = (target: EventTarget | null): boolean =>
        target instanceof Node
        && (closeButton?.contains(target) === true
            || closeZone?.contains(target) === true);

    const startDrag = (event: DragEvent) => {
        const transfer = event.dataTransfer;
        if (transfer === null) return;

        transfer.setData(documentDragType, String(props.id));
        transfer.effectAllowed = "move";
        setDragging(true);
    };

    const dragOver = (event: DragEvent) => {
        const transfer = event.dataTransfer;
        if (transfer === null) return;
        if (!transfer.types.includes(documentDragType)) return;

        event.preventDefault();
        transfer.dropEffect = "move";
    };

    const drop = (event: DragEvent) => {
        setDragging(false);

        const transfer = event.dataTransfer;
        if (transfer === null) return;

        event.preventDefault();

        const draggedId = Number(transfer.getData(documentDragType));
        if (!Number.isSafeInteger(draggedId)) return;

        props.onReorder(draggedId, props.index);
    };

    const closeOnMiddleClick = (event: MouseEvent) => {
        if (event.button !== 1) return;

        event.preventDefault();
        props.onClose();
    };

    return (
        <ContextMenu>
            <ContextMenu.Trigger
                as="div"
                role="presentation"
                draggable="true"
                data-dragging={dragging() ? "" : undefined}
                class={`relative flex items-center data-dragging:opacity-50 ${props.compact ? "flex-col" : ""}`}
                onAuxClick={closeOnMiddleClick}
                onDragStart={startDrag}
                onDragOver={dragOver}
                onDrop={drop}
                onDragEnd={() => setDragging(false)}
            >
                <button
                    type="button"
                    role="tab"
                    id={`document-tab-${props.id}`}
                    aria-selected={props.active ? "true" : "false"}
                    aria-controls={`document-pane-${props.id}`}
                    aria-label={props.title}
                    title={props.compact ? props.title : undefined}
                    tabindex={props.tabIndex}
                    class={`relative flex min-w-0 touch-manipulation items-center rounded-3xl text-left transition-transform duration-75 ease-in-out select-none active:scale-97 ${props.compact ? "w-full justify-center gap-1 p-1" : "grow gap-2 p-2 pr-9"} ${props.active ? "bg-primary-subtle font-medium text-primary-fg" : "hover:bg-surface-hover"}`}
                    onClick={event => {
                        if (event.button !== 0) return;

                        props.onActivate();
                    }}
                >
                    <FlaskConicalIcon
                        class={props.compact ? "size-4 shrink-0" : "shrink-0"}
                    />
                    <Show
                        when={!props.compact}
                        fallback={
                            <span class="text-[0.625rem] font-semibold text-fg-muted">
                                {props.ordinal}
                            </span>
                        }
                    >
                        <span class="truncate">{props.title}</span>
                    </Show>
                    <span
                        aria-hidden="true"
                        ref={element => (closeZone = element)}
                        class="absolute inset-y-0 right-0 w-1/5"
                        onPointerEnter={() => setCloseAreaHovered(true)}
                        onPointerLeave={event => {
                            if (isInCloseRegion(event.relatedTarget)) return;

                            setCloseAreaHovered(false);
                        }}
                    />
                </button>
                <button
                    ref={element => (closeButton = element)}
                    type="button"
                    class={`absolute cursor-pointer rounded-2xl text-fg-muted transition-opacity hover:bg-surface-hover hover:text-fg focus:pointer-events-auto focus:opacity-100 active:scale-97 ${closeAreaHovered() ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"} ${props.compact ? "top-0.5 right-0.5 p-0.5" : "top-1/2 right-1 -translate-y-1/2 p-1.5"}`}
                    aria-label={translate(Phrase.CloseTab, {
                        title: props.title,
                    })}
                    title={translate(Phrase.CloseTab, {title: props.title})}
                    onPointerEnter={() => setCloseAreaHovered(true)}
                    onPointerLeave={event => {
                        if (isInCloseRegion(event.relatedTarget)) return;

                        setCloseAreaHovered(false);
                    }}
                    onClick={event => {
                        if (event.button !== 0) return;

                        props.onClose();
                    }}
                >
                    <XIcon class={props.compact ? "size-3" : "size-4"} />
                </button>
            </ContextMenu.Trigger>
            <ContextMenu.Portal>
                <ContextMenu.Content class="min-w-56 rounded-3xl border border-line-subtle bg-surface-panel p-2 shadow-raised select-none">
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
