import {DropdownMenu} from "@kobalte/core/dropdown-menu";
import CheckIcon from "@lucide/solid/icons/check";
import ChevronDownIcon from "@lucide/solid/icons/chevron-down";
import DownloadIcon from "@lucide/solid/icons/download";
import EllipsisIcon from "@lucide/solid/icons/ellipsis";
import FileIcon from "@lucide/solid/icons/file";
import FolderInputIcon from "@lucide/solid/icons/folder-input";
import FolderOutputIcon from "@lucide/solid/icons/folder-output";
import ImagesIcon from "@lucide/solid/icons/images";
import LoaderCircleIcon from "@lucide/solid/icons/loader-circle";
import RefreshCwIcon from "@lucide/solid/icons/refresh-cw";
import TrashIcon from "@lucide/solid/icons/trash";
import UploadIcon from "@lucide/solid/icons/upload";
import {
    createMemo,
    createSignal,
    For,
    Loading,
    onCleanup,
    refresh,
    Show,
} from "solid-js";

import * as backend from "@/backend/api";
import type {BlobId, ConnectionClient} from "@/connect";
import {
    isRequestFailure,
    isRetiredFailure,
    requestFailureDetail,
    type RequestFailure,
} from "@/connect/errors";
import {
    useActiveConnectionClient,
    useIsWorkspaceBusy,
    useWorkspaceState,
    useTranslate,
} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {LocalConnection} from "@/state/app";
import CopyIcon from "@/ui/icons/actions/CopyIcon";
import Button, {ButtonSeverity} from "@/ui/reuse/Button";
import ContentColumn from "@/ui/reuse/ContentColumn";
import {createAsyncAction} from "@/ui/reuse/createAsyncAction";
import ErrorNotice from "@/ui/reuse/ErrorNotice";
import {errorMessage} from "@/util";

/**
 * How long the copy action shows its confirmation, in ms.
 */
const COPIED_FEEDBACK_DURATION = 2000;

const shortId = (id: BlobId): string => id.slice(0, 12);

const menuItemClass =
    "flex cursor-pointer items-center gap-2 rounded-xl py-1 pr-3 pl-1 text-left hover:bg-surface-raised-strong active:scale-97";

