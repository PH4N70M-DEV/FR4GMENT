import { Twitch } from "./api.js";
import {
    configPath, defaults, readJson, saveJson, normalizeConfig
} from "./config.js";
import { PUBLIC_CLIENT_ID } from "./public-client.js";

export function createDashboardAuth({ addLog, botBusy, cloud = Boolean(
    process.env.CODESPACE_NAME || process.env.CODESPACES === "true"
), makeTwitch = id => new Twitch(id), readConfig = () => readJson(configPath), saveConfig = config => saveJson(configPath, config) }) {
    let state = { phase: cloud ? "local-only" : "idle" };
    const busy = () => ["requesting", "pending"].includes(state.phase);
    const status = () => ({ ...state });

    async function start() {
        if (cloud) {
            return { success: false, message: "Twitch authorization is available on your local PC only." };
        }
        if (busy() || botBusy()) {
            return { success: false, message: "Stop the bot or wait for the current authorization." };
        }

        state = { phase: "requesting" };

        try {
            const saved = await readConfig();
            const clientId = PUBLIC_CLIENT_ID || saved?.clientId || "";
            if (!clientId) {
                state = { phase: "idle" };
                return { success: false, message: "The public Twitch Client ID is not configured." };
            }

            const config = normalizeConfig({ ...defaults, ...saved, clientId });

            async function authorize() {
                try {
                    const api = makeTwitch(clientId);

                    await api.authorize({ onDevice: device => {
                        const url = new URL(device.verification_uri);

                        if (url.protocol !== "https:" ||
                            !["www.twitch.tv", "twitch.tv"].includes(url.hostname) ||
                            url.pathname !== "/activate") {
                            throw new Error("Invalid Twitch activation URL.");
                        }

                        state = {
                            phase: "pending",
                            verificationUrl: url.href,
                            userCode: String(device.user_code),
                            expiresAt: Date.now() + Number(device.expires_in) * 1000
                        };

                        addLog("Open Twitch and confirm authorization.", "info");
                    }});

                    const identity = await api.validate();
                    await saveConfig(config);

                    state = { phase: "authorized", login: identity.login };
                    addLog("Twitch authorization successful.", "info");

                } catch {
                    state = {
                        phase: "error",
                        message: "Authorization failed or expired. Please try again."
                    };

                    addLog(state.message, "warning");
                }
            }

            void authorize();

            return { success: true, message: "Twitch authorization initiated." };

        } catch {
            state = { phase: "error", message: "Could not read the local configuration." };
            return { success: false, message: state.message };
        }
    }

    return { start, status, busy };
}
