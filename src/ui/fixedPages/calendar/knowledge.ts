import type {Accessor} from "solid-js";
import {createSignal} from "solid-js";

import {
    EvaluationResult,
    type ConnectionClient,
    type LazyObjectIterator,
} from "@/connect";
import {
    isRequestFailure,
    isRetiredFailure,
    type RequestFailure,
} from "@/connect/errors";
import {
    compositePropertiesToSetItems,
    ObjectType,
    type EverythingObject,
    type Rational,
} from "@/model";
import {type Atom as AtomType, generateAtomId} from "@/model/atoms";
import {nodeToObject, NodeType} from "@/model/nodes";

import {
    CalendarModelValidation,
    CalendarAtom,
    validateCalendarModel,
} from "./calendarModel";
import {
    type CalendarDateRange,
    type CalendarEvent,
    type CalendarMalformedEvent,
    compareEvents,
    endProperty,
    isEndProperty,
    isStartProperty,
    isTextNameProperty,
    namePropertyOf,
    parseCalendarEvent,
    ParsedCalendarEvent,
    startProperty,
} from "./model";

/**
 * The number of event property requests that may be in flight at once.
 */
const EVENT_PROPERTY_CONCURRENCY = 8;

/**
 * The number of atoms requested from the server iterator per page.
 */
const ATOM_PAGE_SIZE = 200;

const literalNode = (object: EverythingObject): EverythingObject =>
    nodeToObject({type: NodeType.Literal, object, rest: []});

const startsAtQuery = nodeToObject({
    type: NodeType.QueryAtomsWithConstructor,
    // The node argument is evaluated, so the constructor atom must be wrapped
    // in a literal node.
    constructor: literalNode(CalendarAtom.StartsAt),
    rest: [],
});

export namespace CalendarStateKind {
    export const Loading = Symbol();
    export const Loaded = Symbol();
    export const Error = Symbol();
}

export type CalendarState =
    | {readonly kind: typeof CalendarStateKind.Loading}
    | {
          readonly kind: typeof CalendarStateKind.Loaded;
          readonly model: CalendarModelValidation;
          readonly events: readonly CalendarEvent[];
          readonly malformed: readonly CalendarMalformedEvent[];
      }
    | {
          readonly kind: typeof CalendarStateKind.Error;
          readonly failure: RequestFailure;
      };

const atomsOfEvaluationResult = (
    result:
        | {
              readonly kind: typeof EvaluationResult.Object;
              readonly object: EverythingObject;
          }
        | {
              readonly kind: typeof EvaluationResult.Iterator;
              readonly iterator: LazyObjectIterator;
          },
): AtomType[] => {
    if (result.kind === EvaluationResult.Iterator) return [];

    const {object} = result;

    let items: readonly EverythingObject[];

    if (object.type === ObjectType.Set) {
        items = object.items;
    } else if (object.type === ObjectType.Composite) {
        items = compositePropertiesToSetItems(object.properties) ?? [];
    } else {
        items = [];
    }

    return items.filter(
        (item): item is AtomType => item.type === ObjectType.Atom,
    );
};

/**
 * Loads and validates the calendar for one connection.
 *
 * The runtime owns the in-flight request and the server-side iterator, so a
 * connection switch or refresh can dispose stale work without leaking an
 * iterator.
 */
export class CalendarRuntime {
    public readonly state: Accessor<CalendarState>;

    private readonly setState: (state: CalendarState) => void;

    private token = 0;
    private iterator: LazyObjectIterator | undefined;
    private disposed = false;

    public constructor() {
        const [state, setState] = createSignal<CalendarState>({
            kind: CalendarStateKind.Loading,
        });

        this.state = state;
        this.setState = setState;
    }

    /**
     * Starts loading the calendar from `client`.
     *
     * A newer call, including a refresh or a connection switch, supersedes the
     * running one.
     */
    public load(client: ConnectionClient): void {
        if (this.disposed) return;

        this.token += 1;
        this.releaseIterator();
        this.setState({kind: CalendarStateKind.Loading});

        void this.run(client, this.token);
    }

