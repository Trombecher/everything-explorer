import AtomIcon from "@lucide/solid/icons/atom";

import {useWorkspaceState} from "@/context";
import {ObjectType} from "@/model";
import type {Atom} from "@/model/atoms";
import {TransitionType} from "@/state/app";
import BigIntTextField from "@/ui/reuse/BigIntTextField";

import {createAtomName} from "../../atoms/createAtomName";
import {atomInputWidthInPixels} from "../../layout";

const MAX_ATOM_VALUE = (1n << 128n) - 1n;

export default (props: {
    readonly atom: Atom;
    readonly setAtom: ((newAtom: Atom) => void) | undefined;
}) => {
    const [workspace, requestTransition] = useWorkspaceState();
    const name = createAtomName(() => props.atom);

    /**
     * Selects `atom` in the Things page and switches to that page.
     *
     * The atom search field is the Things page's single source of truth for the
     * selected atom, so writing the id there is enough to both select the atom
     * and open its properties panel once the page is shown.
     */
    const selectInThingsPage = (atom: Atom) => {
        if (workspace().activeConnectionId() === undefined) return;

        void requestTransition({
            type: TransitionType.SetAtomSearchText,
            text: atom.value.toString(),
        });
    };

    const label = () => name() ?? String(props.atom.value);

    return (
        // `contents` keeps the icon and field as direct layout children of the
        // surrounding object view while still giving them a common element for
        // the double-click gesture.
        <span
            class="contents"
            onDblClick={() => selectInThingsPage(props.atom)}
        >
            <AtomIcon class="shrink-0" />
            <BigIntTextField
                value={props.atom.value}
                setValue={
                    props.setAtom
                    && (value => {
                        props.setAtom?.({type: ObjectType.Atom, value});
                    })
                }
                formatValue={() => label()}
                isValid={value => value >= 0n && value <= MAX_ATOM_VALUE}
                title={label()}
                widthInPixels={atomInputWidthInPixels}
            />
        </span>
    );
};
