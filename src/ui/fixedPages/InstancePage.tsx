import DatabaseIcon from "@lucide/solid/icons/database";
import {createMemo, Show} from "solid-js";

import {useCurrentPage, useTranslate, useWorkspaceState} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {connectionPath, PageType, TransitionType} from "@/state/app";
import ContentColumn from "@/ui/reuse/ContentColumn";
import SegmentedControl from "@/ui/reuse/SegmentedControl";

import InstanceSettings from "./InstanceSettings";
import ValidationPanel from "./validation/ValidationPanel";

export default () => {
    const translate = useTranslate();
    const [workspace, requestTransition] = useWorkspaceState();
    const currentPage = useCurrentPage();
    const connection = () => workspace().activeConnection();
    const showingValidation = createMemo(() => {
        const page = currentPage();
        return page.type === PageType.Instance && page.validation === true;
    });
    const options = createMemo(() => [
        {value: false, label: translate(Phrase.Overview, undefined)},
        {value: true, label: translate(Phrase.Validation, undefined)},
    ]);
    const select = (validation: boolean) => {
        void requestTransition({
            type: TransitionType.ShowPage,
            page: validation
                ? {type: PageType.Instance, validation: true}
                : {type: PageType.Instance},
        });
    };

    return (
        <div class="my-2 min-h-0 w-full min-w-0 grow overflow-y-auto rounded-4xl border border-surface-panel-line bg-surface-panel p-4 corner-superellipse">
            <ContentColumn class="flex flex-col gap-5">
                <div class="flex items-center gap-2">
                    <DatabaseIcon class="shrink-0" />
                    <h2 class="text-2xl font-semibold tracking-tight wrap-anywhere text-fg-strong">
                        {connection()?.name
                            || translate(Phrase.UnnamedConnection, undefined)}
                    </h2>
                </div>
                <SegmentedControl<boolean>
                    class="self-start"
                    options={options()}
                    value={showingValidation()}
                    onChange={select}
                    ariaLabel={translate(Phrase.Instance, undefined)}
                />
                {/* Keep pending operations and their errors alive across segment changes. */}
                <div hidden={showingValidation()}>
                    <Show when={connection()}>
                        {active => (
                            <p class="mb-3 text-sm wrap-anywhere text-fg-muted">
                                {connectionPath(active())}
                            </p>
                        )}
                    </Show>
                    <InstanceSettings />
                </div>
                <Show when={showingValidation()}>
                    <ValidationPanel />
                </Show>
            </ContentColumn>
        </div>
    );
};