    public dispose(): void {
        if (this.disposed) return;

        this.disposed = true;
        this.token += 1;
        this.releaseIterator();
    }

    private isCurrent(token: number): boolean {
        return !this.disposed && token === this.token;
    }

    private releaseIterator(): void {
        const iterator = this.iterator;
        this.iterator = undefined;

        if (iterator !== undefined) {
            // Best-effort cleanup; the server also releases abandoned
            // iterators on its own.
            void iterator.delete();
        }
    }

    private async candidatesOf(
        client: ConnectionClient,
        token: number,
    ): Promise<readonly AtomType[] | RequestFailure> {
        const result = await client.evaluateObject(startsAtQuery);

        if (!this.isCurrent(token)) {
            if (
                !isRequestFailure(result)
                && result.kind === EvaluationResult.Iterator
            ) {
                void result.iterator.delete();
            }

            return [];
        }

        if (isRequestFailure(result)) return result;

        if (result.kind === EvaluationResult.Object) {
            return atomsOfEvaluationResult(result);
        }

        this.iterator = result.iterator;

        const atoms: AtomType[] = [];

        for (;;) {
            const page = await this.iterator.next(ATOM_PAGE_SIZE);

            if (!this.isCurrent(token)) {
                this.releaseIterator();
                return [];
            }

            if (isRequestFailure(page)) {
                this.releaseIterator();
                return page;
            }

            atoms.push(
                ...page.objects.filter(
                    (object): object is AtomType =>
                        object.type === ObjectType.Atom,
                ),
            );

            if (page.exhausted) {
                // The server deleted an exhausted iterator.
                this.iterator = undefined;
                return atoms;
            }
        }
    }

    private async readEvents(
        client: ConnectionClient,
        token: number,
    ): Promise<
        | {
              readonly events: readonly CalendarEvent[];
              readonly malformed: readonly CalendarMalformedEvent[];
          }
        | RequestFailure
    > {
        const candidates = await this.candidatesOf(client, token);

        if (isRequestFailure(candidates)) return candidates;
        if (!this.isCurrent(token)) return {events: [], malformed: []};

        const parsed: (ParsedCalendarEvent | undefined)[] = Array.from({
            length: candidates.length,
        });
        let nextIndex = 0;
        let failure: RequestFailure | undefined;

        const worker = async (): Promise<void> => {
            for (;;) {
                if (!this.isCurrent(token) || failure !== undefined) return;

                const index = nextIndex;
                nextIndex += 1;
                if (index >= candidates.length) return;

                const atom = candidates[index];
                if (atom === undefined) return;

                const properties = await client.propertiesOfObject(atom);

                if (!this.isCurrent(token)) return;

                if (isRequestFailure(properties)) {
                    failure = properties;
                    return;
                }

                parsed[index] = parseCalendarEvent(atom, properties);
            }
        };

        await Promise.all(
            Array.from(
                {
                    length: Math.min(
                        EVENT_PROPERTY_CONCURRENCY,
                        candidates.length,
                    ),
                },
                worker,
            ),
        );

        if (!this.isCurrent(token)) return {events: [], malformed: []};
        if (failure !== undefined) return failure;

        const events: CalendarEvent[] = [];
        const malformed: CalendarMalformedEvent[] = [];

        for (const item of parsed) {
            if (item === undefined) continue;

            if (item.kind === ParsedCalendarEvent.Event) {
                events.push(item.event);
            } else {
                malformed.push(item.event);
            }
        }

        events.sort(compareEvents);

        return {events, malformed};
    }

