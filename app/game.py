"""Authoritative first playable: fleet selection, secret roles and movement turns."""
import time
from . import combat, events

FLEETS = {
    "blue": {"name": "蓝色空间舰队", "color": "#64b5ff"},
    "gray": {"name": "自然选择舰队", "color": "#c4ced8"},
    "red": {"name": "企业舰队", "color": "#ff797f"},
    "yellow": {"name": "终极规律舰队", "color": "#f4cf75"},
}
ROLES = {"attack": "攻击舰", "scout": "探测舰", "mothership": "母舰"}
GAME_ACTIONS = {"start_game", "choose_fleet", "begin_deployment", "set_roles",
                "place_ship", "set_gear", "shift", "turn_ship", "end_turn", "exit_game",
                "attack", "scan", "collision_choice", "return_lobby"}


class RuleError(Exception):
    pass


def require(condition, message):
    if not condition:
        raise RuleError(message)


def integer(value, lower, upper):
    return type(value) is int and lower <= value <= upper


def reset_game(room):
    if room.progress_task is not None:
        room.progress_task.cancel()
        room.progress_task = None
    room.game = None
    for player in room.players.values():
        player.ready = False


def in_lobby(room, viewer):
    return room.game is None or (room.game["phase"] == "finished" and viewer in room.game.get("returned", []))


def fleet_valid(game):
    values = [crew["fleet"] for crew in game["crews"].values()]
    return all(values) and len(set(values)) == len(values)


def ship_for(crew, number):
    require(integer(number, 1, 5), "请选择己方舰船。")
    require(len(crew["ships"]) == 5, "请先完成舰种部署。")
    require(not crew["ships"][number - 1].get("destroyed", False), "该舰船已经被摧毁。")
    return crew["ships"][number - 1]


def log(game, player_id, text, kind="action"):
    if kind in ("action", "passive"):
        text = FLEETS[game["crews"][player_id]["fleet"]]["name"] + text
    logs = game["logs"]
    next_id = logs[-1]["id"] + 1 if logs else 1
    logs.append({"id": next_id, "round": game["round"],
                         "player_id": player_id, "text": text, "kind": kind})


def announce_placement(game):
    game["turn_announced_at"] = time.time()
    game["turn_starts_at"] = time.time() + 2
    game["due_at"] = game["busy_until"] = game["turn_starts_at"]


def begin_turn(game):
    combat.begin_turn(game)


def public_state(room, viewer):
    game = room.game
    if in_lobby(room, viewer):
        return None
    crews = []
    for player_id in game["order"]:
        crew = game["crews"][player_id]
        ships = []
        for ship in crew["ships"]:
            data = {key: ship[key] for key in ("number", "ring", "column", "direction", "gear",
                                              "damage", "destroyed", "missile", "probe", "phased")}
            data["owner"] = player_id
            if player_id == viewer:
                data["role"] = ship["role"]
                data["ammo"] = ship["ammo"]
            ships.append(data)
        crews.append({"id": player_id, "name": crew["name"], "fleet": crew["fleet"],
                      "roles_ready": crew["roles_ready"], "energy": crew["energy"],
                      "eliminated": crew["eliminated"], "ships": ships})
    return {"phase": game["phase"], "crews": crews, "fleets": FLEETS,
            "fleet_valid": fleet_valid(game), "current_player": game["order"][game["turn_index"]],
            "round": game["round"], "move_ship": game["move_ship"],
            "gear_used": game["gear_used"], "shift_used": game["shift_used"],
            "busy_until": game["busy_until"], "battle_starts_at": game["battle_starts_at"],
            "logs": game["logs"], "tactic_used": game["tactic_used"],
            "pending": combat.public_pending(game), "world": game.get("world"), "ground": game["ground"],
            "effects": game["effects"], "winner": game["winner"],
            "finished_at": game.get("finished_at", 0),
            "turn_announced_at": game.get("turn_announced_at", 0), "turn_starts_at": game.get("turn_starts_at", 0),
            "resolving": bool(game["pending"] or game["movement"] or game["due_at"])}


