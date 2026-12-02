# Online test deployment

First published: 28 November 2026.

## Bilingual rulebook — 2 December 2026

- Deployed source `1aed95c`; Cloudflare version `2f2acdb1-0bdd-43e8-9cbb-addf0e2cb05d`. Public URL remains https://pythonfinal-online.ruiyixuan2.workers.dev.
- Converted the supplied Chinese PDF into three 2400-pixel PNG pages under `app/static/rulebook/zh-CN/`. Existing English images and the repository rulebook links are preserved.
- The in-game viewer selects Chinese images for Chinese UI and English images for English UI, including when language changes while the viewer is open. The selected page is retained. The reference script URL was versioned to refresh cached clients.
- All 99 Python tests passed. Local and actual public Chrome checks passed for all six pages at desktop and mobile sizes, image loading, pagination and language changes. Public health returned ok. The local Worker integration suite also passed Chinese asset checks, OAuth, D1, two independent rooms, WebSocket authorization, fleet privacy, reconnect, restart and V3 setup/movement.
- Before deployment, a read-only remote query found zero unexpired rooms. No room data was cleared and existing local game services were not restarted.

## Round forecasts, 1 December 2026

- Deployed source `438003f`; Cloudflare version `0dfab11f-f026-4aac-803c-d6e4c02aabde`. Same fixed public URL.
- Deployment handoffs show owner-only two-second notices. Each round's public droplet roll now precedes its first living player's turn; the persisted plan highlights visited cells orange until execution after all player turns, without a reroll.
- 99 Python tests passed in both checkouts. Three real LAN/browser clients and isolated local Worker/D1/OAuth/reconnect tests passed. Public asset hashes, health/login checks and client-rendered forecast/notice fixtures passed. Public client fixtures do not mutate server games or substitute for a real two-account cross-network match.
- One unexpired cloud room existed before release; the user explicitly approved immediate updating and restarting play. Existing room data was not deleted, and local services were not restarted. Start a fresh match after refreshing to use the new flow from round one.
- See [December 1 mechanism details](dec01-forecast.md).

## Approved paper map — 30 November 2026

- Deployed game source: `6bb929c`; Cloudflare version: `d42ded56-0e1b-4ee5-a70b-fb157d7a651c`.
- Same public URL: https://pythonfinal-online.ruiyixuan2.workers.dev.
- Applied the exact approved 1–24 map, aligned all 72 hit regions, headings, effects and server movement with counterclockwise labels. Clockwise remains clockwise physically. Earlier November 30 presentation/audio improvements are included.
- 90 Python tests passed in both checkouts. Three-client real WebSocket/browser checks passed, including all 72 hit regions and actual pointer deployment. Local Worker/D1/OAuth/reconnect/V3 movement checks passed.
- Actual public URL passed approved-map/new-script hashes, all 72 client hit regions rendered with an isolated fixture, health, OAuth redirect, authentication rejection, volume persistence/localization and short audio decoding. These client-rendering fixtures do not create or mutate production games; a real two-account cross-network match is still separate acceptance.
- Initial map asset requests briefly failed/timed out. Retried actual versioned URL returned the complete matching image; final independent reads returned HTTP 200/cache HIT. Filtered Worker logs for the successful check reported no exceptions. No game-code change was required for that transient loading failure.
- Pre-deployment remote room count was zero. VS Code code checkout synchronized; existing local services were not restarted. Details: [approved paper coordinates](nov30-map.md).

## Presentation/audio update — 30 November 2026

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
