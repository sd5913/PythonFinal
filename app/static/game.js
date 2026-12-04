"use strict";
const GameUI = (() => {
  const root = () => document.getElementById("game-view");
  const labels = {attack: "攻击舰", scout: "探测舰", mothership: "母舰"};
  let room = null, game = null, me = null, emit = null, selected = null, mode = "selected";
  let draft = null, targetGear = null, roleDraft = ["", "", "", "", ""], timer = null;
  let lastPhase = null, lastTurn = null, pendingKey = "";
  let placementNotice = "", logExpanded = false;
  let target = null;
  const intel = new Map(), motions = new Map();
  const intelType = "application/x-dark-campaign-intel";
  const intelShapes = {ship: "舰船", radar: "雷达"};
  const intelColors = {blue: "推测", yellow: "确认"};
  let layoutFrame = 0;
  const layoutObserver = new ResizeObserver(() => {
    cancelAnimationFrame(layoutFrame);
    layoutFrame = requestAnimationFrame(fitLayout);
  });
  function fitLayout() {
    const layout = root().querySelector(".game-layout");
    if (!layout || !layout.clientWidth || !layout.clientHeight) return;
    const viewport = layout.querySelector(".console-viewport");
    const panel = viewport.firstElementChild;
    const portrait = layout.clientWidth < 650 && layout.clientHeight > layout.clientWidth;
    layout.classList.toggle("portrait-layout", portrait);
    panel.style.height = "auto";
    const naturalHeight = panel.offsetHeight;
    const availableHeight = portrait ? layout.clientHeight * .48 : layout.clientHeight;
    const availableWidth = layout.clientWidth * (portrait ? 1 : .36);
    const scale = Math.min(availableWidth / 480, availableHeight / naturalHeight);
    viewport.style.width = 480 * scale + "px";
    viewport.style.height = availableHeight + "px";
    panel.style.transform = `scale(${scale})`;
    panel.style.height = availableHeight / scale + "px";
    layout.style.setProperty("--console-width", 480 * scale + "px");
    const space = layout.querySelector(".board-space");
    const canvas = space.firstElementChild;
    canvas.style.width = Math.max(0, Math.min(space.clientWidth, space.clientHeight * 1625 / 1536)) + "px";
  }
  const NS = "http://www.w3.org/2000/svg";
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function button(text, fn, disabled = false, cls = "secondary") {
    const node = el("button", cls, text); node.disabled = disabled; node.onclick = fn; return node;
  }
  function svg(tag, attrs) {
    const node = document.createElementNS(NS, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  }
  function shipImage(fleet, number, cls = "") {
    const image = el("img", cls);
    image.src = `/static/assets/${fleet}-${number}.png`;
    image.alt = number + "号舰船"; image.draggable = false;
    return image;
  }
  function error(message) {
    const modal = document.getElementById("game-alert");
    document.getElementById("game-alert-text").textContent = message;
    if (!modal.open) modal.show();
  }
  document.getElementById("close-alert").onclick = () => document.getElementById("game-alert").close();
  function reset() {
    layoutObserver.disconnect(); cancelAnimationFrame(layoutFrame);
    root().classList.remove("match-view");
    clearTimeout(timer); selected = null; draft = null; targetGear = null; mode = "selected";
    roleDraft = ["", "", "", "", ""]; lastPhase = null; lastTurn = null; pendingKey = "";
    placementNotice = ""; logExpanded = false;
    intel.clear(); motions.clear();
    target = null;
    GameMedia.reset();
    root().replaceChildren();
  }
  function myself() { return game.crews.find((c) => c.id === me); }
  function current() { return game.crews.find((c) => c.id === game.current_player); }
  function captain(crew) { return crew.name.endsWith("舰长") ? crew.name : crew.name + "舰长"; }
  function color(crew) { return game.fleets[crew.fleet]?.color || "#79e4f3"; }
  function busy() { return Date.now() / 1000 < Math.max(game.busy_until, game.battle_starts_at); }
  function canAct() { return game.current_player === me && !busy() && !game.resolving && !myself().eliminated && game.phase !== "finished"; }
  function capable(ship, kind) {
    return !ship.destroyed && !ship.phased && (kind === "attack"
      ? ship.missile || (["attack", "mothership"].includes(ship.role) && ship.ammo > 0)
      : ship.probe || (["scout", "mothership"].includes(ship.role) && myself().energy >= 2));
  }
  function inRange(ship) {
    const distance = Math.abs(ship.column - myShip().column);
    return Math.min(distance, 24 - distance) <= 2;
  }
  function tacticKind() { return mode.includes("attack") ? "attack" : "scan"; }
  function selectShip(crew, ship) {
    if (!canAct() || ship.destroyed || ship.phased || game.phase !== "battle") return;
    if (mode.endsWith("-source")) {
      if (crew.id !== me || !capable(ship, tacticKind())) return;
      selected = ship.number; mode = tacticKind() + "-target"; draw(); return;
    }
    if (mode.endsWith("-target")) {
      if (crew.id === me || ship.phased || !inRange(ship)) return;
      target = {owner: crew.id, number: ship.number};
      mode = "confirm-" + tacticKind(); draw(); return;
    }
    if (crew.id !== me || mode === "shift" || mode.startsWith("confirm-") || mode === "scan-question") return;
    selected = ship.number; mode = "selected"; targetGear = null; target = null; draw();
  }
  function myShip() { return myself().ships.find((s) => s.number === selected); }
  function command(message) { emit(message); }
  function header(title, subtitle) {
    const node = el("div", "game-heading");
    const block = el("div"); block.append(el("span", "eyebrow", "DARK CAMPAIGN / " + room.room_code), el("h2", "", title), el("p", "hint", subtitle));
    node.append(block, el("span", "phase-badge", game.phase === "finished" ? "RESULT" : game.phase === "battle" ? "ROUND " + String(game.round).padStart(2, "0") : "PREPARATION"));
    return node;
  }
  function fleetSelection() {
    root().append(header("选择你的舰队", "每支舰队只能由一名指挥官带领。选择会实时展示给队友。"));
    const grid = el("div", "fleet-grid");
    for (const [key, fleet] of Object.entries(game.fleets)) {
      const card = button("", () => command({type: "choose_fleet", fleet: key}), false, "fleet-card");
      card.setAttribute("aria-label", "选择" + fleet.name); card.style.setProperty("--fleet", fleet.color);
      card.classList.toggle("chosen", myself().fleet === key);
      card.append(el("span", "eyebrow", "FLEET / " + key.toUpperCase()), el("h3", "", fleet.name));
      const silhouettes = el("div", "fleet-ships");
      for (let n = 1; n <= 5; n++) { const symbol = el("span", "fleet-ship"); symbol.append(shipImage(key, n), el("small", "", String(n))); silhouettes.append(symbol); }
      card.append(silhouettes);
      const names = game.crews.filter((c) => c.fleet === key);
      const tokens = el("div", "name-tokens");
      for (const crew of names) tokens.append(el("span", "name-token", crew.name + (crew.id === me ? "（你）" : "")));
      if (!names.length) tokens.append(el("span", "hint", "等待指挥官选择"));
      card.append(tokens); grid.append(card);
    }
    root().append(grid);
    const values = game.crews.map((c) => c.fleet).filter(Boolean);
    const duplicate = new Set(values).size !== values.length;
    const host = room.players.find((p) => p.host)?.id === me;
    const proceed = button(host ? "进入对局" : "等待房主进入对局", () => {
      if (duplicate) error("舰队只能有一名指挥官");
      else command({type: "begin_deployment"});
    }, !host || (!game.fleet_valid && !duplicate), "proceed " + (duplicate ? "invalid" : game.fleet_valid ? "valid" : ""));
    root().append(proceed);
  }
  function point(column, radius, offset = 0) {
    return BoardCoordinates.point(column, radius, offset);
  }
  // Match the four concentric boundaries in the supplied map artwork.
  const radii = {A: [339, 452], B: [452, 565], C: [565, 677]};
  const ringCenter = (ring) => (radii[ring][0] + radii[ring][1]) / 2;
  function locationOf(ship) { return point(ship.column, ringCenter(ship.ring)); }
  function occupied(column, ring) {
    return (game.world?.droplet?.column === column && game.world?.droplet?.ring === ring) || game.crews.some((crew) => crew.ships.some((ship) => ship.column === column && ship.ring === ring));
  }
  function chooseCell(column, ring) {
    if (!canAct()) return;
    if (game.phase === "placement" && selected && !myShip().ring) {
      if (occupied(column, ring)) {
        draft = null; selected = null;
        placementNotice = "该格已有舰船，请重新摆放。";
      } else {
        placementNotice = "";
        draft = {column, ring, direction: 1};
        motions.delete("draft");
      }
      draw();
    } else if (game.phase === "battle" && mode === "shift") {
      const ship = myShip();
      if (column === ship.column && Math.abs("ABC".indexOf(ring) - "ABC".indexOf(ship.ring)) === 1) {
        command({type: "shift", ship: selected, ring}); mode = "selected";
      }
    }
  }
  function pose(motion, time) {
    const progress = Math.max(0, Math.min(1, (time - motion.start) / motion.duration));
    const eased = progress * progress * (3 - 2 * progress);
    return {
      column: motion.column + motion.columns * eased,
      radius: motion.radius + (motion.endRadius - motion.radius) * eased,
      rotation: motion.rotation + motion.turn * eased,
      finished: progress === 1,
    };
  }
  function trackMotions(previous, next) {
    if (previous?.phase !== "battle" || next?.phase !== "battle") return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const now = performance.now();
    for (const crew of next.crews) {
      const oldCrew = previous.crews.find((item) => item.id === crew.id);
      for (const ship of crew.ships) {
        const old = oldCrew?.ships.find((item) => item.number === ship.number);
        if (!old || (old.column === ship.column && old.ring === ship.ring && old.direction === ship.direction)) continue;
        const key = crew.id + ":" + ship.number;
        const running = motions.get(key);
        const from = running ? pose(running, now) : {column: old.column, radius: ringCenter(old.ring),
          rotation: BoardCoordinates.heading(old.column, old.direction)};
        // The largest legal angular movement is three sectors. Unwrap across 24/1.
        const columns = ((ship.column - from.column + 36) % 24) - 12;
        motions.set(key, {
          column: from.column, columns, radius: from.radius, endRadius: ringCenter(ship.ring),
          rotation: from.rotation, turn: old.direction !== ship.direction
            ? (running ? running.rotation + running.turn : from.rotation) + 180 - from.rotation : -columns * 15,
          start: now, duration: old.direction !== ship.direction ? 600 : 350,
        });
      }
    }
  }
  function animateShip(token, heading, ship, key, offsetX, offsetY) {
    const motion = motions.get(key);
    if (!motion) return;
    function frame(time) {
      const currentPose = pose(motion, time);
      if (currentPose.finished && motions.get(key) === motion) motions.delete(key);
      const pos = point(currentPose.column, currentPose.radius);
      token.setAttribute("transform", `translate(${pos.x + offsetX},${pos.y + offsetY})`);
      heading.setAttribute("transform", `rotate(${currentPose.rotation})`);
      if (!currentPose.finished) requestAnimationFrame((nextTime) => {
        if (token.isConnected) frame(nextTime);
      });
    }
    frame(performance.now());
  }
  function board() {
    const container = el("div", "board-canvas");
    container.classList.toggle("shifting", mode === "shift");
    container.classList.toggle("placing", game.phase === "placement");
    const map = svg("svg", {viewBox: "0 0 1625 1536", "aria-label": "24列三圈棋盘", role: "group"});
    map.append(svg("image", {href: "/static/assets/player-map.png?v=31", width: 1625, height: 1536, preserveAspectRatio: "none", class: "map-art"}));
    for (const ring of "ABC") {
      const [inner, outer] = radii[ring];
      for (let col = 1; col <= 24; col++) {
        const start = col - 1, end = col;
        const a = point(start + .5, outer), b = point(end + .5, outer);
        const c = point(end + .5, inner), d = point(start + .5, inner);
        const path = svg("path", {d: `M${a.x} ${a.y} A${outer} ${outer} 0 0 0 ${b.x} ${b.y} L${c.x} ${c.y} A${inner} ${inner} 0 0 1 ${d.x} ${d.y}Z`,
          class: "map-cell", id: `cell-${col}-${ring}`, role: "button", tabindex: "0", "aria-label": `${col}${ring}`});
        path.append(svg("title", {}));
        path.firstChild.textContent = col + ring;
        if (game.world?.droplet_plan?.path.slice(1).some(cell => cell.column === col && cell.ring === ring)) path.classList.add("droplet-forecast");
        if (game.phase === "placement" && occupied(col, ring)) path.classList.add("occupied-cell");
        if (mode === "shift" && myShip()) {
          const active = col === myShip().column && Math.abs("ABC".indexOf(ring) - "ABC".indexOf(myShip().ring)) === 1;
          path.classList.add(active ? "shift-target" : "dim-cell");
        }
        if (mode.endsWith("-source") || mode.endsWith("-target")) {
          const distance = myShip() ? Math.abs(col - myShip().column) : 24;
          path.classList.add(mode.endsWith("-target") && Math.min(distance, 24 - distance) <= 2 ? "shift-target" : "dim-cell");
        }
        path.onclick = () => chooseCell(col, ring);
        path.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); chooseCell(col, ring); } };
        path.ondragover = (e) => {
          if (game.phase === "placement" && canAct() && e.dataTransfer.types.includes("application/x-dark-campaign-deploy")) {
            e.preventDefault(); e.dataTransfer.dropEffect = "move"; path.classList.add("drag-over");
          }
        };
        path.ondragleave = () => path.classList.remove("drag-over");
        path.ondrop = (e) => {
          e.preventDefault();
          path.classList.remove("drag-over");
          const number = Number(e.dataTransfer.getData("application/x-dark-campaign-deploy"));
          if (myself().ships.some((s) => s.number === number && !s.ring)) { selected = number; chooseCell(col, ring); }
        };
        map.append(path);
      }
    }
    for (const pile of game.ground || []) {
      const pos = locationOf(pile);
      const items = ["energy", "missile", "probe", "repair"].filter(item => pile[item]);
      const marker = svg("g", {class: "ground-items", transform: `translate(${pos.x},${pos.y})`});
      items.forEach((item, index) => {
        const x = (index % 2 - .5) * 48, y = (Math.floor(index / 2) - .5) * 48;
        marker.append(svg("image", {href: `/static/assets/${item}.png`, x: x - 23, y: y - 23, width: 46, height: 46, class: "board-item"}));
        const count = svg("text", {x: x + 18, y: y + 24, class: "item-count", "text-anchor": "middle"});
        count.textContent = pile[item]; marker.append(count);
      });
      map.append(marker);
    }
    drawWorld(map);
    const occupancy = {};
    for (const crew of game.crews) for (const ship of crew.ships) {
      if (!ship.ring || ship.destroyed) continue;
      const key = ship.column + ship.ring; (occupancy[key] ||= []).push({crew, ship});
    }
    for (const group of Object.values(occupancy)) group.forEach(({crew, ship}, index) => {
      const pos = locationOf(ship);
      let offsetX = 0, offsetY = 0;
      // Keep overlapping tokens separately selectable, without changing their cells.
      if (group.length > 1) {
        offsetX = Math.cos(index * 2 * Math.PI / group.length) * Math.min(46, group.length * 11);
        offsetY = Math.sin(index * 2 * Math.PI / group.length) * Math.min(46, group.length * 11);
      }
      const token = svg("g", {transform: `translate(${pos.x + offsetX},${pos.y + offsetY})`, class: "board-ship" + (selected === ship.number && crew.id === me ? " selected-ship" : ""), role: "button", tabindex: game.phase === "battle" ? "0" : "-1", "data-gear": ship.gear,
        "data-owner": crew.id, "data-number": ship.number,
        "aria-label": `${crew.name} ${ship.number}号舰船 ${ship.column}${ship.ring} ${ship.gear}档`});
      if (ship.phased) token.classList.add("phased-ship");
      if (mode.endsWith("-source") && (crew.id !== me || !capable(ship, tacticKind()))) token.classList.add("tactical-muted");
      if (mode.endsWith("-target") && (crew.id === me || ship.phased || !inRange(ship))) token.classList.add("tactical-muted");
      if (mode === "confirm-attack" && target?.owner === crew.id && target.number === ship.number) {
        token.append(svg("circle", {r: 70, class: "attack-target-ring"}));
      }
      const degrees = BoardCoordinates.heading(ship.column, ship.direction);
      const heading = svg("g", {transform: `rotate(${degrees})`, class: "ship-heading"});
      const hull = svg("g", {class: "ship-hull"});
      hull.append(svg("image", {href: `/static/assets/${crew.fleet}-${ship.number}.png`, x: -43, y: -52, width: 86, height: 104}));
      if (ship.gear > 0) hull.append(svg("image", {href: `/static/assets/gear-${ship.gear}.png`, x: -38, y: 43, width: 76, height: 13, class: "gear-marker", "aria-label": ship.gear + "档"}));
      hull.append(svg("path", {d: "M-10 -52 0 -64 10 -52Z", fill: color(crew)}));
      heading.append(hull);
      const num = svg("text", {x: 0, y: 124, "text-anchor": "middle", class: "ship-number"}); num.textContent = ship.number;
      token.append(heading, num);
      const badges = [];
      for (let i = 0; i < ship.damage; i++) badges.push("warning");
      for (const item of ["missile", "probe"]) if (ship[item]) badges.push(item);
      badges.forEach((item, index) => {
        const badge = svg("image", {href: `/static/assets/${item}.png`, x: (index % 2 - .5) * 48 - 23,
          y: -50 + Math.floor(index / 2) * 48, width: 46, height: 46, class: "ship-badge board-item"});
        if (crew.id === me && selected === ship.number && previewItem() === item) badge.classList.add("component-preview");
        heading.append(badge);
      });
      token.onclick = (e) => { e.stopPropagation(); selectShip(crew, ship); };
      token.onkeydown = (e) => { if (e.key === "Enter") selectShip(crew, ship); };
      map.append(token);
      animateShip(token, heading, ship, crew.id + ":" + ship.number, offsetX, offsetY);
    });
    if (draft && game.phase === "placement") {
      const pos = locationOf(draft);
      const ghost = svg("g", {transform: `translate(${pos.x},${pos.y})`, class: "deployment-ghost"});
      ghost.append(svg("circle", {r: 58}));
      const preview = svg("g", {});
      preview.append(svg("image", {href: `/static/assets/${myself().fleet}-${selected}.png`, x: -43, y: -52, width: 86, height: 104,
        transform: `rotate(${BoardCoordinates.heading(draft.column, draft.direction)})`}));
      ghost.append(preview);
      if (motions.has("draft")) {
        preview.firstChild.removeAttribute("transform");
        animateShip(ghost, preview, draft, "draft", 0, 0);
      }
      map.append(ghost);
    }
    container.append(map);
    return container;
  }
  function shipMenu() {
    const menu = el("div", "ship-menu");
    const ship = myShip();
    const cell = draft || ship;
    menu.append(el("strong", "", `${selected}号舰船 · ${cell.column}${cell.ring}`));
    if (game.phase === "placement") {
      menu.append(el("span", "hint", draft.column + draft.ring + " · " + (draft.direction === 1 ? "顺时针" : "逆时针")),
        button("确认部署", () => { command({type: "place_ship", ship: selected, ...draft}); draft = null; selected = null; }),
        button("转向", () => {
          const running = motions.get("draft");
          const rotation = BoardCoordinates.heading(draft.column, draft.direction);
          const from = running ? pose(running, performance.now()).rotation : rotation;
          const end = running ? running.rotation + running.turn : rotation;
          draft.direction *= -1;
          motions.set("draft", {column: draft.column, columns: 0, radius: ringCenter(draft.ring),
            endRadius: ringCenter(draft.ring), rotation: from, turn: end + 180 - from,
            start: performance.now(), duration: 600});
          draw();
        }),
        button("取消", () => { draft = null; selected = null; draw(); }));
      return menu;
    }
    const locked = game.move_ship !== null && game.move_ship !== selected;
    if (mode === "selected") {
      menu.append(button("移动", () => { mode = "menu"; draw(); }, locked || (game.gear_used && game.shift_used && ship.gear !== 0)),
        button("战术", () => { mode = "tactics"; draw(); }, game.tactic_used),
        button("取消", () => { selected = null; draw(); }));
    } else if (mode === "tactics") {
      menu.append(button("攻击", () => { mode = "attack-source"; draw(); }, !myself().ships.some(s => capable(s, "attack"))),
        button("探测", () => { mode = "scan-source"; draw(); }, !myself().ships.some(s => capable(s, "scan"))),
        button("取消", () => { mode = "selected"; draw(); }));
    } else if (mode.endsWith("-source") || mode.endsWith("-target")) {
      menu.append(el("p", "hint", mode.endsWith("-source") ? "选择亮起的己方行动舰船" : "选择高亮范围内的一艘敌舰"),
        button("取消", () => { mode = mode.endsWith("-target") ? tacticKind() + "-source" : "tactics"; target = null; draw(); }));
    } else if (mode === "confirm-attack" || mode === "confirm-scan") {
      const kind = tacticKind();
      const crew = game.crews.find(c => c.id === target.owner);
      menu.append(el("p", "hint", `${kind === "attack" ? "攻击" : "探测"} ${crew.name} ${target.number}号`),
        button("确认", () => {
          if (kind === "scan") { mode = "scan-question"; draw(); }
          else submitTactic("attack");
        }),
        button("取消", () => { mode = kind + "-target"; target = null; draw(); }));
    } else if (mode === "scan-question") {
      menu.append(el("p", "hint", "请选择探测问题"), button("取消", () => { mode = "confirm-scan"; draw(); }));
    } else if (mode === "menu") {
      menu.append(button("横移 · 1能量", () => { mode = "shift"; draw(); }, game.shift_used || myself().energy < 1 || locked));
      for (const gear of [3, 2, 1, 0]) menu.append(button("档位" + gear, () => { targetGear = gear; mode = "confirm"; draw(); },
        game.gear_used || ship.gear === gear || myself().energy < Math.abs(gear - ship.gear) || locked));
      menu.append(button("0档转向", () => { command({type: "turn_ship", ship: selected}); mode = "selected"; }, ship.gear !== 0 || locked),
        button("取消", () => { mode = "selected"; draw(); }));
    } else if (mode === "shift") {
      menu.append(el("p", "hint", "点选高亮的相邻圈层"), button("取消横移", () => { mode = "menu"; draw(); }));
    } else {
      menu.append(el("p", "hint", `${ship.gear}档 → ${targetGear}档 · 消耗${Math.abs(targetGear - ship.gear)}能量`),
        button("确认调档", () => { command({type: "set_gear", ship: selected, gear: targetGear}); mode = "menu"; targetGear = null; }),
        button("取消", () => { mode = "selected"; targetGear = null; draw(); }));
    }
    return menu;
  }
  function previewItem() {
    if (!myShip()) return null;
    if (mode === "confirm-attack" && myShip().missile) return "missile";
    if (["confirm-scan", "scan-question"].includes(mode) && myShip().probe) return "probe";
    return null;
  }
  function submitTactic(kind, question) {
    const message = {type: kind, ship: selected, target_owner: target.owner, target_ship: target.number};
    if (question) message.question = question;
    mode = "selected"; target = null;
    command(message); draw();
  }
  function intelToken(shape, color) {
    const image = el("img", "intel-token");
    image.src = `/static/assets/intel-${shape}-${color}.png`;
    image.alt = `${intelShapes[shape]} · ${intelColors[color]}`;
    return image;
  }
  function intelPalette() {
    const palette = el("section", "intel-palette");
    palette.append(el("h4", "", "情报标记"));
    const groups = el("div", "intel-groups");
    for (const shape of Object.keys(intelShapes)) {
      const group = el("div", "intel-group");
      group.setAttribute("aria-label", intelShapes[shape]);
      for (const color of Object.keys(intelColors)) {
        const image = intelToken(shape, color);
        image.title = image.alt + " · 拖动放置";
        image.draggable = true;
        image.ondragstart = (event) => {
          event.dataTransfer.setData(intelType, shape + ":" + color);
          event.dataTransfer.effectAllowed = "copy";
        };
        group.append(image);
      }
      groups.append(group);
    }
    palette.append(groups, el("p", "", "蓝色 · 推测　黄色 · 确认"));
    return palette;
  }
  function intelCell(fleet, number) {
    const key = fleet + ":" + number;
    const cell = el("td", "intel-cell");
    const markers = el("div", "intel-cell-markers");
    cell.append(markers);
    function showMarkers() {
      markers.replaceChildren();
      for (const value of intel.get(key) || []) {
        const [shape, color] = value.split(":");
        const image = intelToken(shape, color);
        image.draggable = false;
        image.title = image.alt + " · 右键消除";
        image.oncontextmenu = (event) => {
          event.preventDefault();
          intel.get(key).delete(value);
          showMarkers();
        };
        markers.append(image);
      }
    }
    cell.ondragover = (event) => {
      if (!event.dataTransfer.types.includes(intelType)) return;
      event.preventDefault(); event.dataTransfer.dropEffect = "copy";
      cell.classList.add("drag-over");
    };
    cell.ondragleave = (event) => {
      if (!cell.contains(event.relatedTarget)) cell.classList.remove("drag-over");
    };
    cell.ondrop = (event) => {
      cell.classList.remove("drag-over");
      event.preventDefault();
      const value = event.dataTransfer.getData(intelType);
      const [shape, color] = value.split(":");
      if (!Object.hasOwn(intelShapes, shape) || !Object.hasOwn(intelColors, color)) return;
      if (!intel.has(key)) intel.set(key, new Set());
      intel.get(key).add(value);
      showMarkers();
    };
    showMarkers();
    return cell;
  }
  function intelTable() {
    const table = el("table", "intel-table");
    table.setAttribute("aria-label", "舰船状态记录");
    const headings = table.createTHead().insertRow();
    headings.append(el("th", "", ""));
    for (let number = 1; number <= 5; number++) {
      const heading = el("th", "", "No." + number);
      heading.scope = "col";
      headings.append(heading);
    }
    const rows = table.createTBody();
    for (const fleet of ["blue", "red", "gray", "yellow"]) {
      const row = rows.insertRow();
      const badge = el("th", "fleet-badge");
      badge.scope = "row"; badge.title = game.fleets[fleet].name;
      badge.style.setProperty("--fleet", game.fleets[fleet].color);
      const icon = shipImage(fleet, 1);
      icon.alt = badge.title;
      badge.append(icon); row.append(badge);
      for (let number = 1; number <= 5; number++) row.append(intelCell(fleet, number));
    }
    return table;
  }
  function energyPanel() {
    const panel = el("section", "energy-panel");
    const remaining = myself().energy;
    const heading = el("h4", "energy-heading", "剩余能量");
    heading.append(el("span", "energy-count", String(remaining)));
    const energy = el("div", "energy-bank"); energy.setAttribute("aria-label", "公共能量 " + myself().energy);
    const cost = mode === "shift" ? 1 : mode === "confirm" ? Math.abs(targetGear - myShip().gear)
      : ["confirm-scan", "scan-question"].includes(mode) && !myShip().probe ? 2 : 0;
    const columns = Math.max(6, Math.ceil(Math.sqrt(Math.max(12, remaining) * 3)));
    energy.style.setProperty("--energy-columns", columns);
    energy.style.setProperty("--energy-rows", Math.ceil(Math.max(12, remaining) / columns));
    for (let i = 0; i < Math.max(12, remaining); i++) {
      const state = i >= remaining ? " spent" : i >= remaining - cost ? " flashing" : "";
      energy.append(el("span", "energy-block" + state));
    }
    panel.append(heading, energy);
    return panel;
  }
  function playerConsole() {
    const panel = el("aside", "player-console");
    const body = el("div", "console-body");
    const heading = el("h3", "console-title", "舰队控制台");
    heading.title = game.fleets[myself().fleet].name + " · " + myself().name;
    const indicators = el("div", "action-indicators");
    const movement = game.phase === "battle" && canAct() && !game.gear_used;
    for (const [label, available] of [["移动", movement], ["战术", game.phase === "battle" && canAct() && !game.tactic_used]]) {
      const indicator = el("div", "action-indicator" + (available ? " lit" : ""));
      indicator.append(el("span", "", label), el("span", "indicator-state", available ? "可用" : "已用"));
      indicators.append(indicator);
    }
    const summary = el("div", "ship-summary");
    for (let number = 1; number <= 5; number++) {
      const ship = myself().ships[number - 1];
      const item = el("div", "summary-ship");
      const role = el("div", "summary-role", ship?.destroyed ? "已摧毁" : labels[ship?.role] || "—");
      if (ship?.gear > 0) {
        const marker = el("img", "card-gear-marker");
        marker.src = `/static/assets/gear-${ship.gear}.png`; marker.alt = ship.gear + "档";
        role.append(marker);
      }
      item.append(el("span", "", "No." + number), role); summary.append(item);
    }
    body.append(heading, indicators, el("h4", "console-label", "己方舰种"), summary);
    const resources = el("div", "console-resources");
    const orders = el("div", "console-orders");
    orders.append(intelPalette(), button("结束回合", () => {
      selected = null; mode = "selected"; targetGear = null; command({type: "end_turn"});
    }, game.phase !== "battle" || !canAct(), "end-turn"));
    resources.append(energyPanel(), orders);
    if (game.phase === "placement") {
      const tray = el("div", "ship-tray");
      for (const ship of myself().ships.filter((s) => !s.ring)) {
        const token = button("", () => { selected = ship.number; draft = null; placementNotice = ""; draw(); }, !canAct(), selected === ship.number ? "tray-ship active" : "tray-ship secondary");
        token.setAttribute("aria-label", "部署" + ship.number + "号舰船");
        token.append(shipImage(myself().fleet, ship.number), el("span", "", ship.number + "号"));
        token.draggable = canAct(); token.style.setProperty("--fleet", color(myself()));
        token.ondragstart = (e) => {
          e.dataTransfer.setData("application/x-dark-campaign-deploy", String(ship.number));
          e.dataTransfer.effectAllowed = "move";
        };
        tray.append(token);
      }
      body.append(el("h4", "console-label", "待部署舰船"), tray);
    }
    body.append(el("h4", "console-label", "舰船状态记录"), intelTable(), resources);
    panel.prepend(body);
    const logSlot = el("div", "battle-log-slot");
    logSlot.append(battleLog());
    panel.append(logSlot);
    if (myself().eliminated || game.phase === "finished") {
      panel.classList.add("inactive-console");
      if (game.phase !== "finished") panel.append(el("div", "outcome-banner", "您的舰队已被全灭"));
    }
    return panel;
  }
  function setLogExpanded(log, expanded) {
    logExpanded = expanded;
    log.classList.toggle("expanded", expanded);
    log.querySelector(".log-toggle").setAttribute("aria-expanded", String(expanded));
    const entries = log.querySelector(".battle-log-entries");
    entries.tabIndex = expanded ? 0 : -1;
    if (!expanded || entries.scrollTop === 0) entries.scrollTop = entries.scrollHeight;
  }
  document.addEventListener("click", (event) => {
    const log = root().querySelector(".battle-log.expanded");
    if (log && !log.contains(event.target)) setLogExpanded(log, false);
  }, true);
  function battleLog() {
    const log = el("section", "battle-log");
    const toggle = button("回合记录", () => setLogExpanded(log, !logExpanded), false, "log-toggle");
    toggle.setAttribute("aria-label", "回合记录");
    toggle.setAttribute("aria-controls", "battle-log-entries");
    const entries = el("div", "battle-log-entries");
    entries.id = "battle-log-entries";
    entries.setAttribute("aria-label", "本局回合记录");
    let round = 0;
    for (const entry of game.logs) {
      if (entry.round !== round) {
        round = entry.round;
        entries.append(el("h4", "", "第 " + round + " 轮"));
      }
      entries.append(el("p", "log-" + entry.kind, entry.text));
    }
    if (!game.logs.length) entries.append(el("p", "hint", "全员放置完毕后开始记录"));
    entries.onclick = () => { if (!logExpanded) setLogExpanded(log, true); };
    log.append(toggle, entries);
    setLogExpanded(log, logExpanded);
    return log;
  }
  function rolesOverlay() {
    const overlay = el("div", "game-overlay");
    const card = el("div", "role-card");
    card.append(el("span", "eyebrow", "PRIVATE SHIP CONFIGURATION"), el("h2", "", myself().roles_ready ? "请等待其他舰长" : "请部署舰船种类"));
    if (!myself().roles_ready) {
      const slots = el("div", "role-slots");
      for (let i = 0; i < 5; i++) {
        const label = el("label", "role-slot", "No." + (i + 1));
        const select = el("select"); select.setAttribute("aria-label", (i + 1) + "号舰船种类");
        const placeholder = el("option", "", "选择舰种"); placeholder.value = ""; select.append(placeholder);
        for (const [value, name] of Object.entries(labels)) { const option = el("option", "", name); option.value = value; select.append(option); }
        select.value = roleDraft[i]; select.onchange = () => { roleDraft[i] = select.value; updateValidation(); };
        label.append(el("span", "role-icon", "▲"), select); slots.append(label);
      }
      const complete = button("部署完成", () => {
        const valid = roleDraft.filter((v) => v === "attack").length === 2 && roleDraft.filter((v) => v === "scout").length === 2 && roleDraft.filter((v) => v === "mothership").length === 1;
        if (!valid) error("请选择攻击舰*2；探测舰*2；母舰*1");
        else command({type: "set_roles", roles: roleDraft});
      }, true, "role-complete");
      function updateValidation() {
        const filled = roleDraft.every(Boolean);
        const valid = roleDraft.filter((v) => v === "attack").length === 2 && roleDraft.filter((v) => v === "scout").length === 2 && roleDraft.filter((v) => v === "mothership").length === 1;
        complete.disabled = !filled; complete.className = "role-complete " + (filled ? valid ? "valid" : "invalid" : "");
      }
      updateValidation(); card.append(slots, el("p", "hint", "仅你可见 · 攻击舰 ×2 / 探测舰 ×2 / 母舰 ×1"), complete);
    } else card.append(el("p", "hint", "你的舰种已秘密锁定。其他玩家不会收到你的舰种配置。"));
    overlay.append(card); return overlay;
  }

  const deckPositions = {nebula: {x: 580, y: 767}, droplet: {x: 1045, y: 767}};
  function drawWorld(map) {
    const world = game.world;
    if (!world) return;
    const layer = svg("g", {class: "world-assets", "pointer-events": "none"});
    function icon(cell, name, width, height, rotation = 0) {
      const pos = locationOf(cell);
      layer.append(svg("image", {href: `/static/assets/${name}.png`, x: -width / 2, y: -height / 2,
        width, height, transform: `translate(${pos.x},${pos.y}) rotate(${rotation})`, class: "world-icon " + name}));
    }
    for (const cell of world.nebulae) icon(cell, "nebula", 123, 86, BoardCoordinates.angle(cell.column));
    for (const cell of world.fragments) icon(cell, "fragment", 96, 109);
    for (const cell of world.trails) icon(cell, "trail", 86, 86);
    for (const cell of world.black_domains) icon(cell, "black-domain", 86, 86);
    if (world.droplet) {
      const d = world.droplet;
      // The round end is the head; the source image's head points down.
      icon(d, "droplet", 69, 140, BoardCoordinates.angle(d.column) + (d.direction === 1 ? -90 : 90));
    }
    for (const [deck, pos] of Object.entries(deckPositions)) {
      const stack = svg("g", {class: "card-stack " + deck, transform: `translate(${pos.x},${pos.y})`});
      for (let i = 4; i > 0; i--) stack.append(svg("rect", {x: -65, y: -87 + i * 4,
        width: 130, height: 174, rx: 2, fill: "#0a2230", stroke: "#88adba", "stroke-width": 1.5}));
      stack.append(svg("image", {href: `/static/assets/${deck}-back.png`, x: -65, y: -87, width: 130, height: 174}));
      layer.append(stack);
    }
    map.append(layer);
  }
  function cardFaceUrl(card) {
    const directory = I18n.language === "en" ? "en/" : "";
    return `/static/assets/${directory}${card}.png`;
  }
  function worldEventOverlay(p) {
    if (!p || !["event_card", "world_coordinate", "fragment_check", "droplet_roll"].includes(p.type)) return null;
    const overlay = el("div", "event-overlay world-event " + p.type);
    overlay.dataset.eventId = p.id;
    if (p.type === "event_card") {
      overlay.classList.add("card-event-overlay");
      const pos = deckPositions[p.deck];
      const boardRect = root().querySelector(".board-canvas");
      // Percentage origins survive resizing and match the two physical card bays.
      overlay.style.setProperty("--deck-x", pos.x / 1625 * 100 + "%");
      overlay.style.setProperty("--deck-y", pos.y / 1536 * 100 + "%");
      const age = Math.max(0, Date.now() / 1000 - p.started_at);
      const revealed = age >= .6;
      const source = el("img", "exposed-deck");
      source.src = `/static/assets/${p.deck}-back.png`; source.alt = "背面向上的牌堆";
      const flying = el("div", "drawn-card");
      flying.style.animationDelay = `-${age}s`;
      const flip = el("div", "card-flip");
      flip.style.animationDelay = `-${age}s`;
      const back = el("img", "card-back");
      back.src = source.src; back.alt = "卡牌背面";
      const face = el("img", "card-face");
      face.src = cardFaceUrl(p.card); face.alt = p.label;
      flip.append(back, face);
      flying.append(flip); overlay.append(source, flying);
      const caption = el("p", "card-caption", `${p.deck === "nebula" ? "星云" : "水滴"}事件 · ${revealed ? p.label : "抽取卡牌"}`);
      overlay.append(caption);
      return overlay;
    }
    const panel = el("div", "event-card world-panel");
    const title = p.type === "fragment_check" ? "四维空间留存判定" : p.type === "droplet_roll" ? p.forecast ? "本轮水滴行动预告" : "水滴的回合"
      : p.purpose === "fragments" ? "四维空间碎块将出现在" : p.purpose === "teleport" ? "舰船将被传送至：" : "水滴将出现在";
    panel.append(el("h3", "", title));
    if (p.owner && p.number) {
      const crew = game.crews.find(crew => crew.id === p.owner);
      panel.append(el("p", "event-subject", game.fleets[crew.fleet].name + " · " + p.number + "号舰船"));
    }
    const dice = el("div", "world-dice");
    const rolling = p.stage === "roll" && Date.now() / 1000 >= p.started_at + 2;
    function die(sides, value, sub) {
      const item = el("div", "world-die");
      const shape = el("div", "die d" + sides + (rolling ? " rolling" : ""), value === undefined ? "?" : String(value));
      if (rolling) shape.style.setProperty("animation-delay", `-${Math.max(0, Date.now() / 1000 - p.started_at - 2)}s`, "important");
      item.append(el("small", "", "D" + sides), shape);
      if (sub !== undefined) item.append(el("strong", "die-result", String(sub)));
      dice.append(item);
    }
    if (p.type === "world_coordinate") {
      die(24, p.coordinate?.column, p.coordinate?.column);
      die(6, p.coordinate?.die6, p.coordinate?.ring.toLowerCase());
      panel.append(dice);
      if (["coordinate", "opposite"].includes(p.stage)) {
        const coord = el("div", "coordinate-merged", p.coordinate.column + p.coordinate.ring.toLowerCase());
        panel.append(coord);
      }
      if (p.opposite) panel.append(el("div", "coordinate-opposite", p.opposite.column + p.opposite.ring.toLowerCase()));
    } else {
      die(24, p.roll); panel.append(dice);
      if (p.type === "fragment_check") {
        if (p.stage === "result") panel.append(el("p", p.success ? "check-success" : "check-failure", p.success ? "判定成功" : "判定失败"));
      } else {
        const choices = ["1–5，前进6格", "6–10，内移，前进6格", "11–15，外移，前进6格", "16–20，调头，前进6格", "21–24，留下黑域，前进12格"];
        const actions = el("div", "droplet-choices");
        choices.forEach((label, index) => actions.append(el("div", "droplet-choice" + (p.roll && Math.min(4, Math.floor((p.roll - 1) / 5)) === index ? " active" : ""), label)));
        panel.append(actions);
      }
    }
    overlay.append(panel); return overlay;
  }

  function eventOverlay() {
    const pending = game.pending;
    if (pending?.forecast && Date.now() / 1000 < game.battle_starts_at) return null;
    const worldOverlay = worldEventOverlay(pending);
    if (worldOverlay) return worldOverlay;
    if (mode !== "scan-question" && !pending) return null;
    if (pending?.players && !pending.type.startsWith("collision_") && !pending.players.includes(me)) return null;
    const overlay = el("div", "event-overlay");
    const card = el("div", "event-card");
    if (mode === "scan-question") {
      card.append(el("h3", "", "选择一个原生能力问题"),
        button("可攻击？", () => submitTactic("scan", "attack")),
        button("可探测？", () => submitTactic("scan", "scout")),
        button("取消", () => { mode = "confirm-scan"; draw(); }));
    } else if (pending.type === "collision_choice") {
      card.append(el("h3", "", pending.owner === me ? "是否发起碰撞？" : "撞击警告"));
      if (pending.owner === me) {
        for (const [label, collide] of [["碰撞", true], ["不碰撞", false]]) {
          card.append(button(label, () => command({type: "collision_choice", event_id: pending.id, collide})));
        }
      } else card.append(el("p", "", "等待碰撞发起方选择"));
    } else if (pending.type.startsWith("collision_")) {
      card.append(el("h3", "", pending.type === "collision_result" ? pending.success ? "撞击成功" : "撞击失败" : "碰撞判定 · D6"));
      const dice = el("div", "collision-dice");
      const rolling = pending.type === "collision_roll" && Date.now() / 1000 >= pending.started_at + 2;
      const players = [pending.owner, ...pending.players.filter(owner => owner !== pending.owner)];
      for (const owner of players) {
        const crew = game.crews.find(c => c.id === owner);
        const die = el("div", "die-player");
        const cube = el("div", "die" + (rolling ? " rolling" : ""), pending.rolls ? String(pending.rolls[owner]) : "?");
        if (rolling) cube.style.setProperty("animation-delay", `-${Math.max(0, Date.now() / 1000 - pending.started_at - 2)}s`, "important");
        die.append(el("p", "", crew.name + (owner === pending.owner ? " · 发起方" : " · 防守方")), cube);
        dice.append(die);
      }
      card.append(dice, el("p", "", "发起方点数 ≥ 防守方点数之和，则所有参与舰船各受2点伤害"));
    } else if (pending.type === "scan_effect") {
      return null;
    } else if (pending.type === "scan_result") {
      card.append(el("h3", "", pending.text));
    }
    overlay.append(card); return overlay;
  }
  function draw() {
    layoutObserver.disconnect(); cancelAnimationFrame(layoutFrame);
    const previousLog = root().querySelector(".battle-log-entries");
    const previousScroll = previousLog ? previousLog.scrollTop : 0;
    const followingLog = !previousLog || previousLog.scrollHeight - previousLog.clientHeight - previousScroll < 35;
    clearTimeout(timer); root().replaceChildren();
    if (!game) return;
    root().classList.toggle("match-view", game.phase !== "fleet");
    if (game.phase === "fleet") { fleetSelection(); return; }
    const phaseText = game.phase === "finished" ? "对局结束" : game.phase === "roles" ? "秘密配置舰种" : game.phase === "placement" ? "轮流部署舰船" : "第 " + game.round + " 轮 · " + captain(current()) + "的回合";
    root().append(header(phaseText, game.phase === "placement" ? "每人每次部署一艘 · 初始0档 · 确认后轮到下一位舰长" : "位置公开 / 舰种隐藏 · V3 星云与水滴事件"));
    const layout = el("div", "game-layout");
    layout.inert = game.phase === "roles" || game.phase === "finished" || (["placement", "battle"].includes(game.phase) && Date.now() / 1000 < Math.max(game.battle_starts_at, game.turn_starts_at || 0));
    const field = el("div", "battle-field");
    const dock = el("div", "board-dock");
    if ((draft && game.phase === "placement") || (selected && game.phase === "battle" && canAct())) {
      dock.append(shipMenu());
    } else {
      const message = placementNotice || (game.phase === "placement"
        ? selected ? "点选空格，预览部署位置。" : "拖拽舰船到空格，或点选舰船后选择空格。"
        : game.resolving ? "正在结算移动或途中事件，请稍候" : "公共棋盘 · 点选己方舰船查看操作");
      const hint = el("p", "board-hint", message);
      hint.setAttribute("role", "status");
      dock.append(hint);
    }
    const space = el("div", "board-space");
    space.inert = !!game.pending && !game.pending.type.startsWith("collision_");
    space.append(board());
    field.append(space, dock);
    const event = eventOverlay();
    if (event) field.append(event);
    const consoleViewport = el("div", "console-viewport");
    consoleViewport.append(playerConsole());
    layout.append(field, consoleViewport); root().append(layout);
    fitLayout();
    if (game.pending?.type === "event_card") {
      const overlay = field.querySelector(".card-event-overlay");
      const boardRect = field.querySelector(".board-canvas svg").getBoundingClientRect();
      const fieldRect = field.getBoundingClientRect();
      const pos = deckPositions[game.pending.deck];
      overlay.style.setProperty("--deck-x", boardRect.left - fieldRect.left + pos.x / 1625 * boardRect.width + "px");
      overlay.style.setProperty("--deck-y", boardRect.top - fieldRect.top + pos.y / 1536 * boardRect.height + "px");
      overlay.querySelector(".exposed-deck").style.width = 130 / 1625 * boardRect.width + "px";
    }
    GameMedia.refresh();
    layoutObserver.observe(layout);
    layoutObserver.observe(dock);
    layoutObserver.observe(consoleViewport.querySelector(".console-body"));
    if (game.phase === "roles") root().append(rolesOverlay());
    if (game.phase === "battle" && Date.now() / 1000 < game.battle_starts_at) {
      const intro = el("div", "game-overlay battle-intro"); intro.append(el("h2", "", "战斗开始")); root().append(intro);
    } else if (["placement", "battle"].includes(game.phase) && game.current_player === me && Date.now() / 1000 >= (game.turn_announced_at || 0) && Date.now() / 1000 < (game.turn_starts_at || 0)) {
      const notice = el("div", "game-overlay turn-intro"); notice.append(el("h2", "", "你的回合")); root().append(notice);
    }
    if (game.phase === "finished") {
      const overlay = el("div", "game-overlay finish-overlay");
      const panel = el("div", "event-card");
      const winner = game.crews.find(crew => crew.id === game.winner);
      panel.append(el("h2", "", winner ? "最后存活的是" + game.fleets[winner.fleet].name : "本局平局"));
      const wait = Math.max(0, (game.finished_at || 0) * 1000 + 2000 - Date.now());
      if (!wait) panel.append(button("回到大厅", () => command({type: "return_lobby"}), false, "return-lobby"));
      overlay.append(panel); root().append(overlay);
    }
    const deadlines = [(game.turn_announced_at || 0) * 1000, (game.turn_starts_at || 0) * 1000, ((game.finished_at || 0) + 2) * 1000, game.busy_until * 1000, game.battle_starts_at * 1000,
      (game.pending?.until || 0) * 1000, ((game.pending?.started_at || 0) + 2) * 1000].filter((deadline) => deadline > Date.now());
    if (game.pending?.type === "event_card") deadlines.push((game.pending.started_at + .6) * 1000, (game.pending.started_at + 1.2) * 1000);
    const futureDeadlines = deadlines.filter(d => d > Date.now());
    if (futureDeadlines.length) timer = setTimeout(draw, Math.min(...futureDeadlines) - Date.now() + 30);
    const logKey = (game.logs.at(-1)?.id || 0) + ":" + game.phase;
    const entries = layout.querySelector(".battle-log-entries");
    entries.scrollTop = !logExpanded || (pendingKey !== logKey && followingLog) ? entries.scrollHeight : previousScroll;
    pendingKey = logKey;
  }
  function render(state, playerId, send) {
    I18n.setNames(state.players.map(player=>player.name));
    trackMotions(game, state.game);
    room = state; me = playerId; emit = send; game = state.game;
    if (!game) { reset(); return; }
    if (lastPhase !== game.phase) { selected = null; draft = null; mode = "selected"; targetGear = null; }
    const turn = game.round + ":" + game.current_player;
    if (lastTurn !== turn) {
      selected = null; draft = null; mode = "selected"; targetGear = null; placementNotice = "";
    }
    if (selected && myShip()?.destroyed) { selected = null; mode = "selected"; target = null; }
    if (game.resolving && mode !== "selected") { mode = "selected"; target = null; targetGear = null; }
    lastPhase = game.phase; lastTurn = turn; draw();
    GameMedia.sync(game, me);
  }
  document.addEventListener("languagechange", () => {
    if (game?.pending?.type !== "event_card") return;
    const face = root().querySelector(".drawn-card .card-face");
    if (face) face.src = cardFaceUrl(game.pending.card);
  });
  return {render, reset, error};
})();
