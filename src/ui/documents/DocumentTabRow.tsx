import FlaskConicalIcon from "@lucide/solid/icons/flask-conical";
import XIcon from "@lucide/solid/icons/x";
import {Show} from "solid-js";

import {useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import type {DocumentId} from "@/state/app";

/**
 * One row of the document tab list.
 *
 * The wrapper is presentational: the inner element is the actual tab and the
 * close control is its sibling, never a nested button.
 */
export default (props: {
    id: DocumentId;
    title: string;
    ordinal: number;
    active: boolean;
    tabIndex: number;
    compact?: boolean;
    onActivate: () => void;
    onClose: () => void;
}) => {
    const translate = useTranslate();

    return (
        <div
            role="presentation"
            class={`flex items-center ${props.compact ? "flex-col gap-0.5" : "gap-1"}`}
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
                class={`flex min-w-0 touch-manipulation items-center rounded-3xl text-left transition-transform duration-75 ease-in-out select-none active:scale-97 ${props.compact ? "w-full justify-center gap-1 p-1" : "grow gap-2 p-2"} ${props.active ? "bg-primary-subtle font-medium text-primary-fg" : "hover:bg-surface-hover"}`}
                onClick={() => props.onActivate()}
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
            </button>
            <button
                type="button"
                class={`shrink-0 cursor-pointer rounded-2xl text-fg-muted hover:bg-surface-hover hover:text-fg active:scale-97 ${props.compact ? "p-1" : "p-2"}`}
                aria-label={translate(Phrase.CloseTab, {title: props.title})}
                title={translate(Phrase.CloseTab, {title: props.title})}
                onClick={() => props.onClose()}
            >
                <XIcon class={props.compact ? "size-4" : undefined} />
            </button>
        </div>
    );
};
