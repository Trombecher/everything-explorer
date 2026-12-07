import BugIcon from "@lucide/solid/icons/bug";
import CableIcon from "@lucide/solid/icons/cable";
import SettingsIcon from "@lucide/solid/icons/settings";

import {View} from "@/state/common";

import ViewButton from "./ViewButton";

export default (props: {compact?: boolean}) => (
    <div class="mt-auto flex shrink-0 flex-col rounded-4xl border border-line-subtle bg-surface-panel p-2">
        <ViewButton
            compact={props.compact}
            icon={<CableIcon />}
            view={View.Connections}
        />
        <ViewButton
            compact={props.compact}
            icon={<SettingsIcon />}
            view={View.AppSettings}
        />
        <ViewButton
            compact={props.compact}
            icon={<BugIcon />}
            view={View.Debug}
        />
    </div>
);
