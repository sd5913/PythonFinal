# Development process

Dark Campaign is an original spaceflight-themed strategy game designed by RuiYixuan, with both paper and digital versions. For this project, our team developed its browser-based multiplayer version. Each week combined testing and refinement of the previous version with the addition of another part of the game. Week numbers below refer to project development weeks, rather than the course's teaching-week numbers. This record covers work through 1 December 2026.

## Week 1: Defining the digital game and building a multiplayer prototype

*30 October–5 November 2026*

We clarified the rules shared by the paper and digital versions and chose a browser interface with a Python server for the digital version. We prioritised a small playable multiplayer loop before adding combat and environmental events. The first version supported 2–4 players, room creation and joining, readiness, fleet selection, secret role assignment, turn-based deployment, gear changes, radial movement and passive movement.

Early checks highlighted the importance of cleaning up seats when players refreshed or left. We added seat release and host handover so abandoned connections would not block the lobby. We also kept hidden ship roles in each owner's individual server response, rather than sending them to every browser and hiding them visually. The repository was transferred to the course organisation while preserving its history.

**Testing and adjustments:** Room synchronisation, player departure, private roles and turn restrictions formed the first verification targets. We deliberately deferred combat, collisions and victory conditions until the movement and networking foundation worked.

## Week 2: Rebuilding the interface and completing the core battle loop

*6–12 November 2026*

We replaced the simplified board with the team's map artwork and rebuilt the player console around secret ship roles, intelligence notes, energy and action availability. Players could drag blue and yellow intelligence markers into their private records, preview energy costs and expand the turn log. Movement gained orbital and radial animations.

Interface review identified excessive decoration and awkward marker handling. The console design was simplified, and both marker colours became directly available without flipping tokens. Browser checks then exposed layout overflow and small ship tokens. We adjusted the board and console to fit the viewport, enlarged ships and checked nine window sizes. Occupied deployment cells were rejected without consuming the player's deployment opportunity.

We then added V2 combat: attacks, scans, multi-player D6 collisions, damage, equipment drops, pickups, instant repair, mothership destruction and victory or draw resolution. Team-provided audio and visual effects were integrated into these actions.

**Testing and adjustments:** Clarification established one die per participating player, native ship abilities for scan answers, attached equipment being consumed first, and collision resolution before pickup. Two browser clients exercised a full match to victory; three clients checked collision and pickup sequences. The V2 milestone passed 43 automated tests. Local access troubleshooting also led to a background launcher and clearer LAN address instructions; these local checks were kept separate from testing on another physical device.

## Week 3: Improving battle feedback and adding environmental systems

*13–19 November 2026*

We refined V2 before adding V3. Selected attack targets gained red highlighting. Equipment and damage markers became larger, followed their ships and rotated with them. Turning received a 180-degree animation. We removed the full console overlay during other players' turns so players could continue making private notes and reading the log while game actions remained locked.

V3 introduced nebula cards, droplet reward cards, random starting coordinates, paired four-dimensional fragments, retention and teleportation, droplet turns, trails and black domains. Card effects and collisions could pause a ship's movement, resolve their consequences and then continue its remaining path when appropriate.

**Testing and adjustments:** We specified event priority when several effects occupied one cell and distinguished native ammunition restoration from receiving an attached missile. Four-dimensional retention did not heal ships; repair remained tied to repair components. Server-controlled event timing prevented players from skipping unresolved events by ending their turns. Regression and event tests checked these systems alongside existing combat and private information handling.

## Week 4: Adding accessible rules and preparing remote multiplayer

*20–26 November 2026*

We embedded the team's three-page illustrated rulebook and added English/Chinese interface switching, making the game easier to learn without leaving the session.

To move beyond a shared local network, we added a Cloudflare online entry with GitHub sign-in and invitation links. This changed joining from exchanging a LAN address and room code to signing in and accepting a shared invitation. The online integration introduced persistent room state and account-based access while retaining the Python gameplay rules.

**Testing and adjustments:** We treated code sharing, running a local server and publishing a playable website as separate milestones. Integration checks focused on authenticated access, separate rooms, reconnecting, invitation handling and ensuring opponents could not receive hidden ship roles. A local login simulation was used for integration testing; real GitHub login and remote play required the published site.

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

## AI usage and asset production

We used OpenAI Codex to help translate the team's rules into code, implement and debug gameplay, integrate multiplayer services, investigate faults and run automated and browser-based checks. AI also helped explore interface arrangements and draft documentation. The team directed the rules, reviewed the results and chose the changes to keep.

The game's core artwork was manually created by the team and uploaded for integration. AI-assisted interface and marker design explorations served as design references. GaoHeming designed and produced the visual effects with Codex assistance. HouZhangxin sourced free sound materials online and edited them for the game. These sounds were collected assets rather than AI-generated audio.

[Back to README](README.md) · [Team contributions](CONTRIBUTIONS.md)
