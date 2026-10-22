# glass-recipe-handsfree — PRD

- **What:** Hands-free recipe steps: big text, step timers, voice "next/back/repeat" via Web Speech API (on-device where supported).
- **Targets:** phone-companion PWA; Meta web app path when available.
- **Effort:** Low–medium.
- **Stack:** vanilla HTML/CSS/JS PWA, no build tools (same as the other glass apps); reuse WEARABLES `shared/av-protocol.js` via BroadcastChannel `av-glass`.
- **Privacy:** no accounts; state in localStorage; camera/mic only with explicit consent and on-device processing where possible; never store faces.
- **Milestones:** M1 step viewer + timers + keyboard/tap nav → M2 voice commands with mic consent → M3 recipe import (paste text) + store listing.
- **Source:** Muse research `../_research/GLASS-MARKET-2026-10.md` §4 (demand marked UNVERIFIED).
