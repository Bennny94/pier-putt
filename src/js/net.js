/* Pier Putt: shared games. There is no host phone. Each player keeps their own card on the relay
   (a retained message), so anyone can leave, reload or come late without breaking the game. */
(function (G) {
  "use strict";
  const PP = G.PP, AWAY = 13000, BEAT = 4000, KEEP = 6 * 3600;
  const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const num = (v, lo, hi, d) => (typeof v === "number" && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
  const cleanName = (s) => String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, "").trim().slice(0, 12);

  function newCode() { const a = new Uint32Array(4); crypto.getRandomValues(a); return [...a].map((v) => LETTERS[v % LETTERS.length]).join(""); }
  function loadLib() {
    if (G.mqtt) return Promise.resolve();
    return new Promise((ok, no) => { const s = document.createElement("script"); s.src = "vendor/mqtt.min.js"; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  }

  class Net {
    // on: {players(), meta(meta), status(online), missing(), unreachable()}
    constructor(code, pid, creating, on) {
      this.code = code; this.pid = pid; this.on = on; this.creating = creating;
      this.players = new Map(); this.meta = creating || null;
      this.base = PP.config.topic + "/" + code; this.clients = []; this.card = null; this.seq = 0; this.dead = false; this.online = false; this.hits = [];
    }
    async start() {
      try { await loadLib(); } catch (e) { this.on.unreachable(); return; }
      if (this.dead) return;
      this.open();
      this.timer = setInterval(() => this.tick(), 1000);
      this.lastBeat = 0; this.t0 = Date.now(); this.subbedAt = 0;
      this.vis = () => {
        if (document.hidden) { this.hiddenAt = Date.now(); return; }
        if (this.hiddenAt && Date.now() - this.hiddenAt > 8000) { this.close(); this.open(); } // sockets die while a phone sleeps
        else this.beat();
      };
      document.addEventListener("visibilitychange", this.vis);
    }
    open() {
      const gen = (this.gen = (this.gen || 0) + 1);
      for (const url of PP.config.relays) {
        const c = G.mqtt.connect(url, { protocolVersion: 5, clean: true, clientId: "pp" + this.pid + Math.random().toString(36).slice(2, 7), keepalive: 20, connectTimeout: 8000, reconnectPeriod: 2500, resubscribe: false });
        c.on("connect", () => {
          if (gen !== this.gen) return;
          c.subscribe(this.base + "/#", { qos: 0 }, (err) => {
            if (err || gen !== this.gen) return;
            c.ready = true; if (!this.subbedAt) this.subbedAt = Date.now();
            setTimeout(() => { if (gen === this.gen && this.meta) this.put(c, "meta", this.meta, true); }, this.creating && !c.again ? 0 : 900); // hear a newer one first
            c.again = true;
            if (this.card) this.put(c, "p/" + this.pid, this.card, true);
            this.beat(); this.state();
          });
        });
        c.on("close", () => { c.ready = false; if (gen === this.gen) this.state(); });
        c.on("error", () => {});
        c.on("message", (topic, body) => { if (gen === this.gen) this.hear(topic, body); });
        this.clients.push(c);
      }
    }
    close() { this.gen++; for (const c of this.clients) c.end(true); this.clients = []; }
    state() { const v = this.clients.some((c) => c.ready); if (v !== this.online) { this.online = v; this.on.status(v); } }
    put(c, sub, data, retain) {
      if (!c.ready) return;
      const o = { qos: 0, retain: !!retain }; if (retain) o.properties = { messageExpiryInterval: KEEP };
      c.publish(this.base + "/" + sub, data === null ? "" : JSON.stringify(data), o);
    }
    all(sub, data, retain) { for (const c of this.clients) this.put(c, sub, data, retain); }

    hear(topic, body) {
      if (body.length > 1200) return;
      const sub = topic.slice(this.base.length + 1), id = sub.slice(2);
      let d = null;
      if (body.length) { try { d = JSON.parse(body.toString()); } catch (e) { return; } if (!d || typeof d !== "object") return; }
      this.take(sub, id, d);
    }
    take(sub, id, d) {
      if (sub === "meta") {
        if (!d) return;
        const m = { r: num(d.r, 1, 999, 1) | 0, st: d.st ? 1 : 0, c: /^[a-z]{3,6}$/.test(d.c) ? d.c : "front", v: num(d.v, 0, 1e6, 0) | 0 }; if (d.b === 0 || d.b === 1) m.b = d.b; else if (this.meta && this.meta.b !== undefined) m.b = this.meta.b; // an older copy of the game leaves the ball setting out: keep what we know
        const newer = (a, b) => a.r - b.r || a.st - b.st || a.v - b.v;
        if (!this.meta || newer(m, this.meta) > 0 || (newer(m, this.meta) === 0 && this.meta.b === undefined && m.b !== undefined)) { this.meta = m; this.on.meta(m); }
        else if (newer(m, this.meta) < 0 && Date.now() - (this.fixed || 0) > 1000) { this.fixed = Date.now(); this.all("meta", this.meta, true); } // someone was behind
        return;
      }
      if (!/^[pb]\/[a-z0-9]{6,16}$/.test(sub) || id === this.pid) return;
      let p = this.players.get(id);
      if (sub[0] === "p") {
        if (!d) { if (p) { this.players.delete(id); this.gone = (this.gone || new Set()).add(id); this.on.players(); } return; }
        const q = num(d.q, 0, 1e15, 0);
        if (p && q <= p.q) return;
        if (!p) { if (this.players.size >= 7) return; p = { id, seen: 0, bq: 0, x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, bh: -1 }; this.players.set(id, p); }
        p.q = q; p.name = cleanName(d.n) || "Player"; p.color = num(d.c, 0, 7, 0) | 0; p.r = num(d.r, 0, 999, 0) | 0;
        p.h = num(d.h, 0, 44, 0) | 0; p.k = num(d.k, 0, 20, 0) | 0; p.done = d.d ? 1 : 0; p.ball = typeof d.b === "string" && /^[a-z]{2,12}$/.test(d.b) ? d.b : ""; p.bp = num(d.bp, 0, 2, 0) | 0;
        p.s = (Array.isArray(d.s) ? d.s : []).slice(0, 45).map((v) => num(v, 1, 20, 10) | 0);
        if (typeof d.x === "number") this.place(p, d);
        if (Date.now() - q < AWAY && q - Date.now() < AWAY) p.seen = Date.now();
        this.on.players();
      } else if (d && p) {
        const q = num(d.q, 0, 1e15, 0); if (q <= p.bq) return; p.bq = q;
        const was = this.here(p); p.seen = Date.now(); if (!was) this.on.players();
        if (typeof d.x === "number") this.place(p, d);
        const first = p.hn === undefined; if (first) p.hn = 0; // knocks: each is sent a few times, and used once
        const U = Array.isArray(d.u) ? d.u : []; for (let i = 0; i + 5 < U.length && i < 24; i += 6) { const u = U.slice(i, i + 6); if (u[0] !== this.pid) continue; const n = num(u[1], 0, 1e15, 0); if (n <= p.hn) continue; p.hn = n; if (!first && this.on.hit) this.on.hit(p, { vx: num(u[2], -900, 900, 0), vy: num(u[3], -900, 900, 0), h: num(u[4], 0, 44, 0) | 0, r: num(u[5], 0, 999, 0) | 0 }); }
        if (d.e && Date.now() - q < 6000 && Date.now() - (p.cheered || 0) > 700) { p.cheered = Date.now(); if (this.on.cheer) this.on.cheer(p, num(d.e, 1, 9, 1) | 0); }
      }
    }
    place(p, d) {
      const h = num(d.h, 0, 44, 0) | 0, at = Date.now(), dx = num(d.x, 0, 360, 180) - p.tx, dy = num(d.y, 0, 600, 300) - p.ty, dt = (at - (p.at || 0)) / 1000; p.at = at; p.off = !!d.i;
      if (Math.hypot(dx, dy) > 0.6) { p.movedAt = at; const k = h === p.bh && dt > 0.03 && dt < 0.5 && Math.hypot(dx, dy) < 160 ? 1 / dt : 0; p.vx = dx * k; p.vy = dy * k; }
      p.tx = num(d.x, 0, 360, 180); p.ty = num(d.y, 0, 600, 300); p.tz = num(d.z, -60, 300, 0);
      if (h !== p.bh || Math.hypot(p.tx - p.x, p.ty - p.y) > 160) { p.x = p.tx; p.y = p.ty; } p.bh = h;
    }
    here(p) { return Date.now() - p.seen < AWAY; }
    next() { return (this.seq = Math.max(this.seq + 1, Date.now())); }
    setCard(card) { this.card = Object.assign({ q: this.next() }, card); this.all("p/" + this.pid, this.card, true); this.lastBeat = Date.now(); }
    setMeta(m) { this.meta = m; this.all("meta", m, true); }
    extra() { this.hits = this.hits.filter((q) => Date.now() - q.at < 1500); return this.hits.length ? { u: this.hits.slice(-4).flatMap((q) => q.u) } : null; }
    hit(to, vx, vy, h, r) { this.hitN = Math.max((this.hitN || 0) + 1, Date.now()); this.hits.push({ at: Date.now(), u: [to, this.hitN, Math.round(vx), Math.round(vy), h, r] }); for (const ms of [0, 250, 700]) setTimeout(() => this.dead || this.beat(), ms); }
    move(h, x, y, z, off) { this.pos = { i: off ? 1 : undefined, z: z === undefined ? undefined : Math.round(z), h, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }; this.all("b/" + this.pid, Object.assign({ q: this.next() }, this.pos, this.extra())); this.lastBeat = Date.now(); }
    cheer(e) { if (this.card) this.all("b/" + this.pid, Object.assign({ q: this.next() }, this.pos, this.extra(), { e })); }
    beat() { if (!this.card) return; this.lastBeat = Date.now(); this.all("b/" + this.pid, Object.assign({ q: this.next() }, this.pos, this.extra())); }
    tick() {
      if (Date.now() - this.lastBeat > BEAT) this.beat();
      let sig = ""; for (const p of this.players.values()) sig += p.id + this.here(p);
      if (sig !== this.sig) { this.sig = sig; this.on.players(); }
      if (!this.meta && this.subbedAt && Date.now() - this.subbedAt > 6000 && !this.told) { this.told = true; this.on.missing(); }
      if (!this.subbedAt && Date.now() - this.t0 > 14000 && !this.told) { this.told = true; this.on.unreachable(); }
    }
    leave() {
      if (this.dead) return; this.dead = true;
      clearInterval(this.timer); document.removeEventListener("visibilitychange", this.vis || (() => {}));
      this.all("p/" + this.pid, null, true);
      const cs = this.clients; this.clients = []; this.gen++; for (const c of cs) c.end(false); setTimeout(() => cs.forEach((c) => c.end(true)), 1500);
    }
  }
  // ---------- the same game on a Claude page ----------
  // There, phones meet in a named room that the page itself provides. A room keeps nothing, so every phone holds up
  // its own card and the latest word on the game, and a phone that joins late reads them from whoever is there.
  let lobby;
  PP.room = () => lobby || (lobby = (async () => {
    if (!PP.config.room || !G.claude || !G.claude.use) return null;
    const r = await G.claude.use("room"); if (!r || !r.join) return null;
    if (r.connected()) return r;
    return new Promise((ok) => { const t = setTimeout(() => ok(null), 20000); r.onConnection((v) => { if (v) { clearTimeout(t); ok(r); } }, () => { clearTimeout(t); ok(null); }); });
  })().catch(() => null));
  class RoomNet extends Net {
    async start() {
      this.lastBeat = 0; this.t0 = Date.now(); this.subbedAt = 0; this.timer = setInterval(() => this.tick(), 1000);
      this.vis = () => { if (!document.hidden) this.beat(); }; document.addEventListener("visibilitychange", this.vis); this.enter(0);
    }
    async enter(tries) {
      let r = null; try { const l = await PP.room(); if (!l) throw 0; r = await l.join("pier-putt-" + this.code.toLowerCase()); } catch (e) { if (this.dead) return; if (tries < 3 && e && e.code === "upstream_error") { setTimeout(() => this.dead || this.enter(tries + 1), 1500); return; } if (!this.told) { this.told = true; this.on.unreachable(); } return; }
      if (this.dead) { r.leave().catch(() => {}); return; }
      this.rm = r; if (!this.subbedAt) this.subbedAt = Date.now(); const again = () => { if (this.rm !== r || this.dead) return; this.rm = null; this.mark(false); setTimeout(() => this.dead || this.enter(0), 2000); };
      this.put2({ id: this.pid }); if (this.creating || tries < 0) this.put2({ m: this.meta }); else setTimeout(() => { if (this.rm === r && this.meta) this.put2({ m: this.meta }); }, 1200); // hear a newer one first
      if (this.card) this.put2({ p: this.card });
      r.onPeers((c) => this.rm === r && this.peersIn(c), again); r.onConnection((v) => { if (this.rm !== r) return; clearTimeout(this.dropT); if (v) this.mark(true); else this.dropT = setTimeout(() => this.mark(false), 2000); }, () => {});
    }
    mark(v) { if (v !== this.online) { this.online = v; this.on.status(v); } }
    put2(o) { if (this.rm) this.rm.presence(o).catch(() => {}); }
    all(sub, data) { this.put2({ id: this.pid, [sub === "meta" ? "m" : sub[0]]: data }); }
    peersIn({ peers, left }) {
      for (const q of peers) {
        if (q.sameTab || q.kind !== "viewer") continue; const s = q.presence || {}, id = String(s.id || ""), obj = (v) => v && typeof v === "object" && !Array.isArray(v); if (!/^[a-z0-9]{6,16}$/.test(id) || id === this.pid) continue;
        if (obj(s.m)) { const was = this.meta; this.take("meta", id, s.m); if (this.meta !== was) this.put2({ m: this.meta }); } // pass it on, so it outlives whoever said it
        if (obj(s.p)) this.take("p/" + id, id, s.p); if (obj(s.b)) this.take("b/" + id, id, s.b);
      }
      for (const q of left || []) { const id = q.presence && q.presence.id, p = this.players.get(id); if (p && !peers.some((o) => o.presence && o.presence.id === id)) { p.seen = 0; this.on.players(); } }
    }
    leave() { if (this.dead) return; this.dead = true; clearInterval(this.timer); clearTimeout(this.dropT); document.removeEventListener("visibilitychange", this.vis || (() => {})); const r = this.rm; this.rm = null; if (r) r.leave().catch(() => {}); }
  }
  PP.RoomNet = RoomNet;
  PP.Net = Net; PP.newCode = newCode; PP.cleanName = cleanName; PP.CODE_OK = new RegExp("^[" + LETTERS + "]{4}$");
})(window);
