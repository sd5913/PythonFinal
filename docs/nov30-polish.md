# November 30 presentation and audio update

- Energy has no rules cap. The fixed inventory area fits every energy icon using additional rows/columns and preserves the artwork's proportions; the numeric count remains exact.
- Collision dice, coordinate dice, 4D retention and teleport presentation are public. The server still validates decisions by the responsible player and filters private ship roles/ammunition. Dice rotation remains active under the system reduced-motion preference because it communicates a timed game phase.
- Each turn has a server-owned two-second announcement before passive contacts or movement. Only its owner sees “Your turn” / “你的回合”.
- Settings include a locally persisted master volume, including mute. Active and future audio share the setting. Interface sounds stay local; gameplay sounds run on every connected viewer.
- Gear-change audio runs on actual increases and decreases, including cards and black domains. Both card decks trigger nebula and flip sounds. The new short droplet recording replaces the old flight recording.
- Each droplet action publishes one timestamped trajectory. The client draws uninterrupted movement, including radial adjustment and 24/1 crossings; repeated snapshots do not restart audio or animation. Server deadlines still resolve collisions at each visited cell. Absolute step deadlines prevent accumulated per-cell latency.
- Finished matches show a blocking public result. After two seconds, the return button fades in. Each player returns independently; other players retain the result until they click. Early returners can prepare, but a new match waits for everyone to return.

## Validation

- 79 Python tests, including turn gating, energy above 12, public gear/hit events, persistent independent return, and droplet timing.
- Local Wrangler/workerd with isolated D1 and mock GitHub: authentication, two rooms, WebSocket authorization, private roles, reconnect, restart, V3 setup/movement, desktop/mobile rulebook and localization.
- `scripts/test-presentation.mjs`: three independent Chrome contexts and actual LAN WebSockets. Checks public rotating dice with reduced motion enabled, attack sparks for attacker/defender/observer, 120 icons shrinking, both card sounds, localized turn announcement, one droplet sound despite repeated state, master mute, independent result return, and fresh-room sockets.

The presentation test requires `TEST_PYTHON` (Python with the project's requirements) and `PLAYWRIGHT_MODULE` (an importable Playwright module), plus Chrome. Its isolated test server imports `tests.presentation_server`; production entry points do not import that harness or expose its scenario routes.

The user reported successful real online multiplayer testing before this update. New authenticated public multiplayer acceptance still needs real GitHub users; local mock OAuth is separate evidence.
