# AGENTS.md

Guidance for anyone (human or agent) working in this repository

Seedr is a BitTorrent ratio emulator: it loads `.torrent` files, announces to their trackers while pretending to be a real client (qBittorrent, Deluge, Transmission, uTorrent, BitTorrent) and reports simulated upload, without transferring any content. A Fastify + Socket.IO backend runs the engine and a Vue 3 + Pinia + Tailwind 4 UI drives it

## Commands

Requires Node.js 26+. The UI is its own npm package with its own `node_modules`

```bash
npm install && (cd ui && npm install)
```

```bash
npm run dev
```

```bash
cd ui && npm run dev
```

```bash
npm test
```

```bash
npm run typecheck && npm run typecheck:ui
```

```bash
npm run build
```

- `npm run dev` runs the backend with hot reload on port 8080; the Vite dev server proxies `/api` and `/socket.io` to it
- `npm start -- --demo` serves the built UI with fixed mock data and no network activity, handy for UI work and screenshots
- `npm run build` generates `src/version.json` from git, compiles the backend into `dist/` and builds the UI into `ui/dist/`
- `npm test` runs every test (backend and UI) through the root `vitest.config.ts`
- `npm run typecheck` checks `src/` and `tests/` with TypeScript 7; `npm run typecheck:ui` type checks the UI, templates included, with TypeScript 7.1 and the official `@vue/content-mapper` (the replacement for `vue-tsc`, which does not run on TypeScript 7)
- The UI pins `typescript@7.1.0-beta` and `@vue/content-mapper@4.0.0-alpha.6` exactly; move both to stable releases once TypeScript 7.1 ships. Editors need the TypeScript Native Preview extension with content mappers enabled to type check `.vue` files

## Layout

```
src/                     backend, compiled by tsc into dist/
  index.ts               entry: SeedManager + web server + shutdown handling
  types/                 shared domain types, imported through types/index.ts
  config/                data paths, zod schemas, config.json and state.json stores, bundled client profile sync
  engine/                SeedManager and the seeding logic that operates on it through SeedContext
  announce/              one announce (announcer), the per-torrent runner, retry policy, tracker failover, scheduler
  emulation/             client fingerprint: peer id and key generators, refresh policy, query builder, URL encoder
  tracker/               tracker protocols: http/ (transport, response decoding), udp/ (BEP-15), shared peer parsing
  bandwidth/             simulated upload: speed model, weighted allocation, per-torrent byte ledger
  network/               listening port and BT handshake replies, external IP lookup, port reachability check
  torrents/              .torrent parsing and the torrents directory watcher
  events/                SQLite event log and its record sanitizer
  web/                   Fastify server, Basic Auth, static UI, Socket.IO bridge, routes/
  demo/                  mock data for --demo
  shared/                logger and version info
ui/src/                  Vue app (see ui/THEMING.md for the theme system)
  app/                   header, footer and header controls
  components/ui/         generic building blocks (ModalDialog, NumberField, StatCard, ...)
  features/<feature>/    dashboard, status, torrents, events, settings: components plus their composables and pure helpers
  stores/                one Pinia store (seedr.ts) composed from config, torrents, engine and events slices
  services/              REST client (api.ts) and the Socket.IO connection (socket.ts)
  theme/                 theme registry and the composable that applies it
  styles/                tokens.css and one css file per theme
  types/                 wire types shared with the backend payloads
tests/
  backend/               mirrors src/
  ui/                    mirrors ui/src/
  helpers/               shared fixtures, a test SeedManager, mock web dependencies, temp config dirs
  setup.ts               points DATA_DIR at a temp dir so tests never touch data/
clients/                 bundled .client profiles (format documented in clients/README.md)
scripts/version.sh       writes src/version.json from git metadata or build args
```

## How the engine works

