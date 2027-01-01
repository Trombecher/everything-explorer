import {Switch} from "@kobalte/core/switch";

/**
 * A small on/off switch styled with the app's surface, line and primary tokens.
 */
export default (props: {
    readonly checked: boolean;
    readonly onChange: (checked: boolean) => void;
    readonly label: string;
    readonly disabled?: boolean;
}) => (
    <Switch
        checked={props.checked}
        onChange={props.onChange}
        disabled={props.disabled}
        aria-label={props.label}
    >
        <Switch.Control class="flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-surface-raised-line bg-surface-raised p-0.5 transition-colors not-data-checked:not-data-disabled:hover:border-surface-raised-strong-line not-data-checked:not-data-disabled:hover:bg-surface-raised-strong data-checked:border-primary data-checked:bg-primary data-disabled:cursor-not-allowed data-disabled:opacity-60">
            <Switch.Thumb class="size-5 rounded-full bg-surface-panel shadow-raised transition-transform data-checked:translate-x-5 data-checked:bg-on-primary" />
        </Switch.Control>
        <Switch.Input aria-label={props.label} />
    </Switch>
);
