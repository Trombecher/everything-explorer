import EllipsisIcon from "@lucide/solid/icons/ellipsis";

import BraceIcon from "../sets/BraceIcon";
import QuestionMarkIcon from "../syntax/QuestionMarkIcon";

export default () => {
    return (
        <div class="flex items-center">
            <BraceIcon side="left" />
            <EllipsisIcon />
            <BraceIcon side="right" />
            <QuestionMarkIcon />
        </div>
    );
};