    private async run(client: ConnectionClient, token: number): Promise<void> {
        const model = await validateCalendarModel(client);

        if (!this.isCurrent(token)) return;

        if (isRequestFailure(model)) {
            if (isRetiredFailure(model)) return;

            this.setState({kind: CalendarStateKind.Error, failure: model});
            return;
        }

        if (model.kind === CalendarModelValidation.Invalid) {
            this.setState({
                kind: CalendarStateKind.Loaded,
                model,
                events: [],
                malformed: [],
            });
            return;
        }

        const events = await this.readEvents(client, token);

        if (!this.isCurrent(token)) return;

        if (isRequestFailure(events)) {
            if (isRetiredFailure(events)) return;

            this.setState({kind: CalendarStateKind.Error, failure: events});
            return;
        }

        this.setState({
            kind: CalendarStateKind.Loaded,
            model,
            events: events.events,
            malformed: events.malformed,
        });
    }
}

export type CalendarEventInput = {
    readonly title: string;
    readonly start: Rational;
    readonly end: Rational;
    readonly allDay?: CalendarDateRange;
};

/**
 * Creates serialized, non-interleaved calendar writes.
 *
 * The returned function queues each operation behind the previous one, so
 * add/remove requests for one view never interleave.
 */
export const createSerialWriteQueue = (): (<T>(
    operation: () => Promise<T>,
) => Promise<T>) => {
    let tail: Promise<void> = Promise.resolve();

    return function serialize<T>(operation: () => Promise<T>): Promise<T> {
        const result = tail.then(operation, operation);
        tail = result.then(
            () => undefined,
            () => undefined,
        );

        return result;
    };
};

/**
 * Creates a new event atom with a name and both temporal properties.
 */
export const createCalendarEvent = async (
    client: ConnectionClient,
    input: CalendarEventInput,
): Promise<void | RequestFailure> =>
    client.changeStatements(
        {type: ObjectType.Atom, value: generateAtomId()},
        {
            add: [
                namePropertyOf(input.title),
                startProperty(input.allDay?.start ?? input.start),
                endProperty(input.allDay?.end ?? input.end),
            ],
            remove: [],
        },
    );

/**
 * Updates an event atom.
 *
 * The atom is re-read first, so all current start/end properties are removed
 * before the new ones are added. Every unrelated property and every additional
 * name is preserved.
 */
export const updateCalendarEvent = async (
    client: ConnectionClient,
    event: CalendarEvent,
    input: CalendarEventInput,
): Promise<void | RequestFailure> => {
    const properties = await client.propertiesOfObject(event.atom);

    if (isRequestFailure(properties)) return properties;

    const nameProperties = properties.filter(isTextNameProperty);
    const displayedName = nameProperties.find(
        property =>
            property.type === ObjectType.Construction
            && property.value.type === ObjectType.Text
            && property.value.text.length > 0,
    );
    const titleChanged = input.title !== event.title;
    const addName = titleChanged || displayedName === undefined;

    const remove: EverythingObject[] = properties.filter(
        property => isStartProperty(property) || isEndProperty(property),
    );

    if (titleChanged && displayedName !== undefined) {
        remove.push(displayedName);
    }

    const add: EverythingObject[] = [
        startProperty(input.allDay?.start ?? input.start),
        endProperty(input.allDay?.end ?? input.end),
    ];

    if (addName) add.push(namePropertyOf(input.title));

    return client.changeStatements(event.atom, {add, remove});
};

/**
 * Reads the number of properties that deleting the event would remove.
 */
export const calendarEventPropertyCount = async (
    client: ConnectionClient,
    atom: AtomType,
): Promise<number | RequestFailure> => {
    const properties = await client.propertiesOfObject(atom);

    if (isRequestFailure(properties)) return properties;

    return properties.length;
};

/**
 * Deletes the entire event atom by removing all of its properties.
 */
export const deleteCalendarEvent = async (
    client: ConnectionClient,
    atom: AtomType,
): Promise<void | RequestFailure> => {
    const properties = await client.propertiesOfObject(atom);

    if (isRequestFailure(properties)) return properties;
    if (properties.length === 0) return;

    return client.changeStatements(atom, {add: [], remove: properties});
};
