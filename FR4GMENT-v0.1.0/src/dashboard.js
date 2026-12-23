
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import {
    configPath,
    historyPath,
    defaults,
    readJson
} from "./config.js";

const PORT = 8000;

const staticFiles = {
    "/": ["index.html", "text/html"],
    "/index.html": ["index.html", "text/html"],
    "/style.css": ["style.css", "text/css"],
    "/app.js": ["app.js", "text/javascript"]
};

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

    return {
        configured: Boolean(savedConfig?.clientId),
        command: config.command,
        cooldown: config.globalCooldownSeconds,
        role: config.role,
        clipCount: await getClipCount()
    };
}

const server = createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");

    try {
        if (req.method !== "GET") {
            res.writeHead(405);
            res.end("Method not allowed");
            return;
        }

        if (req.url === "/api/status") {
            const status = await getStatus();

            res.writeHead(200, {
                "Content-Type": "application/json"
            });

            res.end(JSON.stringify(status));
            return;
        }

        if (Object.hasOwn(staticFiles, req.url)) {
            const [file, type] = staticFiles[req.url];

            const content = await readFile(
                new URL(`../frontend/${file}`, import.meta.url)
            );

            res.writeHead(200, {
                "Content-Type": `${type}; charset=utf-8`
            });

            res.end(content);
            return;
        }

        res.writeHead(404);
        res.end("Not found");

    } catch (error) {
        console.error("[DASHBOARD]", error.message);
        res.writeHead(500);
        res.end("Internal server error");
    }
});

server.listen(PORT, "127.0.0.1", () => {
    console.log("FR4GMENT // Dashboard online");
    console.log(`http://localhost:${PORT}`);
});
