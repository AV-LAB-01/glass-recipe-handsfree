# AGENTS.md — glass-recipe-handsfree

## What it is
Hands-free recipe steps for glasses/phone companion: big-text step viewer, per-step
countdown timers, keyboard/tap navigation and voice "next / back / repeat" via the
Web Speech API (on-device where supported). No accounts; state in localStorage.
Source: `PRD.md`.

## Stack and layout
Vanilla HTML/CSS/JS PWA, no dependencies, 600×600 HUD.
- `index.html` — shell/viewer markup; `app.js` — player, timers, voice parsing, persistence.
- `styles.css`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`.
- `build.js` — dependency-free build: copies app files to `dist/`, duplicates
  `index.html` as `dist/demo.html`.
- `tests/` — `app.test.js`, `build.test.js`, `demo.test.js`, `recipe-voice.test.js`.
- `content/` — placeholder only (`content/README.md`), no recipe data yet.
- `store-art/` — feature graphic, HUD still, icon kit, listing mock.

## Run, build, test
- `npm test` → `node --test tests/*.test.js`.
- `npm run build` → `node build.js`.
- No serve script and no dev server on disk — serve `dist/` with any static server
  (use an existing one from a sibling project; do not invent a new tool).
- Open `dist/demo.html` directly or over HTTP; demo is deterministic and mic-free.

## Current state
- `npm test`: 29 passed / 0 failed; `npm run build` succeeds — verified 2026-10-28.
- Works (M1): step viewer, per-step timers, keyboard/arrow/`r`/Escape nav, repeat,
  auto-advance, history, localStorage persist, responsive HUD, relative PWA paths.
- Works (M2): voice commands behind an explicit VOICE tap, gated microphone,
  whole-word matching, start/pause/resume dispatch.
- Not built (M3): pasted-recipe import; store listing still unticked in `checklist.md`
  though `STORE-LISTING.md` exists as a draft.
- Git repo with origin `git@github.com:AV-LAB-01/glass-recipe-handsfree.git` (private); 2 commits.
- Phone/glasses rendering, real mic permissions and service-worker lifecycle are unverified.

## Next 3 steps
1. Human: open `dist/demo.html` on a phone, then glasses; check real mic permission flow.
2. M3: pasted-text recipe import (parse lines into steps, keep existing player/timer API).
3. Finish the store packet from `STORE-LISTING.md` and tick `checklist.md`.

## Human-only
Device/browser testing with a real microphone; GlassApps/store submission; any
platform developer account; publishing. `status.json` says "not a medical device" —
keep that disclaimer.

## Rules
Code changes follow `D:\AV-HUB\HUB-DASHBOARD\HUB-OPS\fleet\rules\PONYTAIL.md`.
Hub rules: `D:\AV-HUB\HUB-DASHBOARD\HUB-VRXR\GLASS\AGENTS.md`.
Secrets (`CREDENTIALS.md`, `.env*`, keys) are gitignored — never commit or print them.
