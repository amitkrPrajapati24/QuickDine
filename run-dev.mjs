import { spawn } from "node:child_process";
import path from "node:path";

const rootDir = import.meta.dirname;
const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";

function startService(name, cwd, args) {
    const child = spawn(npmCmd, args, {
        cwd: path.join(rootDir, cwd),
        stdio: "inherit",
        shell: process.platform === "win32",
    });

    child.on("exit", (code) => {
        if (code && code !== 0) {
            console.error(`[${name}] exited with code ${code}`);
        }
    });

    return child;
}

const server = startService("server", "server", ["start"]);
const client = startService("client", "client", ["run", "dev"]);

const shutdown = () => {
    for (const child of [server, client]) {
        if (!child.killed && child.pid) {
            if (process.platform === "win32") {
                spawn("taskkill", ["/pid", String(child.pid), "/f", "/t"], { stdio: "ignore" });
            } else {
                child.kill("SIGTERM");
            }
        }
    }
    process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
