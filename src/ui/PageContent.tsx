import {Dynamic} from "@solidjs/web";
import {createMemo, Errored, Loading, Match, Switch} from "solid-js";

import {useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {
    type FixedPageType,
    fixedPageOf,
    tabPageIdOf,
    type Page,
} from "@/state/app";
import ErrorNotice from "@/ui/reuse/ErrorNotice";
import {errorMessage} from "@/util";

import {fixedPageRegistry} from "./fixedPages/registry";
import TabPagePane from "./tabPages/TabPagePane";

const PageLoadingFallback = () => {
    const translate = useTranslate();

    return (
        <p class="p-4 text-fg-muted">{translate(Phrase.Loading, undefined)}</p>
    );
};

/**
 * Isolation boundary for one fixed page.
 *
 * The error fallback resets the boundary, so a transient failure (or a fixed
 * import retry) can be retried without reloading the app.
 */
const FixedPageHost = (props: {readonly page: FixedPageType}) => {
    const entry = createMemo(() => fixedPageRegistry[props.page]);

    return (
        <Loading fallback={<PageLoadingFallback />}>
            <Errored
                fallback={(error, reset) => (
                    <div class="p-4">
                        <ErrorNotice
                            error={errorMessage(error())}
                            title={Phrase.UnexpectedError}
                            onRetry={reset}
                        />
                    </div>
                )}
            >
                <Dynamic component={entry().component} />
            </Errored>
        </Loading>
    );
};

/**
 * Renders the current page: either a fixed page or a tab page.
 *
 * Key fixed pages by type so local page state, such as the Things search text,
 * can change without remounting the view. Key tab pages by their id.
 */
export default (props: {readonly page: Page}) => (
    <Switch>
        <Match when={tabPageIdOf(props.page)} keyed>
            {id => <TabPagePane id={id} />}
        </Match>
        <Match<FixedPageType> when={fixedPageOf(props.page)?.type} keyed>
            {(type: FixedPageType) => <FixedPageHost page={type} />}
        </Match>
    </Switch>
);
