"""Isolated browser-test harness; never imported by app.main or worker.py."""
import copy
import time
from app import combat
from app.main import app, rooms, broadcast, Player
from tests.test_events import setup, match, empty_world

room = match.__wrapped__(setup.__wrapped__())
room.players["c"] = Player("c", "c", "C")
room.game["order"].append("c")
room.game["crews"]["c"] = copy.deepcopy(room.game["crews"]["b"])
room.game["crews"]["c"].update(name="C", fleet="gray")
for s in room.game["crews"]["c"]["ships"]:
    s["column"] = s["number"] + 17
for p in room.players.values():
    p.socket = None
empty_world(room.game)
room.game.update(turn_starts_at=0, turn_announced_at=0, battle_starts_at=0, busy_until=0)
room.game["crews"]["b"]["ships"][0].update(column=2, ring="A")
room.game["crews"]["a"]["energy"] = 120
base = copy.deepcopy(room.game)
rooms[room.code] = room


@app.post("/__test__/scenario/{kind}")
async def scenario(kind: str):
    room.game = copy.deepcopy(base)
    state = room.game
    now = time.time()
    if kind == "roll":
        state["pending"] = {"id": "fragment-public", "type": "fragment_check", "owner": "a", "number": 1,
                            "stage": "roll", "started_at": now-2.1, "until": now+10}
    elif kind == "map-placement":
        state["phase"] = "placement"
        state["crews"]["a"]["ships"][0].update(column=None, ring=None)
    elif kind == "deployment-notice":
        state["phase"] = "placement"
        state["crews"]["a"]["ships"][0].update(column=None, ring=None)
        state.update(turn_announced_at=now, turn_starts_at=now+2, busy_until=now+2)
    elif kind == "forecast":
        from app.events import droplet_path
        state["world"]["droplet_plan"] = {"id":"forecast", "roll":6,
            "path":droplet_path({"column":24,"ring":"B","direction":1},6)}
    elif kind == "collision":
        state["pending"] = {"id": "collision-public", "type": "collision_roll", "owner": "a", "players": ["a", "b"],
                            "started_at": now-2.1, "until": now+10}
    elif kind == "card":
        state["pending"] = {"id": "water-card", "type": "event_card", "owner": "a", "number": 1,
                            "deck": "droplet", "card": "energy1", "label": "能量 +1", "started_at": now, "until": now+10}
    elif kind == "turn":
        state.update(turn_announced_at=now, turn_starts_at=now+2)
    elif kind == "finished":
        state.update(phase="finished", winner="a", finished_at=now)
    elif kind == "droplet":
        state["world"].pop("droplet_plan", None)
        d = {"column": 24, "ring": "B", "direction": 1}
        state["world"]["droplet"] = d
        state["world"]["droplet_motion"] = {"id": "flight", "started_at": now, "step_seconds": .55,
             "path": [d] + [{**d, "column": 24-i} for i in range(1, 7)]}
    await broadcast(room)
    return {"ok": True}
