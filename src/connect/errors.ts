import z from "zod";

import {assertNever, errorMessage} from "@/util";

/**
 * An expected failure of a request against a knowledge server.
 *
 * Failures carry data instead of a message so that the UI can map them to
 * translated phrases. The `Network`, `HttpStatus` and `MalformedResponse`
 * variants distinguish "the request never produced a response", "the server
 * rejected the request" and "the response did not have the expected shape".
 */
export namespace RequestFailure {
    export const Network = Symbol();
    export const HttpStatus = Symbol();
    export const MalformedResponse = Symbol();
    /**
     * The request was made on a client that has been retired.
     *
     * A retired client is stale: its connection is being switched, stopped or
     * removed, so new requests must fail fast instead of touching the network.
     */
    export const Retired = Symbol();
}

export type RequestFailure =
    | {readonly kind: typeof RequestFailure.Network; readonly cause: unknown}
    | {
          readonly kind: typeof RequestFailure.HttpStatus;
          readonly status: number;
          readonly body: string;
      }
    | {
          readonly kind: typeof RequestFailure.MalformedResponse;
          readonly details: string;
      }
    | {readonly kind: typeof RequestFailure.Retired};

/**
 * Checks whether a value is a request failure.
 *
 * Request failures and other result unions (for example the validation result)
 * both discriminate on a symbol, so this checks the concrete failure symbols
 * instead of the type of the discriminant.
 */
export const isRequestFailure = (value: unknown): value is RequestFailure => {
    if (typeof value !== "object" || value === null || !("kind" in value)) {
        return false;
    }

    const kind = value.kind;
    return (
        kind === RequestFailure.Network
        || kind === RequestFailure.HttpStatus
        || kind === RequestFailure.MalformedResponse
        || kind === RequestFailure.Retired
    );
};

/**
 * Checks whether a value is the failure of a request on a retired client.
 *
 * Views use this to treat such a failure as stale work instead of showing an
 * error notice.
 */
export const isRetiredFailure = (
    value: unknown,
): value is {readonly kind: typeof RequestFailure.Retired} =>
    isRequestFailure(value) && value.kind === RequestFailure.Retired;

/**
 * A failure caused by a transport problem, for example a rejected connection or
 * a body that could not be read.
 */
export const networkFailure = (cause: unknown): RequestFailure => ({
    kind: RequestFailure.Network,
    cause,
});

/**
 * A failure of a response that did not match its expected shape.
 */
export const malformedResponse = (details: string): RequestFailure => ({
    kind: RequestFailure.MalformedResponse,
    details,
});

/**
 * A failure of a response with a non-success status.
 *
 * The body is read on a best-effort basis: the status is the primary
 * diagnostic, and an unreadable body (the connection may already be broken) is
 * reported as empty instead of surfacing a second failure.
 */
export const httpStatusFailure = async (
    response: Response,
): Promise<RequestFailure> => {
    let body = "";
    try {
        body = await response.text();
    } catch {
        // See above: an unreadable body leaves the diagnostic empty.
    }
    return {kind: RequestFailure.HttpStatus, status: response.status, body};
};

/**
 * Performs a request and returns the response or a network failure.
 */
export const requestResponse = async (
    input: string,
    init?: RequestInit,
): Promise<Response | RequestFailure> => {
    try {
        return await fetch(input, init);
    } catch (error) {
        return networkFailure(error);
    }
};

/**
 * Reads the text body of a response, translating a transport failure.
 */
export const readResponseText = async (
    response: Response,
): Promise<string | RequestFailure> => {
    try {
        return await response.text();
    } catch (error) {
        return networkFailure(error);
    }
};

/**
 * Reads the binary body of a response, translating a transport failure.
 */
export const readResponseBytes = async (
    response: Response,
): Promise<ArrayBuffer | RequestFailure> => {
    try {
        return await response.arrayBuffer();
    } catch (error) {
        return networkFailure(error);
    }
};

