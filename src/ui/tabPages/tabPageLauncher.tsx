import {
    type Accessor,
    createContext,
    createSignal,
    type Setter,
    useContext,
} from "solid-js";
import type {ParentComponent} from "solid-js";

export type TabPageLauncherState = {
    readonly open: Accessor<boolean>;
    readonly setOpen: Setter<boolean>;
};

const TabPageLauncherStateContext = createContext<TabPageLauncherState>();

export const useTabPageLauncherState = () =>
    useContext(TabPageLauncherStateContext);

export const TabPageLauncherProvider: ParentComponent = props => {
    const [open, setOpen] = createSignal(false);

    return (
        <TabPageLauncherStateContext value={{open, setOpen}}>
            {props.children}
        </TabPageLauncherStateContext>
    );
};
