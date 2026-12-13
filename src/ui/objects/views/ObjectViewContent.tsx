import {
    type Accessor,
    type Component,
    dynamicComponent,
    type Element,
    Show,
} from "solid-js";

import {useTranslate} from "@/context";
import {Phrase} from "@/i18n/phrases";
import {ObjectType, type EverythingObject} from "@/model";
import {NodeType} from "@/model/nodes";
import type {DeepReadonly} from "@/util";
import {variant} from "@/util";

import type {BinaryOperationBlock} from "../blocks/binaryOperationAccessors";
import type {UnaryOperationBlock} from "../blocks/unaryOperationAccessors";
import type {LayoutMode} from "../layout";
import type {ObjectSelectionPath} from "../selection";
import CompositeObjectView from "./collections/CompositeObjectView";
import NewCompositeOperationView from "./collections/NewCompositeOperationView";
import NewSetOperationView from "./collections/NewSetOperationView";
import SetObjectView from "./collections/SetObjectView";
import FunctionObjectView from "./functions/FunctionObjectView";
import FunctionSelfObjectView from "./functions/FunctionSelfObjectView";
import ParameterObjectView from "./functions/ParameterObjectView";
import BinaryOperationView from "./operations/BinaryOperationView";
import CountObjectView from "./operations/CountObjectView";
import FoldOperationView from "./operations/FoldOperationView";
import IfOperationView from "./operations/IfOperationView";
import LiteralObjectView from "./operations/LiteralObjectView";
import UnaryOperationView from "./operations/UnaryOperationView";
import AtomView from "./scalars/AtomView";
import ByteView from "./scalars/ByteView";
import CharacterView from "./scalars/CharacterView";
import IntegerView from "./scalars/IntegerView";
import TextView from "./scalars/TextView";

type ContentProps = {
    readonly object: EverythingObject;
    readonly path: DeepReadonly<ObjectSelectionPath>;
    readonly setObject:
        | ((newObject: EverythingObject | undefined) => void)
        | undefined;
    readonly widthBudgetInPixels: number;
    readonly layoutMode: LayoutMode;
};

/**
 * Wraps one view type so the renderer map can narrow the object reactively.
 *
 * The `Show` child receives the narrowed accessor, which the renderer must read
 * in JSX (not call it eagerly) so the view keeps updating when the object
 * changes within the same type.
 */
const content =
    <T extends EverythingObject["type"]>(
        type: T,
        render: (
            object: Accessor<EverythingObject & {type: T}>,
            props: ContentProps,
        ) => Element,
    ): Component<ContentProps> =>
    props => (
        <Show when={variant(props.object, type)}>
            {object => render(object, props)}
        </Show>
    );

const binaryContent = <T extends BinaryOperationBlock["type"]>(type: T) =>
    content(type, (block, props) => (
        <BinaryOperationView
            block={block()}
            path={props.path}
            wholeWidthBudgetInPixels={props.widthBudgetInPixels}
            setObject={props.setObject}
        />
    ));

const unaryContent = <T extends UnaryOperationBlock["type"]>(type: T) =>
    content(type, (block, props) => (
        <UnaryOperationView
            block={block()}
            path={props.path}
            wholeWidthBudgetInPixels={props.widthBudgetInPixels}
            setObject={props.setObject}
        />
    ));

const NotImplementedContent: Component<ContentProps> = () => {
    const translate = useTranslate();

    return <>{translate(Phrase.NotImplemented, undefined)}</>;
};

/**
 * Dispatch table instead of one `<Match>` per object type.
 *
 * `dynamicComponent` resolves the next view from `props.object.type` in a
 * single computation. Its result is a stable component per type, so changes
 * within a type only update props and do not remount the view.
 */
const contentByType: Partial<
    Record<EverythingObject["type"], Component<ContentProps>>
