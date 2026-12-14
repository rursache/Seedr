# Seedr

<img src="assets/logo.svg" alt="logo" width="150">

BitTorrent ratio master - emulates BT clients and reports simulated upload to private trackers.

Inspired by [JOAL](https://github.com/anthonyraymond/joal), built from scratch with TypeScript and Vue.js.

![screenshot](assets/screenshot.jpg)

## How It Works

Seedr loads `.torrent` files, connects to their trackers, and announces simulated upload data - without actually downloading or uploading any content. It emulates real BitTorrent clients (qBittorrent, Deluge, Transmission, uTorrent, BitTorrent) by replicating their exact announce behavior: peer IDs, key generation, URL encoding, headers, and query parameter ordering.

**Key features:**
- 5 built-in client profiles with accurate protocol emulation
- HTTP and UDP (BEP-15) tracker support with automatic failover
- Bandwidth simulation with weighted distribution and jitter
- Real-time web dashboard with drag-and-drop torrent upload
- Port reachability checker via [check-host.net](https://check-host.net)
- Docker support with persistent data volume
- Configurable upload ratio targets, simultaneous seed limits, and more

## Is It Safe?

Yes. But like anything in life, don't abuse it. Don't upload thousands of torrents simultaneously with unrealistic upload speeds like 2 GB/s. While trackers can't tell the difference between Seedr and qBittorrent traffic, they can detect when someone's uploading content they never actually downloaded at speeds that are physically impossible for their connection.

## Quick Start

### Docker (recommended)

```bash
mkdir seedr && cd seedr
curl -O https://raw.githubusercontent.com/rursache/Seedr/master/docker-compose.yml
docker compose up -d
```

The web UI is available at `http://localhost:8080`. Drop `.torrent` files into the `data/torrents/` directory or upload via the dashboard.

That directory is the source of truth and is rescanned on every start, so removing a torrent from the dashboard deletes its `.torrent` file. The Remove button asks for confirmation first.

### Docker manual

```bash
docker run -d \
  --name seedr \
  -p 8080:8080 \
  -p 49152:49152 \
  -v ./data:/data \
  ghcr.io/rursache/seedr:latest
```

### Production build

```bash
npm run build && npm start
```

To preview the UI with mock data (no real network activity):

```bash
npm run build && npm start -- --demo
```

### Local development

Requires Node.js 26+.

```bash
# Install dependencies
npm install
cd ui && npm install && cd ..

# Start the backend (hot reload)
npm run dev

# In another terminal, start the frontend dev server
cd ui && npm run dev
```

The backend runs on port `8080` with hot reload. The Vite frontend dev server proxies `/api` and `/socket.io` to the backend.

## Port Forwarding

The BitTorrent port (default `49152`) is the port that trackers and peers use to verify your client is reachable. This is the port you need to forward on your router/firewall, not the web UI port. The web UI port (`8080`) should stay local and not be exposed to the internet. If you really want to expose the WebUI port as well, make sure to enable auth!

## IPv6

Seedr looks up your public IPv6 address, sends it to trackers when the client profile does (the Transmission profile includes it in announces, like the real client), and the dashboard shows it behind the IPv4 / IPv6 toggle on the External IP card. Docker's default bridge network has no IPv6, so inside a container Seedr only sees IPv4 unless the container can reach the internet over IPv6:

- the simplest option is host networking, which also makes the port mappings unnecessary: replace `network_mode: bridge` and `ports:` in `docker-compose.yml` with `network_mode: host` (Linux hosts only)
- or keep bridge networking and enable IPv6 for it, by turning on `ipv6` in the Docker daemon config (`/etc/docker/daemon.json`) and giving the compose network `enable_ipv6: true` with an IPv6 subnet

The IPv6 address is resolved when seeding starts and every 90 minutes after that

For private torrents the qBittorrent and Deluge profiles also add `ipv4=` and `ipv6=` to announces, like libtorrent does. These carry the machine's own global interface addresses, not the looked up public one, so private ranges, CGNAT, link-local and unique local IPv6 addresses are left out, and on Linux so are IPv6 addresses that are no longer preferred (old temporary addresses). On Docker's bridge network the container has none of these, so nothing is added, exactly like a containerised qBittorrent

## Configuration

All configuration is managed through the web UI Settings panel. Settings are persisted to `data/config.json`.

| Setting | Default | Description |
|---------|---------|-------------|
| Client Profile | newest qBittorrent profile | Which BT client to emulate |
| Port | 49152 | Listening port announced to trackers |
| Min Upload Rate | 100 KB/s | Minimum simulated upload speed |
| Max Upload Rate | 500 KB/s | Maximum simulated upload speed |
| Max Active Torrents | -1 (all) | How many torrents to seed at once (-1 = unlimited) |
| Seed Rotation Interval | 15 | Minutes between rotating active torrents when Max Active Torrents is limited |
| Min Ratio Target | -1 (unlimited) | Mark torrent completed after reaching this ratio; it keeps announcing but stops simulated upload (-1 = never complete by ratio) |
| Max Ratio Target | -1 (same as min) | When set, each torrent gets its own target drawn once between the min and the max, so torrents don't all stop at the same ratio. The draw is saved in `state.json` and stays the same across restarts |
| Delete After Ratio Target | -1 (never) | Delete a torrent and its `.torrent` file this many days after it reached its ratio target. Needs a ratio target, and torrents that never reach it are never deleted |
| Min Leechers | 1 | Only report upload when this many leechers are present |
| Min Seeders | 1 | Only report upload when this many seeders are present |
| Keep With Zero Leechers | true | Keep seeding torrents that have no leechers |
| Skip If No Peers | true | Don't report upload if no peers are connected |
| Allow Duplicate Torrents | false | Load the same torrent more than once when its announce URL or passkey differs (see [Duplicate Torrents](#duplicate-torrents)) |
| Show Filename | true | Show .torrent filename instead of torrent title in the UI |
| Theme | midnight | One of ten UI themes (see [Themes](#themes)) |
| Color Style | auto | Whether the theme renders light or dark, or follows the OS (auto) |

### Duplicate Torrents

By default a torrent is loaded once per info hash, and a second `.torrent` with the same info hash is rejected even if its announce URL or passkey is different. Enabling **Allow duplicate torrents with different trackers** in Settings loads each copy as its own entry with its own peer id, stats and slot, so the same torrent can be announced to several trackers or tracker identities side by side. A copy with exactly the same trackers as one already loaded is still rejected

Uploading a file whose name is already taken saves it as `name (2).torrent`, so copies never overwrite each other. Turning the setting off later keeps the copies that are already loaded, but on the next start only the first copy of each info hash is loaded and the others stay in the torrents folder untouched

> [!WARNING]
> Every copy announces from the same IP and port. Announcing one torrent to the same private tracker with several passkeys makes those accounts look like they share a machine, which most private trackers treat as multi-accounting and can ban for. Only use this with identities you are allowed to run together

The following UI preferences are saved in the browser (localStorage) and not in `config.json`:

| Setting | Default | Description |
|---------|---------|-------------|
| Sort Field | name | Sort torrent list by name or added order |
| Sort Direction | asc | Sort direction (ascending or descending) |

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PUID` | `1000` | User ID to run as (for volume permissions, optional) |
| `PGID` | `1000` | Group ID to run as (for volume permissions, optional) |
| `HOST` | `0.0.0.0` | Bind address for the web UI and API |
| `WEB_PORT` | `8080` | Web UI and API port |
| `USERNAME` | *(unset)* | Username for web UI authentication (optional) |
| `PASSWORD` | *(unset)* | Password for web UI authentication (optional) |
| `DATA_DIR` | `data` | Root directory for config, state, torrents, and client profiles |
| `CLIENTS_DIR` | `$DATA_DIR/clients` | Directory containing `.client` profile files |
| `TORRENTS_DIR` | `$DATA_DIR/torrents` | Directory for `.torrent` files (watched for changes) |
| `LOG_LEVEL` | `info` | Log level (debug, info, warn, error) |
| `NODE_ENV` | *(unset)* | Set to `production` to disable pretty-printed logs (the Docker image sets this) |
| `container` | *(unset)* | Set by some container runtimes; forces polling for the torrents directory watcher |

Directory variables (`DATA_DIR`, `CLIENTS_DIR`, `TORRENTS_DIR`) and the auth variables are read once at startup, so changing them requires a restart.

`container` is normally set by the container runtime itself, not by hand. Seedr also detects Docker via `/.dockerenv`; either signal switches the file watcher to polling, which is needed for bind-mounted volumes where inotify events don't propagate.


## Authentication

The web UI and API have **no authentication by default** - this is intentional since Seedr is designed to run locally or in Docker with only the BitTorrent port exposed to the internet.

To enable optional authentication, set both `USERNAME` and `PASSWORD`:

```bash
# Docker Compose - add to the environment section in docker-compose.yml
environment:
  USERNAME: admin
  PASSWORD: changeme

# Docker manual
docker run -d --name seedr -p 8080:8080 -v ./data:/data \
  -e USERNAME=admin -e PASSWORD=changeme \
  ghcr.io/rursache/seedr:latest

# Local
USERNAME=admin PASSWORD=changeme npm start
```

When enabled, the web UI shows its own sign in page, styled with the current theme, and a sign out button in the header. Signing in sets an `HttpOnly`, `SameSite=Strict` session cookie valid for 7 days. Sessions are not stored anywhere, so restarting Seedr signs everyone out. After 5 failed attempts from one IP, logins are refused for a minute.

All API endpoints and WebSocket connections are protected. The API still accepts Basic Auth, so existing scripts keep working unchanged. If only one of the two variables is set, authentication remains disabled.

To keep the credentials out of `docker-compose.yml`, put them in an `.env` file next to it (see [.env.example](.env.example)) and reference them with `USERNAME: ${USERNAME}` and `PASSWORD: ${PASSWORD}`.

## Client Profiles

Seedr ships with several `.client` profile files that define how it emulates a specific BitTorrent client. Each profile controls peer ID format, key generation algorithm, URL encoding rules, HTTP headers, and query parameter ordering to match the real client's announce behavior.

Profiles are stored in the `data/clients/` directory and can be selected from the Settings panel. You can also add custom profiles by placing `.client` files in that directory.

On every start, the profiles bundled with the release are copied into `data/clients/`, so profiles added or corrected in an update reach existing installs. A bundled profile overwrites the copy on disk if it differs. Profiles the release does not ship are never touched, so custom ones are safe, but give a custom profile its own filename rather than editing a bundled one, or your changes will be replaced on the next start.

One qBittorrent profile ships per minor version, using its latest patch release: 5.1.4, 5.2.4 and 5.3.1. New installs use the newest one. If the selected profile file is deleted, Seedr switches to the newest qBittorrent profile, or any other profile if none is left, and if there are no profiles at all it logs an error and exits

## Themes

The UI is built on semantic colour tokens rather than hardcoded colours, so a theme is a block of CSS variable overrides. Ten ship, each with a full light and dark palette:

| Theme | Feel |
|-------|------|
| `midnight` | The default. Cool neutral slate with an emerald primary |
| `graphite` | Neutral greys with no tint at all, a blue primary and violet info accent |
| `frost` | Soft, low glare arctic slate with lifted dark surfaces, a muted green primary and icy cyan accents |
| `ocean` | Deep navy surfaces, an aqua primary and indigo accents |
| `forest` | Green tinted surfaces with mossy text, a fresh green primary and sky blue accents |
| `dune` | Warm sand surfaces, a sage primary and indigo accents |
| `ember` | Warm and earthy. Warm near-black surfaces, parchment text, moss-green primary, terracotta and amber accents |
| `rose` | Plum and rose surfaces, a rose primary with a vermilion danger so errors never read as seeding |
| `amethyst` | Violet and moody. Violet-tinted surfaces, lavender text, violet primary, rose and cyan accents |
| `neon` | Saturated indigo night with a cyan primary and magenta accents |

Tokens are grouped into surfaces (`surface`, `surface-raised`, `surface-input`, `surface-hover`), borders (`line-subtle`, `line`, `line-strong`), text tiers (`content` through `content-ghost`), a modal `scrim`, and five accents: `primary`, `danger`, `warning`, `waiting` and `info`. Each accent has steps for solid fills, coloured text and tinted badge backgrounds.

Each theme is one file, so adding a theme does not grow a shared stylesheet:

```
ui/src/style.css                    entry, imports only
ui/src/styles/tokens.css            color-scheme per colour style
ui/src/styles/themes/midnight.css   the default, and the base the others override
ui/src/styles/themes/<id>.css       one file per other theme
ui/src/theme/themes.ts              registry the Settings dropdowns read from
```

To add one:

1. add `ui/src/styles/themes/<id>.css` with two blocks, one per colour style: `:root[data-theme="<id>"][data-color-style="dark"]` and the same with `light`
2. import it from `ui/src/style.css`
3. register it in `ui/src/theme/themes.ts`

Name both attributes in the selector. A bare `:root[data-theme="<id>"]` has the same specificity as the shared light palette, so import order would decide which one wins and a theme's dark values could leak into light mode. `tests/ui/theme/themes.test.ts` fails if a theme is registered without a file, is not imported, is named inconsistently, misses a colour style, or overrides a token that does not exist, and `tests/ui/theme/contrast.test.ts` fails if any theme drops text or badges below their minimum contrast in either colour style. The full token reference and the reasoning behind each palette live in [ui/THEMING.md](ui/THEMING.md).

Theme and Color Style are both in the Settings panel and are stored in `config.json`. Changing either applies immediately, before saving, and reverts if the panel is closed without saving. A change saved in one browser reaches any other open browser straight away.

Color Style is separate from the theme: the theme picks the palette, Color Style decides whether it renders light or dark, with `auto` following the operating system and reacting to it live. `midnight`'s light values are also the base a theme inherits for anything it does not override, so a new theme stays legible in light mode even before it is finished.

## API

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/config` | Get current configuration |
| `PUT` | `/api/config` | Update configuration |
| `GET` | `/api/config/clients` | List available client profiles |
| `GET` | `/api/torrents` | List loaded torrents |
| `POST` | `/api/torrents` | Upload a .torrent file (multipart) |
| `DELETE` | `/api/torrents/:id` | Remove a torrent by the `id` from the torrent list |
| `POST` | `/api/torrents/:id/announce` | Force an immediate announce |
| `POST` | `/api/control/start` | Start seeding |
| `POST` | `/api/control/stop` | Stop seeding |
| `GET` | `/api/control/status` | Get engine status |
| `POST` | `/api/control/port-check` | Check port reachability |
| `GET` | `/api/version` | Build version, commit and date |
| `GET` | `/api/auth/session` | Whether auth is enabled and the request is signed in |
| `POST` | `/api/auth/login` | Sign in with `username` and `password`, sets the session cookie |
| `POST` | `/api/auth/logout` | Clear the session cookie |
| `GET` | `/api/events` | Recent event log entries (`?limit=` to change the page size) |
| `DELETE` | `/api/events` | Clear the event log |
| `DELETE` | `/api/events/:id` | Dismiss a single entry |

Real-time updates are available via Socket.IO on the same port.

## Event Log

The terminal icon in the header opens the event log: announces, torrents appearing and disappearing, and the engine starting and stopping. Entries can be filtered to problems or activity, dismissed individually, or cleared all at once.

History is kept in `data/events.db`, a SQLite database using Node's built-in driver, so it survives restarts without adding a dependency. It is designed for a process that runs for months: rows are appended rather than rewriting a file, only the page being displayed is held in memory, and growth is bounded from three directions: every recorded string is clamped, rows are capped at 5000, and anything older than 30 days is dropped.

## Development

The project layout, how the engine works and the conventions to follow are documented in [AGENTS.md](AGENTS.md), which is also what coding agents read

```bash
npm test              # backend and UI tests
npm run test:watch    # watch mode
npm run typecheck     # backend and tests
npm run typecheck:ui  # Vue components
```

Tests live in `tests/`, mirroring the source tree: `tests/backend/` follows `src/` and `tests/ui/` follows `ui/src/`

## License

This project is licensed under the [MIT License](LICENSE).
