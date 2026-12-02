import copy
from unittest.mock import patch
import pytest
from app import combat, events, game
from app.online_room import OnlineRoom
from tests.test_events import setup, match, empty_world, finish, step
from tests.test_cloud_v3 import online


@pytest.mark.parametrize("roll,ring", [(1,"B"),(6,"A"),(11,"C"),(16,"B"),(21,"B")])
def test_public_persisted_forecast_waits_then_executes_same_path(match, roll, ring):
    state=match.game;empty_world(state)
    state["world"]["droplet"].update(column=1,ring="B",direction=1)
    before=copy.deepcopy(state["world"]["droplet"])
    combat.begin_round(state)
    with patch("app.events.secrets.randbelow",return_value=roll-1) as rng:
        finish(state)
        assert rng.call_count==1
    plan=copy.deepcopy(state["world"]["droplet_plan"])
    assert state["world"]["droplet"]==before
    assert not state["world"]["trails"] and not state["world"]["black_domains"]
    assert plan["path"][-1]["ring"]==ring
    assert game.public_state(match,"a")["world"]["droplet_plan"]==game.public_state(match,"b")["world"]["droplet_plan"]
    restored=OnlineRoom.load(online(state).dump())
    assert restored.game["world"]["droplet_plan"]==plan
    state=restored.game;state["turn_index"]=1
    with patch("app.events.secrets.randbelow",side_effect=AssertionError("unexpected reroll")):
        combat.next_turn(state)
        assert "droplet_plan" not in state["world"]
        assert state["world"]["droplet_motion"]["path"]==plan["path"]
        while state.get("droplet_action"):step(state)
    assert state["world"]["droplet"]==plan["path"][-1]
    assert state["round"]==2 and state["pending"]["forecast"]


@pytest.mark.parametrize("roll,ring",[(6,"A"),(11,"C")])
def test_forecast_respects_radial_boundaries(roll,ring):
    path=events.droplet_path({"column":1,"ring":ring,"direction":1},roll)
    assert len(path)==7 and all(cell["ring"]==ring for cell in path)


def test_deployment_notice_is_server_gated_and_repeats(setup):
    state=setup.game
    with patch("app.events.secrets.randbelow",side_effect=[23,5]):finish(state)
    game.announce_placement(state)
    message={"type":"place_ship","ship":1,"column":1,"ring":"A","direction":1}
    with pytest.raises(game.RuleError,match="回合提示"):game.apply(setup,"a",message)
    with patch("time.time",return_value=state["turn_starts_at"]+.01):game.apply(setup,"a",message)
    assert state["order"][state["turn_index"]]=="b"
    assert state["due_at"]==state["turn_starts_at"]>state["turn_announced_at"]


def test_round_forecast_skips_eliminated_first_seat(match):
    state=match.game;state["crews"]["a"]["eliminated"]=True
    combat.begin_round(state)
    assert state["turn_index"]==1 and state["pending"]["forecast"]
