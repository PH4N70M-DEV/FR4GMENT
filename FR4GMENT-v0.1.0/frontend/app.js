
const navButtons = document.querySelectorAll("nav button");
const views = document.querySelectorAll(".view");

const connectButton = document.querySelector("#connect-twitch");
const startButton = document.querySelector("#start-bot");
const clearLogButton = document.querySelector("#clear-log");
const activityLog = document.querySelector("#activity-log");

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

function addLog(message, type = "info") {
    const timestamp = new Date().toLocaleTimeString("en-GB");
    const entry = document.createElement("p");

    entry.className = `log-${type}`;
    entry.textContent = `[${timestamp}] ${message}`;

    activityLog.appendChild(entry);
    activityLog.scrollTop = activityLog.scrollHeight;
}

/* BACKEND CONNECTION */

async function refreshDashboard() {
    try {
        const response = await fetch("/api/status");

        if (!response.ok) {
            throw new Error("Backend unavailable");
        }

        const status = await response.json();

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

        document.querySelector("#backend-status").textContent =
            "Connected";

        document.querySelector("#config-status").textContent =
            status.configured ? "Available" : "Not configured";

        document.querySelector("#connection-status").textContent =
            status.configured
                ? "Configured - not validated"
                : "Not configured";

        addLog("Dashboard backend connected.", "info");
        addLog("Configuration and statistics loaded.", "system");

    } catch (error) {
        document.querySelector("#backend-status").textContent =
            "Disconnected";

        addLog(error.message, "warning");
    }
}

/* CONTROLS */

connectButton.addEventListener("click", () => {
    addLog("Twitch OAuth integration pending.", "warning");
});

startButton.addEventListener("click", () => {
    addLog("Bot start integration pending.", "warning");
});

clearLogButton.addEventListener("click", () => {
    activityLog.replaceChildren();
    addLog("Activity log cleared.", "system");
});

/* INITIALIZATION */

switchView("overview");
refreshDashboard();
