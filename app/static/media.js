"use strict";
const GameMedia = (() => {
  const sounds = {
    hit: "飞船碰撞.mp3", destroy: "爆炸.mp3", scan: "探测舰探测.mp3",
    move: "飞船飞行声音.mp3", energy: "获得能量 .mp3", items: "拾取物品.mp3",
    droplet: "水滴音效_短.mp3", card: "翻动卡片.mp3", nebula: "触发星云.mp3",
    gear: "飞船增加挡位.mp3", hover: "鼠标悬停.mp3", click: "鼠标点击.mp3",
  };
  const radii = {A: 395.5, B: 508.5, C: 621};
  const hidden = new Map(), jobs = new Set(), audio = new Set();
  let lastId = 0, enabled = false, lastCard = null, dropletJobs = 0, lastDroplet = null;
  let volume = 1;
  try { const saved = localStorage.getItem("dark-campaign.volume"); if (saved !== null) volume = Math.max(0, Math.min(1, Number(saved) || 0)); } catch (_) {}
  const slider = document.getElementById("master-volume");
  slider.value = Math.round(volume * 100);
  document.getElementById("volume-value").value = slider.value + "%";
  slider.addEventListener("input", () => {
    volume = Number(slider.value) / 100;
    document.getElementById("volume-value").value = slider.value + "%";
    for (const player of audio) player.volume = player.baseVolume * volume;
    try { localStorage.setItem("dark-campaign.volume", String(volume)); } catch (_) {}
  });
  const assets = DarkCampaignFX.loadAssets({base: "/visual-effects/assets/"}).catch(error => {
    console.error("视效素材加载失败", error);
    return null;
  });
  document.addEventListener("pointerdown", () => { enabled = true; }, {once: true});
  document.addEventListener("keydown", () => { enabled = true; }, {once: true});
  function uiButton(target) {
    const button = target.closest?.("button, a.secondary, [role=button]");
    return button && !button.disabled && !button.closest(".player-console, .board-canvas, .ship-menu, [inert]") ? button : null;
  }
  document.addEventListener("pointerover", event => {
    const button = uiButton(event.target);
    if (button && !button.contains(event.relatedTarget)) sound("hover");
  });
  document.addEventListener("click", event => { if (uiButton(event.target)) sound("click"); }, true);
  function sound(kind) {
    if (!enabled || !sounds[kind]) return;
    const player = new Audio("/static/audio/" + encodeURIComponent(sounds[kind]));
    player.baseVolume = kind === "move" ? .12 : .45;
    player.volume = player.baseVolume * volume;
    audio.add(player);
    player.onended = () => audio.delete(player);
    player.play().catch(() => audio.delete(player));
  }
  function point(column, ring) {
    const angle = ((column - .5) * 15 - 90) * Math.PI / 180;
    return {x: 813 + Math.cos(angle) * radii[ring], y: 767 + Math.sin(angle) * radii[ring]};
  }
  function refresh() {
    for (const icon of document.querySelectorAll(".world-icon.droplet")) icon.style.opacity = dropletJobs ? "0" : "";
    for (const token of document.querySelectorAll(".board-ship")) {
      const key = token.dataset.owner + ":" + token.dataset.number;
      token.querySelector(".ship-hull").style.opacity = hidden.has(key) ? "0" : "";
    }
  }
  async function play(event, effect, duration) {
    const art = await assets;
    const board = document.querySelector(".board-canvas svg");
    if (!art || !board) return;
    const rect = board.getBoundingClientRect();
    const canvas = document.createElement("canvas");
    canvas.className = "battle-effect";
    Object.assign(canvas.style, {left: rect.left + "px", top: rect.top + "px", width: rect.width + "px", height: rect.height + "px"});
    document.body.append(canvas);
    const key = event.owner + ":" + event.number;
    const isDroplet = effect === "droplet_move";
    const hideHull = effect !== "ship_move" && !isDroplet;
    if (isDroplet) dropletJobs++;
    if (hideHull) hidden.set(key, (hidden.get(key) || 0) + 1);
    refresh();
    const sizeFactor = isDroplet ? 60 / 140 : effect === "ship_move" ? 1.25 : 1;
    const player = new DarkCampaignFX.Player(canvas, art, {width: 1625 * sizeFactor, height: 1536 * sizeFactor, pixelRatio: 1});
    const job = {player, canvas};
    jobs.add(job);
    const pos = point(event.column, event.ring);
    const options = {
      color: event.fleet, number: event.number, x: pos.x, y: pos.y,
      rotation: ((event.column - .5) * 15 + (event.direction === 1 ? 90 : -90)) * Math.PI / 180,
      scale: .8, duration,
      hideShip: !hideHull,
    };
    if (effect === "ship_move" || isDroplet) {
      const delta = ((event.column - event.from_column + 36) % 24) - 12;
      options.path = Array.from({length: 25}, (_, i) => {
        const t = i / 24;
        const radius = radii[event.from_ring] + (radii[event.ring] - radii[event.from_ring]) * t;
        const angle = ((event.from_column + delta * t - .5) * 15 - 90) * Math.PI / 180;
        return {x: (813 + Math.cos(angle) * radius) * sizeFactor, y: (767 + Math.sin(angle) * radius) * sizeFactor};
      });
    }
    try {
      await player.play(effect, options).finished;
    } finally {
      player.dispose(); canvas.remove(); jobs.delete(job);
      if (isDroplet) dropletJobs = Math.max(0, dropletJobs - 1);
      if (hideHull) {
        const count = (hidden.get(key) || 1) - 1;
        if (count) hidden.set(key, count); else hidden.delete(key);
      }
      refresh();
    }
  }
  function flyEnergy(event) {
    const board = document.querySelector(".board-canvas svg");
    const bank = document.querySelector(".energy-bank");
    if (!board || !bank) return;
    const rect = board.getBoundingClientRect(), end = bank.getBoundingClientRect();
    const pos = point(event.column, event.ring);
    const icon = document.createElement("img");
    icon.src = "/static/assets/energy.png"; icon.className = "flying-energy";
    const x = rect.left + pos.x * rect.width / 1625;
    const y = rect.top + pos.y * rect.height / 1536;
    Object.assign(icon.style, {left: x + "px", top: y + "px"});
    document.body.append(icon);
    icon.animate([{transform: "translate(-50%,-50%)", opacity: 1},
      {transform: `translate(${end.left + end.width / 2 - x}px,${end.top + end.height / 2 - y}px) scale(.5)`, opacity: 0}],
      {duration: 850, easing: "ease-in-out"}).finished.finally(() => icon.remove());
  }
  function sync(game, viewer) {
    if (game.pending?.type === "event_card" && game.pending.id !== lastCard) {
      lastCard = game.pending.id;
      sound("card");
      sound("nebula");
    }
    const motion = game.world?.droplet_motion;
    if (motion && motion.id !== lastDroplet) {
      lastDroplet = motion.id;
      const age = Date.now() / 1000 - motion.started_at;
      if (age < .9) sound("droplet");
      animateDroplet(motion);
    }
    const fresh = (game.effects || []).filter(event => event.id > lastId);
    const destroyed = new Set(fresh.filter(e => e.kind === "destroy").map(e => e.owner + ":" + e.number));
    let chain = 0;
    for (const event of fresh) {
      lastId = Math.max(lastId, event.id);
      // Do not replay stale effects after a background tab resumes.
      if (Date.now() / 1000 - event.at > 8) continue;
      if (event.kind === "move") { sound("move"); play(event, "ship_move", 350); }
      if (event.kind === "gear") sound("gear");
      if (event.kind === "hit" && !destroyed.has(event.owner + ":" + event.number)) {
        const explosion = event.impact === "droplet";
        sound(explosion ? "destroy" : "hit");
        play(event, explosion ? "ship_collision_destroy" : "ship_hit", explosion ? 1000 : 650);
      }
      if (event.kind === "scan") { sound("scan"); play(event, "ship_detected", 1500); }
      if (event.kind === "destroy") {
        const delay = chain++ * 140;
        const id = setTimeout(() => { sound("destroy"); play(event, "ship_collision_destroy", 1000); }, delay);
        destroyTimers.add(id);
      }
      if (event.kind === "pickup") {
        if (event.items.energy) {
          sound("energy"); play(event, "ship_energy_pickup", 650);
          if (event.owner === viewer) flyEnergy(event);
        }
        if (event.items.missile || event.items.probe || event.items.repair) sound("items");
      }
    }
  }
  const destroyTimers = new Set();
  async function animateDroplet(motion) {
    const art = await assets;
    const duration = (motion.path.length - 1) * motion.step_seconds;
    if (!art || Date.now() / 1000 >= motion.started_at + duration) return;
    const canvas = document.createElement("canvas");
    canvas.className = "battle-effect droplet-flight";
    document.body.append(canvas);
    const player = new DarkCampaignFX.Player(canvas, art, {width: 1625 * 60 / 140, height: 1536 * 60 / 140, pixelRatio: 1});
    const job = {player, canvas}; jobs.add(job); dropletJobs++; refresh();
    const factor = 60 / 140;
    const path = motion.path.map(cell => ({...cell}));
    // Unwrap every sector in its actual travel direction, including 24 -> 1.
    for (let i = 1; i < path.length; i++) {
      const delta = ((path[i].column - path[i-1].column + 36) % 24) - 12;
      path[i].column = path[i-1].column + delta;
    }
    const timedPath = [];
    for (let i = 0; i < path.length - 1; i++) for (let n = 0; n < 12; n++) {
      const t = n / 12, a = path[i], b = path[i+1];
      const radius = radii[a.ring] + (radii[b.ring] - radii[a.ring]) * t;
      const angle = ((a.column + (b.column - a.column) * t - .5) * 15 - 90) * Math.PI / 180;
      timedPath.push({x: (813 + Math.cos(angle) * radius) * factor, y: (767 + Math.sin(angle) * radius) * factor});
    }
    const end = path.at(-1), endPos = point(end.column, end.ring);
    timedPath.push({x: endPos.x * factor, y: endPos.y * factor});
    function finish() {
      if (!jobs.delete(job)) return;
      player.dispose(); canvas.remove(); dropletJobs = Math.max(0, dropletJobs - 1); refresh();
    }
    function frame() {
      if (!jobs.has(job)) return;
      const board = document.querySelector(".board-canvas svg");
      if (!board) { finish(); return; }
      const rect = board.getBoundingClientRect();
      Object.assign(canvas.style, {left: rect.left + "px", top: rect.top + "px", width: rect.width + "px", height: rect.height + "px"});
      const progress = Math.max(0, Math.min(1, (Date.now() / 1000 - motion.started_at) / duration));
      player.preview("droplet_move", {timedPath, continuous: true}, progress);
      if (progress < 1) requestAnimationFrame(frame); else finish();
    }
    frame();
  }
  function reset() {
    lastId = 0; lastCard = null; lastDroplet = null; dropletJobs = 0;
    for (const id of destroyTimers) clearTimeout(id);
    destroyTimers.clear();
    for (const job of jobs) { job.player.dispose(); job.canvas.remove(); }
    jobs.clear(); hidden.clear();
    for (const player of audio) player.pause();
    audio.clear();
    for (const icon of document.querySelectorAll(".flying-energy")) icon.remove();
  }
  return {sync, reset, refresh};
})();
