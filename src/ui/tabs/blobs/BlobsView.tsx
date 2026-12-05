import CheckIcon from "@lucide/solid/icons/check";
import DownloadIcon from "@lucide/solid/icons/download";
import ExternalLinkIcon from "@lucide/solid/icons/external-link";
import FileIcon from "@lucide/solid/icons/file";
import ImagesIcon from "@lucide/solid/icons/images";
import LoaderCircleIcon from "@lucide/solid/icons/loader-circle";
import RefreshCwIcon from "@lucide/solid/icons/refresh-cw";
import UploadIcon from "@lucide/solid/icons/upload";
import {
    createMemo,
    createSignal,
    Errored,
    For,
    Loading,
    onCleanup,
    refresh,
    Show,
} from "solid-js";

import type {ConnectionClient} from "@/connect";
import type {JsonBlobId} from "@/connect/wire";
import {useConnectionState, useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import CopyIcon from "@/ui/icons/actions/CopyIcon";
import Button, {ButtonSeverity} from "@/ui/reuse/Button";
import {createAsyncAction} from "@/ui/reuse/createAsyncAction";
import ErrorNotice from "@/ui/reuse/ErrorNotice";
import {errorMessage} from "@/util";

/**
 * How long the copy action shows its confirmation, in ms.
 */
const COPIED_FEEDBACK_DURATION = 2000;

const shortId = (id: JsonBlobId): string => id.slice(0, 12);

const iconActionClass =
    "flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-2xl hover:bg-surface-hover";

const BlobCard = (props: {client: ConnectionClient; blobId: JsonBlobId}) => {
    const translate = useTranslate();

    const url = createMemo(() => props.client.blobUrl(props.blobId));
    const [previewFailed, setPreviewFailed] = createSignal(false);
    const [copied, setCopied] = createSignal(false);

    let copiedTimeout: ReturnType<typeof setTimeout> | undefined;

    onCleanup(() => clearTimeout(copiedTimeout));

    const copyUrl = () => {
        void navigator.clipboard
            .writeText(url())
            .then(() => {
                setCopied(true);
                clearTimeout(copiedTimeout);
                copiedTimeout = setTimeout(
                    () => setCopied(false),
                    COPIED_FEEDBACK_DURATION,
                );
            })
            .catch(error => {
                console.error("failed to copy blob url", error);
            });
    };

    const openLabel = () => translate(Phrase.OpenBlob, undefined);
    const downloadLabel = () => translate(Phrase.DownloadBlob, undefined);
    const copyLabel = () =>
        translate(
            copied() ? Phrase.BlobUrlCopied : Phrase.CopyBlobUrl,
            undefined,
        );

    return (
        <div class="flex min-w-0 flex-col gap-2 rounded-3xl border border-line-subtle bg-surface-sunken p-2">
            <div class="flex aspect-square items-center justify-center overflow-hidden rounded-2xl bg-surface-control">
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

            <p
                class="truncate px-1 font-mono text-xs text-fg-muted"
                title={props.blobId}
            >
                {shortId(props.blobId)}
            </p>

            <div class="flex items-center gap-1">
                <a
                    class={`${iconActionClass} text-fg-muted`}
                    href={url()}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={openLabel()}
                    aria-label={openLabel()}
                >
                    <ExternalLinkIcon />
                </a>
                <a
                    class={`${iconActionClass} text-fg-muted`}
                    href={url()}
                    download={props.blobId}
                    title={downloadLabel()}
                    aria-label={downloadLabel()}
                >
                    <DownloadIcon />
                </a>
                <button
                    type="button"
                    class={`${iconActionClass} ${copied() ? "text-success-fg" : "text-fg-muted"}`}
                    title={copyLabel()}
                    aria-label={copyLabel()}
                    onClick={copyUrl}
                >
                    <Show when={copied()} fallback={<CopyIcon />}>
                        <CheckIcon />
                    </Show>
                </button>
            </div>
        </div>
    );
};

export default () => {
    const [connections] = useConnectionState();
    const translate = useTranslate();

    let fileInput: HTMLInputElement | undefined;

    const blobs = createMemo<JsonBlobId[]>(async () => {
        const client = connections().connectionClient;
        if (!client) return [];

        return (await client.blobIds()).sort();
    });

    const reload = () => {
        void refresh(blobs).catch(() => {});
    };

    const upload = createAsyncAction(async (files: readonly File[]) => {
        const client = connections().connectionClient;
        if (!client || files.length === 0) return;

        try {
            for (const file of files) {
                const data = new Uint8Array(await file.arrayBuffer());
                await client.putBlob(data);
            }
        } finally {
            // A later file may fail after earlier ones were stored, so refresh
            // even on failure. The view or the connection may also have been
            // replaced while the upload was in flight; in that case the list
            // has already reloaded itself, so only refresh the same client.
            if (connections().connectionClient === client) reload();
        }
    });

    const openFilePicker = () => {
        fileInput?.click();
    };

    const uploadLabel = () =>
        translate(
            upload.pending() ? Phrase.UploadingBlobs : Phrase.UploadBlobs,
            undefined,
        );

    return (
        <div class="mx-auto my-2 flex min-h-0 w-full max-w-3xl min-w-0 grow flex-col gap-4 overflow-y-auto rounded-4xl border border-line-subtle bg-surface-panel p-4">
            <div class="flex flex-wrap items-center gap-2">
                <ImagesIcon />
                <h2 class="text-2xl font-semibold tracking-tight text-fg-strong">
                    {translate(Phrase.Blobs, undefined)}
                </h2>
                <div class="ml-auto flex items-center gap-2">
                    <Button
                        severity={ButtonSeverity.Secondary}
                        class="flex size-9 items-center justify-center"
                        disabled={
                            upload.pending() || !connections().isConnected()
                        }
                        title={translate(Phrase.LoadBlobs, undefined)}
                        aria-label={translate(Phrase.LoadBlobs, undefined)}
                        onClick={reload}
                    >
                        <RefreshCwIcon />
                    </Button>
                    <Button
                        class="flex items-center gap-0.5"
                        disabled={
                            upload.pending() || !connections().isConnected()
                        }
                        onClick={openFilePicker}
                    >
                        <Show when={upload.pending()} fallback={<UploadIcon />}>
                            <LoaderCircleIcon class="animate-spin" />
                        </Show>
                        <span class="pr-1">{uploadLabel()}</span>
                    </Button>
                </div>
            </div>

            <p class="text-fg-muted">
                {translate(Phrase.BlobGallery, undefined)}
            </p>

            <Show when={upload.error()}>
                {error => (
                    <ErrorNotice
                        error={error()}
                        title={Phrase.BlobUploadFailed}
                    />
                )}
            </Show>

            <Loading
                on={connections().connectionClient}
                fallback={translate(Phrase.Loading, undefined)}
            >
                <Errored
                    fallback={error => {
                        // A function fallback suppresses the boundary's own
                        // console log, so keep the error visible there.
                        console.error(error());

                        return (
                            <ErrorNotice
                                error={errorMessage(error())}
                                title={Phrase.BlobsLoadFailed}
                                onRetry={reload}
                            />
                        );
                    }}
                >
                    <Show when={connections().connectionClient}>
                        {client => (
                            <>
                                <p class="text-sm font-medium text-fg-muted">
                                    {translate(Phrase.BlobCount, {
                                        count: blobs().length,
                                    })}
                                </p>

                                <Show
                                    when={blobs().length > 0}
                                    fallback={
                                        <div class="rounded-3xl border border-dashed border-line-strong p-6 text-center">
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
                                        <For each={blobs()}>
                                            {blobId => (
                                                <BlobCard
                                                    client={client()}
                                                    blobId={blobId}
                                                />
                                            )}
                                        </For>
                                    </div>
                                </Show>
                            </>
                        )}
                    </Show>
                </Errored>
            </Loading>

            <input
                ref={element => (fileInput = element)}
                class="hidden"
                type="file"
                multiple
                tabindex={-1}
                aria-hidden="true"
                onChange={event => {
                    const files = Array.from(event.currentTarget.files ?? []);
                    event.currentTarget.value = "";

                    if (files.length > 0) void upload.run(files);
                }}
            />
        </div>
    );
};
