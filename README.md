# Dark Campaign 深空乱斗

![Shared orbital map and private fleet console](assets/game-overview.png)

*An earlier V3 gameplay view showing the shared map and fleet console. The final map uses columns numbered 1–24.*

Several fleets have survived an interstellar war that destroyed their civilisation. Carrying the seeds of hope, they set out across the cosmos in search of a new home. But their remaining energy reserves cannot sustain every fleet's journey. To reach their destination, they must turn against one another, seizing resources and fighting to survive in the darkness of space.

Dark Campaign is an original spaceflight-themed strategy game designed by RuiYixuan, with both paper and digital versions. This browser-based digital version supports 2–4 players. Rival fleets manoeuvre across a shared orbital map. Everyone can see where ships are, but only their commander knows which ships are scouts, attack ships or the mothership.

Protect your mothership, uncover your opponents' hidden roles and destroy their motherships to become the last surviving fleet.

## Inspiration, aims and audience

The game takes inspiration from the Dark Battle in Liu Cixin's *The Three-Body Problem* trilogy, where human space fleets turn against one another because their resources cannot sustain everyone's survival.

We want players to experience the satisfaction of turning observations into useful information: watching other players' actions, deducing hidden ship roles and intentions, and using those deductions to win. The rules combine strategic decisions with room for different tactics, while random events preserve the surprises and playful tension of a social multiplayer game.

Dark Campaign is intended for groups of friends and players who enjoy hidden information, deduction and competitive board games with an unpredictable, social atmosphere.

## How to play

Each player secretly assigns five numbered ships: two attack ships, two scouts and one mothership. Players then take turns deploying them on a map with 24 columns and three rings.

During battle, manage your fleet's shared energy to change speed and move between rings. Ships also advance automatically according to their current gear at the start of their owner's turn. Use attacks, scans and collisions to identify and defeat enemy ships, and record your deductions with private intelligence markers in the fleet console.

## Rulebook

**[Read the three-page illustrated rulebook](rulebook/README.md)** · [Page 1](rulebook/page-1.png) · [Page 2](rulebook/page-2.png) · [Page 3](rulebook/page-3.png)

The repository link above opens the English rulebook. Inside the game, the book icon opens the Chinese or English rulebook to match the current interface language.

## Play online with friends

**[Open the Dark Campaign online lobby](https://pythonfinal-online.ruiyixuan2.workers.dev)**

1. Each player opens the website and signs in with their own GitHub account. Players only need a browser.
2. One player creates a room and copies its invitation link to share with friends.
3. Friends open the invitation link, sign in if necessary, and accept the invitation to join the same room.
4. Once 2–4 players are connected, everyone selects Ready. The host starts the game.
5. Choose different fleets, secretly assign ship roles and take turns deploying your ships. Follow the on-screen prompts to begin the battle.

Use the language button to switch between English and Chinese, the book icon to check the rules, and Settings to adjust the volume.

## Requirements, platforms and limitations

- **Online play:** 2–4 players, each with a GitHub account, an internet connection and a browser with JavaScript enabled. No local installation is required.
- **Recommended setup:** A desktop or laptop with a mouse and a recent Chrome browser. Recorded browser checks used Chrome; other browsers and touch-only play have not received equivalent full-match verification. The interface supports English and Chinese.
- **Local play:** Python 3.8 or newer and the packages in `requirements.txt`. One computer hosts the server; other devices must be on a network that allows them to reach it. GitHub login is not required in LAN mode.
- **Local hosting limits:** Keep the host computer awake and the server running. LAN rooms are held in memory and are cleared when the server restarts. Cloudflare online rooms use a separate persistent implementation.
- **Verification limit:** Real online multiplayer was reported working before the latest presentation, coordinate and forecast refinements. A fresh full match on separate networks after those refinements remains a final acceptance task.

## Run from source

Clone this repository and run these commands from its root. Python 3.12 is recommended for a new local environment.

Windows PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe run.py
```

macOS / Linux:

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python run.py
```

Open [the local lobby](http://127.0.0.1:8000). Teammates open the host's actual LAN address printed at startup, enter nicknames and join using the room code. Everyone prepares, then the host starts. After installing dependencies, Windows users can also use `start-lobby.cmd` to launch the server in the background.

To run the Python tests on Windows:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m pytest -q
```

On macOS / Linux, use `.venv/bin/python` for the same commands. Cloudflare local development requires Node.js 22 or newer, Wrangler and additional OAuth/database configuration; see [online setup and integration tests](docs/online.md). Playing the published game does not require these tools.

## Shared planning, progress and source

- [Shared task and milestone record](PROCESS.md#shared-task-and-milestone-record): responsibilities, completed milestones, evidence and remaining work.
- [Weekly development record](PROCESS.md#week-1-defining-the-digital-game-and-building-a-multiplayer-prototype): development, testing and design adjustments.
- [Automated test runs](https://github.com/sd5913/PythonFinal/actions/workflows/tests.yml) and [deployment and acceptance records](docs/deployment-status.md).
- Source: [game rules](app/game.py), [combat](app/combat.py), [map events](app/events.py), [browser interface](app/static), [online entry](worker.py) and [tests](tests).

The shared records are committed in this public repository so tutors can read them without joining a private task board.

Team roles are listed in [Contributions](CONTRIBUTIONS.md).

See [process](PROCESS.md) for the development process, user testing, design changes, and AI usage.
