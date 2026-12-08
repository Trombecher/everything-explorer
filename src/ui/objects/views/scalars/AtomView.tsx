import AtomIcon from "@lucide/solid/icons/atom";
import {createEffect} from "solid-js";

import {useConnectionState} from "@/context";
import {ObjectType} from "@/model";
import type {Atom} from "@/model/atoms";
import BigIntTextField from "@/ui/reuse/BigIntTextField";
import {useSelectAtomInThingsView} from "@/ui/selectAtomInThingsView";

import {useAtomNames} from "../../atomNames";
import {createAtomName} from "../../createAtomName";

const MAX_ATOM_VALUE = (1n << 128n) - 1n;

export default (props: {
    readonly atom: Atom;
    readonly setAtom: ((newAtom: Atom) => void) | undefined;
}) => {
    const atomNames = useAtomNames();
    const [connections] = useConnectionState();
    const name = createAtomName(() => props.atom);

    const selectInThingsView = useSelectAtomInThingsView();

    const label = () => name() ?? String(props.atom.value);

    createEffect(
        () => ({
            value: props.atom.value,
            name: name(),
            client: connections().connectionClient,
        }),
        ({value, name, client}) => {
            if (name === undefined || client === undefined) return;

            // Cached for layout measurement. `setName` ignores unchanged
            // names.
            atomNames.setName(client, value, name);
        },
    );

    return (
        // `contents` keeps the icon and field as direct layout children of the
        // surrounding object view while still giving them a common element for
        // the double-click gesture.
        <span
            class="contents"
            onDblClick={() => selectInThingsView(props.atom)}
        >
            <AtomIcon />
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
            />
        </span>
    );
};