> = {
    [NodeType.Function]: content(NodeType.Function, (node, props) => (
        <FunctionObjectView
            node={node()}
            path={props.path}
            setObject={props.setObject}
            widthBudgetInPixels={props.widthBudgetInPixels}
            layoutMode={props.layoutMode}
        />
    )),
    [NodeType.FunctionSelf]: content(NodeType.FunctionSelf, (node, props) => (
        <FunctionSelfObjectView node={node()} setObject={props.setObject} />
    )),
    [NodeType.Parameter]: content(NodeType.Parameter, (node, props) => (
        <ParameterObjectView node={node()} setObject={props.setObject} />
    )),
    [NodeType.Plus]: binaryContent(NodeType.Plus),
    [NodeType.Literal]: content(NodeType.Literal, (node, props) => (
        <LiteralObjectView
            node={node()}
            path={props.path}
            setObject={props.setObject}
            widthBudgetInPixels={props.widthBudgetInPixels}
            layoutMode={props.layoutMode}
        />
    )),
    [NodeType.Times]: binaryContent(NodeType.Times),
    [NodeType.Equal]: binaryContent(NodeType.Equal),
    [NodeType.Less]: binaryContent(NodeType.Less),
    [NodeType.SetContains]: binaryContent(NodeType.SetContains),
    [NodeType.And]: binaryContent(NodeType.And),
    [NodeType.Or]: binaryContent(NodeType.Or),
    [NodeType.Xor]: binaryContent(NodeType.Xor),
    [NodeType.Not]: unaryContent(NodeType.Not),
    [NodeType.SetCount]: content(NodeType.SetCount, (block, props) => (
        <CountObjectView
            block={block()}
            path={props.path}
            wholeWidthBudgetInPixels={props.widthBudgetInPixels}
            setObject={props.setObject}
        />
    )),
    [NodeType.ListLength]: unaryContent(NodeType.ListLength),
    [NodeType.SetUnion]: binaryContent(NodeType.SetUnion),
    [NodeType.SetIntersection]: binaryContent(NodeType.SetIntersection),
    [NodeType.SetDifference]: binaryContent(NodeType.SetDifference),
    [NodeType.SetFilter]: binaryContent(NodeType.SetFilter),
    [NodeType.SetMap]: binaryContent(NodeType.SetMap),
    [NodeType.SetFold]: content(NodeType.SetFold, (block, props) => (
        <FoldOperationView
            block={block()}
            path={props.path}
            wholeWidthBudgetInPixels={props.widthBudgetInPixels}
            setObject={props.setObject}
        />
    )),
    [NodeType.SetEvery]: binaryContent(NodeType.SetEvery),
    [NodeType.SetAny]: binaryContent(NodeType.SetAny),
    [NodeType.NewSet]: content(NodeType.NewSet, (block, props) => (
        <NewSetOperationView
            block={block()}
            path={props.path}
            wholeWidthBudgetInPixels={props.widthBudgetInPixels}
            setObject={props.setObject}
        />
    )),
    [NodeType.NewComposite]: content(NodeType.NewComposite, (block, props) => (
        <NewCompositeOperationView
            block={block()}
            path={props.path}
            wholeWidthBudgetInPixels={props.widthBudgetInPixels}
            setObject={props.setObject}
        />
    )),
    [NodeType.NewConstruction]: binaryContent(NodeType.NewConstruction),
    [NodeType.QueryAtomsWithProperty]: unaryContent(
        NodeType.QueryAtomsWithProperty,
    ),
    [NodeType.QueryAtomsWithConstructor]: unaryContent(
        NodeType.QueryAtomsWithConstructor,
    ),
    [NodeType.PropertiesOf]: unaryContent(NodeType.PropertiesOf),
    [NodeType.CompositeFromSet]: unaryContent(NodeType.CompositeFromSet),
    [NodeType.HasASetItem]: unaryContent(NodeType.HasASetItem),
    [NodeType.HasProperty]: binaryContent(NodeType.HasProperty),
    [NodeType.SetUnwrap]: unaryContent(NodeType.SetUnwrap),
    [NodeType.IsAtom]: unaryContent(NodeType.IsAtom),
    [NodeType.IsConstruction]: unaryContent(NodeType.IsConstruction),
    [NodeType.IsComposite]: unaryContent(NodeType.IsComposite),
    [NodeType.IsInteger]: unaryContent(NodeType.IsInteger),
    [NodeType.IsCharacter]: unaryContent(NodeType.IsCharacter),
    [NodeType.IsText]: unaryContent(NodeType.IsText),
    [NodeType.IsByte]: unaryContent(NodeType.IsByte),
    [NodeType.IsBytes]: unaryContent(NodeType.IsBytes),
    [NodeType.IsNode]: unaryContent(NodeType.IsNode),
    [NodeType.IsCanonicalList]: unaryContent(NodeType.IsCanonicalList),
    [NodeType.QueryConstructionValues]: binaryContent(
        NodeType.QueryConstructionValues,
    ),
    [NodeType.QueryConstructions]: unaryContent(NodeType.QueryConstructions),
    [NodeType.ConstructionConstructor]: unaryContent(
        NodeType.ConstructionConstructor,
    ),
    [NodeType.ConstructionValue]: unaryContent(NodeType.ConstructionValue),
    [NodeType.If]: content(NodeType.If, (block, props) => (
        <IfOperationView
            block={block()}
            path={props.path}
            wholeWidthBudgetInPixels={props.widthBudgetInPixels}
            setObject={props.setObject}
        />
    )),
    [NodeType.Call]: binaryContent(NodeType.Call),

    [ObjectType.Text]: content(ObjectType.Text, (text, props) => (
        <TextView text={text()} setText={props.setObject} />
    )),
    [ObjectType.Atom]: content(ObjectType.Atom, (atom, props) => (
        <AtomView atom={atom()} setAtom={props.setObject} />
    )),
    [ObjectType.Integer]: content(ObjectType.Integer, (integer, props) => (
        <IntegerView integer={integer()} setInteger={props.setObject} />
    )),
    [ObjectType.Character]: content(
        ObjectType.Character,
        (character, props) => (
            <CharacterView
                character={character()}
                setCharacter={props.setObject}
            />
        ),
    ),
    [ObjectType.Byte]: content(ObjectType.Byte, (byte, props) => (
        <ByteView byte={byte()} setByte={props.setObject} />
    )),
    [ObjectType.Composite]: content(
        ObjectType.Composite,
        (composite, props) => (
            <CompositeObjectView
                composite={composite()}
                setComposite={props.setObject}
                path={props.path}
                widthBudgetInPixels={props.widthBudgetInPixels}
            />
        ),
    ),
    [ObjectType.Set]: content(ObjectType.Set, (set, props) => (
        <SetObjectView
            set={set()}
            setSet={props.setObject}
            path={props.path}
            widthBudgetInPixels={props.widthBudgetInPixels}
        />
    )),
    [ObjectType.Construction]: content(
        ObjectType.Construction,
        (construction, props) => (
            <BinaryOperationView
                wholeWidthBudgetInPixels={props.widthBudgetInPixels}
                block={construction()}
                path={props.path}
                setObject={props.setObject}
            />
        ),
    ),
};

export default (props: ContentProps) => {
    const Content = dynamicComponent(
        () => contentByType[props.object.type] ?? NotImplementedContent,
    );

    return (
        <Content
            object={props.object}
            path={props.path}
            setObject={props.setObject}
            widthBudgetInPixels={props.widthBudgetInPixels}
            layoutMode={props.layoutMode}
        />
    );
};
