const Blobs = Symbol();
const BlobGallery = Symbol();
const UploadBlobs = Symbol();
const UploadingBlobs = Symbol();
const NoBlobsYet = Symbol();
const NoBlobsYetDescription = Symbol();
const BlobUploadFailed = Symbol();
const BlobsLoadFailed = Symbol();
const LoadBlobs = Symbol();
const OpenBlob = Symbol();
const DownloadBlob = Symbol();
const CopyBlobUrl = Symbol();
const BlobUrlCopied = Symbol();
const BlobPreviewUnavailable = Symbol();
const BlobCount = Symbol();

export const blobPhrases = {
    Blobs,
    BlobGallery,
    UploadBlobs,
    UploadingBlobs,
    NoBlobsYet,
    NoBlobsYetDescription,
    BlobUploadFailed,
    BlobsLoadFailed,
    LoadBlobs,
    OpenBlob,
    DownloadBlob,
    CopyBlobUrl,
    BlobUrlCopied,
    BlobPreviewUnavailable,
    BlobCount,
} as const;

export type BlobsTranslationArguments = {
    [Blobs]: undefined;
    [BlobGallery]: undefined;
    [UploadBlobs]: undefined;
    [UploadingBlobs]: undefined;
    [NoBlobsYet]: undefined;
    [NoBlobsYetDescription]: undefined;
    [BlobUploadFailed]: undefined;
    [BlobsLoadFailed]: undefined;
    [LoadBlobs]: undefined;
    [OpenBlob]: undefined;
    [DownloadBlob]: undefined;
    [CopyBlobUrl]: undefined;
    [BlobUrlCopied]: undefined;
    [BlobPreviewUnavailable]: undefined;
    [BlobCount]: {count: number};
};
