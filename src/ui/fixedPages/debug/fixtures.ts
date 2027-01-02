import type {EverythingObject} from "@/model";
import {construction, defaultObject, ObjectType} from "@/model";
import {Atom} from "@/model/atoms";
import {NodeType} from "@/model/nodes";

/**
 * The fixture objects of the debug tab, grouped by object view color category:
 * functional, computation, boolean, set, literal, query, control,
 * constructions, and values.
 *
 * The last group, "Raw and specialized counterparts", cuts across the color
 * categories: it pairs deliberately raw composites with their integer,
 * fraction, typed node, and canonical-set counterparts so that the difference
 * between an unnormalized object and its recognized representation stays
 * visible.
 *
 * When adding a fixture for a new node, sort it into the group matching its
 * category in `objectViewColorCategory` (`objectViewAppearance.ts`) instead of
 * appending it to the end. Keep the groups in the order above.
 */
export const createInitialObject2 = (): EverythingObject => ({
    type: ObjectType.Composite,
    properties: [
        // Functional
        {
            type: NodeType.Function,
            body: {
                type: NodeType.Literal,
                object: {type: ObjectType.Integer, value: 42n},
                rest: [],
            },
            parameterName: undefined,
            rest: [],
        },
        {
            type: NodeType.Function,
            body: {type: NodeType.FunctionSelf, depth: 0n, rest: []},
            parameterName: undefined,
            rest: [],
        },
        {
            type: NodeType.Call,
            callee: {
                type: NodeType.Function,
                body: {type: NodeType.Parameter, depth: 0n, rest: []},
                parameterName: undefined,
                rest: [],
            },
            with: {type: ObjectType.Integer, value: 42n},
            rest: [],
        },
        {type: NodeType.Parameter, depth: 0n, rest: []},

        // Computation
        {
            type: NodeType.Plus,
            first: {type: ObjectType.Atom, value: 34534598n},
            second: {
                type: NodeType.Times,
                first: defaultObject,
                second: defaultObject,
                rest: [],
            },
            rest: [],
        },
        {
            type: NodeType.Times,
            first: {type: ObjectType.Integer, value: 6n},
            second: {type: ObjectType.Integer, value: 7n},
            rest: [],
        },
        {
            type: NodeType.Negation,
            operand: {type: ObjectType.Integer, value: 42n},
            rest: [],
        },
        {
            type: NodeType.Reciprocal,
            operand: {type: ObjectType.Integer, value: 2n},
            rest: [],
        },
        {
            type: NodeType.Gcd,
            first: {type: ObjectType.Integer, value: 48n},
            second: {type: ObjectType.Integer, value: 18n},
            rest: [],
        },
        {
            type: NodeType.Equal,
            first: {type: ObjectType.Integer, value: 1n},
            second: {type: ObjectType.Integer, value: 1n},
            rest: [],
        },
        {
            type: NodeType.Less,
            first: {type: ObjectType.Integer, value: 1n},
            second: {type: ObjectType.Integer, value: 2n},
            rest: [],
        },
        {
            type: NodeType.SetCount,
            inner: {
                type: ObjectType.Set,
                items: [
                    {type: ObjectType.Atom, value: 1n},
                    {type: ObjectType.Atom, value: 2n},
                    {type: ObjectType.Atom, value: 3n},
                ],
            },
            rest: [],
        },
        {
            type: NodeType.ListLength,
            inner: {type: ObjectType.Text, text: "list"},
            rest: [],
        },

        // Boolean
        {
            type: NodeType.And,
            first: {type: ObjectType.Integer, value: 1n},
            second: {type: ObjectType.Integer, value: 0n},
            rest: [],
        },
        {
            type: NodeType.Or,
            first: {type: ObjectType.Integer, value: 1n},
            second: {type: ObjectType.Integer, value: 0n},
            rest: [],
        },
        {
            type: NodeType.Xor,
            first: {type: ObjectType.Integer, value: 1n},
            second: {type: ObjectType.Integer, value: 0n},
            rest: [],
        },
        {
            type: NodeType.Not,
            operand: {type: ObjectType.Integer, value: 0n},
            rest: [],
        },
        {type: NodeType.IsAtom, inner: defaultObject, rest: []},
        {type: NodeType.IsConstruction, inner: defaultObject, rest: []},
        {type: NodeType.IsComposite, inner: defaultObject, rest: []},
        {type: NodeType.IsNode, inner: defaultObject, rest: []},
        {type: NodeType.IsText, inner: defaultObject, rest: []},
        {type: NodeType.IsCharacter, inner: defaultObject, rest: []},
        {type: NodeType.IsInteger, inner: defaultObject, rest: []},
        {type: NodeType.IsByte, inner: defaultObject, rest: []},
        {type: NodeType.IsBytes, inner: defaultObject, rest: []},
        {type: NodeType.IsCanonicalList, inner: defaultObject, rest: []},
        {
            type: NodeType.HasASetItem,
            inner: {type: ObjectType.Atom, value: 1n},
            rest: [],
        },
        {
            type: NodeType.HasProperty,
            subject: {type: ObjectType.Atom, value: 1n},
            property: {type: ObjectType.Atom, value: 2n},
            rest: [],
        },
        {
            type: NodeType.SetContains,
            element: {type: ObjectType.Atom, value: 2n},
            set: {
                type: ObjectType.Set,
                items: [{type: ObjectType.Atom, value: 2n}],
            },
            rest: [],
        },

        // Set
        {
            type: NodeType.SetUnion,
            first: defaultObject,
            second: defaultObject,
            rest: [],
        },
        {
            type: NodeType.SetIntersection,
            first: defaultObject,
            second: defaultObject,
            rest: [],
        },
        {
            type: NodeType.SetDifference,
            first: defaultObject,
            second: defaultObject,
            rest: [],
        },
        {
            type: NodeType.SetFilter,
            set: defaultObject,
            filterFunction: {
                type: NodeType.Function,
                body: {type: NodeType.Parameter, depth: 0n, rest: []},
                parameterName: undefined,
                rest: [],
            },
            rest: [],
        },
        {
            type: NodeType.SetMap,
            set: defaultObject,
            mapperFunction: {
                type: NodeType.Function,
                body: {type: NodeType.Parameter, depth: 0n, rest: []},
                parameterName: undefined,
                rest: [],
            },
            rest: [],
        },
        {
            type: NodeType.SetEvery,
            set: defaultObject,
            predicate: {
                type: NodeType.Function,
                body: {type: NodeType.Parameter, depth: 0n, rest: []},
                parameterName: undefined,
                rest: [],
            },
            rest: [],
        },
        {
            type: NodeType.SetAny,
            set: defaultObject,
            predicate: {
                type: NodeType.Function,
                body: {type: NodeType.Parameter, depth: 0n, rest: []},
                parameterName: undefined,
                rest: [],
            },
            rest: [],
        },
        {
            type: NodeType.SetFold,
            set: defaultObject,
            folder: {
                type: NodeType.Function,
                body: {
                    type: NodeType.Function,
                    body: {type: NodeType.Parameter, depth: 0n, rest: []},
                    parameterName: undefined,
                    rest: [],
                },
                parameterName: undefined,
                rest: [],
            },
            initial: defaultObject,
            rest: [],
        },
        {
            type: NodeType.NewSet,
            items: [
                {type: ObjectType.Integer, value: 1n},
                {type: ObjectType.Integer, value: 2n},
                {type: ObjectType.Integer, value: 3n},
            ],
            rest: [],
        },
        {
            type: NodeType.NewComposite,
            properties: [
                {type: ObjectType.Integer, value: 1n},
                {type: ObjectType.Integer, value: 2n},
                {type: ObjectType.Integer, value: 3n},
            ],
            rest: [],
        },
        {
            type: NodeType.CompositeFromSet,
            set: {
                type: ObjectType.Set,
                items: [
                    {type: ObjectType.Integer, value: 1n},
                    {type: ObjectType.Integer, value: 2n},
                ],
            },
            rest: [],
        },
        {type: NodeType.SetUnwrap, set: defaultObject, rest: []},

        // Literal
        {
            type: NodeType.Literal,
            object: {type: ObjectType.Text, text: "literal"},
            rest: [],
        },

        // Query
        {
            type: NodeType.QueryAtomsWithProperty,
            property: {type: ObjectType.Atom, value: 1n},
            rest: [],
        },
        {
            type: NodeType.QueryAtomsWithConstructor,
            constructor: {type: ObjectType.Atom, value: 1n},
            rest: [],
        },
        {
            type: NodeType.PropertiesOf,
            inner: {type: ObjectType.Atom, value: 1n},
            rest: [],
        },
        {
            type: NodeType.QueryConstructionValues,
            object: defaultObject,
            propertyConstructor: defaultObject,
            rest: [],
        },
        {
            type: NodeType.QueryConstructions,
            constructor: defaultObject,
            rest: [],
        },

        // Control
        {
            type: NodeType.If,
            condition: {type: ObjectType.Integer, value: 1n},
            thenBranch: {type: ObjectType.Integer, value: 42n},
            otherwiseBranch: {type: ObjectType.Integer, value: 0n},
            rest: [],
        },

        // Constructions
        {
            type: NodeType.ConstructionConstructor,
            construction: {
                type: ObjectType.Construction,
                constructor: {type: ObjectType.Atom, value: 1n},
                value: defaultObject,
            },
            rest: [],
        },
        {
            type: NodeType.ConstructionValue,
            construction: {
                type: ObjectType.Construction,
                constructor: {type: ObjectType.Atom, value: 1n},
                value: defaultObject,
            },
            rest: [],
        },
        {
            type: NodeType.NewConstruction,
            constructor: {type: ObjectType.Atom, value: 1n},
            value: defaultObject,
            rest: [],
        },
        {
            type: ObjectType.Construction,
            constructor: {type: ObjectType.Character, value: "a"},
            value: {type: ObjectType.Text, text: "this is some text"},
        },

        // Raw and specialized counterparts
        //
        // These pairs deliberately show that a raw composite stays raw until
        // `normalizeObject` is called, even when its properties complete an
        // integer-, node- or set-shaped structure.
        {
            type: ObjectType.Composite,
            properties: [construction(Atom.SuccessorOf, Atom.Zero)],
        },
        {type: ObjectType.Integer, value: 1n},
        {
            type: ObjectType.Composite,
            properties: [
                construction(Atom.NodeLiteral, {
                    type: ObjectType.Text,
                    text: "raw",
                }),
            ],
        },
        {
            type: NodeType.Literal,
            object: {type: ObjectType.Text, text: "typed"},
            rest: [],
        },
        {
            type: ObjectType.Composite,
            properties: [
                construction(Atom.Contains, {
                    type: ObjectType.Integer,
                    value: 1n,
                }),
            ],
        },
        {type: ObjectType.Set, items: [{type: ObjectType.Integer, value: 1n}]},
        {
            type: ObjectType.Composite,
            properties: [
                construction(Atom.Numerator, {
                    type: ObjectType.Integer,
                    value: 1n,
                }),
                construction(Atom.Denominator, {
                    type: ObjectType.Integer,
                    value: 2n,
                }),
            ],
        },
        {type: ObjectType.Fraction, numerator: 1n, denominator: 2n},

        // Values
        {type: ObjectType.Fraction, numerator: 3n, denominator: 2n},
        {type: ObjectType.Character, value: "a"},
        {type: ObjectType.Character, value: "\n"},
        {type: ObjectType.Byte, value: 0xa5},
    ],
});
