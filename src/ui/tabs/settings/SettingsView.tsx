import FolderOpenIcon from "@lucide/solid/icons/folder-open";
import {createMemo, Errored, Loading, Show} from "solid-js";

import * as backend from "@/backend/api";
import {useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import Button, {ButtonSeverity} from "@/ui/reuse/Button";
import {createAsyncAction} from "@/ui/reuse/createAsyncAction";
import ErrorNotice from "@/ui/reuse/ErrorNotice";

import LanguageSelector from "./LanguageSelector";
import ThemeSelector from "./ThemeSelector";

export default () => {
    const translate = useTranslate();

    const settingsPath = createMemo(async () => {
        if (!backend.isApp()) return undefined;
        return backend.getAppSettingsPath();
    });

    const openSettingsFile = createAsyncAction(() =>
        backend.openAppSettingsFile(),
    );

    return (
        <div class="mx-auto my-2 min-h-0 max-w-2xl grow overflow-y-auto rounded-4xl border border-line-subtle bg-surface-panel p-4">
            <h2 class="mb-4 text-2xl font-semibold tracking-tight text-fg-strong">
                {translate(Phrase.AppSettings, undefined)}
            </h2>
            <div class="grid grid-cols-2 items-center gap-4">
                <LanguageSelector />
                <ThemeSelector />
                <Button
                    onClick={() => {
                        location.href = "/";
                    }}
                >
                    <span class="px-2">
                        {translate(Phrase.Reload, undefined)}
                    </span>
                </Button>
            </div>

            <Show when={backend.isApp()}>
                <div class="mt-6 border-t border-line-subtle pt-4">
                    <div class="flex items-start gap-4">
                        <div class="min-w-0 flex-1">
                            <p class="text-sm font-medium text-fg">
                                {translate(Phrase.AppSettingsFile, undefined)}
                            </p>
                            <Loading fallback={null}>
                                <Errored
                                    fallback={error => {
                                        // A function fallback suppresses the
                                        // boundary's own console log.
                                        console.error(error());

                                        return (
                                            <p class="mt-1 text-xs text-danger-fg">
                                                {translate(
                                                    Phrase.SettingsFilePathLoadFailed,
                                                    undefined,
                                                )}
                                            </p>
                                        );
                                    }}
                                >
                                    <Show when={settingsPath()} keyed>
                                        {path => (
                                            <p
                                                class="mt-1 font-mono text-xs wrap-break-word text-fg-muted"
                                                title={path}
                                            >
                                                {path}
                                            </p>
                                        )}
                                    </Show>
                                </Errored>
                            </Loading>
                            <p class="mt-2 text-xs text-fg-muted">
                                {translate(
                                    Phrase.AppSettingsFileNotForManualEditing,
                                    undefined,
                                )}
                            </p>
                        </div>
                        <Button
                            class="flex shrink-0 items-center gap-1"
                            severity={ButtonSeverity.Secondary}
                            disabled={openSettingsFile.pending()}
                            onClick={() => openSettingsFile.run()}
                        >
                            <FolderOpenIcon class="size-6" />
                            <span class="px-1">
                                {translate(Phrase.OpenSettingsFile, undefined)}
                            </span>
                        </Button>
                    </div>
                    <Show when={openSettingsFile.error()}>
                        {error => (
                            <div class="mt-3">
                                <ErrorNotice
                                    error={error()}
                                    title={Phrase.OpenSettingsFileFailed}
                                />
                            </div>
                        )}
                    </Show>
                </div>
            </Show>
        </div>
    );
};
