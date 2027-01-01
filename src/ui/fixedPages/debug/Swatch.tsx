import {For} from "solid-js";

const Strip = (props: {readonly classes: readonly string[]}) => (
    <div class="flex h-16 items-stretch overflow-hidden rounded-3xl border border-surface-panel-line">
        <For each={props.classes}>
            {className => <div class={`grow ${className}`} />}
        </For>
    </div>
);

export default () => {
    return (
        <div class="mt-16 flex flex-col gap-2">
            <Strip
                classes={[
                    "bg-surface-app",
                    "bg-surface-panel",
                    "bg-surface-panel-line",
                    "bg-surface-raised",
                    "bg-surface-raised-line",
                    "bg-surface-raised-strong",
                    "bg-surface-raised-strong-line",
                    "bg-primary-subtle",
                    "bg-danger-subtle",
                    "bg-success-subtle",
                    "bg-notice-subtle",
                ]}
            />
            <Strip
                classes={[
                    "bg-primary",
                    "bg-primary-hover",
                    "bg-primary-fg",
                    "bg-on-primary",
                    "bg-danger",
                    "bg-danger-hover",
                    "bg-danger-fg",
                    "bg-on-danger",
                    "bg-success",
                    "bg-success-hover",
                    "bg-success-fg",
                    "bg-on-success",
                    "bg-notice",
                    "bg-notice-hover",
                    "bg-notice-fg",
                    "bg-on-notice",
                    "bg-scrim",
                ]}
            />
            <Strip
                classes={[
                    "bg-fg-strong",
                    "bg-fg",
                    "bg-fg-muted",
                    "bg-fg-subtle",
                ]}
            />
            <Strip
                classes={[
                    "bg-obj-functional",
                    "bg-obj-computation",
                    "bg-obj-boolean",
                    "bg-obj-set",
                    "bg-obj-literal",
                    "bg-obj-query",
                    "bg-obj-control",
                    "bg-obj-constructions",
                    "bg-obj-atom",
                    "bg-obj-values",
                ]}
            />
            <Strip
                classes={[
                    "bg-obj-functional-border",
                    "bg-obj-computation-border",
                    "bg-obj-boolean-border",
                    "bg-obj-set-border",
                    "bg-obj-literal-border",
                    "bg-obj-query-border",
                    "bg-obj-control-border",
                    "bg-obj-constructions-border",
                    "bg-obj-atom-border",
                    "bg-obj-values-border",
                ]}
            />
            <div class="mt-2 flex gap-2">
                <div class="flex grow items-center justify-center rounded-3xl bg-surface-app p-8">
                    <div class="size-20 rounded-2xl border border-surface-raised-line bg-surface-raised shadow-raised" />
                </div>
                <div class="flex grow items-center justify-center rounded-3xl border border-surface-panel-line bg-surface-panel p-8">
                    <div class="size-20 rounded-2xl border border-surface-raised-line bg-surface-raised shadow-raised" />
                </div>
            </div>
        </div>
    );
};
