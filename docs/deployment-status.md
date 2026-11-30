# Online test deployment

First published: 28 November 2026.

## Current update — 30 November 2026

- Fixed public URL remains https://pythonfinal-online.ruiyixuan2.workers.dev.
- Deployed game source: `10f7078` (public event presentation, continuous droplet movement, audio controls and independent result return).
- Cloudflare version: `3e68a188-30f3-40bd-aa91-3ec018f5653e`.
- Pre-deployment read-only D1 check found zero unexpired rooms. Existing local game services were not restarted.
- Primary VS Code checkout and GitHub branch `feature/v3-cloud-integration` synchronized.
- 79 Python tests passed in both the development checkout and primary checkout. Isolated local Worker/D1 tests and the three-client browser/WebSocket suite passed; see [November 30 changes](nov30-polish.md).
- Actual public URL: HTTP homepage/health/online mode, exact hashes of updated JS/CSS/short audio, GitHub OAuth redirect, two unauthenticated socket rejections, settings volume persistence/localization, and MP3 decoding (1.83 seconds) passed.
- The user reports real online multiplayer passed before this update. A new authenticated two-account cross-network match is still a real-user acceptance step; the local mock-GitHub suite and unauthenticated public socket checks do not replace it.

## Initial release record — 28 November 2026

- URL: https://pythonfinal-online.ruiyixuan2.workers.dev
- Worker: pythonfinal-online
- Source commit: 9034463812c28af56ee8d86c5d6198dacf0aa2df
- Cloudflare version: 4ea16b04-5c53-4273-a7e5-f5a45dbdd179
- Production configuration is local and Git-ignored. GitHub Client Secret is stored as a Worker secret; its temporary upload file was deleted. No credentials are committed.
- D1 schema migration 0001_online.sql applied to the dedicated remote database. RoomObject uses SQLite-backed Durable Objects.

## Verified on the actual public URL

- Homepage: HTTP 200.
- /health: HTTP 200, status ok.
- /api/online: HTTP 200, online mode with no authenticated user before sign-in.
- All three rulebook pages, visual-effects/effects.js and i18n.js: HTTP 200.
- /api/auth/github: HTTP 302 to github.com, correct production callback and S256 PKCE.

## Next acceptance checks

The source integration's local tests remain separate evidence (see v3-cloud-integration.md). The following still require real users on the deployed service:

1. Complete real GitHub OAuth in the browser and return to the online lobby. An authorization redirect alone does not verify the Client Secret exchange.
2. Create a room and share the invitation with a second GitHub account on another device/network.
3. Verify readiness, private roles, deployment and a full V3 turn/event sequence.
4. Verify reload/reconnect, concurrent independent rooms and production runtime/quota behavior.

Do not treat the first published version as a completed multiplayer acceptance run. Do not commit .dev.vars or wrangler.production.json.
