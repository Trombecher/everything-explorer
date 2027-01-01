import {Button} from "@kobalte/core/button";
import {omit} from "solid-js";

export namespace ButtonSeverity {
    export const Primary = Symbol();
    export const Secondary = Symbol();
    export const Danger = Symbol();
}

export type ButtonSeverity =
    | typeof ButtonSeverity.Primary
    | typeof ButtonSeverity.Secondary
    | typeof ButtonSeverity.Danger;

const severityClasses: Record<ButtonSeverity, string> = {
    [ButtonSeverity.Primary]:
        "bg-primary text-on-primary hover:bg-primary-hover",
    [ButtonSeverity.Secondary]:
        "bg-surface-raised text-fg inset-ring inset-ring-surface-raised-line hover:bg-surface-raised-strong hover:inset-ring-surface-raised-strong-line",
    [ButtonSeverity.Danger]: "bg-danger text-on-danger hover:bg-danger-hover",
};

export default (
    props: Parameters<typeof Button>[0] & {readonly severity?: ButtonSeverity},
) => {
    const otherProps = omit(props, "severity");

    return (
        <Button
            {...otherProps}
            class={[
                "cursor-pointer rounded-2xl p-1 font-medium active:scale-97",
                severityClasses[props.severity ?? ButtonSeverity.Primary],
                props.class,
            ]}
        />
    );
};
