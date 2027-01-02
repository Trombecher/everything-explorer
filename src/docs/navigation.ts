import {
    docsSourceRepositoryUrl,
    docsSourceRevision,
    generatedDocs,
    type GeneratedDoc,
} from "./generatedDocs";

export type Doc = GeneratedDoc;

export const docById: ReadonlyMap<string, Doc> = new Map(
    generatedDocs.map(doc => [doc.id, doc]),
);

/**
 * The document shown when the documentation page opens.
 *
 * The docs root README is the introduction. If it is missing for some reason,
 * the first generated document is used instead.
 */
export const defaultDocId: string | undefined =
    docById.get("README.md")?.id ?? generatedDocs[0]?.id;

export namespace DocGroup {
    export const Introduction = Symbol();
    export const Guide = Symbol();
    export const Specifications = Symbol();
    export const Agent = Symbol();
    export const Design = Symbol();
    export const Other = Symbol();
}

export type DocGroup =
    | typeof DocGroup.Introduction
    | typeof DocGroup.Guide
    | typeof DocGroup.Specifications
    | typeof DocGroup.Agent
    | typeof DocGroup.Design
    | typeof DocGroup.Other;

export const docGroupOrder: readonly DocGroup[] = [
    DocGroup.Introduction,
    DocGroup.Guide,
    DocGroup.Specifications,
    DocGroup.Agent,
    DocGroup.Design,
    DocGroup.Other,
];

export const docGroupOf = (docId: string): DocGroup => {
    const separator = docId.indexOf("/");
    if (separator === -1) return DocGroup.Introduction;

    switch (docId.slice(0, separator)) {
        case "public":
            return DocGroup.Guide;
        case "spec":
            return DocGroup.Specifications;
        case "agent":
            return DocGroup.Agent;
        case "design":
            return DocGroup.Design;
        default:
            return DocGroup.Other;
    }
};

export type DocNavGroup = {
    readonly group: DocGroup;
    readonly docs: readonly Doc[];
};

const isReadme = (doc: Doc): boolean =>
    doc.id === "README.md" || doc.id.endsWith("/README.md");

const compareDocs = (a: Doc, b: Doc): number => {
    if (isReadme(a) !== isReadme(b)) return isReadme(a) ? -1 : 1;

    return a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
};

const groups: DocNavGroup[] = [];

for (const group of docGroupOrder) {
    const docs = generatedDocs
        .filter(doc => docGroupOf(doc.id) === group)
        .sort(compareDocs);

    if (docs.length > 0) groups.push({group, docs});
}

export const docNavGroups: readonly DocNavGroup[] = groups;

export namespace DocLinkKind {
    export const Document = Symbol();
    export const Anchor = Symbol();
    export const External = Symbol();
    export const Source = Symbol();
    export const Unresolved = Symbol();
}

export type DocLink =
    | {
          readonly kind: typeof DocLinkKind.Document;
          readonly docId: string;
          readonly anchor: string | undefined;
      }
    | {readonly kind: typeof DocLinkKind.Anchor; readonly anchor: string}
    | {readonly kind: typeof DocLinkKind.External; readonly url: string}
    | {readonly kind: typeof DocLinkKind.Source; readonly url: string}
    | {readonly kind: typeof DocLinkKind.Unresolved};

const InvalidEncoding = Symbol();

const decode = (value: string): string | typeof InvalidEncoding => {
    try {
        return decodeURIComponent(value);
    } catch {
        // Malformed percent escapes are invalid input, not a crash.
        return InvalidEncoding;
    }
};

const absoluteScheme = /^[a-zA-Z][a-zA-Z\d+.-]*:/;

const isExternalUrl = (url: string): boolean => {
    try {
        const parsed = new URL(url);
        return (
            parsed.protocol === "http:"
            || parsed.protocol === "https:"
            || parsed.protocol === "mailto:"
        );
    } catch {
        return false;
    }
};

const encodePath = (segments: readonly string[]): string =>
    segments.map(encodeURIComponent).join("/");

/**
 * Resolves a link from a bundled document.
 *
 * Document-relative links stay inside the bundled docs when they point at
 * another known document; links that leave the docs directory become source
 * links into the pinned Everything repository. Links to unknown files and
 * unsafe URL schemes are unresolved.
 */
export const resolveDocLink = (currentDocId: string, href: string): DocLink => {
    const trimmed = href.trim();
    if (trimmed.length === 0) return {kind: DocLinkKind.Unresolved};

    if (trimmed.startsWith("#")) {
        const anchor = decode(trimmed.slice(1));
        if (anchor === InvalidEncoding) return {kind: DocLinkKind.Unresolved};

        return {kind: DocLinkKind.Anchor, anchor};
    }

    if (absoluteScheme.test(trimmed)) {
        return isExternalUrl(trimmed)
            ? {kind: DocLinkKind.External, url: trimmed}
            : {kind: DocLinkKind.Unresolved};
    }

    const hashIndex = trimmed.indexOf("#");
    const beforeHash = hashIndex === -1 ? trimmed : trimmed.slice(0, hashIndex);
    const rawAnchor =
        hashIndex === -1 ? undefined : trimmed.slice(hashIndex + 1);
    const queryIndex = beforeHash.indexOf("?");
    const rawPath =
        queryIndex === -1 ? beforeHash : beforeHash.slice(0, queryIndex);

    const path = decode(rawPath);
    if (path === InvalidEncoding) return {kind: DocLinkKind.Unresolved};

    const anchor = rawAnchor === undefined ? undefined : decode(rawAnchor);
    if (anchor === InvalidEncoding) return {kind: DocLinkKind.Unresolved};

    if (path.length === 0) {
        return anchor === undefined
            ? {kind: DocLinkKind.Unresolved}
            : {kind: DocLinkKind.Anchor, anchor};
    }

    const base = ["docs", ...currentDocId.split("/").slice(0, -1)];
    const target = path.startsWith("/")
        ? ["docs", ...path.slice(1).split("/")]
        : [...base, ...path.split("/")];
    const normalized: string[] = [];

    for (const segment of target) {
        if (segment.length === 0 || segment === ".") continue;

        if (segment === "..") {
            if (normalized.length === 0) return {kind: DocLinkKind.Unresolved};
            normalized.pop();
        } else {
            normalized.push(segment);
        }
    }

    if (normalized[0] !== "docs") {
        if (
            docsSourceRepositoryUrl.length === 0
            || docsSourceRevision.length === 0
        ) {
            return {kind: DocLinkKind.Unresolved};
        }

        const repositoryPath = normalized;
        if (repositoryPath.length === 0) return {kind: DocLinkKind.Unresolved};

        const last = repositoryPath.at(-1);
        // The length check above proves an element exists at the end.
        if (last === undefined) return {kind: DocLinkKind.Unresolved};

        const isFile = last.includes(".");
        const url = `${docsSourceRepositoryUrl}/${isFile ? "blob" : "tree"}/${docsSourceRevision}/${encodePath(repositoryPath)}`;

        return {kind: DocLinkKind.Source, url};
    }

    const docId = normalized.slice(1).join("/");
    if (!docById.has(docId)) return {kind: DocLinkKind.Unresolved};

    return {kind: DocLinkKind.Document, docId, anchor};
};
