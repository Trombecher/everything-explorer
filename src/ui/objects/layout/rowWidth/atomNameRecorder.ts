import type {LayoutOptions} from "../options";

/**
 * The atom names that the currently computed width cache entry depends on.
 */
let nameRecorder: Map<bigint, string | undefined> | undefined;

/**
 * Reads an atom name and records it for the enclosing width cache entry.
 */
export const atomNameOf = (
    options: LayoutOptions,
    value: bigint,
): string | undefined => {
    const name = options.atomName(value);
    nameRecorder?.set(value, name);

    return name;
};

/**
 * Whether the atom names a cached width depends on are still current.
 */
export const namesAreCurrent = (
    names: ReadonlyMap<bigint, string | undefined>,
    layoutOptions: LayoutOptions,
): boolean => {
    for (const [value, name] of names) {
        if (atomNameOf(layoutOptions, value) !== name) return false;
    }

    return true;
};

/**
 * Computes a width while recording the atom names it reads.
 *
 * A parent entry depends on every name its subtree read. Nested cache hits
 * record their names directly into this map; a nested recomputation records
 * into its own map and merges it into the enclosing one.
 */
export const computeWithRecordedAtomNames = (
    compute: () => number,
): {
    readonly width: number;
    readonly names: Map<bigint, string | undefined>;
} => {
    const outerRecorder = nameRecorder;
    const names = new Map<bigint, string | undefined>();
    nameRecorder = names;

    try {
        return {width: compute(), names};
    } finally {
        nameRecorder = outerRecorder;

        if (outerRecorder !== undefined) {
            for (const [value, name] of names) outerRecorder.set(value, name);
        }
    }
};
