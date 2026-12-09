import AtomIcon from "@lucide/solid/icons/atom";
import {createEffect} from "solid-js";

import {useWorkspaceState} from "@/context";
import {ObjectType} from "@/model";
import type {Atom} from "@/model/atoms";
import {ConnectionRequired} from "@/state/app";
import BigIntTextField from "@/ui/reuse/BigIntTextField";

import {useAtomNames} from "../../atoms/atomNames";
import {createAtomName} from "../../atoms/createAtomName";

const MAX_ATOM_VALUE = (1n << 128n) - 1n;

export default (props: {
    readonly atom: Atom;
    readonly setAtom: ((newAtom: Atom) => void) | undefined;
}) => {
    const atomNames = useAtomNames();
    const [workspace, setWorkspace] = useWorkspaceState();
    const name = createAtomName(() => props.atom);

    /**
     * Selects `atom` in the Things page and switches to that page.
     *
     * The atom search field is the Things page's single source of truth for the
     * selected atom, so writing the id there is enough to both select the atom
     * and open its properties panel once the page is shown.
     */
    const selectInThingsPage = (atom: Atom) => {
        if (workspace().activeConnectionKey() === undefined) return;

        setWorkspace(current => {
            const next = current.withAtomSearchText(atom.value.toString());

            if (next === ConnectionRequired) {
                // Unreachable: the active connection check above and this
                // synchronous updater observe the same connected workspace,
                // and `withAtomSearchText` only fails while disconnected.

                throw new Error(
                    "there is a bug in the code; invariant `workspace is connected` is violated",
                );
            }

            return next;
        });
    };

    const label = () => name() ?? String(props.atom.value);

    createEffect(
        () => ({
            value: props.atom.value,
            name: name(),
            connectionKey: workspace().activeConnectionKey(),
        }),
        ({value, name, connectionKey}) => {
            if (name === undefined || connectionKey === undefined) return;

            // Cached for layout measurement. `setName` ignores unchanged
            // names.
            atomNames.setName(connectionKey, value, name);
        },
    );

    return (
        // `contents` keeps the icon and field as direct layout children of the
        // surrounding object view while still giving them a common element for
        // the double-click gesture.
        <span
            class="contents"
            onDblClick={() => selectInThingsPage(props.atom)}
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
