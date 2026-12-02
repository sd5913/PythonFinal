# Development process

Dark Campaign is an original spaceflight-themed strategy game designed by RuiYixuan, with both paper and digital versions. For this project, our team developed its browser-based multiplayer version. Each week combined testing and refinement of the previous version with the addition of another part of the game. Week numbers below refer to project development weeks, rather than the course's teaching-week numbers. Gameplay history covers work through 1 December 2026; the shared submission checklist was updated on 2 December 2026.

## Week 1: Defining the digital game and building a multiplayer prototype

*30 October–5 November 2026*

We clarified the rules shared by the paper and digital versions and chose a browser interface with a Python server for the digital version. We prioritised a small playable multiplayer loop before adding combat and environmental events. The first version supported 2–4 players, room creation and joining, readiness, fleet selection, secret role assignment, turn-based deployment, gear changes, radial movement and passive movement.

Early checks highlighted the importance of cleaning up seats when players refreshed or left. We added seat release and host handover so abandoned connections would not block the lobby. We also kept hidden ship roles in each owner's individual server response, rather than sending them to every browser and hiding them visually. The repository was transferred to the course organisation while preserving its history.

**Testing and adjustments:** Room synchronisation, player departure, private roles and turn restrictions formed the first verification targets. We deliberately deferred combat, collisions and victory conditions until the movement and networking foundation worked.