const BlobCard = (props: {
    readonly client: ConnectionClient;
    readonly blobId: BlobId;
    readonly knowledgePath: string | undefined;
    readonly onReload: () => void;
    readonly onActionError: (error: string | undefined) => void;
}) => {
    const translate = useTranslate();

    const url = createMemo(() => props.client.blobUrl(props.blobId));
    const [previewFailed, setPreviewFailed] = createSignal(false);
    const [copied, setCopied] = createSignal(false);
    const [busy, setBusy] = createSignal(false);

    let copiedTimeout: ReturnType<typeof setTimeout> | undefined;

    onCleanup(() => clearTimeout(copiedTimeout));

    const canManageStorage = () =>
        backend.isApp() && props.knowledgePath !== undefined;

    const run = async (action: () => Promise<void>) => {
        if (busy()) return;

        props.onActionError(undefined);
        setBusy(true);

        try {
            await action();
        } catch (cause) {
            props.onActionError(errorMessage(cause));
        } finally {
            setBusy(false);
        }
    };

    const copyId = () => {
        props.onActionError(undefined);

        void navigator.clipboard
            .writeText(props.blobId)
            .then(() => {
                setCopied(true);
                clearTimeout(copiedTimeout);
                copiedTimeout = setTimeout(
                    () => setCopied(false),
                    COPIED_FEEDBACK_DURATION,
                );
            })
            .catch(error => {
                props.onActionError(errorMessage(error));
            });
    };

    const download = () => {
        const knowledgePath = props.knowledgePath;
        const blobId = props.blobId;
        const blobUrl = url();

        if (backend.isApp()) {
            void run(async () => {
                if (knowledgePath !== undefined) {
                    await backend.downloadLocalBlob(knowledgePath, blobId);
                } else {
                    await backend.downloadBlob(blobUrl, blobId);
                }
            });

            return;
        }

        const anchor = document.createElement("a");
        anchor.href = blobUrl;
        anchor.download = blobId;
        anchor.rel = "noopener";
        anchor.click();
    };

    const moveToTrash = () => {
        const knowledgePath = props.knowledgePath;
        const blobId = props.blobId;
        const onReload = props.onReload;
        if (knowledgePath === undefined) return;

        void run(async () => {
            await backend.moveBlobToTrash(knowledgePath, blobId);
            onReload();
        });
    };

    const moveOutOfStorage = () => {
        const knowledgePath = props.knowledgePath;
        const blobId = props.blobId;
        const onReload = props.onReload;
        if (knowledgePath === undefined) return;

        void run(async () => {
            const destination = await backend.moveBlobOutOfStorage(
                knowledgePath,
                blobId,
            );

            if (destination !== null) onReload();
        });
    };

    const triggerLabel = () =>
        translate(
            copied() ? Phrase.BlobIdCopied : Phrase.BlobActions,
            undefined,
        );

    return (
        <div
            class="relative aspect-square min-w-0 overflow-hidden rounded-2xl bg-surface-raised"
            title={props.blobId}
        >
            <div class="flex size-full items-center justify-center">
                <Show
                    when={!previewFailed()}
                    fallback={
                        <div class="flex flex-col items-center gap-1 p-2 text-center text-fg-subtle">
                            <FileIcon class="size-8" />
                            <span class="text-[11px]">
                                {translate(
                                    Phrase.BlobPreviewUnavailable,
                                    undefined,
                                )}
                            </span>
                        </div>
                    }
                >
                    <img
                        src={url()}
                        alt={shortId(props.blobId)}
                        loading="lazy"
                        decoding="async"
                        class="size-full object-contain"
                        onError={() => setPreviewFailed(true)}
                    />
                </Show>
            </div>

            <DropdownMenu>
                <DropdownMenu.Trigger
                    class="absolute top-1 right-1 flex size-9 cursor-pointer items-center justify-center rounded-2xl text-fg-muted transition hover:bg-surface-panel hover:text-fg-strong hover:shadow-raised data-disabled:cursor-not-allowed data-disabled:opacity-60 data-expanded:bg-surface-panel data-expanded:text-fg-strong data-expanded:shadow-raised"
                    title={triggerLabel()}
                    aria-label={triggerLabel()}
                    disabled={busy()}
                >
                    <Show
                        when={!busy()}
                        fallback={<LoaderCircleIcon class="animate-spin" />}
                    >
                        <Show when={copied()} fallback={<EllipsisIcon />}>
                            <CheckIcon class="text-success-fg" />
                        </Show>
                    </Show>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                    <DropdownMenu.Content class="mt-2 min-w-56 rounded-3xl border border-surface-raised-line bg-surface-raised p-2 shadow-raised select-none">
                        <DropdownMenu.Item
                            class={menuItemClass}
                            onClick={copyId}
                        >
                            <CopyIcon />
                            <span>
                                {translate(Phrase.CopyBlobId, undefined)}
                            </span>
                        </DropdownMenu.Item>
                        <DropdownMenu.Item
                            class={menuItemClass}
                            onClick={download}
                        >
                            <DownloadIcon />
                            <span>
                                {translate(Phrase.DownloadBlob, undefined)}
                            </span>
                        </DropdownMenu.Item>
                        <Show when={canManageStorage()}>
                            <DropdownMenu.Item
                                class={menuItemClass}
                                onClick={moveOutOfStorage}
                            >
                                <FolderOutputIcon />
                                <span>
                                    {translate(
                                        Phrase.MoveBlobOutOfStorage,
                                        undefined,
                                    )}
                                </span>
                            </DropdownMenu.Item>
                            <DropdownMenu.Item
                                class={`${menuItemClass} text-danger-fg`}
                                onClick={moveToTrash}
                            >
                                <TrashIcon />
                                <span>
                                    {translate(
                                        Phrase.MoveBlobToTrash,
                                        undefined,
                                    )}
                                </span>
                            </DropdownMenu.Item>
                        </Show>
                    </DropdownMenu.Content>
                </DropdownMenu.Portal>
            </DropdownMenu>
        </div>
    );
};

