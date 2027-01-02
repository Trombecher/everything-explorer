import {Marked, type Token, type Tokens} from "marked";

import {DocLinkKind, resolveDocLink} from "./navigation";

const escapeAttribute = (value: string): string =>
    value
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

const plainText = (tokens: readonly Token[] | undefined): string =>
    (tokens ?? [])
        .map(token => {
            if (token.type === "br") return " ";

            if ("tokens" in token && token.tokens !== undefined) {
                return plainText(token.tokens);
            }

            if ("text" in token && typeof token.text === "string") {
                return token.text;
            }

            return "";
        })
        .join("");

/**
 * Creates a GitHub-style heading slugger.
 *
 * Duplicate headings receive the same numeric suffix GitHub gives them.
 */
export const createSlugger = (): ((text: string) => string) => {
    const counts = new Map<string, number>();

    return text => {
        const base = text
            .toLowerCase()
            .trim()
            .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, "")
            .replace(/\s+/g, "-");
        const count = counts.get(base) ?? 0;
        counts.set(base, count + 1);

        return count === 0 ? base : `${base}-${count}`;
    };
};

/**
 * Renders one bundled documentation file to HTML.
 *
 * Headings receive stable ids for in-document links. Unresolved links are
 * rendered as plain text so unsafe or missing targets are never clickable.
 */
export const renderDocMarkdown = (
    currentDocId: string,
    markdown: string,
): string => {
    const slug = createSlugger();

    const marked = new Marked({
        gfm: true,
        renderer: {
            heading(token: Tokens.Heading) {
                const id = slug(plainText(token.tokens));
                const content = this.parser.parseInline(token.tokens);

                return `<h${token.depth} id="${escapeAttribute(id)}">${content}</h${token.depth}>\n`;
            },
            link(token: Tokens.Link) {
                const resolved = resolveDocLink(currentDocId, token.href);
                const content = this.parser.parseInline(token.tokens);

                if (resolved.kind === DocLinkKind.Unresolved) return content;

                const title =
                    token.title === null || token.title === undefined
                        ? ""
                        : ` title="${escapeAttribute(token.title)}"`;
                const external =
                    resolved.kind === DocLinkKind.External
                    || resolved.kind === DocLinkKind.Source;

                return `<a href="${escapeAttribute(token.href)}"${title}${external ? ' target="_blank" rel="noopener noreferrer"' : ""}>${content}</a>`;
            },
        },
    });

    return marked.parse(markdown, {async: false});
};