**Milestone evidence:** [LAN room prototype](https://github.com/sd5913/PythonFinal/commit/99a3e65), [seat cleanup](https://github.com/sd5913/PythonFinal/commit/280a56c), [deployment and movement](https://github.com/sd5913/PythonFinal/commit/06e097f). The following phase expanded the interface and added combat.

## Week 2: Rebuilding the interface and completing the core battle loop

*6–12 November 2026*

We replaced the simplified board with the team's map artwork and rebuilt the player console around secret ship roles, intelligence notes, energy and action availability. Players could drag blue and yellow intelligence markers into their private records, preview energy costs and expand the turn log. Movement gained orbital and radial animations.

Interface review identified excessive decoration and awkward marker handling. The console design was simplified, and both marker colours became directly available without flipping tokens. Browser checks then exposed layout overflow and small ship tokens. We adjusted the board and console to fit the viewport, enlarged ships and checked nine window sizes. Occupied deployment cells were rejected without consuming the player's deployment opportunity.

We then added V2 combat: attacks, scans, multi-player D6 collisions, damage, equipment drops, pickups, instant repair, mothership destruction and victory or draw resolution. Team-provided audio and visual effects were integrated into these actions.

**Testing and adjustments:** Clarification established one die per participating player, native ship abilities for scan answers, attached equipment being consumed first, and collision resolution before pickup. Two browser clients exercised a full match to victory; three clients checked collision and pickup sequences. The V2 milestone passed 43 automated tests. Local access troubleshooting also led to a background launcher and clearer LAN address instructions; these local checks were kept separate from testing on another physical device.

**Milestone evidence:** [console and board](https://github.com/sd5913/PythonFinal/commit/93cef3f), [viewport fixes](https://github.com/sd5913/PythonFinal/commit/0d2a5db), [V2 combat and resources](https://github.com/sd5913/PythonFinal/commit/13ee78d). The following phase refined battle feedback and introduced environmental events.

## Week 3: Improving battle feedback and adding environmental systems

*13–19 November 2026*

We refined V2 before adding V3. Selected attack targets gained red highlighting. Equipment and damage markers became larger, followed their ships and rotated with them. Turning received a 180-degree animation. We removed the full console overlay during other players' turns so players could continue making private notes and reading the log while game actions remained locked.

V3 introduced nebula cards, droplet reward cards, random starting coordinates, paired four-dimensional fragments, retention and teleportation, droplet turns, trails and black domains. Card effects and collisions could pause a ship's movement, resolve their consequences and then continue its remaining path when appropriate.

**Testing and adjustments:** We specified event priority when several effects occupied one cell and distinguished native ammunition restoration from receiving an attached missile. Four-dimensional retention did not heal ships; repair remained tied to repair components. Server-controlled event timing prevented players from skipping unresolved events by ending their turns. Regression and event tests checked these systems alongside existing combat and private information handling.

**Milestone evidence:** [interaction refinements](https://github.com/sd5913/PythonFinal/commit/e0a7500), [V3 events](https://github.com/sd5913/PythonFinal/commit/3a042b9), [combat tests](tests/test_combat.py) and [event tests](tests/test_events.py). The following phase made rules accessible in-game and prepared remote play.

## Week 4: Adding accessible rules and preparing remote multiplayer

*20–26 November 2026*

We embedded the team's three-page illustrated rulebook and added English/Chinese interface switching, making the game easier to learn without leaving the session.

To move beyond a shared local network, we added a Cloudflare online entry with GitHub sign-in and invitation links. This changed joining from exchanging a LAN address and room code to signing in and accepting a shared invitation. The online integration introduced persistent room state and account-based access while retaining the Python gameplay rules.

**Testing and adjustments:** We treated code sharing, running a local server and publishing a playable website as separate milestones. Integration checks focused on authenticated access, separate rooms, reconnecting, invitation handling and ensuring opponents could not receive hidden ship roles. A local login simulation was used for integration testing; real GitHub login and remote play required the published site.

**Milestone evidence:** [rulebook and language switch](https://github.com/sd5913/PythonFinal/commit/1ad03c2), [authenticated online rooms](https://github.com/sd5913/PythonFinal/commit/90295fc), [online room tests](tests/test_online.py). The following phase integrated and published the remote game.

## Week 5: Publishing the game and refining the final experience

*27 November–3 December 2026; work recorded through 1 December*

We integrated V3 with the online system and first published the fixed public website on 28 November. The team subsequently reported successful real online multiplayer testing. Further presentation and gameplay refinements followed on 30 November and 1 December.

Testing and review led to these changes:

- **Readable resources:** Energy icons now fit within their panel even above the initial 12 energy, while the numeric total remains exact.
- **Shared feedback:** Dice presentations and gameplay sounds became visible or audible to all connected viewers. Turn announcements identify the active player, and a saved master-volume setting includes mute.
- **Continuous droplet movement:** A shared trajectory replaced visibly segmented movement. Repeated state updates no longer restart its animation or replay the flight sound.
- **Clear endings:** A blocking result screen gives players time to see the outcome. Each player returns to the lobby independently, and another match waits for everyone to return.
- **Consistent coordinates:** We replaced the earlier repeated map labels with 1–24 numbering and aligned click regions, ship headings, effects and movement with the printed map. Physical clockwise movement remained consistent after renumbering.
- **More tactical planning:** The droplet now rolls its plan before each round. Orange cells show its upcoming path throughout player turns, and that stored result executes after all players act without another roll. Deployment handoffs also gained a two-second turn notice.

**Testing and adjustments:** Three independent browser clients checked shared effects, audio, movement, turn notices and all 72 map hit regions. The final recorded rules suite passed 99 Python tests, with additional local online integration checks for authentication, reconnecting and private state. Public checks verified deployed assets, health and login redirects. The reported real-player online test preceded the latest refinements; a fresh full cross-network match after those updates remains a separate final acceptance step.

**Milestone evidence:** [online integration](https://github.com/sd5913/PythonFinal/commit/9034463), [presentation and audio](https://github.com/sd5913/PythonFinal/commit/10f7078), [map alignment](https://github.com/sd5913/PythonFinal/commit/6bb929c), [round forecasts](https://github.com/sd5913/PythonFinal/commit/438003f), [deployment acceptance record](docs/deployment-status.md) and [forecast tests](tests/test_forecast.py).

## Shared task and milestone record

This public record was assembled retrospectively on 2 December from the development history and the team's stated responsibilities. It records work ownership rather than assuming that a commit's author represents everyone who contributed. The next steps below describe the progression visible in the history; they are not presented as contemporaneous meeting minutes or formal peer-review approvals.

| Project week | Work ownership | Status and evidence | Following work |
| --- | --- | --- | --- |
| 1 | HouZhangxin: initial LAN platform; RuiYixuan: gameplay design and digital implementation. All members contributed to the rules. | Completed: room, deployment and movement commits linked in Week 1. | Improve the console and complete combat. |
| 2 | RuiYixuan: interface, artwork and gameplay implementation; GaoHeming: effects; HouZhangxin: sound collection/editing. | Completed: interface and V2 commits linked in Week 2; browser and rules checks recorded above. | Refine action feedback and implement environmental events. |
| 3 | RuiYixuan: gameplay implementation and refinements; team: rule clarification and testing. | Completed: V3 and interaction commits linked in Week 3. | Add accessible rules and remote multiplayer. |
| 4 | RuiYixuan: online platform and integration; GaoHeming: rulebook content and layout; team: gameplay and multiplayer testing. | Completed: rulebook and authentication commits linked in Week 4. | Integrate V3 with online rooms and publish. |
| 5 | RuiYixuan: integration, refinements and documentation; GaoHeming and HouZhangxin: online and game-operation testing. | Published; deployment and test evidence linked in Week 5. Final acceptance remains open below. | Finish submission checks and document outstanding results. |

### Submission checklist

| Task | Owner or dependency | Current status |
| --- | --- | --- |
| Integrate complete game source into the default branch and check it | RuiYixuan, with Codex assistance | Completed on 2 December: the complete game branch was merged into main and all 99 Python tests passed locally. The source merge is recorded in Git history; remote CI results are available through the Actions link. |
| Add project aims, runtime requirements and shared evidence links | RuiYixuan, with Codex assistance | Included in this documentation update. |
| Complete a fresh cross-network match on the latest deployed version | Team; GaoHeming and HouZhangxin assist with testing | Pending; record date, participants/devices, observations and outcome after testing. |
| Collect sound source links and permission details | HouZhangxin to supply sources; RuiYixuan to consolidate documentation | Pixabay confirmed as the source of all sound effects on 2 December. Individual asset links and permission details have not yet been supplied. |
| Confirm any external code/reference sources | Team | Pending team follow-up. |

The repository contains automated checks and recorded browser results. Formal peer-review approvals and fresh real-player results should be recorded when they occur, rather than inferred from those checks.

## AI usage and asset production

We used OpenAI Codex to help translate the team's rules into code, implement and debug gameplay, integrate multiplayer services, investigate faults and run automated and browser-based checks. AI also helped explore interface arrangements and draft documentation. The team directed the rules, reviewed the results and chose the changes to keep.

All of the game's artwork was hand-drawn and created by RuiYixuan, without AI involvement in its production. All visual effects were generated with AI assistance under GaoHeming's direction, using Codex. All sound effects were sourced from [Pixabay](https://pixabay.com/sound-effects/) and collected and edited for the game by HouZhangxin.

[Back to README](README.md) · [Team contributions](CONTRIBUTIONS.md)
