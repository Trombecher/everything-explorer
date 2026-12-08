import {type Accessor, createSignal, getOwner, isDisposed} from "solid-js";

import {errorMessage} from "@/util";

/**
 * The state and trigger of an imperative async operation.
 *
 * Use this for work that starts in an event handler, where `<Errored>` cannot
 * catch the failure. The returned `error` is a user-displayable string (the
 * technical detail) and `run` may be called directly from a handler.
 */
export type AsyncAction<Args extends readonly unknown[]> = {
    /**
     * Whether a run is currently in flight.
     */
    readonly pending: Accessor<boolean>;

    /**
     * The error of the last failed run, or `undefined`.
     */
    readonly error: Accessor<string | undefined>;

    /**
     * Runs the action unless another run is still in flight.
     *
     * The previous error is cleared when a run starts. A failed run resolves
     * after storing its error; it does not reject.
     */
    readonly run: (...args: Args) => Promise<void>;

    /**
     * Drops the last error without running the action again.
     */
    readonly clearError: () => void;
};

/**
 * Wraps an async operation in `pending` / `error` state for event handlers.
 *
 * Expected failures are values, not rejections: the action resolves `void` on
 * success and a failure value otherwise. A non-`undefined` result is therefore
 * the failure, and `describeFailure` turns it into the technical detail that
 * the caller renders under its own translated title.
 *
 * The describer defaults to `errorMessage`, which is suitable for actions that
 * only throw. Actions that can resolve a failure value must pass the matching
 * describer (for example `requestFailureDetail`).
 *
 * Genuine rejections (a proven bug) are still caught and shown through
 * `errorMessage`, so an event-handler action cannot tear down the app.
 *
 * Concurrent and duplicate calls are safe: while a run is in flight, further
 * calls are ignored. This guard is a plain boolean rather than the reactive
 * `pending` accessor because signal reads do not observe a write until the next
 * flush. It therefore also protects two calls made in the same task.
 */
export const createAsyncAction = <
    Args extends readonly unknown[],
    Failure = never,
>(
    action: (...args: Args) => Promise<void | Failure>,
    describeFailure: (failure: Failure) => string = errorMessage,
): AsyncAction<Args> => {
    const owner = getOwner();
    const [pending, setPending] = createSignal(false);
    const [error, setError] = createSignal<string | undefined>();

    let running = false;

    const update = (write: () => void) => {
        // The owning component may have been disposed while the request was in
        // flight. Do not write into a dead scope.
        if (owner === null || !isDisposed(owner)) write();
    };

    const run = async (...args: Args) => {
        if (running) return;

        running = true;
        update(() => {
            setPending(true);
            setError(undefined);
        });

        try {
            const result = await action(...args);

            // `undefined` means "no failure"; any other resolved value is the
            // failure value described by the caller.
            if (result !== undefined) {
                update(() => setError(describeFailure(result)));
            }
        } catch (cause) {
            update(() => setError(errorMessage(cause)));
        } finally {
            running = false;
            update(() => setPending(false));
        }
    };

    const clearError = () => {
        update(() => setError(undefined));
    };

    return {pending, error, run, clearError};
};
