import {Dialog} from "@kobalte/core/dialog";
import {Show} from "solid-js";

import {useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";

import Button, {ButtonSeverity} from "./Button";

/**
 * A phrase that can be translated without arguments.
 */
type NoArgumentPhrase = {
    [P in Phrase]: Phrase.TranslationArguments[P] extends undefined ? P : never;
}[Phrase];

/**
 * A modal that asks the user to confirm an action before it runs.
 *
 * Kobalte unmounts `Dialog.Content` while the dialog is closed, so a reopen
 * always reads the current `title` / `description` for the pending action.
 */
export default (props: {
    readonly open: boolean;
    readonly onOpenChange: (open: boolean) => void;
    readonly title: NoArgumentPhrase;
    readonly description?: NoArgumentPhrase;
    readonly confirmLabel: NoArgumentPhrase;
    readonly severity?: ButtonSeverity;
    readonly onConfirm: () => void;
}) => {
    const translate = useTranslate();

    const description = () => {
        const phrase = props.description;
        return phrase === undefined ? undefined : translate(phrase, undefined);
    };

    const confirm = () => {
        props.onConfirm();
        props.onOpenChange(false);
    };

    return (
        <Dialog open={props.open} onOpenChange={props.onOpenChange}>
            <Dialog.Portal>
                <Dialog.Overlay class="fixed inset-0 z-50 bg-scrim" />
                <Dialog.Content class="fixed top-1/2 left-1/2 z-50 flex max-h-[90vh] w-[min(90vw,32rem)] -translate-x-1/2 -translate-y-1/2 flex-col gap-3 overflow-y-auto rounded-4xl border border-surface-raised-line bg-surface-raised p-4 shadow-raised corner-superellipse">
                    <Dialog.Title class="text-2xl font-semibold text-fg-strong">
                        {translate(props.title, undefined)}
                    </Dialog.Title>
                    <Show when={description()}>
                        {text => (
                            <Dialog.Description class="text-base text-fg-muted">
                                {text()}
                            </Dialog.Description>
                        )}
                    </Show>
                    <div class="mt-1 flex items-center gap-2">
                        <div class="grow" />
                        <Dialog.CloseButton class="cursor-pointer rounded-2xl bg-surface-raised px-2 py-1 font-medium text-fg inset-ring inset-ring-surface-raised-line hover:bg-surface-raised-strong hover:inset-ring-surface-raised-strong-line active:scale-97">
                            {translate(Phrase.Cancel, undefined)}
                        </Dialog.CloseButton>
                        <Button severity={props.severity} onClick={confirm}>
                            <span class="px-1">
                                {translate(props.confirmLabel, undefined)}
                            </span>
                        </Button>
                    </div>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog>
    );
};
