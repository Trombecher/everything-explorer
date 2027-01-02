import {type Accessor, createContext, useContext} from "solid-js";

/**
 * The viewport is too narrow for the full desktop layout.
 *
 * Matches Tailwind's `max-lg` variant so CSS and JS agree on the breakpoint.
 */
export const compactLayoutMediaQuery = "(width < 64rem)";

export const CompactLayoutContext = createContext<Accessor<boolean>>();

export const useCompactLayout = () => useContext(CompactLayoutContext);