export default () => {
    const [workspace] = useWorkspaceState();
    const connectionClient = useActiveConnectionClient();
    const isWorkspaceBusy = useIsWorkspaceBusy();
    const translate = useTranslate();

    const [actionError, setActionError] = createSignal<string | undefined>();

    let fileInput: HTMLInputElement | undefined;

    // Keep the previous list while a connection transition is in flight, so a
    // switch does not blank the gallery and no request reaches the retiring
    // client. A retired failure that slips through is stale work, not an error.
    const blobs = createMemo<readonly BlobId[] | RequestFailure>(
        async previous => {
            if (isWorkspaceBusy()) return previous ?? [];

            const client = connectionClient();
            if (!client) return [];

            const ids = await client.blobIds();

            if (isRetiredFailure(ids)) return previous ?? [];
            if (isRequestFailure(ids)) return ids;

            // `ids` is owned by the client and readonly, so sort a copy.
            return [...ids].sort();
        },
    );

    const blobsFailure = createMemo(() => {
        const current = blobs();
        return isRequestFailure(current) && !isRetiredFailure(current)
            ? current
            : undefined;
    });

    const loadedBlobIds = createMemo<readonly BlobId[]>(() => {
        const current = blobs();
        return isRequestFailure(current) ? [] : current;
    });

    const localKnowledgePath = createMemo(() => {
        const connection = workspace().activeConnection();

        return connection instanceof LocalConnection
            ? connection.filePath
            : undefined;
    });

    const reload = () => {
        void refresh(blobs).catch(() => {});
    };

    const upload = createAsyncAction(
        async (files: readonly File[]): Promise<void | RequestFailure> => {
            const current = workspace();
            if (current.isBusy()) return;

            const client = current.connectionClient;
            if (!client || files.length === 0) return;

            try {
                for (const file of files) {
                    const data = new Uint8Array(await file.arrayBuffer());
                    const failure = await client.putBlob(data);

                    if (isRetiredFailure(failure)) {
                        // The client was retired by a connection switch, so the
                        // remaining files are stale work. The source reload after
                        // the switch reseeds the list; do not show an error.
                        return;
                    }

                    if (isRequestFailure(failure)) return failure;
                }
            } finally {
                // A later file may fail after earlier ones were stored, so
                // refresh even on failure. The view or the connection may also
                // have been replaced while the upload was in flight; in that
                // case the list has already reloaded itself, so only refresh
                // the same client.
                if (workspace().connectionClient === client) reload();
            }
        },
        requestFailureDetail,
    );

    // Inside the app the dialogs are opened by the backend so that they use the
    // same native picker as the other commands instead of the webview's GTK3
    // file chooser. Browsers keep using the hidden file input below.
    const transferFilesFromFileSystem = (
        transfer: (
            knowledgePath: string | undefined,
            serverUrl: string,
        ) => Promise<unknown>,
    ) =>
        createAsyncAction(async () => {
            const current = workspace();
            if (current.isBusy()) return;

            const client = current.connectionClient;
            if (!client) return;

            try {
                await transfer(localKnowledgePath(), client.url);
            } finally {
                // Some files may have been transferred before a later one
                // failed.
                if (workspace().connectionClient === client) reload();
            }
        });

    const uploadFromFileSystem = transferFilesFromFileSystem(
        (knowledgePath, serverUrl) =>
            knowledgePath !== undefined
                ? backend.uploadFilesIntoLocalBlobStorage(knowledgePath)
                : backend.uploadFilesIntoBlobStorage(serverUrl),
    );

    const moveFromFileSystem = transferFilesFromFileSystem(
        (knowledgePath, serverUrl) =>
            knowledgePath !== undefined
                ? backend.moveFilesIntoLocalBlobStorage(knowledgePath)
                : backend.moveFilesIntoBlobStorage(serverUrl),
    );

    const openFilePicker = () => {
        if (backend.isApp()) {
            void uploadFromFileSystem.run();
        } else {
            fileInput?.click();
        }
    };

    const busy = () =>
        workspace().isBusy()
        || upload.pending()
        || uploadFromFileSystem.pending()
        || moveFromFileSystem.pending();

    const uploadLabel = () =>
        translate(
            moveFromFileSystem.pending()
                ? Phrase.MovingBlobs
                : upload.pending() || uploadFromFileSystem.pending()
                  ? Phrase.UploadingBlobs
                  : Phrase.UploadBlobs,
            undefined,
        );

    return (
        <div class="my-2 flex min-h-0 w-full min-w-0 grow flex-col overflow-y-auto rounded-4xl border border-surface-panel-line bg-surface-panel p-4 corner-superellipse">
            <ContentColumn class="flex flex-col gap-4">
                <div class="flex flex-wrap items-center gap-2">
                    <ImagesIcon />
                    <h2 class="text-2xl font-semibold tracking-tight text-fg-strong">
                        {translate(Phrase.Blobs, undefined)}
                    </h2>
                    <div class="ml-auto flex items-center gap-2">
                        <Button
                            severity={ButtonSeverity.Secondary}
                            class="flex size-9 items-center justify-center"
                            disabled={busy() || !workspace().isConnected()}
                            title={translate(Phrase.LoadBlobs, undefined)}
                            aria-label={translate(Phrase.LoadBlobs, undefined)}
                            onClick={reload}
                        >
                            <RefreshCwIcon />
                        </Button>
                        <DropdownMenu>
                            <DropdownMenu.Trigger
                                class="flex items-center rounded-xl bg-primary py-1 pr-1 pl-3 font-medium text-on-primary transition select-none hover:bg-primary-hover data-disabled:cursor-not-allowed data-disabled:opacity-60 data-expanded:bg-primary-hover"
                                disabled={busy() || !workspace().isConnected()}
                            >
                                <Show when={busy()} fallback={<UploadIcon />}>
                                    <LoaderCircleIcon class="animate-spin" />
                                </Show>
                                <span class="px-1">{uploadLabel()}</span>
                                <DropdownMenu.Icon class="origin-center transition-transform data-expanded:-scale-100">
                                    <ChevronDownIcon />
                                </DropdownMenu.Icon>
                            </DropdownMenu.Trigger>
                            <DropdownMenu.Portal>
                                <DropdownMenu.Content class="mt-2 min-w-56 rounded-3xl border border-surface-raised-line bg-surface-raised p-2 shadow-raised select-none">
                                    <DropdownMenu.Item
                                        class={menuItemClass}
                                        onClick={openFilePicker}
                                    >
                                        <UploadIcon />
                                        <span>
                                            {translate(
                                                Phrase.UploadBlobsFromFileSystem,
                                                undefined,
                                            )}
                                        </span>
                                    </DropdownMenu.Item>
                                    <Show when={backend.isApp()}>
                                        <DropdownMenu.Item
                                            class={menuItemClass}
                                            onClick={() =>
                                                void moveFromFileSystem.run()
                                            }
                                        >
                                            <FolderInputIcon />
                                            <span>
                                                {translate(
                                                    Phrase.MoveBlobsFromFileSystem,
                                                    undefined,
                                                )}
                                            </span>
                                        </DropdownMenu.Item>
                                    </Show>
                                </DropdownMenu.Content>
                            </DropdownMenu.Portal>
                        </DropdownMenu>
                    </div>
                </div>

                <p class="text-fg-muted">
                    {translate(Phrase.BlobGallery, undefined)}
                </p>

                <Show when={upload.error() ?? uploadFromFileSystem.error()}>
                    {error => (
                        <ErrorNotice
                            error={error()}
                            title={Phrase.BlobUploadFailed}
                        />
                    )}
                </Show>

                <Show when={moveFromFileSystem.error()}>
                    {error => (
                        <ErrorNotice
                            error={error()}
                            title={Phrase.BlobMoveFailed}
                        />
                    )}
                </Show>

                <Show when={actionError()}>
                    {error => (
                        <ErrorNotice
                            error={error()}
                            title={Phrase.BlobActionFailed}
                        />
                    )}
                </Show>

                <Loading
                    on={workspace().connectionClient}
                    fallback={translate(Phrase.Loading, undefined)}
                >
                    <Show when={workspace().connectionClient}>
                        {client => (
                            <>
                                <Show when={blobsFailure()} keyed>
                                    {failure => (
                                        <ErrorNotice
                                            error={requestFailureDetail(
                                                failure,
                                            )}
                                            title={Phrase.BlobsLoadFailed}
                                            onRetry={reload}
                                        />
                                    )}
                                </Show>

                                <Show when={!blobsFailure()}>
                                    <p class="text-sm font-medium text-fg-muted">
                                        {translate(Phrase.BlobCount, {
                                            count: loadedBlobIds().length,
                                        })}
                                    </p>

                                    <Show
                                        when={loadedBlobIds().length > 0}
                                        fallback={
                                            <div class="rounded-3xl border border-dashed border-surface-raised-strong-line p-6 text-center">
                                                <ImagesIcon class="mx-auto mb-2 size-8 text-fg-subtle" />
                                                <p class="font-medium text-fg">
                                                    {translate(
                                                        Phrase.NoBlobsYet,
                                                        undefined,
                                                    )}
                                                </p>
                                                <p class="mt-1 text-sm text-fg-muted">
                                                    {translate(
                                                        Phrase.NoBlobsYetDescription,
                                                        undefined,
                                                    )}
                                                </p>
                                            </div>
                                        }
                                    >
                                        <div class="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-3">
                                            <For each={loadedBlobIds()}>
                                                {blobId => (
                                                    <BlobCard
                                                        client={client()}
                                                        blobId={blobId}
                                                        knowledgePath={localKnowledgePath()}
                                                        onReload={reload}
                                                        onActionError={
                                                            setActionError
                                                        }
                                                    />
                                                )}
                                            </For>
                                        </div>
                                    </Show>
                                </Show>
                            </>
                        )}
                    </Show>
                </Loading>

                <input
                    ref={element => (fileInput = element)}
                    class="hidden"
                    type="file"
                    multiple
                    tabindex={-1}
                    aria-hidden="true"
                    onChange={event => {
                        const files = Array.from(
                            event.currentTarget.files ?? [],
                        );
                        event.currentTarget.value = "";

                        if (files.length > 0) void upload.run(files);
                    }}
                />
            </ContentColumn>
        </div>
    );
};
