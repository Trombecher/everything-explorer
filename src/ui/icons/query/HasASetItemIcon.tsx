import EllipsisIcon from "@lucide/solid/icons/ellipsis";
import QuestionMarkIcon from "@lucide/solid/icons/question-mark";

import BraceIcon from "../sets/BraceIcon";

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
