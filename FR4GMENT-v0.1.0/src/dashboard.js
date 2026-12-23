
import { createServer } from "node:http";
import { readFile, access } from "node:fs/promises";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

import {
    configPath,
    tokenPath,
    historyPath,
    defaults,
    readJson
} from "./config.js";

import { createDashboardAuth } from "./dashboard-auth.js";

const PORT = 8000;

let botProcess = null;
let botState = "offline";
let logId = 0;

const logs = [];

const auth = createDashboardAuth({
    addLog,
    botBusy: () =>
        Boolean(botProcess) ||
        ["starting", "running", "stopping"].includes(botState)
});

const staticFiles = {
    "/": ["index.html", "text/html"],
    "/index.html": ["index.html", "text/html"],
    "/style.css": ["style.css", "text/css"],
    "/app.js": ["app.js", "text/javascript"],
    "/assets/logo.png": ["assets/logo.png", "image/png"]
};

/* LOG MANAGEMENT */

function addLog(message, type = "info") {
    logs.push({
        id: ++logId,
        timestamp: new Date().toISOString(),
        message: String(message).slice(0, 1000),
        type
    });

    if (logs.length > 200) {
        logs.shift();
    }
}

/* LOCAL CONFIGURATION */

async function getClipCount() {
    try {
        const history = await readFile(historyPath, "utf8");

        return history.split("\n").filter(line => {
            try {
                return Boolean(JSON.parse(line)?.id);
            } catch {
                return false;
            }
        }).length;

    } catch (error) {
        if (error.code === "ENOENT") return 0;
        throw error;
    }
}

async function getStatus() {
    const savedConfig = await readJson(configPath);
    const config = { ...defaults, ...savedConfig };

    let hasLocalLogin = false;

    try {
        await access(tokenPath);
        hasLocalLogin = true;
    } catch {
        hasLocalLogin = false;
    }

    return {
        configured: Boolean(savedConfig?.clientId)
            && hasLocalLogin,

        botState,
        auth: auth.status(),
        command: config.command,
        cooldown: config.globalCooldownSeconds,
        role: config.role,
        clipCount: await getClipCount()
    };
}

/* BOT PROCESS MANAGEMENT */

async function startBot() {
    if (auth.busy()) {
        return {
            success: false,
            message: "Finish Twitch authorization first."
        };
    }

    if (botProcess || botState === "starting") {
        return {
            success: false,
            message: "Bot is already running or starting."
        };
    }

    botState = "starting";

    try {
        const status = await getStatus();

        if (!status.configured) {
            botState = "offline";

            const message = "Twitch account is not configured.";

            addLog(message, "warning");

            return { success: false, message };
        }

        const scriptPath = fileURLToPath(
            new URL("./index.js", import.meta.url)
        );

        const projectPath = fileURLToPath(
            new URL("../", import.meta.url)
        );

        const child = spawn(
            process.execPath,
            [scriptPath, "run"],
            {
                cwd: projectPath,
                stdio: ["ignore", "pipe", "pipe"],
                windowsHide: true
            }
        );

        botProcess = child;

        addLog("Starting FR4GMENT...");

        createInterface({
            input: child.stdout
        }).on("line", line => {
            addLog(line);

            if (
                botState === "starting" &&
                line.includes("[FR4GMENT] Chat connected.")
            ) {
                botState = "running";
            }
        });

        createInterface({
            input: child.stderr
        }).on("line", line => {
            addLog(line, "warning");
        });

        child.on("error", error => {
            botState = "error";
            addLog(error.message, "warning");
        });

        child.on("close", code => {
            if (botProcess !== child) return;

            const stopped = botState === "stopping";

            botProcess = null;

            botState = stopped || code === 0
                ? "offline"
                : "error";

            addLog(
                `Bot process closed (exit code: ${code}).`,
                "system"
            );
        });

        return {
            success: true,
            message: "Bot startup initiated."
        };

    } catch (error) {
        botState = "error";

        addLog(error.message, "warning");

        return {
            success: false,
            message: "Bot startup failed."
        };
    }
}

