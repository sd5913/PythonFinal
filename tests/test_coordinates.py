"""The paper labels and physical movement must agree at the 24/1 boundary."""
import pytest
from app import combat, events
from app.coordinates import advance_column
from tests.test_events import setup, match, ship, command, finish, empty_world


@pytest.mark.parametrize("start,direction,steps,expected", [
    (1, 1, 1, 24), (24, 1, 1, 23), (7, 1, 6, 1), (13, 1, 12, 1),
    (24, -1, 1, 1), (1, -1, 1, 2), (19, -1, 6, 1), (1, 1, 24, 1),
])
def test_physical_direction_and_wrap(start, direction, steps, expected):
    assert advance_column(start, direction, steps) == expected


@pytest.mark.parametrize("direction,target", [(1, 24), (-1, 2)])
def test_real_ship_movement_collides_with_correct_paper_cell(match, direction, target):
    state = match.game
    empty_world(state)
    ship(match).update(column=1, ring="A", direction=direction)
    ship(match, "b").update(column=target, ring="A")
    command(match, "a", "set_gear", ship=1, gear=1)
    finish(state)
    assert ship(match)["column"] == target
    assert state["pending"]["type"] == "collision_choice"
    assert state["pending"]["column"] == target


def test_nebulae_preserve_the_original_physical_locations():
    assert events.NEBULAE == [(24,"C"),(22,"B"),(19,"A"),(16,"C"),(14,"B"),
                              (11,"A"),(8,"C"),(6,"B"),(3,"A")]
