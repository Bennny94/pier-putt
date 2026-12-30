/* Pier Putt: screens, touch, scoring and the main loop. */
(function (G) {
  "use strict";
  const PP = G.PP, { DT, MAX_STROKES } = PP, ALL = PP.HOLES, $ = (id) => document.getElementById(id);
  const KEY = "pier-putt", still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const span = (a, b) => ALL.map((_, i) => i).slice(a, b);
  const COURSES = { front: { name: "Front nine", note: "Morning to sunset", list: span(0, 9) } };
  if (ALL.length > 9) { COURSES.back = { name: "Back nine", note: "Daybreak to the kraken", list: span(9, 18) }; if (ALL.length > 18) COURSES.island = { name: "Island nine", note: "Jungle, river and volcano", list: span(18, 27) }; if (ALL.length > 27) COURSES.frost = { name: "Frost nine", note: "Snow, ice and northern lights", list: span(27, 36) }; if (ALL.length > 36) COURSES.cloud = { name: "Cloud nine", note: "Above the clouds and into space", list: span(36, 45) }; COURSES.all = { name: "All " + ALL.length, note: "The whole harbour", list: span(0) }; }
  // Today's three: the same three holes for everyone that day, with a twist on some days
  const TWISTS = [{ name: "", roll: 1, wx: 0 }, { name: "Fast greens", roll: 0.5, wx: 0 }, { name: "Breeze from the left", roll: 1, wx: 24 }, { name: "Breeze from the right", roll: 1, wx: -24 }, { name: "Rain and slow greens", roll: 1.35, wx: 0, sky: "rain" }, { name: "After dark", roll: 1, wx: 0, sky: "night" }];
  // Trophies: id, name, how to win it, and the hole whose picture it wears
  const TROPHIES = [["first", "Off the tee", "Finish a hole", 0], ["ace", "Hole in one", "Sink a tee shot", 17], ["ferry", "Ferry pilot", "The ferry in two", 1], ["cannon", "Direct hit", "Old cannon in two", 6], ["swing", "High flyer", "The big swing in two", 21], ["under", "Under par", "Finish a nine under par", 8], ["dry", "Dry socks", "A nine with no splash", 20], ["curling", "Clean sweep", "Curling in two", 31], ["bob", "Fast track", "Bobsleigh in one", 34], ["frost", "Thick skin", "Finish the frost nine", 27], ["wells", "Slingshot", "Planets in two", 42], ["warps", "Shortcut", "Portals in two", 39], ["cloud", "On cloud nine", "Finish the cloud nine", 44], ["rain", "All weather", "Finish a nine in rain", 13], ["night", "Night owl", "Finish a nine after dark", 26], ["daily", "Regular", "Today's three on 3 days", 9], ["tour", "Grand tour", "Finish all 45 holes", 24], ["stars", "Showing off", "Three stars on 9 holes", 25]];
  function win(ids) { prefs.tro = prefs.tro || {}; const got = ids.filter((k) => k && !prefs.tro[k]); for (const k of got) prefs.tro[k] = 1; if (got.length) S.tro = [...(S.tro || []), ...got]; }
  function medal(q, open = true) { const m = el("div", { class: "medal" + (open ? "" : " shut") }, el("i", {})); m.append(thumb(q[3])); return m; }
  // Weather that a solo player can pick for any course
  const SKIES = { fair: ["Fair", 0], breeze: ["Breeze", 2], rain: ["Rain", 4], night: ["After dark", 5] };
  function daily(d = new Date()) { const n = d.getFullYear() * 1e4 + (d.getMonth() + 1) * 100 + d.getDate(); let s = (n * 48271) % 2147483647; const r = (k) => (s = (s * 48271) % 2147483647) % k, L = [r(15), 15 + r(15), 30 + r(15)]; return { key: "d" + n, list: L, twist: TWISTS[r(6)] }; }
  const daySpec = (k) => /^d\d{8}$/.test(k) && daily(new Date(+k.slice(1, 5), +k.slice(5, 7) - 1, +k.slice(7, 9)));
  const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} } };
  const prefs = store.get(); prefs.bests = prefs.bests || {}; prefs.holes = prefs.holes || {}; prefs.tro = prefs.tro || {}; // best rounds by course, best strokes by hole
  const starsOf = (h, n = prefs.holes[h.id]) => (!n ? 0 : n === 1 || n < h.par ? 3 : n === h.par ? 2 : 1), stars = () => ALL.reduce((a, h) => a + starsOf(h), 0), skin = () => { const b = PP.BALLS.find((q) => q.id === prefs.ball); return b && b.need <= stars() ? b : PP.BALLS[0]; };
  // S.hole counts within the course being played. In "pass" mode S holds whoever's turn it is, and S.players everyone.
  const S = { phase: "home", mode: "solo", course: "front", code: "", pid: "", name: prefs.name || "", color: 0, round: 1, hole: 0, strokes: 0, scores: [], players: null, turn: 0 };
  let ball = null, net = null, aim = null, drag = null, sheet = "", sheetArg = null, splashT = 0, holedT = 0, dropT = 0, turnT = 0, simT = 0, lastSent = 0, sentX = 0, sentY = 0, hintT = 0, picked = "front";
  let scene; // the 3D view, or the flat drawing on a phone that can't do 3D
  try { if (!G.THREE || /[?&]flat/.test(location.search)) throw 0; scene = new PP.View($("course")); } catch (e) { if (e) console.warn("3D is off:", e.message || e); const c = $("course"), n = c.cloneNode(); c.replaceWith(n); scene = new PP.Scene(n); }
  const list = () => (/^\d+$/.test(S.course) ? [+S.course] : (daySpec(S.course) || COURSES[S.course] || COURSES.front).list), count = () => list().length, H = (i) => ALL[list()[i === undefined ? S.hole : i]] || ALL[0], parOf = (n) => list().slice(0, n).reduce((a, i) => a + ALL[i].par, 0);

  // ---------- small helpers ----------
  function el(tag, props, ...kids) {
    const n = document.createElement(tag);
    for (const k in props || {}) k === "class" ? (n.className = props[k]) : k.startsWith("on") ? n.addEventListener(k.slice(2), props[k]) : k in n ? (n[k] = props[k]) : n.setAttribute(k, props[k]);
    for (const c of kids.flat()) if (c != null && c !== false) n.append(c);
    return n;
  }
  const dot = (c, lg) => { const d = el("i", { class: "dot" + (lg ? " lg" : "") }); d.style.background = PP.COLORS[c]; return d; };
  const sum = (a) => a.reduce((x, y) => x + (y || 0), 0);
  const plural = (n) => n + (n === 1 ? " stroke" : " strokes");
  function hint(text, secs) { $("hint").textContent = text; $("hint").hidden = !text; hintT = secs || 0; }
  function banner(text, sub, color) { const b = $("banner"); b.replaceChildren(el("b", {}, color === undefined ? null : dot(color, 1), text), sub ? el("span", {}, sub) : null); b.hidden = false; b.style.animation = "none"; void b.offsetWidth; b.style.animation = ""; }
  const flat = (b) => (b && b.st ? b.st.flatMap((s) => [Math.round(s[0] * 10) / 10, Math.round(s[1] * 10) / 10]) : undefined); // the page's storage may not take lists inside lists
  function save() {
    prefs.name = S.name; stash();
    prefs.game = S.phase === "home" ? null : { v: 3, at: Date.now(), mode: S.mode, course: S.course, code: S.code, pid: S.pid, color: S.color, round: S.round, hole: S.hole, strokes: S.strokes, scores: S.scores, phase: S.phase, x: ball && ball.sx, y: ball && ball.sy, bl: ball && ball.blown, st: flat(ball), turn: S.turn, players: S.players && S.players.map((p) => ({ name: p.name, color: p.color, scores: p.scores, strokes: p.strokes, x: p.ball && p.ball.sx, y: p.ball && p.ball.sy, bl: p.ball && p.ball.blown, st: flat(p.ball) })) };
    store.set(prefs); cloudSave();
  }
  // On a Claude page nothing can be kept in the browser, so someone who is signed in gets their stars kept with the page
  const cloud = { doc: null, busy: false, last: "" };
  function merge(o) { if (!o || typeof o !== "object") return; for (const k of ["holes", "bests", "tro"]) for (const [i, v] of Object.entries(o[k] || {})) if (typeof v === "number" && !(prefs[k][i] <= v)) prefs[k][i] = v; for (const k of ["name", "ball", "mute", "noMusic", "seen", "names", "sky", "day", "days"]) if (prefs[k] === undefined || prefs[k] === "") prefs[k] = o[k]; S.name = S.name || prefs.name || ""; }
  async function cloudOpen() {
    if (!PP.config.room || !G.claude || !G.claude.use) return; const [db, user] = await Promise.all([G.claude.use("db"), G.claude.use("user")]); if (!db || !user) return; const id = await user.id(); if (!id) return;
    const doc = db.doc(`data/users/${id}/save`), s = await doc.get(); if (s.metadata && s.metadata.fromCache && !s.exists) return; if (s.exists) { cloud.last = JSON.stringify(s.data().v || {}); const v = JSON.parse(cloud.last); merge(v); if (v.game && !prefs.game && S.phase === "home" && !sheet) { prefs.game = v.game; await Promise.race([PP.room(), new Promise((r) => setTimeout(r, 2500))]); if (S.phase === "home" && !sheet) boot(); } }
    cloud.doc = doc; snd.set(!prefs.mute, !prefs.noMusic); pill(); if (["solo", "balls"].includes(sheet)) show(sheet, sheetArg); cloudSave();
  }
  function cloudSave() { if (!cloud.doc || cloud.busy) return; cloud.busy = true; setTimeout(async () => { const j = JSON.stringify(prefs); if (j !== cloud.last) try { await cloud.doc.set({ v: JSON.parse(j) }); cloud.last = j; } catch (e) { if (e && e.code !== "unavailable") cloud.doc = null; } cloud.busy = false; if (cloud.doc && JSON.stringify(prefs) !== cloud.last) cloudSave(); }, 2500); }
  const snd = PP.sound; snd.set(!prefs.mute, !prefs.noMusic);
  const unlock = () => snd.unlock();

  // ---------- layout ----------
  function layout() {
    const w = innerWidth, h = document.documentElement.clientHeight || innerHeight;
    scene.pad.top = $("hud").hidden ? 74 : $("hud").offsetHeight + 6; scene.pad.bottom = 40;
    scene.resize(w, h, devicePixelRatio);
  }
  addEventListener("resize", layout);
  addEventListener("orientationchange", () => setTimeout(layout, 250));

  // ---------- flow ----------
  function beginRound(r) { S.round = r; S.scores = []; if (S.players) S.players.forEach((p) => { p.scores = []; p.strokes = 0; }); S.turn = 0; startHole(0); }
  function startHole(i, saved) {
    closeSheet(); $("home").hidden = true; $("hud").hidden = false;
    rec = []; if (replay) { replay = null; hint(""); } S.phase = "play"; S.hole = i; S.strokes = saved ? saved.strokes : 0; S.sunk = false; S.won = null; S.tro = null; if (!i && !saved) prefs.wet = 0;
    const h = H(), day = daySpec(S.course), sk = S.mode !== "multi" && SKIES[prefs.sky], tw = day ? day.twist : TWISTS[sk ? (sk[1] === 2 && S.hole % 2 ? 3 : sk[1]) : 0]; PP.mod.roll = tw.roll; PP.mod.wx = tw.wx; PP.mod.sky = tw.sky || ""; aim = drag = null; splashT = holedT = dropT = turnT = 0; simT = clock();
    const place = (b, q) => { if (q && typeof q.x === "number" && PP.deckAt(h, q.x, q.y)) { b.x = b.sx = q.x; b.y = b.sy = q.y; b.z = PP.heightAt(h, b.x, b.y, simT); b.blown = q.bl | 0; if (b.st && Array.isArray(q.st) && q.st.length === b.st.length * 2 && b.st.every((s, i) => PP.deckAt(h, +q.st[i * 2], +q.st[i * 2 + 1]))) b.st = b.st.map((s, i) => [+q.st[i * 2], +q.st[i * 2 + 1], 0, 0]); } return b; };
    if (S.players) { S.players.forEach((p) => { p.ball = place(PP.newBall(h), saved && p); if (!saved) p.strokes = 0; if (p.scores.length > i) p.ball.state = "sunk"; }); if (!saved) S.turn = i % S.players.length; take(S.turn); }
    else ball = place(PP.newBall(h), saved);
    if (scene.hole !== h || scene.sky0 !== PP.mod.sky) scene.setHole(h); snd.mood(PP.skyOf(h)); if (!saved) { scene.intro(2.8); banner(h.name, (day && tw.name) || (tw.wx && tw.name) || `Hole ${i + 1}, par ${h.par}`); }
    hint(!prefs.seen && !S.strokes ? "Drag back, then let go to putt" : h.tip, !prefs.seen && !S.strokes ? 0 : 6);
    chips(); hud(); layout(); card(); save();
  }
  const coach = () => { $("coach").hidden = !(S.phase === "play" && !prefs.seen && !S.strokes && !drag && !sheet); };
  function hud() {
    coach();
    const h = H();
    $("holeName").textContent = S.players ? S.players[S.turn].name : h.name; $("holePar").textContent = S.players ? `${h.name}, par ${h.par}` : `Hole ${S.hole + 1} of ${count()}, par ${h.par}`;
    $("strokes").textContent = S.strokes; $("strokeWord").textContent = S.strokes === 1 ? "stroke" : "strokes";
  }
  function holeDone(sunk) {
    if (S.phase !== "play") return;
    S.strokes = Math.min(S.strokes, MAX_STROKES); S.scores[S.hole] = S.strokes; S.sunk = sunk; const h = H();
    aim = drag = null; hint("");
    if (sunk) { snd.play("cup"); snd.play("win", S.strokes - h.par); scene.burst("party", ball.x, ball.y, PP.COLORS[S.color], ball.z); dropT = 1.1; if (S.mode !== "pass") { const had = stars(); if (!(prefs.holes[h.id] <= S.strokes)) prefs.holes[h.id] = S.strokes; const now = stars(); S.won = PP.BALLS.find((q) => q.need > had && q.need <= now) || null; const n = S.strokes; win(["first", n === 1 && "ace", n <= 2 && ["ferry", "cannon", "swing", "curling", "wells", "warps"].find((k) => k === h.id), n === 1 && h.id === "bob" && "bob", ALL.every((q) => prefs.holes[q.id]) && "tour", ALL.filter((q) => starsOf(q) === 3).length > 8 && "stars"]); } if (S.strokes === 1 && scene.fireworks) scene.fireworks(); }
    if (S.players) { stash(); banner(verdict(), `${S.players[S.turn].name}, ${plural(S.strokes)}`, S.color); if (!sunk) ball.state = "sunk"; if (S.players.some((p) => p.scores.length <= S.hole)) { turnT = 1.7; hud(); chips(); save(); return; } }
    S.phase = "holed"; hud(); card(); save(); chips(); holedT = sunk ? 1.5 : 0.4;
  }
  function nextHole() {
    if (S.hole + 1 < count()) return startHole(S.hole + 1);
    S.phase = "results"; closeSheet();
    if (S.mode !== "pass" && count() >= 9) win([sum(S.scores) < parOf(count()) && "under", !prefs.wet && "dry", PP.mod.sky, ["frost", "cloud"].find((k) => k === S.course)]);
    if (S.mode === "solo" && daySpec(S.course) && prefs.day !== S.course) { prefs.day = S.course; prefs.days = (prefs.days || 0) + 1; if (prefs.days > 2) win(["daily"]); }
    if (S.mode === "solo" && count() > 1) { const t = sum(S.scores); if (daySpec(S.course)) for (const k of Object.keys(prefs.bests)) if (/^d/.test(k) && k !== S.course) delete prefs.bests[k]; if (!prefs.bests[S.course] || t < prefs.bests[S.course]) prefs.bests[S.course] = t; }
    card(); save(); show("results");
  }
  function goHome() {
    if (net) { net.leave(); net = null; }
    S.phase = "home"; S.code = ""; S.mode = "solo"; S.players = null; ball = null; aim = drag = null;
    if (location.hash) try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { location.hash = ""; }
    closeSheet(); $("hud").hidden = true; $("net").hidden = true; $("banner").hidden = true; $("coach").hidden = true; hint(""); $("home").hidden = false; save(); attract(); layout(); pill();
  }

  // ---------- passing one phone around ----------
  function stash() { const p = S.players && S.players[S.turn]; if (p) { p.strokes = S.strokes; p.scores = S.scores; } }
  function take(i) { S.turn = i; const p = S.players[i]; S.strokes = p.strokes; S.scores = p.scores; S.color = p.color; ball = p.ball; }
  function nextTurn() {
    stash(); const n = S.players.length; for (let k = 1; k <= n; k++) { const i = (S.turn + k) % n; if (S.players[i].scores.length <= S.hole) { const same = i === S.turn; take(i); hud(); chips(); save(); if (!same) banner(S.players[i].name, "Your turn", S.color); return; } }
  }

  // ---------- shared games ----------
  const link = () => PP.config.page || location.origin + location.pathname + "#" + S.code;
  let canRoom = false; const canJoin = () => PP.config.multiplayer || canRoom; // a Claude page finds out a moment after it opens
  PP.room().then((r) => { canRoom = !!r; if (sheet === "friends") show("friends"); });
  const meta = (r, st) => ({ r, st, c: S.course, v: ((net && net.meta && net.meta.v) || 0) + 1 });
  function connect(code, creating, saved) {
    if (net) net.leave();
    S.mode = "multi"; S.players = null; S.code = code; S.pid = (saved && saved.pid) || [...crypto.getRandomValues(new Uint8Array(5))].map((v) => v.toString(16).padStart(2, "0")).join("");
    S.color = saved ? saved.color : creating ? 0 : -1;
    if (!saved) { S.phase = creating ? "lobby" : "joining"; S.round = 1; S.scores = []; S.strokes = 0; S.hole = 0; if (creating) S.course = picked; }
    try { history.replaceState(null, "", "#" + code); } catch (e) { location.hash = code; }
    net = new (PP.config.multiplayer ? PP.Net : PP.RoomNet)(code, S.pid, creating && { r: 1, st: 0, c: S.course, v: 1 }, {
      players: () => { pickColor(); refresh(); }, cheer: (p, e) => { if (CHEERS[e - 1]) { toast(p.color, `${p.name}: ${CHEERS[e - 1]}`); snd.play("cheer"); } }, meta: applyMeta,
      status: (on) => { $("net").hidden = on || S.phase === "joining" || S.phase === "lobby"; refresh(); },
      missing: () => { if (S.phase === "joining") fail(`No game found with the code ${code}. Check it with whoever started the game.`); },
      unreachable: () => { if (S.phase === "joining" || S.phase === "lobby") fail("Couldn't connect. Check your signal or try another network, then try again."); },
    });
    if (creating) card();
    net.start(); save();
  }
  function fail(msg) { const n = net; net = null; if (n) n.leave(); const code = S.code; goHome(); show("online", { err: msg, code }); }
  function pickColor() {
    if (!net || S.color < 0) return;
    if ([...net.players.values()].some((p) => p.color === S.color && p.id < S.pid)) { S.color = freeColor(); card(); save(); }
  }
  function freeColor() { const used = new Set(net ? [...net.players.values()].map((p) => p.color) : []); for (let i = 0; i < 8; i++) if (!used.has(i)) return i; return 0; }
  function applyMeta(m) {
    const course = COURSES[m.c] ? m.c : "front";
    if (S.phase === "joining") {
      S.phase = "lobby"; S.round = m.r; S.course = course;
      const n = net; setTimeout(() => { if (net !== n) return; if (S.color < 0) S.color = freeColor(); S.course = COURSES[n.meta.c] ? n.meta.c : "front"; if (n.meta.st) beginRound(n.meta.r); else { card(); show("lobby"); } }, 500); // let the other cards arrive first
      return;
    }
    if (S.phase === "lobby") { S.course = course; refresh(); }
    if (m.st && (S.phase === "lobby" || m.r > S.round)) { S.course = course; beginRound(m.r); }
  }
  function card() {
    if (!net || S.color < 0) return;
    const c = { n: S.name, c: S.color, r: S.phase === "lobby" ? 0 : S.round, h: S.hole, s: S.scores, k: S.strokes, d: S.scores.length >= count() ? 1 : 0 };
    if (ball && S.phase !== "lobby") { c.x = Math.round(ball.x); c.y = Math.round(ball.y); }
    net.setCard(c);
  }
  const people = () => {
    if (S.players) { stash(); return S.players.map((p, i) => ({ me: i === S.turn && S.phase === "play", name: p.name, color: p.color, s: p.scores, k: p.scores.length <= S.hole ? p.strokes : 0, h: S.hole, here: true, done: p.scores.length >= count(), r: S.round })); }
    const me = { me: true, name: S.name || "You", color: Math.max(0, S.color), s: S.scores, k: S.phase === "play" ? S.strokes : 0, h: S.hole, here: true, done: S.scores.length >= count(), r: S.round };
    const rest = net ? [...net.players.values()].map((p) => ({ name: p.name, color: p.color, s: p.r === S.round ? p.s : [], k: p.r === S.round && p.s.length <= p.h ? p.k : 0, h: p.h, here: net.here(p), done: !!p.done && p.r === S.round, r: p.r })) : [];
    return [me, ...rest];
  };
  const together = () => S.mode === "multi" || S.mode === "pass";
  function chips() {
    const box = $("chips"); box.replaceChildren(); if (!together()) return;
    for (const p of people()) box.append(el("div", { class: "chip" + (p.here ? "" : " away") + (p.me && S.players ? " on" : "") }, dot(p.color), el("span", {}, p.name), el("b", {}, String(sum(p.s) + p.k))));
  }
  const CHEERS = ["Nice one!", "So close!", "Lucky!", "Hurry up!"];
  function toast(color, text) { const d = el("div", { class: "toast", role: "status" }, dot(color), el("span", {}, text)); $("toasts").append(d); while ($("toasts").children.length > 3) $("toasts").firstChild.remove(); setTimeout(() => d.remove(), 3200); }
  let cheerAt = 0;
  function cheers() { return S.mode !== "multi" || !net || !net.players.size ? null : el("div", { class: "cheers", role: "group", "aria-label": "Say something to the others" }, CHEERS.map((t, i) => btn(t, () => { const n = Date.now(); if (n - cheerAt < 900 || !net) return; cheerAt = n; net.cheer(i + 1); toast(S.color, `You: ${t}`); }, "cheer"))); }
  function refresh() { if (S.phase !== "home") chips(); if (["lobby", "holed", "results", "invite", "menu"].includes(sheet)) show(sheet, sheetArg); }

  // ---------- sheets ----------
  // ---------- the last putt once more ----------
  let rec = [], replay = null;
  function watch() {
    const a = rec[0], h = H(); if (!a) return; const dx = h.cup[0] - a.x, dy = h.cup[1] - a.y, end = rec[rec.length - 1];
    if (scene.sweep) scene.sweep(); closeSheet(); replay = { t: Math.max(a.t - 0.5, end.t - 14), end: end.t, k: 0, at: 0, yaw: Math.max(-0.9, Math.min(0.9, Math.atan2(-dx, -dy))), len: end.t - a.t + 0.5, past: 0 }; hint("Tap to skip");
  }
  function endWatch() { replay = null; hint(""); if (S.phase === "holed") show("holed"); }
  function drawWatch(dt, h) {
    const r = replay, left = r.end - r.t; r.t += dt * (left < 0 ? 1 : left < 0.55 ? 0.35 : rec[r.k].state === "loaded" && rec[Math.min(r.k + 40, rec.length - 1)].state === "loaded" ? 3.5 : 0.9);
    while (r.k < rec.length - 1 && rec[r.k + 1].t <= r.t) { r.k++; const q = rec[r.k]; if (q.hit > 35) { snd.play(q.bump, q.hit); if (q.kicked) scene.kicked(q.kicked, q.t); } if (q.event) { snd.play(q.event); if (scene.event) scene.event(q.event, q); } }
    if (!r.hit && r.t >= rec[0].t) { r.hit = 1; snd.play("putt", rec[0].pow); }
    const a = rec[r.k], b = rec[Math.min(r.k + 1, rec.length - 1)], q = { ...a }, u = b.t > a.t ? Math.max(0, Math.min(1, (r.t - a.t) / (b.t - a.t))) : 0; if (Math.hypot(b.x - a.x, b.y - a.y) < 30) { q.x += (b.x - a.x) * u; q.y += (b.y - a.y) * u; q.z += (b.z - a.z) * u; }
    snd.roll(q.state === "roll" && !q.air ? Math.hypot(q.vx, q.vy) * 0.8 : 0, PP.LOOKS[h.id] && PP.LOOKS[h.id].surface);
    if (r.t >= r.end) { q.state = "sunk"; q.x = h.cup[0]; q.y = h.cup[1]; q.z = PP.lift(h, q.x, q.y); if (!r.past) { snd.play("cup"); scene.burst("party", q.x, q.y, PP.COLORS[S.color], q.z); } r.past += dt; }
    scene.draw({ t: r.t, dt, ft: dt, me: { ball: q, color: S.mode === "solo" ? "#ffffff" : PP.COLORS[Math.max(0, S.color)], style: S.mode === "solo" ? skin().id : undefined, show: !["sunk", "splash", "pipe"].includes(q.state) && (q.state !== "loaded" || !!h.swing) }, drop: r.past ? Math.max(0, 1.1 - r.past) : 0, others: [], chase: still ? null : { yaw: r.yaw, u: Math.min(1, (r.t - r.end + r.len) / r.len) }, still });
    if (r.past > 1.5) endWatch();
  }
  function closeSheet() { sheet = ""; $("sheetWrap").hidden = true; $("sheet").replaceChildren(); }
  function show(kind, arg) {
    if (replay) { replay = null; hint(""); }
    const box = $("sheet"), fresh = sheet !== kind; sheet = kind; sheetArg = arg; $("sheetWrap").hidden = false;
    box.style.animation = fresh ? "" : "none";
    const keep = box.scrollTop; box.replaceChildren(...SHEETS[kind](arg || {}).filter(Boolean)); box.scrollTop = fresh ? 0 : keep;
    if (kind === "lobby" || kind === "invite") drawQR();
  }
  const title = (t) => el("h2", { id: "sheetTitle" }, t), para = (t, c) => el("p", { class: c || "" }, t);
  const btn = (t, fn, c, id) => { const b = el("button", { class: c || "big", onclick: () => { unlock(); snd.play("tap"); fn(); } }, t); if (id) b.id = id; return b; };
  function today() { const d = daily(), best = prefs.bests[d.key], b = btn("", () => { S.mode = "solo"; S.course = d.key; S.color = 0; beginRound(1); }, "today", "todayBtn"), par = d.list.reduce((a, i) => a + ALL[i].par, 0); b.append(el("span", { class: "minis" }, d.list.map((i) => thumb(i, "span"))), el("span", { class: "tt" }, el("b", {}, "Today's three"), el("span", {}, best ? `Best ${best}, par ${par}` : d.twist.name || `Par ${par}`))); return b; }
  function thumb(i, tag = "div") { const p = el(tag, { class: "pic" }); p.style.backgroundPosition = `${(i % 9) * 12.5}% ${(((i / 9) | 0) * 25)}%`; return p; }
  const starRow = (n) => { const d = el("div", { class: "stars", role: "img", "aria-label": `${n} of 3 stars` }); for (let i = 0; i < 3; i++) { const s = el("i", { class: i < n ? "on" : "" }, "★"); s.style.setProperty("--n", i); d.append(s); } return d; };
  const small = (n) => { const d = el("i", { class: "st", role: "img", "aria-label": `${n} of 3 stars` }, "★".repeat(n)); d.append(el("u", {}, "★".repeat(3 - n))); return d; };
  function pill() { $("ballPic").replaceChildren(PP.ballIcon(skin(), 68)); $("starCount").textContent = `${stars()} of ${ALL.length * 3} stars`; }
  function weather(back = () => show("solo")) { const cur = SKIES[prefs.sky] ? prefs.sky : "fair"; return el("div", { class: "seg wx", role: "radiogroup", "aria-label": "Weather" }, Object.entries(SKIES).map(([k, v]) => { const b = btn(v[0], () => { prefs.sky = k; save(); back(); }, k === cur ? "on" : "off", "wx-" + k); b.setAttribute("role", "radio"); b.setAttribute("aria-checked", k === cur); return b; })); }
  function prizes() { return S.tro && S.tro.length ? el("div", { class: "prizes" }, S.tro.map((k) => { const q = TROPHIES.find((t) => t[0] === k); return el("div", { class: "won" }, medal(q), el("span", {}, `Trophy: ${q[1]}`)); })) : null; }
  // Which holes to play
  function courses(cur, pick) { return Object.keys(COURSES).length < 2 ? null : el("div", { class: "seg", role: "radiogroup", "aria-label": "Course" }, Object.entries(COURSES).map(([k, c]) => { const b = btn("", () => pick(k), k === cur ? "on" : "off"); b.setAttribute("role", "radio"); b.setAttribute("aria-checked", k === cur); b.append(el("b", {}, c.name), el("span", {}, prefs.bests[k] ? `Best ${prefs.bests[k]}` : `Par ${c.list.reduce((a, i) => a + ALL[i].par, 0)}`)); b.id = "course-" + k; return b; })); }

  function invite() {
    const share = navigator.share ? btn("Send link", () => navigator.share({ title: "Pier Putt", text: `Join my mini golf game. The code is ${S.code}`, url: link() }).catch(() => {}), "big alt")
      : btn("Copy link", () => navigator.clipboard.writeText(link()).then(() => hint("Link copied", 2), () => hint("Couldn't copy the link", 2)), "big alt");
    return [el("canvas", { id: "qr", role: "img", "aria-label": "QR code that opens this game" }), el("div", { class: "code", id: "codeOut" }, S.code), share];
  }
  function drawQR() {
    const q = G.qrcode(0, "M"); q.addData(link()); q.make();
    const n = q.getModuleCount(), z = 8, cv = $("qr"), c = cv.getContext("2d"); cv.width = cv.height = (n + 8) * z;
    c.fillStyle = "#fff"; c.fillRect(0, 0, cv.width, cv.height); c.fillStyle = "#0b2b3a";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) c.fillRect((x + 4) * z, (y + 4) * z, z, z);
  }
  function table() {
    const ps = people().sort((a, b) => (b.done - a.done) || (b.s.length - a.s.length) || (sum(a.s) - sum(b.s))), n = count(), from = Math.min(Math.floor(S.hole / 9) * 9, Math.max(0, n - 9)), cols = list().slice(from, from + 9).map((_, i) => i + from);
    return el("div", { class: "scroll" }, el("table", { class: cols.length > 4 ? "tight" : "" }, el("thead", {}, el("tr", {}, el("th", {}, "Player"), cols.map((i) => el("th", {}, String(i + 1))), el("th", {}, "Total"))),
      el("tbody", {}, ps.map((p) => el("tr", { class: (p.me ? "me" : "") + (p.here ? "" : " away") }, el("td", {}, el("div", { class: "who" }, dot(p.color, 1), el("span", {}, p.name))), cols.map((i) => el("td", {}, p.s[i] ? String(p.s[i]) : p.h === i && p.k ? "…" : "")), el("td", {}, p.s.length ? String(sum(p.s)) : ""))))));
  }
  function waiting() {
    const w = people().filter((p) => !p.me && p.here && p.r === S.round && !p.done && p.s.length <= S.hole).map((p) => p.name);
    return w.length ? (w.length === 1 ? `${w[0]} is still playing` : `${w.slice(0, -1).join(", ")} and ${w[w.length - 1]} are still playing`) : "";
  }
  function verdict() {
    const d = S.strokes - H().par;
    if (!S.sunk) return "Picked up";
    if (S.strokes === 1) return "Hole in one!";
    return { "-3": "Albatross!", "-2": "Eagle!", "-1": "Birdie!", 0: "Par", 1: "Bogey", 2: "Double bogey" }[d] || `${d} over par`;
  }
  const toPar = (n) => (n === 0 ? "level with par" : n < 0 ? `${-n} under par` : `${n} over par`), cap = (s) => s[0].toUpperCase() + s.slice(1);

  const SHEETS = {
    solo() {
      const grid = el("div", { class: "grid" }, ALL.map((h, i) => { const b = btn("", () => { S.mode = "solo"; S.course = String(i); S.color = 0; beginRound(1); }, "hole"), best = prefs.holes[h.id]; const pic = thumb(i); pic.append(el("b", {}, String(i + 1))); b.append(pic, el("span", {}, h.name), best ? small(starsOf(h)) : el("i", {}, `Par ${h.par}`)); return i % 9 ? [b] : [el("h3", {}, ["Front", "Back", "Island", "Frost", "Cloud"][i / 9] + " nine"), b]; }).flat());
      return [title("Play solo"), courses(picked, (k) => { picked = k; show("solo"); }), weather(), btn("Tee off", () => { S.mode = "solo"; S.course = picked; S.color = 0; beginRound(1); }, "big", "startBtn"), today(), para("Or play a single hole"), grid, btn("Back", goHome, "link")];
    },
    balls() {
      const n = stars(), next = PP.BALLS.find((b) => b.need > n), grid = el("div", { class: "grid" }, PP.BALLS.map((b) => { const open = b.need <= n, q = btn("", () => { prefs.ball = b.id; save(); pill(); show("balls"); }, "hole ballc" + (skin() === b ? " on" : "")); q.disabled = !open; q.append(PP.ballIcon(b, 104), el("span", {}, b.name), el("i", {}, open ? (skin() === b ? "In play" : "Choose") : `${b.need} stars`)); return q; }));
      return [title("Your ball"), para(next ? `You have ${n} stars. ${next.need - n} more for the ${next.name.toLowerCase()} ball.` : "You have every ball there is"), grid, para("Three stars for beating par, two for par, one for getting it in"), btn(`Trophies, ${Object.keys(prefs.tro).length} of ${TROPHIES.length}`, () => show("trophies"), "big alt", "troBtn"), btn("Done", closeSheet)];
    },
    trophies() {
      return [title("Trophies"), el("div", { class: "grid" }, TROPHIES.map((q) => el("div", { class: "tro" + (prefs.tro[q[0]] ? "" : " shut") }, medal(q, !!prefs.tro[q[0]]), el("b", {}, q[1]), el("span", {}, q[2])))), btn("Done", closeSheet), btn("Balls", () => show("balls"), "link")];
    },
    friends() {
      return [title("Play with friends"), btn("Pass this phone around", () => show("pass"), "big", "passBtn"), canJoin() ? btn("Everyone on their own phone", () => show("online"), "big alt", "onlineBtn") : para(PP.config.room ? "To join from separate phones, everyone opens this page signed in to Claude, after its owner adds them in Share." : "Joining from another phone isn't available on this page."), btn("Back", goHome, "link")];
    },
    pass(a) {
      const names = a.names || prefs.names || ["Player 1", "Player 2"], read = () => [...document.querySelectorAll(".pname")].map((i) => i.value);
      const rows = names.map((n, i) => { const inp = el("input", { class: "pname", maxLength: 12, value: n, autocomplete: "off", "aria-label": `Name of player ${i + 1}` }); inp.addEventListener("focus", () => inp.select()); return el("div", { class: "prow" }, dot(i, 1), inp, names.length > 2 ? btn("×", () => { const v = read(); v.splice(i, 1); show("pass", { names: v }); }, "rm") : null); });
      return [title("Pass the phone"), para("Take a putt, then hand it on"), ...rows, names.length < 6 ? btn("Add a player", () => show("pass", { names: [...read(), `Player ${names.length + 1}`] }), "big alt", "addBtn") : null, courses(picked, (k) => { picked = k; show("pass", { names: read() }); }), weather(() => show("pass", { names: read() })),
        btn("Tee off", () => { const v = read().map((n, i) => PP.cleanName(n) || `Player ${i + 1}`); prefs.names = v; S.mode = "pass"; S.course = picked; S.players = v.map((name, i) => ({ name, color: i, scores: [], strokes: 0 })); beginRound(1); }, "big", "passGo"), btn("Back", () => show("friends"), "link")];
    },
    online(a) {
      const name = el("input", { id: "nameIn", maxLength: 12, value: S.name, autocomplete: "off", placeholder: "Nickname", enterKeyHint: "done" });
      const code = el("input", { id: "codeIn", maxLength: 4, value: a.code || "", autocomplete: "off", autocapitalize: "characters", spellcheck: false, placeholder: "CODE", enterKeyHint: "go" });
      const err = para(a.err || "", "err"); err.hidden = !a.err; err.setAttribute("role", "alert");
      const bad = (t, f) => { err.textContent = t; err.hidden = false; f.focus(); };
      const named = () => { S.name = PP.cleanName(name.value); if (!S.name) { bad("Add a nickname first.", name); return false; } return true; };
      const join = () => { const c = code.value.toUpperCase().replace(/[^A-Z]/g, ""); if (!named()) return; if (!PP.CODE_OK.test(c)) return bad("The code is four letters.", code); connect(c, false); show("joining"); };
      code.addEventListener("keydown", (e) => e.key === "Enter" && join());
      const invited = a.code && !a.err, host = btn("Start a new game", () => { if (named()) { connect(PP.newCode(), true); show("lobby"); } }, a.code ? "big alt" : "big", "hostBtn"), joinB = btn("Join", join, a.code ? "big" : "big alt", "joinBtn");
      return [title(invited ? `Join game ${a.code}` : "On your own phones"), err, el("label", {}, "Your nickname", name),
        invited ? null : host, el("label", {}, invited ? "Game code" : "Or type a friend's code", el("div", { class: "row" }, code, joinB)),
        para(PP.config.multiplayer ? "Nicknames and shots travel through a public relay, so don't use anything private." : "Everyone needs this page open and to be signed in to Claude."), btn("Back", goHome, "link")];
    },
    joining: () => [title("Joining " + S.code), para("Looking for the game…"), btn("Cancel", goHome, "link")],
    lobby() {
      const ps = people().filter((p) => p.here), go = btn("Tee off", () => { net.setMeta(meta(net.meta.r, 1)); beginRound(net.meta.r); }, "big", "goBtn"); go.disabled = !net.online;
      return [title("Get everyone in"), para(!net.online ? "Connecting…" : PP.config.page ? "Friends open this page, choose Play with friends, and type the code" : "Friends scan this with their camera, or type the code"), ...invite(), courses(S.course, (k) => { S.course = picked = k; net.setMeta(meta(net.meta.r, 0)); show("lobby"); }),
        el("ul", { class: "people" }, ps.map((p) => el("li", {}, dot(p.color, 1), p.name))), go, btn("Leave game", goHome, "link")];
    },
    invite: () => [title("Add a friend"), para("They can join now and start from the first hole"), ...invite(), btn("Back to the game", closeSheet)],
    menu() {
      return [title("Paused"), together() ? table() : null, btn("Keep playing", () => (S.phase === "holed" && holedT <= 0 ? show("holed") : closeSheet())), S.mode === "multi" ? btn("Add a friend", () => show("invite"), "big alt") : null, S.mode === "solo" && S.phase === "play" && S.strokes ? btn("Restart this hole", () => startHole(S.hole), "big alt", "againHole") : null,
        el("div", { class: "row" }, btn(prefs.mute ? "Sound is off" : "Sound is on", () => { prefs.mute = !prefs.mute; snd.set(!prefs.mute, !prefs.noMusic); save(); show("menu"); }, "big alt"), btn(prefs.noMusic ? "Music is off" : "Music is on", () => { prefs.noMusic = !prefs.noMusic; snd.set(!prefs.mute, !prefs.noMusic); save(); show("menu"); }, "big alt")),
        btn(S.mode === "multi" ? "Leave game" : "Quit to start", goHome, "link")];
    },
    holed() {
      const last = S.hole + 1 >= count(), h = H(), w = S.mode === "multi" && waiting(), t = sum(S.scores) - parOf(S.scores.length), one = count() === 1;
      return [title(S.players ? h.name : verdict()), S.players || !S.sunk ? null : starRow(starsOf(h, S.strokes)), S.players ? null : para(S.sunk ? `${plural(S.strokes)} on ${h.name}, par ${h.par}` + (one || !S.hole ? "" : `. ${cap(toPar(t))} so far`) : `${MAX_STROKES} strokes is the most for one hole`), together() ? table() : null, S.won ? el("div", { class: "won" }, PP.ballIcon(S.won, 80), el("span", {}, `New ball: ${S.won.name}`), btn("Use it", () => { prefs.ball = S.won.id; S.won = null; save(); show("holed"); }, "link")) : null, prizes(), w ? para(w) : null, cheers(),
        one ? btn("Play it again", () => beginRound(S.round + 1), "big", "againBtn") : btn(last ? "See the results" : "Next hole", nextHole, "big", "nextBtn"), one && +S.course + 1 < ALL.length ? btn(`Next: ${ALL[+S.course + 1].name}`, () => { S.course = String(+S.course + 1); beginRound(1); }, "big alt", "nextOne") : null, S.mode !== "pass" && S.sunk && rec.length > 5 && scene.kind === "3d" ? btn("Watch that putt again", watch, one ? "big alt" : "link", "watchBtn") : null, one ? btn("Choose another hole", () => { goHome(); show("solo"); }, "link") : null];
    },
    results() {
      const t = sum(S.scores), multi = together(), ps = people().filter((p) => p.r === S.round && (p.here || p.done)), all = ps.every((p) => p.done), P = parOf(count()), best = prefs.bests[S.course];
      const onward = S.mode === "solo" && { front: "back", back: "island", island: "frost", frost: "cloud" }[S.course]; let head = cap(toPar(t - P));
      if (multi && all && ps.length > 1) { const lo = Math.min(...ps.map((p) => sum(p.s))), win = ps.filter((p) => sum(p.s) === lo); head = win.length > 1 ? "It's a tie!" : win[0].me ? "You win!" : `${win[0].name} wins!`; }
      const again = btn("Play again", () => { if (S.mode === "multi") { const r = Math.max(net.meta ? net.meta.r : 1, S.round) + 1; net.setMeta(meta(r, 1)); beginRound(r); } else beginRound(S.round + 1); }, onward ? "big alt" : "big", "againBtn"); again.disabled = multi && !all;
      const row = (c, ...v) => el("tr", { class: c }, v.map((x) => el("td", {}, x))), solo = () => { const L = list(), rows = L.map((k, i) => { const h = ALL[k], s = S.scores[i]; return row("", h.name, String(h.par), el("span", { class: "sc" + (s < h.par ? " under" : s > h.par ? " over" : "") }, String(s))); }); return el("div", { class: "scroll cardlist" }, el("table", {}, el("thead", {}, el("tr", {}, el("th", {}, "Hole"), el("th", {}, "Par"), el("th", {}, "You"))), el("tbody", {}, rows, row("me", "Total", String(P), String(t))))); };
      return [title(head), para(multi && !all ? waiting() || "Waiting for the others" : S.mode === "multi" ? `You finished in ${plural(t)}, ${toPar(t - P)}` : S.mode === "pass" ? `Par is ${P}` : best < t ? `Your best round is ${best}` : "That's your best round"), prizes(), multi ? table() : solo(), onward ? btn(`Play the ${COURSES[onward].name.toLowerCase()}`, () => { S.course = picked = onward; beginRound(1); }, "big", "backBtn") : null, again, btn(S.mode === "multi" ? "Leave game" : "Back to start", goHome, "link")];
    },
  };

  // ---------- touch ----------
  const cv = $("course"); // looked up again here, because the fallback swaps it
  /* A pull is measured from where the finger lands, not from the ball. Near a screen edge there may be no room for a
     full pull, so full power then comes just before the edge. Short pulls feel the same everywhere: the extra power
     is added as a cube, so nearly all of it arrives in the last part of the pull. */
  function pull(x0, y0, x, y, w, h) {
    const dx = x0 - x, dy = y0 - y, d = Math.hypot(dx, dy), START = 10, EDGE = 14;
    if (d < 14) return null;
    const full = Math.min(190, Math.min(w, h) * 0.45) - START;
    const ux = -dx / d, uy = -dy / d; // the way the finger is moving
    const room = Math.min(ux > 0 ? (w - x0) / ux : ux < 0 ? -x0 / ux : 1e9, uy > 0 ? (h - y0) / uy : uy < 0 ? -y0 / uy : 1e9);
    const reach = Math.max(12, Math.min(full, room - EDGE - START)), v = d - START;
    return { angle: Math.atan2(dy, dx), power: Math.min(1, v / full + (1 - reach / full) * Math.pow(v / reach, 3)) };
  }
  PP.pull = pull;
  const canAim = () => S.phase === "play" && ball && ball.state === "rest" && !sheet && splashT <= 0 && turnT <= 0;
  function fire() { const h = H(); if (PP.fire(h, ball, simT)) { snd.play(h.swing ? "letgo" : "fire"); if (!h.swing) scene.burst("smoke", ball.x, ball.y, "", 28); hint(""); } }
  cv.addEventListener("pointerdown", (e) => {
    unlock(); if (replay) return endWatch(); if (S.phase === "play" && !sheet) { if (scene.introT > 0) scene.skipIntro(); if (ball && ball.state === "loaded") return fire(); }
    if (drag || !canAim() || (e.pointerType === "mouse" && e.button)) return;
    e.preventDefault(); $("coach").hidden = true; drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch (x) {}
  });
  cv.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const p = pull(drag.x, drag.y, e.clientX, e.clientY, innerWidth, innerHeight);
    drag.a = p && p.angle; aim = p && { angle: scene.courseAngle(p.angle, ball), power: p.power };
  });
  const drop = (e, go) => {
    if (!drag || e.pointerId !== drag.id) return;
    const a = aim; drag = aim = null; setTimeout(coach, 900); if (!go || !a || S.phase !== "play" || !ball || ball.state === "splash" || ball.state === "sunk" || ball.state === "loaded") return;
    rec = []; const from = { ...ball, t: simT, pow: a.power, event: "", hit: 0 }; PP.strike(ball, a.angle, a.power); rec.push(from); S.strokes++; prefs.seen = 1; hint(""); hud(); chips(); card(); save(); unlock(); snd.play("putt", a.power);
  };
  cv.addEventListener("pointerup", (e) => drop(e, true));
  cv.addEventListener("pointercancel", (e) => drop(e, false));
  for (const t of ["touchstart", "touchmove"]) cv.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  for (const t of ["gesturestart", "contextmenu", "dblclick"]) document.addEventListener(t, (e) => e.preventDefault());

  // ---------- main loop ----------
  let off = Date.now() - performance.now();
  document.addEventListener("visibilitychange", () => { off = Date.now() - performance.now(); if (document.hidden) { drag = aim = null; } });
  const clock = () => (performance.now() + off) / 1000; // shared by all phones, so the ferry and booms match
  let prev = 0, skip = 0, lag = 0, lastTouch = 0;
  const idle = (now) => S.phase === "play" && ball.state === "rest" && !drag && scene.introT <= 0 && now - lastTouch > 4;
  const over = () => { if (S.players) { if (turnT <= 0) turnT = 0.6; } }; // a putt has finished: hand the phone on
  function frame() {
    requestAnimationFrame(frame);
    const now = clock(), dt = Math.min(0.05, Math.max(0, now - prev)); prev = now;
    if (S.phase === "home" && scene.home) { if (sheet && ++skip % 3) return; return scene.home(now, dt, still); }
    if (!ball || !scene.hole || S.phase === "home") return;
    const h = H(), balls = S.players ? S.players.map((p) => p.ball) : [ball];
    if (now - simT > 1.5 || now < simT - 0.1) { for (const b of balls) if (b.carried) b.x += PP.ferryX(h.ferry, now) - PP.ferryX(h.ferry, simT); else if (b.floe >= 0 && h.floes && !b.air) b.x += PP.floeX(h.floes[b.floe], now) - PP.floeX(h.floes[b.floe], simT); simT = now; }
    const was = ball.state; ball.hit = 0; ball.kicked = null; ball.event = "";
    while (simT + DT <= now) { simT += DT; if (S.phase === "play") for (const b of balls) PP.step(h, b, simT); }
    if (ball.clack) { if (ball.clack > 12) snd.play("clack", ball.clack); ball.clack = 0; }
    if (ball.hit > 35) { snd.play(ball.bump === "boom" && h.slides && h.slides[0].kind === "penguin" ? "honk" : ball.bump === "stone" && h.stones ? "clack" : ball.bump, ball.hit); if (ball.kicked) { scene.kicked(ball.kicked, simT); scene.burst("kick", ball.x, ball.y, "", ball.z); } else if (ball.hit > 160) scene.burst("dust", ball.x, ball.y, "", ball.z); }
    if (ball.event) { snd.play(ball.event); if (scene.event) scene.event(ball.event, ball); }
    if (ball.state === "loaded" && was !== "loaded") { snd.play("load"); hint(H().swing ? "Tap to let go" : "Tap to fire"); }
    if (drag && aim && drag.a !== null) aim.angle = scene.courseAngle(drag.a, ball); // the ball or camera may move while aiming
    if (S.phase === "play") {
      if (ball.state === "sunk" && was !== "sunk") holeDone(true);
      else if (ball.state === "splash" && was !== "splash") {
        S.strokes++; prefs.wet = (prefs.wet || 0) + 1; splashT = 0.95; scene.burst("splash", ball.x, ball.y); snd.play("splash"); if (h.seesaw) ball.saw = undefined; drag = aim = null; hint(PP.MOODS && PP.MOODS[h.mood].air ? "Off it floats! That costs one stroke" : h.mood === "lava" ? "Sizzle! That costs one stroke" : "Splash! That costs one stroke", 3); hud(); chips(); card(); save();
      } else if (ball.state === "rest" && was === "roll") { if (S.strokes >= MAX_STROKES) holeDone(false); else { card(); save(); if (S.strokes) over(); } }
      if (S.players) for (const p of S.players) if (p.ball !== ball && p.ball.state === "splash") PP.toSafe(h, p.ball, simT); // someone's waiting ball got wet: no penalty
    }
    if (rec.length && rec.length < 1800 && S.phase === "play" && ball.state !== "rest" && S.mode !== "pass") { if (ball.hit > 35 || ball.event || simT - rec[rec.length - 1].t > 0.0145) rec.push({ ...ball, t: simT }); } else if (S.phase === "play" && ball.state === "splash") rec = [];
    if (dropT > 0) dropT -= dt;
    if (replay) return drawWatch(dt, h);
    if (splashT > 0 && (splashT -= dt) <= 0) { PP.toSafe(h, ball, simT); if (S.strokes >= MAX_STROKES) holeDone(false); else { card(); save(); over(); } }
    if (turnT > 0 && (turnT -= dt) <= 0) nextTurn();
    if (holedT > 0 && (holedT -= dt) <= 0 && S.phase === "holed") show("holed");
    if (hintT > 0 && (hintT -= dt) <= 0) $("hint").hidden = true;
    snd.roll(ball.state === "roll" && !ball.air && !sheet ? Math.hypot(ball.vx, ball.vy) : 0, PP.LOOKS[h.id] && PP.LOOKS[h.id].surface);
    // Save battery: fewer frames when a sheet covers the course, and half when nothing but the sea is moving
    skip++; if (sheet ? skip % 4 : idle(now) && skip % 2) { lag += dt; return; }
    const ddt = Math.min(0.1, dt + lag); lag = 0;
    const others = [];
    if (S.players) S.players.forEach((p, i) => { if (i !== S.turn && !["sunk", "splash", "pipe"].includes(p.ball.state) && S.phase === "play") others.push({ id: "p" + i, x: p.ball.x, y: p.ball.y, z: p.ball.z, color: PP.COLORS[p.color], name: p.name }); });
    if (net) {
      if (S.phase === "play" && now - lastSent > 0.11 && Math.hypot(ball.x - sentX, ball.y - sentY) > 0.7 && ball.state !== "splash" && ball.state !== "pipe") { lastSent = now; sentX = ball.x; sentY = ball.y; net.move(S.hole, ball.x, ball.y, ball.air ? ball.z : undefined); }
      const k = 1 - Math.exp(-ddt * 13);
      for (const p of net.players.values()) { p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; p.z += (p.tz - p.z) * k; if (p.r === S.round && p.h === S.hole && p.bh === S.hole && p.s.length <= p.h) others.push({ id: p.id, x: p.x, y: p.y, up: p.z, color: PP.COLORS[p.color], name: p.name, dim: !net.here(p) }); }
    }
    scene.draw({ t: simT, dt: ddt, ft: dt, me: { ball, color: S.mode === "solo" ? "#ffffff" : PP.COLORS[Math.max(0, S.color)], style: S.mode === "solo" ? skin().id : undefined, show: (!["sunk", "splash", "loaded", "pipe"].includes(ball.state) || (ball.state === "loaded" && !!h.swing)) && S.phase === "play" }, drop: dropT, others, aim, still });
  }

  // ---------- start up ----------
  function attract() { if (scene.home) { PP.mod.sky = ""; $("home").classList.add("live"); const h = ALL.find((q) => q.id === ["lighthouse", "volcano", "windmill", "swing", "palace", "kraken", "jump", "rainbow", "orbit"][(prefs.visits | 0) % 9]); $("home").dataset.mood = h.mood; if (scene.hole !== h || scene.sky0) scene.setHole(h); snd.mood(h.mood); } }
  scene.cue = (k) => S.phase === "play" && !sheet && snd.play(k);
  scene.onBang = () => snd.play("bang");
  scene.onSlam = () => S.phase === "play" && snd.play("slam");
  addEventListener("pointerdown", () => { lastTouch = clock(); }, true); addEventListener("pointerup", unlock, true);
  $("soloBtn").onclick = () => { unlock(); snd.play("tap"); show("solo"); };
  $("friendsBtn").onclick = () => { unlock(); snd.play("tap"); show("friends"); };
  $("ballBtn").onclick = () => { unlock(); snd.play("tap"); show("balls"); };
  $("menuBtn").onclick = () => { drag = aim = null; if (replay) return endWatch(); if (!sheet) show("menu"); };
  const hashCode = () => { const c = decodeURIComponent(location.hash.slice(1)).toUpperCase(); return PP.config.multiplayer && PP.CODE_OK.test(c) ? c : ""; };

  function boot(hot) {
    const g = prefs.game || (hot && hot.game), code = hashCode();
    const live = g && g.v === 3 && Date.now() - g.at < (g.mode === "multi" ? 6 : 24) * 3600e3 && Array.isArray(g.scores) && (COURSES[g.course] || ALL[g.course] || daySpec(g.course));
    if (live && g.mode === "multi" && canJoin() && S.name && (!code || code === g.code)) {
      Object.assign(S, { course: g.course, round: g.round, hole: g.hole, scores: g.scores, strokes: g.strokes });
      if (g.phase === "joining" || g.phase === "lobby") { S.phase = "joining"; attract(); show("joining"); $("home").hidden = false; connect(g.code, false, { pid: g.pid, color: g.color }); S.phase = "joining"; return; }
      connect(g.code, false, g); net.meta = { r: g.round, st: 1, c: g.course, v: 0 }; resume(g);
    } else if (live && g.mode === "solo" && !code) { S.mode = "solo"; S.course = g.course; S.round = g.round; S.scores = g.scores; resume(g); }
    else if (live && g.mode === "pass" && !code && Array.isArray(g.players) && g.players.length > 1) { S.mode = "pass"; S.course = g.course; S.round = g.round; S.players = g.players; S.turn = Math.min(g.turn | 0, g.players.length - 1); resume(g); }
    else { attract(); if (code) show("online", { code }); }
  }
  function resume(g) {
    const i = Math.min(count() - 1, Math.max(0, g.hole | 0));
    if (g.phase === "play") { startHole(i, g); return; }
    startHole(i, g); S.strokes = g.strokes; S.scores = S.players ? S.scores : g.scores; S.phase = g.phase === "results" ? "results" : "holed"; S.sunk = S.strokes < MAX_STROKES; ball.state = "sunk"; hud(); hint(""); card(); save(); show(S.phase);
  }
  addEventListener("hashchange", () => { const c = hashCode(); if (c && c !== S.code && S.phase === "home") show("online", { code: c }); });
  PP.game = { S, scene, COURSES, get h() { return H(); }, get ball() { return ball; }, get net() { return net; }, get sheet() { return sheet; }, get aim() { return aim; }, get simT() { return simT; } };
  prefs.visits = prefs.seen ? (prefs.visits | 0) + 1 : 0; pill(); layout(); requestAnimationFrame(frame);
  const hot = G.claude && G.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => { save(); return { game: prefs.game }; });
  if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
  cloudOpen().catch(() => {});
})(window);