function stopBot() {
    if (!botProcess) {
        return {
            success: false,
            message: "No active bot process."
        };
    }

    botState = "stopping";

    const child = botProcess;

    child.kill("SIGTERM");

    const timeout = setTimeout(() => {
        if (botProcess === child) {
            child.kill("SIGKILL");
        }
    }, 5000);

    timeout.unref();

    addLog("Stopping FR4GMENT...");

    return {
        success: true,
        message: "Bot shutdown initiated."
    };
}

/* HTTP RESPONSES */

function sendJson(res, data, status = 200) {
    res.writeHead(status, {
        "Content-Type": "application/json"
    });

    res.end(JSON.stringify(data));
}

function allowedHost(host) {
    const localHosts = [
        "localhost",
        `localhost:${PORT}`,
        "127.0.0.1",
        `127.0.0.1:${PORT}`
    ];

    if (localHosts.includes(host)) return true;

    const name = process.env.CODESPACE_NAME;

    const domain =
        process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN
        || "app.github.dev";

    return Boolean(
        name && host === `${name}-${PORT}.${domain}`
    );
}

/* SERVER */

const server = createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");

    try {
        if (!allowedHost(req.headers.host)) {
            return sendJson(res, {
                message: "Invalid host."
            }, 403);
        }

        const path = new URL(
            req.url,
            "http://localhost"
        ).pathname;

        /* GET REQUESTS */

        if (req.method === "GET") {
            if (path === "/api/status") {
                return sendJson(res, await getStatus());
            }

            if (path === "/api/logs") {
                return sendJson(res, logs);
            }

            if (Object.hasOwn(staticFiles, path)) {
                const [file, type] = staticFiles[path];

                const content = await readFile(
                    new URL(
                        `../frontend/${file}`,
                        import.meta.url
                    )
                );

                res.writeHead(200, {
                    "Content-Type": type
                });

                res.end(content);
                return;
            }
        }

        /* POST REQUESTS */

        if (req.method === "POST") {
            if (
                req.headers["x-fr4gment-request"] !== "1" ||
                req.headers["sec-fetch-site"] === "cross-site"
            ) {
                return sendJson(res, {
                    message: "Request rejected."
                }, 403);
            }

            if (path === "/api/auth/start") {
                const result = await auth.start();

                return sendJson(
                    res,
                    result,
                    result.success ? 200 : 409
                );
            }

            if (path === "/api/bot/start") {
                const result = await startBot();

                return sendJson(
                    res,
                    result,
                    result.success ? 200 : 409
                );
            }

            if (path === "/api/bot/stop") {
                const result = stopBot();

                return sendJson(
                    res,
                    result,
                    result.success ? 200 : 409
                );
            }
        }

        sendJson(res, {
            message: "Not found."
        }, 404);

    } catch (error) {
        console.error("[DASHBOARD]", error.message);

        sendJson(res, {
            message: "Internal server error."
        }, 500);
    }
});

/* SERVER ERROR HANDLING */

server.on("error", error => {
    if (error.code === "EADDRINUSE") {
        console.error("[FR4GMENT] Port is already in use.");
        console.error("Close the existing dashboard first.");
    } else {
        console.error("[FR4GMENT]", error.message);
    }

    process.exitCode = 1;
});

/* SERVER STARTUP */

server.listen(PORT, "127.0.0.1", () => {
    const url = `http://localhost:${PORT}`;

    console.log("FR4GMENT // Dashboard online");
    console.log(url);

    addLog("Dashboard server initialized.", "system");

    /* AUTOMATIC BROWSER START */

    if (
        process.argv.includes("--open") &&
        process.platform === "win32"
    ) {
        const browser = spawn("explorer.exe", [url], {
            detached: true,
            stdio: "ignore"
        });

        browser.on("error", () => {
            console.log("Open the dashboard manually: " + url);
        });

        browser.unref();
    }
});

/* GRACEFUL SHUTDOWN */

function shutdown() {
    if (botProcess) stopBot();
    server.close();
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
