import type {StoredAppState} from "@/state/stored";

/**
 * Coalesces snapshots and waits for each write before starting the next.
 */
export const createSettingsWriter = (
    write: (state: StoredAppState) => void | Promise<void>,
    reportFailure: (cause: unknown) => void,
) => {
    let pending: StoredAppState | undefined;
    let writing = false;

    const drain = async () => {
        while (pending !== undefined) {
            const state = pending;
            pending = undefined;

            try {
                await write(state);
            } catch (cause) {
                reportFailure(cause);
            }
        }

        writing = false;
    };

    return (state: StoredAppState) => {
        pending = state;
        if (writing) return;

        writing = true;
        // Keep the final scheduled write alive if its reactive owner disposes.
        queueMicrotask(() => void drain());
    };
};
