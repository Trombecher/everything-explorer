import {Marked, type Token} from "marked";
import {describe, expect, it} from "vitest";

import {docsSourceRevision} from "./generatedDocs";
import {createSlugger, renderDocMarkdown} from "./markdown";
import {
    DocGroup,
    DocLinkKind,
    defaultDocId,
    docById,
    docGroupOf,
    docNavGroups,
    resolveDocLink,
} from "./navigation";

const sourceBase = `https://github.com/Trombecher/everything`;

describe("documentation navigation", () => {
    it("starts with the docs introduction", () => {
        expect(defaultDocId).toBe("README.md");
    });

    it("groups documents by their directory", () => {
        expect(docGroupOf("README.md")).toBe(DocGroup.Introduction);
        expect(docGroupOf("public/1 - Objects.md")).toBe(DocGroup.Guide);
        expect(docGroupOf("spec/Blob Store.md")).toBe(DocGroup.Specifications);
        expect(docGroupOf("agent/README.md")).toBe(DocGroup.Agent);
        expect(docGroupOf("design/Set Models.md")).toBe(DocGroup.Design);
        expect(docGroupOf("other/notes.md")).toBe(DocGroup.Other);

        const guide = docNavGroups.find(
            group => group.group === DocGroup.Guide,
        );
        expect(guide?.docs.map(doc => doc.id)).toEqual([
            "public/1 - Objects.md",
            "public/2 - Knowledge.md",
            "public/3 - Computation.md",
            "public/4 - Validation.md",
            "public/5 - Common Models.md",
            "public/6 - Across Knowledges.md",
            "public/7 - Design Decisions.md",
        ]);
    });

    it("resolves document links with percent escapes and anchors", () => {
        expect(
            resolveDocLink(
                "README.md",
                "spec/File%20Format%20v1.md#4-file-layout",
            ),
        ).toEqual({
            kind: DocLinkKind.Document,
            docId: "spec/File Format v1.md",
            anchor: "4-file-layout",
        });

        expect(
            resolveDocLink(
                "agent/README.md",
                "../public/1%20-%20Objects.md#model-of-itself",
            ),
        ).toEqual({
            kind: DocLinkKind.Document,
            docId: "public/1 - Objects.md",
            anchor: "model-of-itself",
        });
    });

    it("resolves anchors, external URLs, and source links", () => {
        expect(
            resolveDocLink("spec/Blob Store.md", "#5-directory-layout"),
        ).toEqual({kind: DocLinkKind.Anchor, anchor: "5-directory-layout"});

        expect(resolveDocLink("README.md", "https://example.com/docs")).toEqual(
            {kind: DocLinkKind.External, url: "https://example.com/docs"},
        );

        const file = resolveDocLink(
            "agent/README.md",
            "../../crates/everything_client/src/client/mod.rs",
        );
        expect(file).toEqual({
            kind: DocLinkKind.Source,
            url: `${sourceBase}/blob/${docsSourceRevision}/crates/everything_client/src/client/mod.rs`,
        });

        const directory = resolveDocLink(
            "agent/README.md",
            "../../crates/everything_server",
        );
        expect(directory).toEqual({
            kind: DocLinkKind.Source,
            url: `${sourceBase}/tree/${docsSourceRevision}/crates/everything_server`,
        });
    });

    it("resolves every link in the bundled docs", () => {
        const marked = new Marked();

        const collectLinks = (tokens: readonly Token[], out: string[]) => {
            for (const token of tokens) {
                if (token.type === "link") out.push(token.href);
                if ("tokens" in token && token.tokens !== undefined) {
                    collectLinks(token.tokens, out);
                }
            }
        };

        for (const doc of docById.values()) {
            const links: string[] = [];
            collectLinks(marked.lexer(doc.content, {}), links);

            for (const href of links) {
                expect(
                    resolveDocLink(doc.id, href).kind,
                    `${doc.id} -> ${href}`,
                ).not.toBe(DocLinkKind.Unresolved);
            }
        }
    });

    it("rejects unsafe or missing links", () => {
        expect(resolveDocLink("README.md", "javascript:alert(1)")).toEqual({
            kind: DocLinkKind.Unresolved,
        });
        expect(resolveDocLink("README.md", "missing/file.md")).toEqual({
            kind: DocLinkKind.Unresolved,
        });
        expect(resolveDocLink("README.md", "%E0%A4%A")).toEqual({
            kind: DocLinkKind.Unresolved,
        });
    });
});

describe("documentation markdown", () => {
    it("creates GitHub-style heading slugs", () => {
        const slug = createSlugger();

        expect(slug("7.2 Language Constructs")).toBe("72-language-constructs");
        expect(slug("Duplicate")).toBe("duplicate");
        expect(slug("Duplicate")).toBe("duplicate-1");
    });

    it("renders heading ids and sanitized links", () => {
        const html = renderDocMarkdown(
            "README.md",
            "# Title\n\n## `evaluate`\n\n[spec](spec/Blob%20Store.md)\n\n[bad](javascript:alert(1))\n",
        );

        expect(html).toContain('<h1 id="title">Title</h1>');
        expect(html).toContain('<h2 id="evaluate"><code>evaluate</code></h2>');
        expect(html).toContain('<a href="spec/Blob%20Store.md">spec</a>');
        expect(html).not.toContain("javascript:");
    });

    it("has heading targets for every anchor link in the bundled docs", () => {
        const targets = new Map<string, Set<string>>();

        for (const doc of docById.values()) {
            const html = renderDocMarkdown(doc.id, doc.content);
            const ids = new Set(
                [...html.matchAll(/\sid="([^"]*)"/g)]
                    .map(match => match[1])
                    .filter((id): id is string => id !== undefined),
            );
            targets.set(doc.id, ids);
        }

        for (const doc of docById.values()) {
            const html = renderDocMarkdown(doc.id, doc.content);
            for (const match of html.matchAll(/href="([^"]*)"/g)) {
                const href = match[1];
                if (href === undefined || !href.includes("#")) continue;

                const link = resolveDocLink(
                    doc.id,
                    href.replaceAll("&amp;", "&"),
                );
                if (link.kind === DocLinkKind.Anchor) {
                    expect(
                        targets.get(doc.id)?.has(link.anchor),
                        `${doc.id} -> ${href}`,
                    ).toBe(true);
                } else if (link.kind === DocLinkKind.Document) {
                    expect(
                        link.anchor === undefined
                            || targets.get(link.docId)?.has(link.anchor),
                        `${doc.id} -> ${href}`,
                    ).toBe(true);
                }
            }
        }
    });
});