def apply(room, player_id, message):
    action = message["type"]
    host = next(iter(room.players))
    if action == "start_game":
        require(room.game is None, "对局已经开始。")
        require(player_id == host, "只有房主可以开始游戏。")
        require(2 <= len(room.players) <= 4, "至少需要两名玩家。")
        require(all(p.ready and p.socket is not None for p in room.players.values()), "请等待所有玩家连接并准备。")
        room.game = {"phase": "fleet", "order": list(room.players), "turn_index": 0,
                     "round": 0, "move_ship": None, "gear_used": False, "shift_used": False,
                     "busy_until": 0, "battle_starts_at": 0, "logs": [],
                     "tactic_used": False, "pending": None, "ground": [], "movement": None,
                     "contacts": [], "effects": [], "effect_id": 0, "winner": None, "due_at": 0,
                     "crews": {p.id: {"name": p.name, "fleet": None, "roles_ready": False,
                                      "energy": 0, "ships": [], "eliminated": False} for p in room.players.values()}}
        events.initialize(room.game)
        return "舰队选择已开始"
    game = room.game
    require(game is not None and player_id in game["crews"], "当前没有进行中的对局。")
    crew = game["crews"][player_id]
    if action == "return_lobby" or (action == "exit_game" and game["phase"] == "finished"):
        require(game["phase"] == "finished", "对局尚未结束。")
        require(time.time() >= game.get("finished_at", 0) + 2, "请等待结算展示完成。")
        returned = game.setdefault("returned", [])
        if player_id not in returned:
            returned.append(player_id)
            room.players[player_id].ready = False
        if all(owner in returned for owner in room.players):
            # Preserve readiness chosen by players who returned earlier.
            ready = {owner: p.ready for owner, p in room.players.items()}
            reset_game(room)
            for owner, value in ready.items():
                room.players[owner].ready = value
        return None
    if action == "exit_game":
        reset_game(room)
        return "一名舰长退出对局，所有玩家返回备战大厅"
    if action == "choose_fleet":
        require(game["phase"] == "fleet", "当前不能更换舰队。")
        fleet = message.get("fleet")
        require(isinstance(fleet, str) and fleet in FLEETS, "请选择有效舰队。")
        crew["fleet"] = fleet
        return None
    if action == "begin_deployment":
        require(player_id == host, "只有房主可以进入对局。")
        require(game["phase"] == "fleet", "当前不在舰队选择阶段。")
        require(fleet_valid(game), "舰队只能有一名指挥官，请确保每人都已选择不同舰队。")
        game["phase"] = "roles"
        return "请秘密部署舰船种类"
    if action == "set_roles":
        require(game["phase"] == "roles" and not crew["roles_ready"], "当前不能修改舰船种类。")
        roles = message.get("roles")
        require(isinstance(roles, list) and len(roles) == 5 and
                roles.count("attack") == 2 and roles.count("scout") == 2 and roles.count("mothership") == 1,
                "请选择攻击舰*2；探测舰*2；母舰*1")
        crew["ships"] = [{"number": i + 1, "role": role, "gear": 0, "ring": None,
                           "column": None, "direction": 1, "damage": 0, "destroyed": False,
                           "missile": False, "probe": False, "phased": False,
                           "ammo": int(role in ("attack", "mothership"))} for i, role in enumerate(roles)]
        crew["roles_ready"] = True
        if all(c["roles_ready"] for c in game["crews"].values()):
            game["phase"] = "placement"
            events.start_spawn(game, "droplet")
        return None
    if action == "place_ship":
        require(game["phase"] == "placement", "当前不在棋盘部署阶段。")
        require(player_id == game["order"][game["turn_index"]], "请等待其他舰长部署。")
        require(not game["pending"], "请等待水滴生成完成。")
        require(time.time() >= game.get("turn_starts_at", 0), "请等待回合提示完成。")
        ship = ship_for(crew, message.get("ship"))
        require(ship["ring"] is None, "该舰船已经部署。")
        ring, column, direction = message.get("ring"), message.get("column"), message.get("direction")
        require(ring in ("A", "B", "C") and integer(column, 1, 24) and type(direction) is int and direction in (-1, 1), "无效的部署位置或朝向。")
        require(not any(s["ring"] == ring and s["column"] == column
                        for fleet in game["crews"].values() for s in fleet["ships"]),
                "该格已有舰船，请选择空格。")
        d = game.get("world", {}).get("droplet")
        require(not d or (d["ring"], d["column"]) != (ring, column), "水滴所在格不可初始部署。")
        ship.update(ring=ring, column=column, direction=direction)
        if all(s["ring"] is not None for c in game["crews"].values() for s in c["ships"]):
            game["phase"] = "battle"
            game["round"] = 1
            game["turn_index"] = 0
            game["battle_starts_at"] = 0
            for c in game["crews"].values():
                c["energy"] = 12
            events.start_spawn(game, "fragments")
        else:
            for offset in range(1, len(game["order"]) + 1):
                index = (game["turn_index"] + offset) % len(game["order"])
                if any(s["ring"] is None for s in game["crews"][game["order"][index]]["ships"]):
                    game["turn_index"] = index
                    announce_placement(game)
                    break
        return None
    require(game["phase"] == "battle", "请先完成舰船部署。")
    if action == "collision_choice":
        combat.collision_choice(game, player_id, message)
        return None
    require(not game["crews"][player_id]["eliminated"], "你的舰队已被全灭。")
    require(player_id == game["order"][game["turn_index"]], "现在不是你的回合。")
    require(not game["pending"] and not game["movement"] and not game["due_at"], "请等待移动和事件结算完成。")
    require(time.time() >= max(game["battle_starts_at"], game["busy_until"]), "请等待被动移动或开局提示完成。")
    if action == "end_turn":
        combat.next_turn(game)
        return None
    ship = ship_for(crew, message.get("ship"))
    require(not ship.get("phased"), "四维留存中的舰船无法行动。")
    if action in ("attack", "scan"):
        combat.tactic(game, player_id, ship, message)
        return None
    require(game["move_ship"] in (None, ship["number"]), "本回合移动部署必须作用于同一艘舰船。")
    if action == "set_gear":
        require(not game["gear_used"], "本回合已经调过档位。")
        target = message.get("gear")
        require(integer(target, 0, 3) and target != ship["gear"], "请选择不同的有效档位。")
        before = ship["gear"]
        cost = abs(target - before)
        require(crew["energy"] >= cost, "公共能量不足。")
        crew["energy"] -= cost
        ship["gear"] = target
        combat.effect(game, "gear", player_id, ship, before=before, after=target)
        if target > before:
            combat.move(game, player_id, ship, cost)
        game["gear_used"] = True
        log(game, player_id, "%s号：从 %s 档%s至 %s 档；消耗 %s 能量" % (ship["number"], before, "加速" if target > before else "减速", target, cost))
    elif action == "shift":
        require(not game["shift_used"], "本回合已经横移。")
        target = message.get("ring")
        require(target in ("A", "B", "C") and abs("ABC".index(target) - "ABC".index(ship["ring"])) == 1, "只能横移到相邻圈层。")
        require(crew["energy"] >= 1, "公共能量不足。")
        before = ship["ring"]
        ship["ring"] = target
        crew["energy"] -= 1
        game["shift_used"] = True
        log(game, player_id, "%s号：从轨道 %s 横移至轨道 %s；消耗 1 能量" % (ship["number"], before, target))
        combat.effect(game, "move", player_id, ship, from_column=ship["column"], from_ring=before)
        game["contacts"] = [{"owner": player_id, "column": ship["column"], "ring": target, "number": ship["number"], "entered": True}]
        game["due_at"] = game["busy_until"] = time.time() + combat.STEP_SECONDS
    elif action == "turn_ship":
        require(ship["gear"] == 0, "只有 0 档舰船可以转向。")
        ship["direction"] *= -1
        log(game, player_id, "%s号：0 档转向，朝向%s" % (ship["number"], "顺时针" if ship["direction"] == 1 else "逆时针"))
    else:
        raise RuleError("不支持的游戏操作。")
    game["move_ship"] = ship["number"]
    return None
