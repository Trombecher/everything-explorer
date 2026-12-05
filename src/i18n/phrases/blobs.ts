const Blobs = Symbol();
const BlobGallery = Symbol();
const UploadBlobs = Symbol();
const UploadingBlobs = Symbol();
const MovingBlobs = Symbol();
const UploadBlobsFromFileSystem = Symbol();
const MoveBlobsFromFileSystem = Symbol();
const NoBlobsYet = Symbol();
const NoBlobsYetDescription = Symbol();
const BlobUploadFailed = Symbol();
const BlobMoveFailed = Symbol();
const BlobActionFailed = Symbol();
const BlobsLoadFailed = Symbol();
const LoadBlobs = Symbol();
const BlobActions = Symbol();
const MoveBlobToTrash = Symbol();
const MoveBlobOutOfStorage = Symbol();
const DownloadBlob = Symbol();
const CopyBlobId = Symbol();
const BlobIdCopied = Symbol();
const BlobPreviewUnavailable = Symbol();
const BlobCount = Symbol();

export const blobPhrases = {
    Blobs,
    BlobGallery,
    UploadBlobs,
    UploadingBlobs,
    MovingBlobs,
    UploadBlobsFromFileSystem,
    MoveBlobsFromFileSystem,
    NoBlobsYet,
    NoBlobsYetDescription,
    BlobUploadFailed,
    BlobMoveFailed,
    BlobActionFailed,
    BlobsLoadFailed,
    LoadBlobs,
    BlobActions,
    MoveBlobToTrash,
    MoveBlobOutOfStorage,
    DownloadBlob,
    CopyBlobId,
    BlobIdCopied,
    BlobPreviewUnavailable,
    BlobCount,
} as const;

export type BlobsTranslationArguments = {
    [Blobs]: undefined;
    [BlobGallery]: undefined;
    [UploadBlobs]: undefined;
    [UploadingBlobs]: undefined;
    [MovingBlobs]: undefined;
    [UploadBlobsFromFileSystem]: undefined;
    [MoveBlobsFromFileSystem]: undefined;
    [NoBlobsYet]: undefined;
    [NoBlobsYetDescription]: undefined;
    [BlobUploadFailed]: undefined;
    [BlobMoveFailed]: undefined;
    [BlobActionFailed]: undefined;
    [BlobsLoadFailed]: undefined;
    [LoadBlobs]: undefined;
    [BlobActions]: undefined;
    [MoveBlobToTrash]: undefined;
    [MoveBlobOutOfStorage]: undefined;
    [DownloadBlob]: undefined;
    [CopyBlobId]: undefined;
    [BlobIdCopied]: undefined;
    [BlobPreviewUnavailable]: undefined;
    [BlobCount]: {count: number};
};
