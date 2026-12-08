import BugIcon from "@lucide/solid/icons/bug";
import CableIcon from "@lucide/solid/icons/cable";
import SettingsIcon from "@lucide/solid/icons/settings";

import {FixedPage} from "@/state/common";

import FixedPageButton from "./FixedPageButton";

export default (props: {readonly compact?: boolean}) => (
    <div class="flex shrink-0 flex-col gap-0.5">
        <FixedPageButton
            compact={props.compact}
            icon={<CableIcon />}
            page={FixedPage.Connections}
        />
        <FixedPageButton
            compact={props.compact}
            icon={<SettingsIcon />}
            page={FixedPage.AppSettings}
        />
        <FixedPageButton
            compact={props.compact}
            icon={<BugIcon />}
            page={FixedPage.Debug}
        />
    </div>
);
