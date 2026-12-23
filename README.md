
# FR4GMENT

**Built for creators, not developers.**

An open-source Twitch clipping and highlight automation tool developed by **PH4N70M**.

FR4GMENT allows streamers and their communities to create Twitch clips directly through chat commands, managed through a local graphical dashboard.

> **Development Status: Alpha**
>
> FR4GMENT is currently in active development. Bugs and unfinished features are to be expected.

## Features

- Automatic clip creation using `!clip`
- Graphical dashboard with real-time activity log
- Integrated Twitch OAuth authentication
- Start and stop the bot through the dashboard
- Automatic clip links in Twitch chat
- Global and per-user cooldowns
- Configurable command permissions
- Local clip history
- Automatic reconnection
- English and German bot responses
- No mandatory cloud services

## Requirements

- Windows 10 or Windows 11
- Node.js 22.15 or newer
- A Twitch account
- An active livestream to create clips

Download Node.js:
https://nodejs.org/

## Installation

1. Download the latest Alpha release.
2. Extract the entire ZIP archive into a folder.
3. Double-click `FR4GMENT.bat`.
4. The FR4GMENT dashboard will open in your default browser.
5. Click **Connect with Twitch**.
6. Open the Twitch authorization page and approve the application.
7. Click **Start FR4GMENT**.

No programming experience or individual Twitch Developer application is required.

## Usage

Once FR4GMENT is running, viewers can enter the following command in Twitch chat:

```text
!clip
```

FR4GMENT requests a clip through the Twitch API and posts the link in chat after Twitch confirms its creation.

### Default Configuration

| Setting | Default |
|---|---|
| Command | `!clip` |
| Permission | Everyone |
| Global cooldown | 30 seconds |
| User cooldown | 90 seconds |
| Chat language | English |

Existing local configurations are retained.

### Stopping FR4GMENT

Click **Stop FR4GMENT** in the dashboard.

To completely close the application, press `Ctrl+C` in the launcher console after stopping the bot.

Keep the launcher console open while FR4GMENT is running.

## Privacy and Security

FR4GMENT runs locally on your computer.

Twitch authorization takes place directly through Twitch. Users are never required to provide their Twitch password to FR4GMENT.

OAuth tokens and configuration files are stored locally outside the installation directory. They are not uploaded to GitHub or transferred to a central FR4GMENT service.

Local tokens are not encrypted in the current Alpha. Do not share your token files or expose the dashboard publicly.

The local dashboard is available at:

http://localhost:8000

## Known Limitations

- Node.js must currently be installed separately.
- A standalone Windows installer is planned.
- The full graphical clip library is under development.
- Graphical configuration editing is not yet available.
- Successful live clip creation requires further Alpha testing.
- Twitch channel settings and API restrictions may affect clip creation.

## Development Roadmap

- [x] Core Twitch clip bot
- [x] OAuth authentication
- [x] Automated tests
- [x] Graphical dashboard
- [x] Integrated Twitch authorization
- [x] Windows launcher
- [ ] Graphical configuration management
- [ ] Complete clip library
- [ ] Stream marker integration
- [ ] VOD clip automation
- [ ] Standalone desktop application
- [ ] Windows installer

## Bug Reports and Feedback

Found a bug or have a feature suggestion?

Please open an issue through the GitHub repository:

https://github.com/Pandabeat2/FR4GMENT/issues

Include the FR4GMENT version, a description of the problem and relevant activity log messages.

Never include OAuth tokens or other private credentials in bug reports.

## Attribution & Creator Support

FR4GMENT is free and open-source software.

If you use FR4GMENT on your stream, consider
crediting the project in your Twitch panels,
stream description or chat commands.

Suggested attribution:

FR4GMENT — Developed by PH4N70M
https://github.com/PH4N70M-DEV/FR4GMENT

Attribution on stream is appreciated but
not required.

### Official Creator Panel

Show your support by adding the official FR4GMENT
panel to your Twitch channel.

[![Powered by FR4GMENT](FR4GMENT-v0.1.0/frontend/assets/powered-by-fr4gment.png)](https://github.com/PH4N70M-DEV/FR4GMENT)

[Download the official Twitch panel](https://raw.githubusercontent.com/PH4N70M-DEV/FR4GMENT/main/FR4GMENT-v0.1.0/frontend/assets/powered-by-fr4gment.png)

- Format: PNG
- Dimensions: 320 × 100 px
- Free to use on your channel.

## License

FR4GMENT is released under the MIT License.

See `LICENSE` for details.

---

**FR4GMENT**

Developed by **PH4N70M**.
