import type {Accessor, Setter} from "solid-js";

/**
 * The update function of a class-state store.
 *
 * The caller must return the next immutable value (or `void`/the current value
 * for a no-op); it never mutates the draft in place.
 */
export type StoreStateSetter<T> = (update: (current: T) => T | void) => void;

/**
 * The read/write pair a class-state module provides through its context.
 *
 * `state` is an accessor even when the backing primitive is a store, so every
 * module has the same shape. Reading fields of the returned class value inside
 * a tracking scope tracks those fields.
 */
export type StoreStateHandle<T> = readonly [
    state: Accessor<T>,
    setState: StoreStateSetter<T>,
];

export type SignalStateHandle<T> = readonly [
    state: Accessor<T>,
    setState: Setter<T>,
];

export const storeStateHandle = <T>(
    state: Accessor<T>,
    setState: StoreStateSetter<T>,
): StoreStateHandle<T> => [state, setState];

export const signalStateHandle = <T>(
    state: Accessor<T>,
    setState: Setter<T>,
): SignalStateHandle<T> => [state, setState];
