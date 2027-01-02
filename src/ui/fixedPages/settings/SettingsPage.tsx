import FolderOpenIcon from "@lucide/solid/icons/folder-open";
import {createMemo, Loading, Show} from "solid-js";

import * as backend from "@/backend/api";
import {useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import Button, {ButtonSeverity} from "@/ui/reuse/Button";
import ContentColumn from "@/ui/reuse/ContentColumn";
import {createAsyncAction} from "@/ui/reuse/createAsyncAction";
import ErrorNotice from "@/ui/reuse/ErrorNotice";

import LanguageSelector from "./LanguageSelector";
import ThemeSelector from "./ThemeSelector";
import ViewsSettings from "./ViewsSettings";

/**
 * The settings path is unavailable because the IPC request failed.
 *
 * `undefined` is reserved for "not running in the app", where there is no
 * settings file at all.
 */
const SettingsPathUnavailable: unique symbol = Symbol();

const isSettingsPathUnavailable = (value: string | symbol): value is symbol =>
    value === SettingsPathUnavailable;

export default () => {
    const translate = useTranslate();

    const settingsPath = createMemo<
        string | undefined | typeof SettingsPathUnavailable
    >(async () => {
        if (!backend.isApp()) return undefined;

        try {
            return await backend.getAppSettingsPath();
        } catch {
            return SettingsPathUnavailable;
        }
    });

    const openSettingsFile = createAsyncAction(() =>
        backend.openAppSettingsFile(),
    );

    return (
        <div class="my-2 min-h-0 w-full min-w-0 grow overflow-y-auto rounded-4xl border border-surface-panel-line bg-surface-panel p-4 corner-superellipse">
            <ContentColumn>
                <h2 class="mb-4 text-2xl font-semibold tracking-tight text-fg-strong">
                    {translate(Phrase.AppSettings, undefined)}
                </h2>
                <div class="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
                    <LanguageSelector />
                    <ThemeSelector />
                </div>

                <ViewsSettings />

                <Show when={backend.isApp()}>
                    <div class="mt-6 border-t border-surface-panel-line pt-4">
                        <div class="flex flex-wrap items-start gap-4">
                            <div class="min-w-0 flex-1">
                                <p class="text-sm font-medium text-fg">
                                    {translate(
                                        Phrase.AppSettingsFile,
                                        undefined,
                                    )}
                                </p>
                                <Loading fallback={null}>
                                    <Show when={settingsPath()} keyed>
                                        {path =>
                                            isSettingsPathUnavailable(path) ? (
                                                <p class="mt-1 text-xs text-danger-fg">
                                                    {translate(
                                                        Phrase.SettingsFilePathLoadFailed,
                                                        undefined,
                                                    )}
                                                </p>
                                            ) : (
                                                <p
                                                    class="mt-1 font-mono text-xs wrap-break-word text-fg-muted"
                                                    title={path}
                                                >
                                                    {path}
                                                </p>
                                            )
                                        }
                                    </Show>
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
                                    {translate(
                                        Phrase.OpenSettingsFile,
                                        undefined,
                                    )}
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
            </ContentColumn>
        </div>
    );
};
