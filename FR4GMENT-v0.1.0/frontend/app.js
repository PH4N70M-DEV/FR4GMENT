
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

function addLog(message, type = "info") {
    const timestamp = new Date().toLocaleTimeString("en-GB");
    const entry = document.createElement("p");

    entry.className = `log-${type}`;
    entry.textContent = `[${timestamp}] ${message}`;

    activityLog.appendChild(entry);
    activityLog.scrollTop = activityLog.scrollHeight;
}

connectButton.addEventListener("click", () => {
    addLog("Twitch backend integration pending.", "warning");
});

startButton.addEventListener("click", () => {
    addLog("Cannot start: backend not connected.", "warning");
});

clearLogButton.addEventListener("click", () => {
    activityLog.replaceChildren();
    addLog("Activity log cleared.", "system");
});

switchView("overview");
