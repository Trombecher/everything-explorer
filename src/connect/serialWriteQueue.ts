/**
 * One queue per view. A rejected operation must not block later writes.
 */
export const createSerialWriteQueue = () => {
    let tail: Promise<void> = Promise.resolve();

    return function serialize<T>(operation: () => Promise<T>): Promise<T> {
        const result = tail.then(operation);
        tail = result.then(
            () => undefined,
            () => undefined,
        );
        return result;
    };
};