- `SeedManager` owns lifecycle and state. Everything under `engine/` and `announce/` operates on it through the `SeedContext` interface rather than importing it, which keeps dependencies one way and lets tests drive those modules with plain fakes
- `torrents/torrent-watcher.ts` and `engine/torrent-registry.ts` load every `.torrent` in the torrents directory. That directory is the source of truth and is rescanned on every start, so removing a torrent from the UI deletes the file, and the file is deleted before anything is unloaded so a failure leaves the torrent fully loaded instead of half removed
- `engine/slot-manager.ts` decides which torrents hold an active slot when `simultaneousSeed` is limited, rotates them on a timer and frees the slot of a torrent that reached its goal. Completed torrents get no bandwidth
- Seed goals live in `engine/seed-goals.ts` and `engine/completion.ts`. Seed time works like ratio: each torrent persists a `seedTimeRoll` in [0, 1) and its seed time goal in hours is `minSeedTime + seedTimeRoll * (maxSeedTime - minSeedTime)` (`engine/seed-time-target.ts`; one bound at -1 means the other is a fixed goal, both -1 means none). A per torrent `seedTimeOverride` (set from the torrent row, -1 = none) replaces it. A torrent with a ratio goal is `completed` when it reaches its ratio, otherwise when it reaches its seed time goal. Completed torrents get no bandwidth, so the ratio never overshoots, but they keep announcing outside the slot limit until their seed time goal is met, which keeps private trackers from counting a hit and run. Seed time is `seedTime` (ms) in `state.json` and only grows while a torrent is active and its last announce succeeded. `goalReachedAt` is stamped once a torrent is completed and has met its seed time goal, and cleared if a goal change un-completes it. The payload exposes this as `goalReached` and `deletesAt`: the UI shows Completed only for `goalReached` (ratio and seed time both met), and Ratio met for a completed torrent still announcing for its seed time. `goalPhase` (`seed-goals.ts`) drives the torrent list, one card per phase: ratio and seed time pending, ratio pending, seed time pending, no goal (shown only when non empty), completed, excluded. Inside each card torrents are grouped by tracker host (`groupByTracker` in `torrent-view.ts`), and each tracker header has whitelist and blacklist shortcuts that toggle that exact host in `privateTrackers` / `publicTrackers` through the normal config update. Search and sort live in the first card's header and apply to all cards
- `seedPrivateTorrents` (default on) and `seedPublicTorrents` (default off) decide which kind is seeded (`engine/tracker-privacy.ts`). A torrent is private when its info dict has `private=1` or one of its tracker hosts (or a parent domain) is in `privateTrackers`; a host in `publicTrackers` makes it public and wins over both. A per torrent `privacyOverride` in `state.json` (the row's Seed anyway button) wins over everything. A torrent of a kind switched off is excluded: added inactive and completed with reason `public`, so it never announces and the `deleteCompletedAfterDays` countdown starts from `goalReachedAt`; re-adding it on restart keeps the original countdown and logs nothing new
- `engine/goal-tick.ts` runs every minute while seeding: it accrues seed time, completes torrents that hit a goal, and in limited slot mode stops announcing finished torrents that sit above the limit. `engine/auto-delete.ts` then deletes torrents (unload plus `.torrent` file, after a `stopped` announce) once `deleteCompletedAfterDays` have passed since `goalReachedAt`
- `announce/scheduler.ts` is a sorted queue polled every second. `announce/announce-runner.ts` serializes announces per torrent through a promise lock, applies the result, and reschedules with the tracker interval clamped to one minute to one day, or with exponential backoff on failure (3s base for transient errors such as 5xx and timeouts, 30s otherwise)
- `announce/announcer.ts` performs one announce. After 5 consecutive failures on a tracker it moves to the next one in the torrent's list
- `bandwidth/` picks a global rate between the configured min and max, drifts it by up to 15% every 3 minutes, and splits it between eligible torrents: 10% of an equal share as a floor, the rest weighted by `log(1 + leechers) * sqrt(leechers / peers)`, with 10% jitter per second. Bytes are reported in whole 16 KB chunks like a real client, the remainder carries over, and bytes from a failed announce go back into the ledger
- `engine/config-updater.ts` applies config changes atomically: everything that can fail (loading the new client profile, rebinding the port with rollback to the old one) runs before any state changes, so a rejected update leaves the engine exactly as it was and nothing is persisted
- The status payload adds bytes simulated but not yet announced to `uploaded` so the UI moves between announces, while `reportedUploaded` is what the tracker knows. Info hashes and peer ids are kept as Buffers internally because the protocol needs exact bytes, and are hex encoded at the boundary so Socket.IO broadcasts stay plain JSON

## Client emulation rules

These matter more than anything else in the codebase, because a tracker fingerprints clients by them

- The announce query comes from the profile template verbatim. Parameter order and per-client URL encoding (exclusion pattern and hex case) are part of the fingerprint, so never normalise, reorder or re-encode them
- HTTP announces use `node:http`/`node:https` directly, not `fetch`, so only the profile's own headers (plus the mandatory `Host`) are sent. `fetch` adds browser style headers that real clients never send and that tracker anti-cheat (UNIT3D and similar) can flag
- Peer id and key regeneration follows each profile's `refreshOn` policy in `emulation/refresh-policy.ts`
- Bundled profiles are copied into the data directory on every start and overwrite a changed copy, so custom profiles need their own filename

## Persistence

- `config/paths.ts` resolves `DATA_DIR`, `CLIENTS_DIR` and `TORRENTS_DIR` from the environment once at import time, so anything that needs different directories (tests included) sets the env vars before importing config modules
- `config.json` is validated with zod. An invalid file is repaired field by field, keeping valid values and resetting the rest to defaults, which come from the schema itself. Partial updates from the API only echo back keys that were actually sent
- `state.json` holds uploaded totals and is saved every minute and on stop
- Each torrent's seed state carries a `ratioRoll` in [0, 1), drawn once when the torrent is first loaded and persisted in `state.json`. Its ratio goal is `min + ratioRoll * (max - min)`, so the goal stays the same across restarts and moves proportionally when the range changes instead of being redrawn. A per torrent `ratioTargetOverride` (set from the torrent row, -1 = unlimited) replaces the range goal and survives range changes; clearing it falls back to the roll. A config.json with the old single `uploadRatioTarget` is migrated to a fixed range on load
- `events/event-log.ts` keeps history in `data/events.db` through the built-in `node:sqlite`, in WAL mode with `synchronous = NORMAL` since losing the tail of a log after a power cut is acceptable. Records are clamped on the way in (tracker failure reasons can be whole HTML pages), rows are capped at 5000 and 30 days, and clients receive one snapshot on connect instead of a replay, so reconnects never duplicate the backlog
- The torrents watcher polls inside containers (`/.dockerenv` or the `container` env var) because bind mounts do not propagate inotify events

## Docker

- `entrypoint.sh` creates a user from `PUID`/`PGID`, chowns `/data`, and runs the app with `su-exec "$PUID:$PGID"`. It passes both ids rather than a user name because `node:alpine` already ships a user at uid 1000 whose primary group is 1000, so resolving by name would silently ignore `PGID`
- `src/web/static-ui.ts` serves `ui/dist` relative to the working directory and falls back to `index.html` for client side routes

## Conventions

- TypeScript everywhere, ESM, `NodeNext` resolution in the backend: relative imports in `src/` end in `.js`
- The UI imports through `@/` (`ui/src`); tests import through `@src/`, `@ui/` and `@tests/`, and `vi.mock` takes the same alias strings
- No code comments. Explain intent with names and small functions, and put reasoning that has to survive into this file, `ui/THEMING.md` or `clients/README.md`
- No em dashes anywhere, in code, strings or docs
- Keep files small and single purpose. When a file grows a second concern, split it into its own module next to it
- Domain types live in `src/types/` and UI wire types in `ui/src/types/`; do not redeclare them locally
- Tests mirror the source tree. Write tests that exercise real behaviour and would catch a regression; no padding tests for constants or trivial getters
- Pure logic goes in plain modules (`torrent-view.ts`, `eligibility.ts`, `allocation.ts`, ...) so it can be tested without timers, sockets or the DOM
