# Seedr (fork)

<img src="assets/logo.svg" alt="logo" width="150">

This repository is a personal fork of [Seedr](https://github.com/rursache/Seedr) by [rursache](https://github.com/rursache).

For anything about the project itself (how it works, installation, configuration, environment variables, client profiles, themes, API, safe usage), see the [upstream README](https://github.com/rursache/Seedr#readme). This file only describes what this fork changes.

## Docker image

The fork publishes its own image. To use it, swap the upstream image for this one in `docker-compose.yml` or in your `docker run` command:

```yaml
image: ghcr.io/bobthebignose/seedr:latest
```

Everything else about the setup is the same as upstream.

## Changes in this fork

### Ratio goal drawn between a min and a max

- The single ratio target setting is replaced by a **Min Ratio / Max Ratio** range in Settings
- Each torrent draws its own goal within that range when it is added, so torrents do not all stop at the same ratio. The draw is kept in `state.json`, so the goal survives restarts, and it moves proportionally when the range changes
- Set min and max to the same value for a fixed goal, or both to -1 to disable the ratio goal
- The goal can be overridden per torrent by clicking it in the list (-1 = unlimited), and the Auto button goes back to the range
- An older `config.json` with `uploadRatioTarget` is migrated to a fixed range automatically

### Seed time goal drawn the same way

- New **Min Seed Time / Max Seed Time** range (in hours) in Settings, which works like the ratio: each torrent draws its goal within the range when added, the draw is kept, -1 on one bound makes the other a fixed goal and -1 on both disables it
- The goal can also be overridden per torrent from its row
- Seed time only grows while the torrent is active and its last announce succeeded

### A torrent is done only once both goals are met

- A torrent that reaches its ratio gets no more bandwidth (so the ratio never overshoots the goal), but it keeps announcing until it reaches its seed time, to avoid a hit and run on private trackers. It shows as **Ratio met** meanwhile
- The **Completed** badge only appears once both the ratio and the seed time are met

### Automatic deletion after completion

- New **Delete After Goal Reached** setting (in days): a completed torrent is deleted (`stopped` announce, removed from the list and its `.torrent` file deleted) X days after reaching its goals. -1 disables deletion
- The torrent row shows the countdown before deletion

### Private and public torrents

- By default only private torrents are seeded. A torrent is private when its file carries the `private=1` flag (BEP 27) or one of its trackers is whitelisted
- **Settings > Private and Public Trackers** has two switches, **Seed private torrents** (on by default) and **Seed public torrents** (off by default), and two lists: **Always private** (whitelist) and **Always public** (blacklist, which wins over both the flag and the whitelist). A domain also covers its subdomains. Changing a switch re-evaluates the loaded torrents right away
- A torrent of a kind that is switched off is added inactive with the **Excluded** badge: it is never announced and its deletion countdown starts right away
- The **Seed anyway** button on an excluded torrent's row seeds it regardless

### Torrent list grouped by goal state

The single Torrents card is replaced by one card per goal state, and each card keeps the torrents grouped by tracker under collapsible headers:

- **Seeding (Ratio + Seeding Time)**: both goals pending
- **Seeding (Ratio)**: seed time reached, ratio pending
- **Seeding (Seeding Time)**: ratio reached, announcing without upload until the seed time goal
- **Seeding (No Goal)**: torrents with neither a ratio nor a seed time goal
- **Completed**: both goals met, with the deletion countdown when a delay is set
- **Excluded**: kind switched off or blacklisted tracker, never announced

The five main cards always show, even when empty, and Seeding (No Goal) only appears when it has torrents. Search and sort sit in the first card's header and apply to every card.

### Whitelist and blacklist shortcuts

Each tracker header carries two shortcuts that apply to the whole tracker: one click adds its host to the whitelist or the blacklist in Settings (and removes it from the other list), and clicking the active shortcut again removes it.

### Compact torrent rows

Each row shows the ratio and the seed time as **current / goal** (for example `3.09 / 3.58` and `1d 19h / 72h`) next to small SVG icons (arrows for ratio, stopwatch for seed time, full label on hover), plus the deletion countdown with a red trash bin icon. Clicking a goal still opens the per torrent override.
