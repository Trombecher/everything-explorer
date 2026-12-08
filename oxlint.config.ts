import solidV2 from "eslint-plugin-solid/configs/v2";
import {defineConfig} from "oxlint";

// Solid 2.0 config: https://docs.solidjs.com/guides/ai-tools#lint
export default defineConfig({
    ignorePatterns: ["src/generated/**"],
    jsPlugins: ["oxlint-tailwindcss", "eslint-plugin-solid"],
    settings: {
        tailwindcss: {entryPoint: "src/global.css"},
        ...solidV2.settings,
    },
    rules: {
        // Correctness
        "tailwindcss/no-conflicting-classes": "error",
        "tailwindcss/no-contradicting-variants": "warn",
        "tailwindcss/no-dark-without-light": "warn",
        "tailwindcss/no-duplicate-classes": "warn",
        "tailwindcss/no-dynamic-classes": "error",
        "tailwindcss/no-unknown-classes": "error",
        // Modernization
        "tailwindcss/enforce-canonical": "warn",
        "tailwindcss/enforce-negative-arbitrary-values": "warn",
        "tailwindcss/no-deprecated-classes": "error",
        "tailwindcss/no-unnecessary-arbitrary-value": "warn",
        // Consistency
        "tailwindcss/consistent-variant-order": "warn",
        "tailwindcss/enforce-consistent-important-position": "warn",
        "tailwindcss/enforce-consistent-variable-syntax": "warn",
        "tailwindcss/enforce-shorthand": "warn",
        "tailwindcss/enforce-sort-order": "warn",
        "tailwindcss/no-unnecessary-whitespace": "warn",
        // Design-system guardrails
        "tailwindcss/no-hardcoded-colors": "warn",
        ...solidV2.rules,
    },
});
