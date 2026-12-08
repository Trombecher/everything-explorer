import {assertNever} from "@/util";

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
      };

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
        default:
            return assertNever(failure);
    }
};
