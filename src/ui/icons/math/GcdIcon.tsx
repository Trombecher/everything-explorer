export default (props: {readonly class?: string}) => {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            {...props}
        >
            <text
                x="12"
                y="15.5"
                text-anchor="middle"
                font-size="9.5"
                font-family="ui-sans-serif, system-ui, sans-serif"
                font-weight="600"
                fill="currentColor"
                stroke="none"
            >
                gcd
            </text>
        </svg>
    );
};
