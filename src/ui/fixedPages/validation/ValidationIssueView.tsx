import LoaderCircleIcon from "@lucide/solid/icons/loader-circle";
import PlusIcon from "@lucide/solid/icons/plus";
import TriangleExclamationPointIcon from "@lucide/solid/icons/triangle-exclamation-point";
import {
    createMemo,
    createSignal,
    For,
    Match,
    Show,
    Switch,
    type Element,
} from "solid-js";

import {KnowledgeIssue, ObjectIssue, PropertyIssue} from "@/connect";
import {useIsWorkspaceBusy, useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import type {EverythingObject} from "@/model";
import {Atom} from "@/model/atoms";
import ObjectPreview from "@/ui/clipboard/ObjectPreview";
import Button, {ButtonSeverity} from "@/ui/reuse/Button";
import {assertNever} from "@/util";

import {
    baseAtomPropertyConstructorStatement,
    type MissingStatement,
    nonConstructedPropertyStatement,
    propertyConstructorStatement,
} from "./missingStatements";
import {requiredBaseConstraint} from "./requiredBaseConstraints";

/**
 * The number of diagnostic steps that are revealed per click.
 */
const STEP_BATCH_SIZE = 20;

namespace DiagnosticStep {
    export const Knowledge = Symbol();
    export const Object = Symbol();
    export const Property = Symbol();
}

type DiagnosticStep =
    | {
          readonly kind: typeof DiagnosticStep.Knowledge;
          readonly issue: KnowledgeIssue;
      }
    | {readonly kind: typeof DiagnosticStep.Object; readonly issue: ObjectIssue}
    | {
          readonly kind: typeof DiagnosticStep.Property;
          readonly issue: PropertyIssue;
      };

/**
 * Returns the next step of the diagnostic chain, if the current step has a
 * cause.
 *
 * Diagnostic causes form a single chain: every issue has at most one cause.
 * Keeping the traversal iterative avoids consuming call-stack depth for long
 * chains such as a property that recursively contains its own predecessor.
 */
const nextDiagnosticStep = (
    step: DiagnosticStep,
): DiagnosticStep | undefined => {
    switch (step.kind) {
        case DiagnosticStep.Knowledge:
            return step.issue.kind === KnowledgeIssue.InvalidStatement
                ? {kind: DiagnosticStep.Property, issue: step.issue.cause}
                : undefined;
        case DiagnosticStep.Object:
            switch (step.issue.kind) {
                case ObjectIssue.InvalidConstructor:
                case ObjectIssue.InvalidValue:
                    return {
                        kind: DiagnosticStep.Object,
                        issue: step.issue.cause,
                    };
                case ObjectIssue.InvalidCompositeProperty:
                    return {
                        kind: DiagnosticStep.Property,
                        issue: step.issue.cause,
                    };
                case ObjectIssue.NotAPropertyConstructor:
                    return undefined;
                default:
                    return assertNever(step.issue);
            }
        case DiagnosticStep.Property:
            return step.issue.kind === PropertyIssue.InvalidObject
                ? {kind: DiagnosticStep.Object, issue: step.issue.cause}
                : undefined;
        default:
            return assertNever(step);
    }
};

const diagnosticSteps = (issue: KnowledgeIssue): DiagnosticStep[] => {
    const steps: DiagnosticStep[] = [];
    let step: DiagnosticStep | undefined = {
        kind: DiagnosticStep.Knowledge,
        issue,
    };

    while (step !== undefined) {
        steps.push(step);
        step = nextDiagnosticStep(step);
    }

    return steps;
};

/**
 * A label above a rendered object in a diagnostic message.
 */
const Field = (props: {
    readonly label: Phrase;
    readonly object: EverythingObject;
}) => {
    const translate = useTranslate();

    return (
        <div class="flex min-w-0 flex-col gap-1">
            <span class="text-xs font-semibold tracking-wide text-fg-subtle uppercase">
                {translate(props.label, undefined)}
            </span>
            <div class="min-w-0 scrollbar-none overflow-x-auto">
                <div class="w-max min-w-full">
                    <ObjectPreview object={props.object} />
                </div>
            </div>
        </div>
    );
};

/**
 * The common frame of one diagnostic step.
 */
const IssueCard = (props: {
    readonly title: Phrase;
    readonly children?: Element;
}) => {
    const translate = useTranslate();

    return (
        <div class="flex min-w-0 gap-3 rounded-2xl border border-surface-panel-line bg-surface-panel p-3">
            <TriangleExclamationPointIcon class="mt-0.5 size-5 shrink-0 text-danger-fg" />
            <div class="flex min-w-0 grow flex-col gap-2">
                <p class="font-medium text-fg-strong">
                    {translate(props.title, undefined)}
                </p>
                {props.children}
            </div>
        </div>
    );
};

type AddMissingStatement = (statement: MissingStatement) => Promise<boolean>;

/**
 * The button that adds the statement a validation issue is missing.
 */
const RepairButton = (props: {
    readonly statement: MissingStatement;
    readonly addStatement: AddMissingStatement;
}) => {
    const translate = useTranslate();
    const isWorkspaceBusy = useIsWorkspaceBusy();
    const [adding, setAdding] = createSignal(false);

    const add = async () => {
        if (adding() || isWorkspaceBusy()) return;

        setAdding(true);
        try {
            // The parent owns the error surface; it reports failures and
            // resolves with a status instead of rejecting.
            await props.addStatement(props.statement);
        } finally {
            setAdding(false);
        }
    };

    return (
        <Button
            severity={ButtonSeverity.Secondary}
            class="flex w-fit items-center gap-0.5 px-2"
            disabled={adding() || isWorkspaceBusy()}
            onClick={() => void add()}
        >
            <Show when={adding()} fallback={<PlusIcon />}>
                <LoaderCircleIcon class="animate-spin" />
            </Show>
            <span class="px-1">
                {translate(
                    adding()
                        ? Phrase.ValidationAddingStatement
                        : Phrase.ValidationAddMissingStatement,
                    undefined,
                )}
            </span>
        </Button>
    );
};

const ObjectIssueView = (props: {
    readonly issue: ObjectIssue;
    readonly addStatement: AddMissingStatement;
}) => {
    return (
        <Switch>
            <Match
                when={
                    props.issue.kind === ObjectIssue.NotAPropertyConstructor
                        ? props.issue
                        : undefined
                }
            >
                {issue => (
                    <IssueCard title={Phrase.IssueNotAPropertyConstructor}>
                        <Field
                            label={Phrase.ValidationConstructor}
                            object={issue().constructor}
                        />
                        <Show
                            when={propertyConstructorStatement(
                                issue().constructor,
                            )}
                            keyed
                        >
                            {statement => (
                                <RepairButton
                                    statement={statement}
                                    addStatement={props.addStatement}
                                />
                            )}
                        </Show>
                    </IssueCard>
                )}
            </Match>
            <Match
                when={
                    props.issue.kind === ObjectIssue.InvalidConstructor
                        ? props.issue
                        : undefined
                }
            >
                {issue => (
                    <IssueCard title={Phrase.IssueInvalidConstructor}>
                        <Field
                            label={Phrase.ValidationConstruction}
                            object={issue().construction}
                        />
                    </IssueCard>
                )}
            </Match>
            <Match
                when={
                    props.issue.kind === ObjectIssue.InvalidValue
                        ? props.issue
                        : undefined
                }
            >
                {issue => (
                    <IssueCard title={Phrase.IssueInvalidValue}>
                        <Field
                            label={Phrase.ValidationConstruction}
                            object={issue().construction}
                        />
                    </IssueCard>
                )}
            </Match>
            <Match
                when={
                    props.issue.kind === ObjectIssue.InvalidCompositeProperty
                        ? props.issue
                        : undefined
                }
            >
                {issue => (
                    <IssueCard title={Phrase.IssueInvalidCompositeProperty}>
                        <Field
                            label={Phrase.ValidationComposite}
                            object={issue().composite}
                        />
                        <Field
                            label={Phrase.ValidationProperty}
                            object={issue().property}
                        />
                    </IssueCard>
                )}
            </Match>
        </Switch>
    );
};

const PropertyIssueView = (props: {
    readonly issue: PropertyIssue;
    readonly addStatement: AddMissingStatement;
}) => {
    return (
        <Switch>
            <Match
                when={
                    props.issue.kind === PropertyIssue.InvalidObject
                        ? props.issue
                        : undefined
                }
            >
                {issue => (
                    <IssueCard title={Phrase.IssuePropertyInvalidObject}>
                        <Field
                            label={Phrase.ValidationProperty}
                            object={issue().property}
                        />
                    </IssueCard>
                )}
            </Match>
            <Match
                when={
                    props.issue.kind === PropertyIssue.DoesNotBelong
                        ? props.issue
                        : undefined
                }
            >
                {issue => (
                    <IssueCard title={Phrase.IssueDoesNotBelong}>
                        <Field
                            label={Phrase.ValidationObject}
                            object={issue().object}
                        />
                        <Field
                            label={Phrase.ValidationProperty}
                            object={issue().property}
                        />
                    </IssueCard>
                )}
            </Match>
            <Match
                when={
                    props.issue.kind
                    === PropertyIssue.MissingNonConstructedPropertyConstraint
                        ? props.issue
                        : undefined
                }
            >
                {issue => (
                    <IssueCard
                        title={
                            Phrase.IssueMissingNonConstructedPropertyConstraint
                        }
                    >
                        <Field
                            label={Phrase.ValidationProperty}
                            object={issue().property}
                        />
                        <Show
                            when={nonConstructedPropertyStatement(
                                issue().property,
                            )}
                            keyed
                        >
                            {statement => (
                                <RepairButton
                                    statement={statement}
                                    addStatement={props.addStatement}
                                />
                            )}
                        </Show>
                    </IssueCard>
                )}
            </Match>
            <Match
                when={
                    props.issue.kind === PropertyIssue.RejectedByConstraint
                        ? props.issue
                        : undefined
                }
            >
                {issue => (
                    <IssueCard title={Phrase.IssueRejectedByConstraint}>
                        <Field
                            label={Phrase.ValidationObject}
                            object={issue().object}
                        />
                        <Field
                            label={Phrase.ValidationProperty}
                            object={issue().property}
                        />
                        <Field
                            label={Phrase.ValidationConstraint}
                            object={issue().constraint}
                        />
                    </IssueCard>
                )}
            </Match>
        </Switch>
    );
};

/**
 * Returns the title that names the base atom that is not a property
 * constructor.
 *
 * Knowledge validation only checks `property_constructor` and
 * `non_constructed_property`. The generic title is a fallback for future base
 * atoms.
 */
const baseAtomIssueTitle = (atom: Atom): Phrase => {
    switch (atom.value) {
        case Atom.PropertyConstructor.value:
            return Phrase.IssuePropertyConstructorNotAPropertyConstructor;
        case Atom.NonConstructedProperty.value:
            return Phrase.IssueNonConstructedPropertyNotAPropertyConstructor;
        default:
            return Phrase.IssueBaseAtomNotPropertyConstructor;
    }
};

/**
 * Returns the title that names the base atom whose constraint is not pinned.
 *
 * The generic title is a fallback for future base atoms.
 */
const baseAtomConstraintIssueTitle = (atom: Atom): Phrase => {
    switch (atom.value) {
        case Atom.PropertyConstructor.value:
            return Phrase.IssuePropertyConstructorConstraintNotPinned;
        case Atom.NonConstructedProperty.value:
            return Phrase.IssueNonConstructedPropertyConstraintNotPinned;
        default:
            return Phrase.IssueBaseConstraintNotPinned;
    }
};

const KnowledgeIssueView = (props: {
    readonly issue: KnowledgeIssue;
    readonly addStatement: AddMissingStatement;
}) => {
    return (
        <Switch>
            <Match
                when={
                    props.issue.kind
                    === KnowledgeIssue.BaseAtomNotPropertyConstructor
                        ? props.issue
                        : undefined
                }
            >
                {issue => (
                    <IssueCard title={baseAtomIssueTitle(issue().atom)}>
                        <Field
                            label={Phrase.ValidationAtom}
                            object={issue().atom}
                        />
                        <RepairButton
                            statement={baseAtomPropertyConstructorStatement(
                                issue().atom,
                            )}
                            addStatement={props.addStatement}
                        />
                    </IssueCard>
                )}
            </Match>
            <Match
                when={
                    props.issue.kind === KnowledgeIssue.BaseConstraintNotPinned
                        ? props.issue
                        : undefined
                }
            >
                {issue => (
                    <IssueCard
                        title={baseAtomConstraintIssueTitle(issue().atom)}
                    >
                        <Field
                            label={Phrase.ValidationAtom}
                            object={issue().atom}
                        />
                        <Show when={requiredBaseConstraint(issue().atom)} keyed>
                            {constraint => (
                                <Field
                                    label={Phrase.ValidationRequiredConstraint}
                                    object={constraint}
                                />
                            )}
                        </Show>
                    </IssueCard>
                )}
            </Match>
            <Match
                when={
                    props.issue.kind === KnowledgeIssue.InvalidStatement
                        ? props.issue
                        : undefined
                }
            >
                {issue => (
                    <IssueCard title={Phrase.IssueInvalidStatement}>
                        <Field
                            label={Phrase.ValidationSubject}
                            object={issue().atom}
                        />
                        <Field
                            label={Phrase.ValidationProperty}
                            object={issue().property}
                        />
                    </IssueCard>
                )}
            </Match>
        </Switch>
    );
};

const DiagnosticStepView = (props: {
    readonly step: DiagnosticStep;
    readonly addStatement: AddMissingStatement;
}) => {
    return (
        <Switch>
            <Match
                when={
                    props.step.kind === DiagnosticStep.Knowledge
                        ? props.step
                        : undefined
                }
            >
                {step => (
                    <KnowledgeIssueView
                        issue={step().issue}
                        addStatement={props.addStatement}
                    />
                )}
            </Match>
            <Match
                when={
                    props.step.kind === DiagnosticStep.Object
                        ? props.step
                        : undefined
                }
            >
                {step => (
                    <ObjectIssueView
                        issue={step().issue}
                        addStatement={props.addStatement}
                    />
                )}
            </Match>
            <Match
                when={
                    props.step.kind === DiagnosticStep.Property
                        ? props.step
                        : undefined
                }
            >
                {step => (
                    <PropertyIssueView
                        issue={step().issue}
                        addStatement={props.addStatement}
                    />
                )}
            </Match>
        </Switch>
    );
};

export default (props: {
    readonly issue: KnowledgeIssue;
    readonly addStatement: AddMissingStatement;
}) => {
    const translate = useTranslate();

    const steps = createMemo(() => diagnosticSteps(props.issue));
    const [visibleCount, setVisibleCount] = createSignal(STEP_BATCH_SIZE);

    const visibleSteps = () => steps().slice(0, visibleCount());
    const remainingCount = () => steps().length - visibleSteps().length;

    return (
        <div class="flex min-w-0 flex-col gap-2">
            <For each={visibleSteps()}>
                {(step, index) => (
                    <div class="flex min-w-0 gap-2">
                        <div class="flex shrink-0 flex-col items-center">
                            <span class="flex size-5 items-center justify-center rounded-full bg-danger text-xs font-semibold text-on-danger">
                                {index() + 1}
                            </span>
                            <Show when={index() < visibleSteps().length - 1}>
                                <span class="mt-1 w-px grow bg-danger/40" />
                            </Show>
                        </div>
                        <div class="min-w-0 grow">
                            <DiagnosticStepView
                                step={step}
                                addStatement={props.addStatement}
                            />
                        </div>
                    </div>
                )}
            </For>

            <Show when={remainingCount() > 0}>
                <Button
                    severity={ButtonSeverity.Secondary}
                    class="self-start px-2"
                    onClick={() =>
                        setVisibleCount(count =>
                            Math.min(count + STEP_BATCH_SIZE, steps().length),
                        )
                    }
                >
                    <span class="px-1">
                        {translate(Phrase.ValidationShowMore, {
                            count: Math.min(STEP_BATCH_SIZE, remainingCount()),
                        })}
                    </span>
                </Button>
            </Show>
        </div>
    );
};
