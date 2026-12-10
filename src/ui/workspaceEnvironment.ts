import * as backend from "@/backend/api";
import type {WorkspaceEnvironment} from "@/state/app/workspaceController";

/**
 * The workspace lifecycle environment backed by the Tauri backend.
 *
 * The controller injects this; keeping it a separate module lets the state
 * layer stay independent of the backend and lets tests use a fake.
 */
export const workspaceEnvironment: WorkspaceEnvironment = {
    isApp: backend.isApp,
    servePath: backend.servePath,
    stopServer: backend.stopServer,
    serverIsRunningOnPort: backend.serverIsRunningOnPort,
};
