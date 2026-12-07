# Zuzeee — Daily Path Puzzle for Reddit

Copyright (c) 2026 z99wE. All rights reserved.

![Three days of Zuzeee](docs/demo-days.gif)

**Play it:** [r/zuzeee_daily](https://www.reddit.com/r/zuzeee_daily/) — [today's puzzle post](https://www.reddit.com/r/zuzeee_daily/comments/1yeyjom/zuzeee_daily_cozy_evening_dec_7_2026/) · **App:** [zuzeee-puzzle on developers.reddit.com](https://developers.reddit.com/apps/zuzeee-puzzle)

A daily path-tracing puzzle, built on [Reddit's Devvit platform](https://developers.reddit.com) for the Reddit Daily Game Hackathon. Font licenses: see `LICENSES.txt`.

## Architecture

```mermaid
flowchart LR
    subgraph Reddit["Reddit"]
        FEED["r/zuzeee_daily feed"] --> POST["Custom post<br/>(Interactive Post)"]
        POST --> WV["Webview iframe<br/>dist/client — game SPA"]
    end

    subgraph App["Devvit app: zuzeee-puzzle"]
        WV -->|"fetch /api/state, /api/save,<br/>/api/solve-daily, /api/meta"| SRV["Express server<br/>dist/server (CJS)"]
        SRV --> REDIS[("Redis<br/>per-user streaks & history")]
        SRV -->|"regenerate date-seeded puzzle,<br/>verify path, award streak"| VERIFY["shared/verify.ts"]
        SCHED["Scheduler cron 00:05 UTC"] -->|"/internal/cron/daily-post"| SRV
        MENU["Subreddit menu item"] -->|"/internal/menu/new-puzzle"| SRV
        INSTALL["onAppInstall trigger"] -->|"/internal/triggers/app-install"| SRV
        SRV -->|"reddit.submitCustomPost()"| POST
        SRV -->|"reddit.submitComment()<br/>solve announcements"| POST
    end

    subgraph Shared["Isomorphic engine — src/shared"]
        GEN["generator.ts<br/>seeded PRNG → Hamiltonian path,<br/>walls, checkpoints, daily theme"]
        VERIFY
        GEN -.-> WV
        GEN -.-> VERIFY
    end
```

Daily puzzles are deterministic per UTC date (`zuzeee-daily-<date>-<size>` seed), so every player worldwide gets the same board; themes rotate by date. Solves are verified server-side before streaks are awarded.

## How to play

Draw one continuous line across **every tile** of the grid, collect the numbered objects in **ascending order**, and don't cross the thick ink **walls**.

- **Daily mode**: one 6×6 puzzle per day, identical for every player worldwide, seeded by the UTC date. Five rotating themes (Morning Brew, Desk Chaos, Commute Bag, Kitchen Counter, Cozy Evening).
- **Endless mode**: replayable 5×5 / 6×6 / 7×7 puzzles with fresh seeds.
- Streaks, hints, undo, procedural sound, and a spoiler-free emoji result to paste in the comments.

## Reddit-native design

- **Auto daily post**: the scheduler publishes a fresh puzzle post to the subreddit feed at 00:05 UTC every day (matching the UTC-seeded puzzle), deduped per subreddit per day. The first post is auto-created on app install; moderators can post on demand from the subreddit menu. Each post is tagged with the day's theme flair (when the subreddit supports it) and gets a seeded "how to play / post your result" comment.
- Player state (streak, solve history, sound preference) lives in **Redis**, keyed by Reddit user id — no accounts, no local storage.
- The **server verifies every daily solve** by regenerating the date-seeded puzzle and validating the submitted path (walls, checkpoint order, full coverage) before a streak is awarded.
- **Verified solves are announced in the post's comment thread** (app comment, deduped per player per post): `u/name solved today's Zuzeee — 🕯️ Cozy Evening in 1:23 with 41 moves • 🔥 7-day streak`, with milestone callouts at 3/7/14/30/… days.
- The victory card stays in the original two-button rhythm — **Share Result** (primary) and **Play Endless** (secondary) — with quiet text links underneath for **Copy result** and **Discuss on Reddit** (deep-links to the post's comments). All additions reuse the existing button/card/toast styles, palette, and typefaces; nothing new was bolted on visually.

## Project layout

```
devvit.json                  Devvit Web config (post entrypoint, server, menu, triggers, scheduler)
src/shared/                  Isomorphic game engine (PRNG, generator, themes, illustrations, verification)
src/client/                  The game SPA (vanilla DOM/SVG + WebAudio) + devvitApi.ts platform layer
src/server/index.ts          Express server: /api routes, menu/trigger/cron endpoints
assets/icon.png              App icon
```

## Development

```bash
npm install          # deps (devvit CLI included as devDependency)
npm run typecheck    # tsc
npm run build        # builds dist/client + dist/server (same as devvit scripts)

npx devvit login     # authenticate with your Reddit account
npx devvit init      # register the app (run inside this directory)
npx devvit playtest  # install to a test subreddit with live reload
npx devvit upload    # private upload (hackathon submissions stay unpublished)
```
