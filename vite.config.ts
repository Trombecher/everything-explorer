// @ts-expect-error type error without @types/node package
import process from "node:process";

import solid from "@solidjs/vite-plugin";
import {defineConfig} from "vite";

import tauriConfig from "./crates/everything_explorer/tauri.conf.json" with {type: "json"};

const host = process.env.TAURI_DEV_HOST;

import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig(() => ({
    plugins: [solid(), tailwindcss()],

    // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
    //
    // 1. prevent Vite from obscuring rust errors
    clearScreen: false,
    // 2. tauri expects a fixed port, fail if that port is not available
    server: {
        port: 1420,
        strictPort: true,
        host: host || false,
        hmr: host ? {protocol: "ws", host, port: 1421} : undefined,
        watch: {
            // 3. tell Vite to ignore watching `crates`
            ignored: ["**/crates/**"],
        },
    },
    define: {APP_VERSION: JSON.stringify(tauriConfig.version)},
    resolve: {tsconfigPaths: true},
}));
