# FR4GMENT — setup

## First run (v0.1.0)

1. Install Node.js 22.15 or newer (prefer current LTS) from https://nodejs.org/.
2. Open https://dev.twitch.tv/console/apps and register a Twitch application.
3. Choose a name and a suitable category (Chat Bot), set the client type to **Public**. If the console requires an OAuth redirect URI, use http://localhost. FR4GMENT uses the Device Code flow instead of a callback server.
4. Copy just the **Client ID**, not a client secret.
5. On Windows double-click `setup.bat`. On other platforms run `node src/index.js setup` from the project directory.
6. Enter your Client ID. Leave the channel blank to use the account signing in, or enter a Twitch login (no URL). Choose the permission and language.
7. Open the Twitch activation URL, enter the provided code if required, and approve the requested permissions on Twitch.
8. Double-click `start.bat` or run `node src/index.js run`. Keep the program running while streaming.
9. In a live channel with clips enabled, type `!clip` in chat. After Twitch confirms creation, the link appears in chat and in the terminal. Stop with Ctrl+C.

A separate Twitch bot account is optional. If using one, authenticate as that bot in the browser, enter the target channel at setup, and ensure the bot can chat and create clips there. Twitch's clip restrictions still apply. The authenticated account, not the viewer requesting the clip, will be the clip creator.

## Settings

Run `node src/index.js config-path` to locate the active local configuration. Stop the application before editing. See `config.example.json` for all fields.

| Field | Default / purpose |
| --- | --- |
| clientId | Twitch public app client ID |
| channel | Empty = authenticated account |
| command | !clip (exact command, case-insensitive) |
| role | everyone / subscribers / moderators / broadcaster |
| globalCooldownSeconds | 30 seconds; applies to everyone |
| userCooldownSeconds | 90 seconds; applies per requester |
| hasDelay | false; Twitch may shift the capture window if true |
| language | en or de |

Broadcasters always have permission; moderators also qualify in subscriber mode. Unauthorized and cooldown-triggered requests stay silent to avoid spam. Shared-chat messages originating in another channel are ignored.

FR4GMENT stores its configuration, OAuth tokens and clip history outside the repository in a per-user data folder. The console displays this location. Tokens are local files, not encrypted by FR4GMENT; protect that directory and never share it. The history contains clip IDs/URLs/edit links and timestamps. Do not publish that file.

Use `node src/index.js logout` to remove local tokens. Revoke the grant entirely at https://www.twitch.tv/settings/connections. Run only one instance per configured account/installation.

## Troubleshooting

- No chat response: Check that the account is allowed to chat and the exact command and permission are configured; wait for cooldowns.
- Clip fails: Check that the stream is live and clips enabled; a separate bot must satisfy Twitch's clip permissions.
- OAuth errors: Verify the app is Public, rerun setup and use the correct Twitch account.
- Link exists but no reply: The terminal and local history still contain the clip. Verify the bot can send messages.
- Connection loss: EventSub reconnects automatically; an authorization revocation stops the bot.
- The program is not a hosted service; closing it stops clip requests.

## Developer notes

No third-party packages are needed. Run `npm test` or `node --test`.
The first release focuses on live chat clipping; stream marker and VOD automation are planned separately. No GUI is included.

Official references:
- https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/
- https://dev.twitch.tv/docs/authentication/refresh-tokens/
- https://dev.twitch.tv/docs/chat/authenticating/
- https://dev.twitch.tv/docs/eventsub/handling-websocket-events/
- https://dev.twitch.tv/docs/api/clips/

## Repository integration
Keep your existing README.md and LICENSE. Append the lines in docs/GITIGNORE-ADDITIONS.txt to the existing .gitignore; do not replace GitHub's Node template. Review staged files to ensure no credentials are included.

