
const navButtons = document.querySelectorAll("nav button");
const views = document.querySelectorAll(".view");

const connectButton = document.querySelector("#connect-twitch");
const startButton = document.querySelector("#start-bot");
const clearLogButton = document.querySelector("#clear-log");
const activityLog = document.querySelector("#activity-log");

let botState = "offline";
let lastLogId = 0;
let refreshing = false;
let actionPending = false;
let backendConnected = false;

/* NAVIGATION */

function switchView(viewId) {
    views.forEach(view => {
        view.hidden = view.id !== viewId;
    });

    navButtons.forEach(button => {
        const active = button.dataset.view === viewId;

        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", String(active));
    });
}

navButtons.forEach(button => {
    button.addEventListener("click", () => {
        switchView(button.dataset.view);
    });
});

/* ACTIVITY LOG */

function addLog(message, type = "info", timestamp = new Date()) {
    const time = new Date(timestamp).toLocaleTimeString("en-GB");
    const entry = document.createElement("p");

    entry.className = `log-${type}`;
    entry.textContent = `[${time}] ${message}`;

    activityLog.appendChild(entry);

    while (activityLog.children.length > 250) {
        activityLog.firstElementChild.remove();
    }

    activityLog.scrollTop = activityLog.scrollHeight;
}

/* BOT STATUS */

function updateBotState(state) {
    botState = state;

    document.querySelector("#header-status").dataset.state =
        state;

    document.querySelector("#header-state").textContent =
        state.toUpperCase();

    const botLabel = document.querySelector("#bot-state");

    botLabel.dataset.state = state;
    botLabel.textContent =
        state.charAt(0).toUpperCase() + state.slice(1);

    const running = ["starting", "running"].includes(state);

    startButton.textContent = running
        ? "Stop FR4GMENT"
        : state === "stopping"
            ? "Stopping..."
            : "Start FR4GMENT";

    startButton.classList.toggle("stop-button", running);

    startButton.disabled =
        actionPending || state === "stopping";
}

/* BACKEND COMMUNICATION */

async function request(path, method = "GET") {
    const response = await fetch(path, {
        method,
        headers: {
            "X-FR4GMENT-Request": "1"
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Backend request failed.");
    }

    return data;
}

async function refreshDashboard() {
    if (refreshing) return;

    refreshing = true;

    try {
        const [status, logs] = await Promise.all([
            request("/api/status"),
            request("/api/logs")
        ]);

        if (!backendConnected) {
            addLog("Dashboard backend connected.");
            backendConnected = true;
        }

        document.querySelector("#backend-status").textContent =
            "Connected";

        document.querySelector("#clip-count").textContent =
            status.clipCount;

        document.querySelector("#active-command").textContent =
            status.command;

        document.querySelector("#cooldown-value").textContent =
            `${status.cooldown}s`;

        document.querySelector("#command-name").textContent =
            status.command;

        document.querySelector("#command-role").textContent =
            status.role;

        document.querySelector("#command-cooldown").textContent =
            `${status.cooldown}s`;

        document.querySelector("#config-status").textContent =
            status.configured ? "Available" : "Not configured";

        document.querySelector("#connection-status").textContent =
            status.botState === "running"
                ? "Authorized - bot running"
                : status.configured
                    ? "Configured - not validated"
                    : "Not configured";

        document.querySelector("#twitch-status").dataset.state =
            status.botState === "running"
                ? "running"
                : status.configured
                    ? "starting"
                    : "offline";

        updateBotState(status.botState);

        if (
            logs.length &&
            logs[logs.length - 1].id < lastLogId
        ) {
            lastLogId = 0;
        }

        logs.forEach(log => {
            if (log.id > lastLogId) {
                addLog(log.message, log.type, log.timestamp);
                lastLogId = log.id;
            }
        });

    } catch (error) {
        if (backendConnected) {
            addLog(error.message, "warning");
        }

        backendConnected = false;

        document.querySelector("#backend-status").textContent =
            "Disconnected";

        updateBotState("unknown");
        startButton.disabled = true;

    } finally {
        refreshing = false;
    }
}

/* BOT CONTROLS */

startButton.addEventListener("click", async () => {
    if (actionPending) return;

    actionPending = true;
    startButton.disabled = true;

    try {
        const endpoint =
            ["starting", "running"].includes(botState)
                ? "/api/bot/stop"
                : "/api/bot/start";

        await request(endpoint, "POST");

    } catch (error) {
        addLog(error.message, "warning");

    } finally {
        actionPending = false;
        startButton.disabled = false;
        await refreshDashboard();
    }
});

connectButton.addEventListener("click", () => {
    addLog(
        "Use the local CLI setup until OAuth integration is available.",
        "warning"
    );
});

clearLogButton.addEventListener("click", () => {
    activityLog.replaceChildren();
    addLog("Activity log cleared.", "system");
});

/* INITIALIZATION */

switchView("overview");
refreshDashboard();

setInterval(refreshDashboard, 2000);