const parseJsonValue = <T>(
    json: unknown,
    schema: z.ZodType<T>,
): T | RequestFailure => {
    const parsed = schema.safeParse(json);
    if (!parsed.success) {
        return malformedResponse(
            `unexpected response shape: ${z.prettifyError(parsed.error)}`,
        );
    }
    return parsed.data;
};

/**
 * Parses JSON text with the given schema.
 *
 * Both invalid JSON and a schema mismatch are expected failures of a remote
 * response, so they resolve to a malformed-response failure.
 */
export const parseJsonText = <T>(
    text: string,
    schema: z.ZodType<T>,
): T | RequestFailure => {
    let json: unknown;
    try {
        json = JSON.parse(text);
    } catch (error) {
        return malformedResponse(`invalid JSON: ${errorMessage(error)}`);
    }
    return parseJsonValue(json, schema);
};

/**
 * Parses one line of a JSON-lines stream with the given schema.
 */
export const parseJsonLine = <T>(
    line: string,
    schema: z.ZodType<T>,
): T | RequestFailure => parseJsonText(line, schema);

/**
 * Reads and parses the JSON body of a response.
 *
 * A transport failure while reading the body becomes a network failure, while
 * invalid JSON or a schema mismatch becomes a malformed-response failure.
 */
export const parseJsonResponse = async <T>(
    response: Response,
    schema: z.ZodType<T>,
): Promise<T | RequestFailure> => {
    let text: string;
    try {
        text = await response.text();
    } catch (error) {
        return networkFailure(error);
    }
    return parseJsonText(text, schema);
};

/**
 * The display data of a request failure.
 *
 * Each variant names the phrase the UI should translate and carries the values
 * that the phrase interpolates. This module deliberately does not import the
 * i18n module, so the UI owns the mapping from these variants to phrases.
 */
export namespace RequestFailureDescription {
    export const Network = Symbol();
    export const HttpStatus = Symbol();
    export const MalformedResponse = Symbol();
    export const Retired = Symbol();
}

export type RequestFailureDescription =
    | {
          readonly kind: typeof RequestFailureDescription.Network;
          readonly cause: unknown;
      }
    | {
          readonly kind: typeof RequestFailureDescription.HttpStatus;
          readonly status: number;
          readonly body: string;
      }
    | {
          readonly kind: typeof RequestFailureDescription.MalformedResponse;
          readonly details: string;
      }
    | {readonly kind: typeof RequestFailureDescription.Retired};

/**
 * Converts a request failure into the data that the UI maps to a phrase.
 */
export const describeRequestFailure = (
    failure: RequestFailure,
): RequestFailureDescription => {
    switch (failure.kind) {
        case RequestFailure.Network:
            return {
                kind: RequestFailureDescription.Network,
                cause: failure.cause,
            };
        case RequestFailure.HttpStatus:
            return {
                kind: RequestFailureDescription.HttpStatus,
                status: failure.status,
                body: failure.body,
            };
        case RequestFailure.MalformedResponse:
            return {
                kind: RequestFailureDescription.MalformedResponse,
                details: failure.details,
            };
        case RequestFailure.Retired:
            return {kind: RequestFailureDescription.Retired};
        default:
            return assertNever(failure);
    }
};

/**
 * Formats a request failure as a technical detail for display.
 *
 * This is the last-resort detail shown under a translated title, like
 * `errorMessage`; it is not a user-facing phrase. Views that show a request
 * failure must render a translated title next to this string.
 */
export const requestFailureDetail = (failure: RequestFailure): string => {
    const description = describeRequestFailure(failure);

    switch (description.kind) {
        case RequestFailureDescription.Network:
            return `network request failed: ${errorMessage(description.cause)}`;
        case RequestFailureDescription.HttpStatus:
            return description.body.length === 0
                ? `the server responded with status ${description.status}`
                : `the server responded with status ${description.status}: ${description.body}`;
        case RequestFailureDescription.MalformedResponse:
            return `the server response was malformed: ${description.details}`;
        case RequestFailureDescription.Retired:
            return "the connection client has been retired";
        default:
            return assertNever(description);
    }
};
