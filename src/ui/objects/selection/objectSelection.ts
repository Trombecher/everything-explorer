import type {DeepReadonly} from "@/util";

export type ObjectSelectionPath = readonly number[];

export type ObjectSelectionPathInfo = {
    readonly path: ObjectSelectionPath;

    /**
     * This is equal or smaller to the path length.
     */
    readonly effectiveLength: number;
};

/**
 * The cursor of an object view tree as a value.
 *
 * Instances are immutable. Every change returns a new instance, so a history
 * entry can share its selection without a later navigation editing it in
 * place.
 */
export class ObjectSelection {
    public static initial(): ObjectSelection {
        return new ObjectSelection({path: [], effectiveLength: 0});
    }

    /**
     * A selection that matches no rendered path.
     *
     * This intentionally violates the effective-length invariant: a preview
     * uses it to stay non-editable without needing a cursor.
     */
    public static nonMatching(): ObjectSelection {
        return new ObjectSelection({path: [], effectiveLength: 1});
    }

    private constructor(public readonly pathInfo: ObjectSelectionPathInfo) {}

    /**
     * Whether `path` is the keyboard cursor. This is independent of the DOM
     * focus: the cursor is remembered so that Tab and keyboard navigation can
     * return to the last object, but only the focused object view is
     * highlighted.
     */
    public isCursor(path: DeepReadonly<ObjectSelectionPath>): boolean {
        return (
            path.length === this.pathInfo.effectiveLength
            && path.every((position, i) => position === this.pathInfo.path[i])
        );
    }

    /**
     * The path of the object view at the cursor.
     */
    public cursorPath(): ObjectSelectionPath {
        const {path, effectiveLength} = this.pathInfo;

        return path.slice(0, effectiveLength);
    }

    public withPath(path: DeepReadonly<ObjectSelectionPath>): ObjectSelection {
        if (path.every((position, i) => position === this.pathInfo.path[i])) {
            if (path.length === this.pathInfo.effectiveLength) return this;

            // Path is a prefix of existing -> reduce effective length.
            return new ObjectSelection({
                path: this.pathInfo.path,
                effectiveLength: path.length,
            });
        }

        // Path is not a prefix -> replace entire path.
        return new ObjectSelection({
            path: [...path],
            effectiveLength: path.length,
        });
    }

    public withSelectedParent(): ObjectSelection {
        // Reduce effective length.
        const effectiveLength = Math.max(this.pathInfo.effectiveLength - 1, 0);
        if (effectiveLength === this.pathInfo.effectiveLength) return this;

        return new ObjectSelection({path: this.pathInfo.path, effectiveLength});
    }

    public withSelectedChild(childIndex: number | "previous"): ObjectSelection {
        const {path, effectiveLength} = this.pathInfo;
        const newEffectiveLength = effectiveLength + 1;

        if (
            effectiveLength < path.length
            && (childIndex === "previous"
                || childIndex === path[effectiveLength])
        ) {
            return new ObjectSelection({
                path,
                effectiveLength: newEffectiveLength,
            });
        }

        return new ObjectSelection({
            effectiveLength: newEffectiveLength,
            path: [
                ...path.slice(0, effectiveLength),
                childIndex === "previous" ? 0 : childIndex,
            ],
        });
    }

    public withSelectedPreviousSibling(): ObjectSelection {
        // Decrement last.
        const {path, effectiveLength} = this.pathInfo;
        const current = path[effectiveLength - 1];
        if (current === undefined || current === 0) return this;

        return new ObjectSelection({
            path: [
                ...path.slice(0, effectiveLength - 1),
                Math.max(current - 1, 0),
            ],
            effectiveLength,
        });
    }

    public withSelectedSibling(index: number): ObjectSelection {
        // Replace the last path position.
        const {path, effectiveLength} = this.pathInfo;
        if (effectiveLength === 0) return this;

        return new ObjectSelection({
            path: [...path.slice(0, effectiveLength - 1), index],
            effectiveLength,
        });
    }

    public withSelectedNextSibling(siblingCount: number): ObjectSelection {
        // Increment last position and discard non-effective tail.
        const {path, effectiveLength} = this.pathInfo;
        const current = path[effectiveLength - 1];
        if (current === undefined || current === siblingCount - 1) return this;

        return new ObjectSelection({
            path: [
                ...path.slice(0, effectiveLength - 1),
                Math.min(current + 1, siblingCount - 1),
            ],
            effectiveLength,
        });
    }
}
