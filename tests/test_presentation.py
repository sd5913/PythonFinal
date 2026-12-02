"""Public presentation deadlines must survive state changes and room persistence."""
import copy
import json
import time
from unittest.mock import patch

import pytest
from app import combat, events, game
from app.online_room import OnlineRoom, Seat
from tests.test_events import match, setup, step, finish, empty_world, ship, command


def test_turn_notice_delays_passive_contacts_and_motion(match):
    state = match.game
    empty_world(state)
    ship(match).update(gear=2)
    state["world"]["trails"] = [{"column": 1, "ring": "B"}]
    with patch("time.time", return_value=1000):
        combat.begin_turn(state)
        assert state["due_at"] == 1002 and state["pending"] is None
        assert not state["effects"]
        with pytest.raises(game.RuleError):
            command(match, "a", "end_turn")
    with patch("time.time", return_value=1001.9):
        combat.advance(state)
        assert state["pending"] is None and ship(match)["column"] == 1
    step(state)
    assert state["pending"]["deck"] == "droplet"


def test_energy_above_twelve_and_gear_events_are_public(match):
    state = match.game
    empty_world(state)
    s = ship(match)
    state["crews"]["a"]["energy"] = 120
    command(match, "a", "set_gear", ship=1, gear=1)
    finish(state)
    state["gear_used"] = False
    command(match, "a", "set_gear", ship=1, gear=0)
    for owner in "ab":
        snapshot = game.public_state(match, owner)
        assert snapshot["crews"][0]["energy"] == 118
        assert [(e["before"], e["after"]) for e in snapshot["effects"] if e["kind"] == "gear"] == [(0, 1), (1, 0)]
    combat.damage(state, [("b", 1)], 1)
    assert game.public_state(match, "a")["effects"] == game.public_state(match, "b")["effects"]


def test_finish_return_is_per_player_persistent_and_preserves_earlier_ready(match):
    state = match.game
    combat.damage(state, [("b", 3)], 3)
    online = OnlineRoom("RESULT", "invite", time.time() + 999)
    online.game = copy.deepcopy(state)
    for owner in "ab":
        online.players[owner] = Seat(owner, owner, owner, time.time()+999, True, owner, True)
    with pytest.raises(game.RuleError):
        game.apply(online, "a", {"type": "return_lobby"})
    with patch("time.time", return_value=state["finished_at"] + 2.1):
        game.apply(online, "a", {"type": "return_lobby"})
        assert game.public_state(online, "a") is None
        assert game.public_state(online, "b")["phase"] == "finished"
        online.action(online.players["a"], {"type": "set_ready", "ready": True})
        restored = OnlineRoom.load(online.dump())
        assert game.public_state(restored, "a") is None
        game.apply(restored, "b", {"type": "return_lobby"})
        assert restored.game is None and restored.players["a"].ready
        assert not restored.players["b"].ready


@pytest.mark.parametrize("roll", [6, 21])
def test_droplet_trajectory_has_one_id_and_absolute_deadlines(match, roll):
    state = match.game
    empty_world(state)
    for owner, s in combat.living(state):
        s.update(column=20, ring="C")
    state["world"]["droplet"].update(column=1, ring="B", direction=1)
    events.start_droplet_turn(state)
    with patch("app.events.secrets.randbelow", return_value=roll-1):
        step(state)
        step(state)
    motion = copy.deepcopy(state["world"]["droplet_motion"])
    expected = 7 if roll == 6 else 12
    assert len(motion["path"]) == expected + 1
    assert state["due_at"] == motion["started_at"] + .55
    # Delayed alarms do not add their lateness onto every subsequent cell.
    with patch("time.time", return_value=state["due_at"] + .2):
        combat.advance(state)
    assert state["due_at"] == motion["started_at"] + 1.1
    assert json.loads(json.dumps(state))["world"]["droplet_motion"] == motion
    finish(state)
    assert state["world"]["droplet_motion"] == motion
    assert not any(e["kind"] == "droplet_move" for e in state["effects"])
