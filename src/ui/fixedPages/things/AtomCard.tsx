import {Button} from "@kobalte/core/button";

import type {Atom} from "@/model/atoms";
import {createAtomName} from "@/ui/objects/atoms/createAtomName";

export default (props: {
    readonly atom: Atom;
    readonly selectedAtom: Atom | undefined;
    readonly setSelectedAtom: (atom: Atom | undefined) => void;
}) => {
    const name = createAtomName(() => props.atom);

    const isSelected = () => props.selectedAtom?.value === props.atom.value;

    return (
        <Button
            onClick={() => {
                // Toggle
                if (!isSelected()) {
                    props.setSelectedAtom(props.atom);
                } else {
                    props.setSelectedAtom(undefined);
                }
            }}
            class={[
                "flex size-24 flex-col items-center justify-center gap-1 overflow-hidden rounded-2xl border p-2 text-center",
                isSelected()
                    ? "border-primary bg-primary-subtle"
                    : "border-surface-raised-line bg-surface-raised hover:border-surface-raised-strong-line hover:bg-surface-raised-strong",
            ]}
        >
            <span class="line-clamp-3 w-full text-sm leading-tight font-medium break-all">
                {name() ?? String(props.atom.value)}
            </span>
        </Button>
    );
};
