/* Pier Putt: ball physics. No drawing here, so it can be tested on its own. The ball moves in x, y with a height z above the decks. */
(function (G) {
  "use strict";
  const PP = (G.PP = G.PP || {});
  const R = 7, CUP = 12.5, VMAX = 880, DT = 1 / 240, GRAV = 420;
  const ROLL = 58, DRAG = 0.6, BOUNCE = 0.8, SINK_SPEED = 270, MAX_STROKES = 10, WALL = 11, SEA = -16;
  const TAU = Math.PI * 2;

  // ---------- geometry ----------
  function inPoly(p, x, y) {
    let c = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const a = p[i], b = p[j];
      if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  const inRect = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  const smooth = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

  // ---------- things that move with the clock ----------
  function ferryX(f, t) {
    let p = (((t % f.period) + f.period) % f.period) / f.period;
    p = p < 0.5 ? p * 2 : 2 - p * 2;
    return f.x0 + (f.x1 - f.x0) * smooth((p - 0.12) / 0.76);
  }
  const sweepAngle = (s, t) => (t * s.omega) % TAU;
  const tiltOf = (h, t) => (h.tilt ? h.tilt.slope * Math.sin((t / h.tilt.period) * TAU) : 0);
  function seaLevel(h, t) {
    if (!h.tide) return h.sea === undefined ? SEA : h.sea;
    const p = ((t / h.tide.period) % 1 + 1) % 1, k = smooth((p - 0.58) / 0.14) - smooth((p - 0.86) / 0.14); // out for longer than it is in
    return h.tide.low + (h.tide.high - h.tide.low) * k;
  }
  // 1 = lying on the deck, 0 = raised. Raised for longer than it is down, with a wind-up before each slap.
  function tentacle(k, t) {
    const p = (((t / k.period + k.phase) % 1) + 1) % 1;
    return p < 0.55 ? 0 : p < 0.62 ? ((p - 0.55) / 0.07) ** 2 : p < 0.86 ? 1 : 1 - smooth((p - 0.86) / 0.14);
  }
  const cannonAngle = (c, t) => -Math.PI / 2 + c.sweep * Math.sin((t / c.period) * TAU);

  // ---------- ground ----------
  function lift(h, x, y) {
    let z = 0;
    for (const l of h.lift || []) {
      if (l.hill) { const d = Math.hypot(x - l.hill[0], y - l.hill[1]); if (d < l.r1) z += l.dz * (1 - smooth((d - l.r0) / (l.r1 - l.r0))); continue; }
      const c = l.axis === "y" ? y : x;
      if (l.x0 !== undefined && x < l.x0) continue;
      if (l.x1 !== undefined && x > l.x1) continue;
      if (l.y0 !== undefined && (y < l.y0 || y > l.y1)) continue;
      const u = (c - l.from) / (l.to - l.from);
      z += l.dz * (l.sharp ? Math.min(1, Math.max(0, u)) : smooth(u));
    }
    return z;
  }
  // The two halves of the drawbridge: 0 = flat, 1 = fully up
  function bridgeUp(g, t) { const p = (((t / g.period) % 1) + 1) % 1; return smooth((p - 0.46) / 0.14) - smooth((p - 0.8) / 0.14); }
  const leafSlope = (h, t) => Math.tan(bridgeUp(h.bridge2, t) * h.bridge2.max);
  const heightAt = (h, x, y, t) => {
    let z = lift(h, x, y); if (h.tilt) z += (x - h.tilt.x) * tiltOf(h, t);
    if (h.bridge2) { const g = h.bridge2; if (x > g.x0 && x < g.x1 && y < g.y0 && y > g.y1) z += (y > (g.y0 + g.y1) / 2 ? g.y0 - y : y - g.y1) * leafSlope(h, t); }
    if (h.seesaw) { const q = h.seesaw; if (x > q.x0 && x < q.x1 && y < q.y0 && y > q.y1) z += q.h + (q.y - y) * (q.k === undefined ? q.max : q.k); }
    if (h.elevator) { const q = h.elevator; if (x > q.x0 && x < q.x1 && y <= q.y0 && y > q.y1 + 0.5) z = liftZ(q, t); }
    return z;
  };
  // The deck under a point, or null over open water
  function deckAt(h, x, y) {
    for (const d of h.decks) if (inPoly(d.poly, x, y) && !(d.hole && inPoly(d.hole, x, y))) return d;
    return null;
  }
  const overFerry = (h, x, y, t) => !!h.ferry && Math.abs(x - ferryX(h.ferry, t)) <= h.ferry.w / 2 + 3 && y >= h.ferry.y && y <= h.ferry.y + h.ferry.h;

  // ----- the island nine -----
  const seesawUp = (q, y) => (y < q.y ? -q.max : q.max); // the plank tips towards whichever side the ball is on
  function swingAt(q, s) { const u = 0.5 - 0.5 * Math.cos((s / q.period) * TAU), up = Math.min(1, s / 0.3); return { x: q.x, y: q.y + (q.y1 - q.y) * u, z: up * (14 + 20 * (1 - 4 * u * (1 - u))), vy: ((q.y1 - q.y) * Math.PI * Math.sin((s / q.period) * TAU)) / q.period }; }
  const turtleUp = (q, t) => { const p = (((t / q.period + q.phase) % 1) + 1) % 1; return p < 0.68 ? 1 : p < 0.76 ? 1 - smooth((p - 0.68) / 0.08) : p < 0.92 ? 0 : smooth((p - 0.92) / 0.08); }; // 1 = afloat, 0 = under
  const onTurtle = (h, x, y, t) => !!h.turtles && h.turtles.some((q) => Math.hypot(x - q.x, y - q.y) < q.r && turtleUp(q, t) > 0.85);
  const jetOn = (q, t) => { const p = (((t / q.period + q.phase) % 1) + 1) % 1; return p < 0.17 ? 1 : 0; };
  const jetSoon = (q, t) => { const p = (((t / q.period + q.phase) % 1) + 1) % 1; return p > 0.8 ? (p - 0.8) / 0.2 : 0; };
  function flowAt(f, x, y) { let best = null; for (let i = 1; i < f.pts.length; i++) { const a = f.pts[i - 1], b = f.pts[i], ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey), u = Math.min(1, Math.max(0, ((x - a[0]) * ex + (y - a[1]) * ey) / (l * l))), d = Math.hypot(x - a[0] - ex * u, y - a[1] - ey * u); if (d < f.w / 2 && (!best || d < best.d)) best = { d, ux: ex / l, uy: ey / l }; } return best; }
  function liftZ(q, t) { const p = (((t / q.period) % 1) + 1) % 1; return q.top * (smooth((p - 0.24) / 0.2) - smooth((p - 0.76) / 0.2)); } // waits at the bottom, rises, waits at the top
  const boulderAt = (q, t) => { const p = (((t / q.period + q.phase) % 1) + 1) % 1; return { p, y: q.y0 + (q.y1 - q.y0) * p, on: p > 0.04 && p < 0.96 }; };
  const ringAngle = (q, t) => (q.phase || 0) + t * q.omega;
  const slideX = (s, t) => { const u = 0.5 - 0.5 * Math.cos((t / s.period + s.phase) * TAU); return s.x0 + (s.x1 - s.x0) * u; }; // containers on rails
  const tableAngle = (q, t) => (t * q.omega) % TAU;
  // ----- the frost nine -----
  const floeX = (q, t) => q.x0 + (q.x1 - q.x0) * (0.5 - 0.5 * Math.cos((t / q.period + q.phase) * TAU));
  const onFloe = (h, x, y, t) => (h.floes ? h.floes.findIndex((q) => y >= q.y && y < q.y + q.h && Math.abs(x - floeX(q, t)) <= q.w / 2 + 2) : -1);
  const gondolaAt = (q, t) => { const p = (((t / q.period) % 1) + 1) % 1; return smooth((p - 0.26) / 0.22) - smooth((p - 0.74) / 0.22); }; // 0 = waiting below, 1 = above
  const gustAt = (q, t) => { const p = (((t / q.period + q.phase) % 1) + 1) % 1; return smooth(p / 0.1) - smooth((p - 0.55) / 0.12); };
  // Curling stones slide, knock into each other and off the walls. The ball carries its own set (b.st), replaced and never changed in place, so a look ahead can't move them.
  function stones(h, b) {
    const near = (s, i) => s[2] || s[3] || Math.hypot(b.x - s[0], b.y - s[1]) < R + h.stones[i].r; if (!b.st.some(near)) return;
    const S = (b.st = b.st.map((s) => s.slice())), M = 1.7;
    S.forEach((s, i) => {
      const q = h.stones[i], v = Math.hypot(s[2], s[3]); if (v) { const nv = Math.max(0, v - (20 + 0.5 * v) * DT), k = nv < 3 ? 0 : nv / v; s[2] *= k; s[3] *= k; s[0] += s[2] * DT; s[1] += s[3] * DT; }
      for (const g of h.segs) { let u = ((s[0] - g.x) * g.ex + (s[1] - g.y) * g.ey) / g.l2; u = u < 0 ? 0 : u > 1 ? 1 : u; const dx = s[0] - g.x - g.ex * u, dy = s[1] - g.y - g.ey * u, d = Math.hypot(dx, dy) || 1; if (d < q.r) { s[0] += (dx / d) * (q.r - d); s[1] += (dy / d) * (q.r - d); const w = (s[2] * dx + s[3] * dy) / d; if (w < 0) { s[2] -= (1.55 * w * dx) / d; s[3] -= (1.55 * w * dy) / d; } } }
      for (let j = 0; j < i; j++) { const o = S[j], dx = s[0] - o[0], dy = s[1] - o[1], d = Math.hypot(dx, dy) || 1, m = q.r + h.stones[j].r; if (d >= m) continue; const nx = dx / d, ny = dy / d, p = (m - d) / 2; s[0] += nx * p; s[1] += ny * p; o[0] -= nx * p; o[1] -= ny * p; const w = (s[2] - o[2]) * nx + (s[3] - o[3]) * ny; if (w < 0) { const k = 0.93 * w; s[2] -= k * nx; s[3] -= k * ny; o[2] += k * nx; o[3] += k * ny; b.clack = Math.max(b.clack || 0, -w); } }
      const dx = b.x - s[0], dy = b.y - s[1], d = Math.hypot(dx, dy) || 1, m = R + q.r; if (d < m && b.z < 20) { const nx = dx / d, ny = dy / d; b.x = s[0] + nx * m; b.y = s[1] + ny * m; const w = (b.vx - s[2]) * nx + (b.vy - s[3]) * ny; if (w < 0) { if (b.state === "rest") kickOff(b); const k = (1.8 * w) / (1 + 1 / M); b.vx -= k * nx; b.vy -= k * ny; s[2] += (k / M) * nx; s[3] += (k / M) * ny; if (-w > b.hit) { b.hit = -w; b.bump = "stone"; } } }
    });
  }
  function prepare(h) {
    if (h.segs) return h;
    h.segs = [];
    const add = (a, b, e, keg) => { const ex = b[0] - a[0], ey = b[1] - a[1]; h.segs.push({ x: a[0], y: a[1], ex, ey, l2: ex * ex + ey * ey, e, keg, za: lift(h, a[0], a[1]) + WALL, zb: lift(h, b[0], b[1]) + WALL }); };
    for (const d of h.decks) d.poly.forEach((a, i) => { if (!(d.open || []).includes(i)) add(a, d.poly[(i + 1) % d.poly.length], BOUNCE); });
    for (const f of h.fences || []) add([f[0], f[1]], [f[2], f[3]], 0.6);
    (h.kegs || []).forEach((k, i) => (k.bars || []).forEach((f) => add([f[0], f[1]], [f[2], f[3]], 0.5, i)));
    if (h.elevator) { const q = h.elevator, top = q.top + WALL, seg = (a, b, when) => { add(a, b, 0.5); h.segs[h.segs.length - 1].when = when; h.segs[h.segs.length - 1].za = h.segs[h.segs.length - 1].zb = top; };
      seg([q.x0, q.y0], [q.x0, q.y1], null); seg([q.x1, q.y0], [q.x1, q.y1], null); seg([q.x0, q.y1], [q.x1, q.y1], (t, b) => liftZ(q, t) < q.top - 5 && b.z < q.top - 5); seg([q.x0, q.y0], [q.x1, q.y0], (t, b) => liftZ(q, t) > 5 && b.z < liftZ(q, t) - 4); }
    for (const k of h.blocks || []) k.poly.forEach((a, i) => add(a, k.poly[(i + 1) % k.poly.length], BOUNCE));
    return h;
  }

  // ---------- ball ----------
  function newBall(h) {
    prepare(h);
    const [x, y] = h.tee;
    return { x, y, z: heightAt(h, x, y, 0), vx: 0, vy: 0, vz: 0, state: "rest", air: false, carried: false, sx: x, sy: y, age: 0, px: x, py: y, pt: 0, hit: 0, bump: "", blown: 0, event: "", wait: 0, floe: -1, st: h.stones && h.stones.map((q) => [q.x, q.y, 0, 0]) };
  }
  function kickOff(b) { b.state = "roll"; b.age = 0; b.spun = 0; b.pt = 0; b.px = b.x; b.py = b.y; }
  function strike(b, angle, power) {
    const v = 40 + (VMAX - 40) * Math.pow(Math.min(1, Math.max(0, power)), 1.25);
    b.vx = Math.cos(angle) * v; b.vy = Math.sin(angle) * v; b.vz = 0; b.free = false;
    kickOff(b);
  }
  // Two balls meeting. Returns how hard they met, or 0. A resting ball that gets moved is marked free: what happens next isn't its owner's doing.
  function shove(b, vx, vy) { if (b.state === "rest") { b.free = true; b.vz = 0; kickOff(b); } const v = Math.hypot(vx, vy), k = v > VMAX ? VMAX / v : 1; b.vx = vx * k; b.vy = vy * k; b.age = 0; }
  const solid = (b) => b.state === "rest" || b.state === "roll";
  function knock(a, b) {
    if (!solid(a) || !solid(b) || (a.state === "rest" && b.state === "rest")) return 0;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= 2 * R || d < 0.01 || Math.abs((a.z || 0) - (b.z || 0)) > R * 1.3) return 0;
    const nx = dx / d, ny = dy / d, rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (rel <= 0) return 0;
    if (rel < 9) { const m = a.state === "roll" ? a : b, s = a.state === "roll" ? 1 : -1; m.vx -= s * rel * nx; m.vy -= s * rel * ny; return 0; } // just leaning on it
    const j = rel * 0.94, av = [a.vx - j * nx, a.vy - j * ny], bv = [b.vx + j * nx, b.vy + j * ny]; shove(a, ...av); shove(b, ...bv); return rel;
  }
  function fire(h, b, t) {
    if (b.state !== "loaded") return false;
    if (h.swing) { const q = swingAt(h.swing, b.hold); if (b.hold < 0.3) return false; b.x = q.x; b.y = q.y; b.z = q.z; b.vx = 0; b.vy = q.vy * 0.8; b.vz = 30; b.air = true; b.shot = true; b.skipPipe = 1; kickOff(b); return true; }
    const c = h.cannon, a = cannonAngle(c, t);
    b.x = c.x + Math.cos(a) * 30; b.y = c.y + Math.sin(a) * 30; b.z = 26; b.vx = Math.cos(a) * c.speed; b.vy = Math.sin(a) * c.speed; b.vz = c.up; b.air = true; b.shot = true;
    kickOff(b);
    return true;
  }

  // Push the ball out of a solid point and bounce it. (cx,cy) is the nearest solid point.
  function bump(b, cx, cy, min, e, svx, svy, what) {
    let dx = b.x - cx, dy = b.y - cy;
    const d = Math.hypot(dx, dy);
    if (d >= min || d === 0) return false;
    dx /= d; dy /= d;
    b.x = cx + dx * min; b.y = cy + dy * min;
    const rel = (b.vx - svx) * dx + (b.vy - svy) * dy;
    if (rel < 0) {
      b.vx -= (1 + e) * rel * dx; b.vy -= (1 + e) * rel * dy;
      if (-rel > b.hit) { b.hit = -rel; b.bump = what; }
    }
    return true;
  }

  // One fixed step. t is the shared clock in seconds, so moving parts agree on every phone.
  function step(h, b, t) {
    if (b.state === "loaded" && h.swing) { b.hold += DT; const q = swingAt(h.swing, b.hold); b.x = q.x; b.y = q.y; b.z = q.z; return; }
    if (b.state === "sunk" || b.state === "splash" || b.state === "loaded") return;
    if (h.seesaw) { const q = h.seesaw, to = seesawUp(q, b.y); if (b.saw === undefined) b.saw = to; b.saw += Math.max(-DT * 1.5, Math.min(DT * 1.5, to - b.saw)); q.k = b.saw; }
    if (b.state === "pipe") { // out of sight inside a pipe
      const p = h.pipes[b.pipe]; if (p.dock) { const u = gondolaAt(h.gondola, t); b.x = p.in[0] + (p.out[0] - p.in[0]) * u; b.y = p.in[1] + (p.out[1] - p.in[1]) * u; if (u < 0.995) return; } else if ((b.wait -= DT) > 0) return; b.x = p.out[0]; b.y = p.out[1]; b.z = heightAt(h, b.x, b.y, t); b.vx = Math.cos(p.dir) * b.push; b.vy = Math.sin(p.dir) * b.push; kickOff(b); b.event = "pop"; b.skipPipe = 0.5; return;
    }
    if (b.skipPipe > 0) b.skipPipe -= DT;
    const f = h.ferry, tilt = tiltOf(h, t);
    if (h.table && !b.air) { // the turntable carries whatever is on it round
      const q = h.table, dx = b.x - q.x, dy = b.y - q.y; if (dx * dx + dy * dy < q.r * q.r) { const a = q.omega * DT, c = Math.cos(a), s = Math.sin(a); b.x = q.x + dx * c - dy * s; b.y = q.y + dx * s + dy * c; const vx = b.vx; b.vx = vx * c - b.vy * s; b.vy = vx * s + b.vy * c; b.turning = true; } else b.turning = false;
    }
    if (h.seesaw && b.state === "rest" && b.y < h.seesaw.y0 && b.y > h.seesaw.y1 && b.x > h.seesaw.x0 && b.x < h.seesaw.x1) kickOff(b);
    if (h.bridge2 && b.state === "rest" && !b.air && b.y < h.bridge2.y0 && b.y > h.bridge2.y1 && leafSlope(h, t) > 0.16) kickOff(b); // tipped off the drawbridge
    if (b.floe >= 0 && !b.air && h.floes) { const q = h.floes[b.floe]; b.x += floeX(q, t) - floeX(q, t - DT); }
    if (b.carried) b.x += ferryX(f, t) - ferryX(f, t - DT); // the deck grips the ball: it goes along with the ferry and keeps its own roll on top

    if (b.state === "roll") {
      if (!b.air) {
        const e = 0.5;
        const M = PP.mod; let gx = -M.wx / GRAV, gy = 0, roll = ROLL * M.roll, drag = DRAG;
        if (!b.carried) { gx += (lift(h, b.x + e, b.y) - lift(h, b.x - e, b.y)) / (2 * e) + tilt; gy = h.elevator ? 0 : (lift(h, b.x, b.y + e) - lift(h, b.x, b.y - e)) / (2 * e); }
        if (h.bridge2 && b.y < h.bridge2.y0 && b.y > h.bridge2.y1) { const q = Math.min(1.4, leafSlope(h, t)); gy += b.y > (h.bridge2.y0 + h.bridge2.y1) / 2 ? -q : q; }
        if (h.seesaw) { const q = h.seesaw; if (b.x > q.x0 && b.x < q.x1 && b.y < q.y0 && b.y > q.y1) gy -= b.saw; }
        if (h.swirl) { const q = h.swirl, dx = b.x - q.x, dy = b.y - q.y, d = Math.hypot(dx, dy) || 1; if (d < q.r) { b.spun = (b.spun || 0) + DT; const k = q.push * (1 - d / q.r) * DT * 2 * Math.max(0, Math.min(1, 1.6 - b.spun * 0.5)); if (b.spun > 1.8) { const p = (b.spun - 1.8) * 70 * DT; b.vx -= (dx / d) * p; b.vy -= (dy / d) * p; } b.vx += (-dy / d) * k; b.vy += (dx / d) * k; roll = 30; } }
        if (h.icy) { roll = h.icy.roll * M.roll; drag = h.icy.drag; }
        for (const q of h.gusts || []) if (inRect(q, b.x, b.y)) b.vx += q.ax * gustAt(q, t) * DT;
        for (const q of h.ice || []) if (((b.x - q.x) / q.rx) ** 2 + ((b.y - q.y) / q.ry) ** 2 < 1) { roll = 9; drag = 0.12; }
        for (const s of h.sand || []) if (((b.x - s.x) / s.rx) ** 2 + ((b.y - s.y) / s.ry) ** 2 < 1) { roll = 260; drag = 2.2; }
        b.vx -= GRAV * gx * DT; b.vy -= GRAV * gy * DT;
        let bx = 0, by = 0; for (const q of h.belts || []) if (inRect(q, b.x, b.y)) { bx = q.vx || 0; by = q.vy || 0; roll = 150; } // belts drag the ball towards their own speed
        const rx = b.vx - bx, ry = b.vy - by, v = Math.hypot(rx, ry), nv = Math.max(0, v - (roll + drag * v) * DT);
        if (v > 0) { b.vx = bx + (rx * nv) / v; b.vy = by + (ry * nv) / v; }
      }
      b.x += b.vx * DT; b.y += b.vy * DT;
      b.age += DT;
    }

    if (h.warps) warp(h, b);
    for (const q of h.wells || []) { const dx = q.x - b.x, dy = q.y - b.y, d = Math.hypot(dx, dy) || 1; if (b.state === "roll" && !b.air && d < q.r) { const k = q.pull * (1 - d / q.r) * Math.max(0, 1 - Math.max(0, b.age - 5) * 0.4) * DT; b.vx += (dx / d) * k; b.vy += (dy / d) * k; } if (q.core) bump(b, q.x, q.y, R + q.core, 0.75, 0, 0, "stone"); }
    if (h.flow && b.state === "roll" && !b.air) { const f2 = flowAt(h.flow, b.x, b.y); if (f2) { const k = Math.min(1, DT * 3.2); b.vx += (f2.ux * h.flow.v - b.vx) * k; b.vy += (f2.uy * h.flow.v - b.vy) * k; b.wet = true; } else b.wet = false; }
    for (const q of h.jets || []) { const dx = b.x - q.x, dy = b.y - q.y, d = Math.hypot(dx, dy) || 1; if (d < q.r && b.z < 30 && jetOn(q, t)) { if (b.state === "rest") kickOff(b); const k = 1500 * (1.15 - d / q.r) * DT; b.vx += (dx / d) * k; b.vy += (dy / d) * k; b.vz = Math.min(170, b.vz + 1600 * DT); b.air = true; if (!b.jet) { b.jet = 1; b.event = "jet"; } } else if (d < q.r + 20) b.jet = 0; }
    if (h.pads && !b.air && b.state === "roll") h.pads.forEach((q, i) => { const v = Math.hypot(b.vx, b.vy); if (v > 25 && Math.hypot(b.x - q.x, b.y - q.y) < q.r) { b.vx = Math.max(-45, Math.min(45, b.vx * 0.25)); b.vy = -q.v; b.vz = q.up; b.air = b.shot = true; b.z += 1; b.event = "boing"; b.pad = i; } });
    if (b.carried) { // rails along the two ends of the ferry; a ball that came in at a corner is eased inside
      const lim = f.w / 2 - 5 - R, dx = b.x - ferryX(f, t);
      if (Math.abs(dx) > lim) { const s = Math.sign(dx); b.x -= s * Math.min(1.5, Math.abs(dx) - lim); if (b.vx * s > 0) { if (Math.abs(b.vx) > b.hit) { b.hit = Math.abs(b.vx); b.bump = "wall"; } b.vx *= -0.6; } }
    }

    // ---------- solid things ----------
    const before = b.hit, low = b.z < 16; if (b.st) stones(h, b);
    if (h.sweep && low) {
      const s = h.sweep, a0 = sweepAngle(s, t);
      for (let i = 0; i < s.arms; i++) {
        const a = a0 + (i * TAU) / s.arms, ux = Math.cos(a), uy = Math.sin(a), u = Math.min(s.len, Math.max(0, (b.x - s.x) * ux + (b.y - s.y) * uy));
        if (bump(b, s.x + ux * u, s.y + uy * u, R + s.thick / 2, 0.45, -s.omega * uy * u, s.omega * ux * u, "boom") && b.state === "rest") {
          kickOff(b); b.vx = -s.omega * uy * u * 1.3; b.vy = s.omega * ux * u * 1.3;
        }
      }
      bump(b, s.x, s.y, R + s.hub, BOUNCE, 0, 0, "stone");
    }
    if (h.table && !b.air) for (let i = 0; i < h.table.posts; i++) { const q = h.table, a = tableAngle(q, t) + (i * TAU) / q.posts, px = q.x + Math.cos(a) * q.pr, py = q.y + Math.sin(a) * q.pr; bump(b, px, py, R + q.ps, 0.7, b.turning ? 0 : -Math.sin(a) * q.pr * q.omega, b.turning ? 0 : Math.cos(a) * q.pr * q.omega, "post"); }
    if (h.mill && b.z < 22) { const q = h.mill; for (let i = 0; i < q.arms; i++) { const a = Math.atan2(Math.sin(tableAngle(q, t) + (i * TAU) / q.arms), Math.cos(tableAngle(q, t) + (i * TAU) / q.arms)); if (Math.abs(a) > 0.5) continue; if (bump(b, q.x + Math.sin(a) * q.len, q.y, R + 6, 0.4, Math.cos(a) * q.len * q.omega, 0, "boom") && b.state === "rest") { kickOff(b); b.vx = q.len * q.omega; } } }
    for (const q of h.rocks || []) { const s = boulderAt(q, t); if (!s.on || b.z > heightAt(h, q.x, s.y, t) + 26) continue; if (bump(b, q.x, s.y, R + q.r, 0.5, 0, (q.y1 - q.y0) / q.period, "stone") && b.state === "rest") { kickOff(b); b.vy = ((q.y1 - q.y0) / q.period) * 1.2; } }
    for (const q of h.rings || []) { // stone rings that turn, with gaps to slip through
      const dx = b.x - q.x, dy = b.y - q.y, d = Math.hypot(dx, dy) || 1, m = R + 4; if (Math.abs(d - q.r) >= m || b.z > 14) continue; const a = Math.atan2(dy, dx) - ringAngle(q, t), n = q.gaps, w = TAU / n, u = (((a % w) + w) % w), off = Math.min(u, w - u) * q.r, hole = (q.gap * q.r) / 2; if (off < hole - 5) continue;
      const s = d < q.r ? -1 : 1; b.x = q.x + (dx / d) * (q.r + s * m); b.y = q.y + (dy / d) * (q.r + s * m); const vr = (b.vx * dx + b.vy * dy) / d; if (vr * s < 0) { b.vx -= (1.65 * vr * dx) / d; b.vy -= (1.65 * vr * dy) / d; if (Math.abs(vr) > b.hit) { b.hit = Math.abs(vr); b.bump = "stone"; } } else if (b.state === "rest") kickOff(b);
    }
    for (const s of h.slides || []) {
      const x = slideX(s, t), v = (x - slideX(s, t - DT)) / DT, cx = Math.min(x + s.w / 2, Math.max(x - s.w / 2, b.x)), cy = Math.min(s.y + s.h / 2, Math.max(s.y - s.h / 2, b.y));
      if (cx === b.x && cy === b.y) { b.y = b.y < s.y ? s.y - s.h / 2 - R : s.y + s.h / 2 + R; continue; }
      if (bump(b, cx, cy, R, 0.6, v, 0, "boom") && b.state === "rest") { kickOff(b); b.vx = v * 1.1; }
    }
    (h.kegs || []).forEach((k, i) => {
      if (b.blown & (1 << i)) return; const dx = b.x - k.x, dy = b.y - k.y, d = Math.hypot(dx, dy); if (d > R + k.r || b.air) return;
      if (Math.hypot(b.vx, b.vy) < 45) { bump(b, k.x, k.y, R + k.r, 0.5, 0, 0, "post"); return; }
      b.blown |= 1 << i; b.vx = (dx / (d || 1)) * 330; b.vy = (dy / (d || 1)) * 330; b.vz = 90; b.air = true; b.event = "blast"; b.keg = i; kickOff(b);
    });
    for (const k of h.tentacles || []) {
      const d = tentacle(k, t);
      if (d < 0.8) continue;
      const ux = Math.cos(k.a), uy = Math.sin(k.a), u = Math.min(k.len, Math.max(0, (b.x - k.x) * ux + (b.y - k.y) * uy)), min = R + 9 - 5 * (u / k.len);
      const cx = k.x + ux * u, cy = k.y + uy * u, gap = Math.hypot(b.x - cx, b.y - cy);
      if (gap >= min || b.z > 18) continue;
      if (tentacle(k, t - DT * 8) < 0.8) { // it has just landed on the ball: flick it aside
        const side = (b.x - cx) * -uy + (b.y - cy) * ux < 0 ? -1 : 1;
        if (b.state === "rest") kickOff(b);
        b.vx = -uy * side * 170; b.vy = ux * side * 170; b.hit = 170; b.bump = "tentacle";
      }
      bump(b, cx, cy, Math.min(min, gap + 2.5), 0.5, 0, 0, "tentacle");
    }
    if (b.state === "roll" || b.hit !== before || b.carried) {
      for (const p of h.posts || []) if (b.z < heightAt(h, p.x, p.y, t) + 30) bump(b, p.x, p.y, R + p.r, 0.95, 0, 0, "post");
      for (const k of h.kickers || []) if (bump(b, k.x, k.y, R + k.r, 1, 0, 0, "kick")) { const v = Math.hypot(b.vx, b.vy) || 1, nv = Math.min(620, v + 150); b.vx *= nv / v; b.vy *= nv / v; b.kicked = k; }
      for (const s of h.segs) {
        if (s.keg !== undefined && b.blown & (1 << s.keg)) continue;
        if (s.when && !s.when(t, b)) continue;
        let u = ((b.x - s.x) * s.ex + (b.y - s.y) * s.ey) / s.l2;
        u = u < 0 ? 0 : u > 1 ? 1 : u;
        const cx = s.x + s.ex * u, cy = s.y + s.ey * u;
        if (b.shot && b.z > s.za + (s.zb - s.za) * u) continue; // only a cannon shot clears the walls
        bump(b, cx, cy, R, s.e, 0, 0, "wall");
      }
    }

    // ---------- height ----------
    // Settled after the ball has moved, so a ball that has just reached the ferry is on it before the water is checked
    const deck = deckAt(h, b.x, b.y);
    b.carried = !deck && !b.air && overFerry(h, b.x, b.y, t);
    const fl = deck || b.air && b.vz > 0 ? -1 : onFloe(h, b.x, b.y, t), tur = !deck && (fl >= 0 || onTurtle(h, b.x, b.y, t)), solid = deck || b.carried || tur || (b.air && overFerry(h, b.x, b.y, t)), gz = solid ? (deck ? heightAt(h, b.x, b.y, t) : 0) : -1e9;
    b.floe = fl;
    if (!b.air) {
      const free = b.z + b.vz * DT - 0.5 * GRAV * (h.grav || 1) * DT * DT;
      if (b.state === "roll" && gz < free - 0.02) b.air = true;
      else if (!solid) b.air = true;
      else { b.vz = b.state === "roll" ? Math.max(-400, Math.min(400, (gz - b.z) / DT)) : 0; b.z = gz; }
    }
    if (b.air) {
      if (b.state === "rest") kickOff(b);
      b.vz -= GRAV * (h.grav || 1) * DT; b.z += b.vz * DT;
      if (solid && b.z <= gz) {
        if (b.z < gz - 7) { b.state = "splash"; return; } // hit the side of the pier
        b.z = gz;
        if (b.vz < -75) { if (-b.vz > b.hit) { b.hit = -b.vz; b.bump = "land"; } b.vz *= -0.36; b.vx *= 0.86; b.vy *= 0.86; }
        else { b.air = false; b.vz = 0; b.shot = false; }
      }
    }
    const sea = seaLevel(h, t);
    if (b.z < sea + 1 && (!solid || h.tide)) { b.state = "splash"; b.vx = b.vy = 0; return; }

    if (h.cannon && !b.air && !b.shot && Math.hypot(b.x - h.cannon.x, b.y - h.cannon.y) < h.cannon.r && Math.hypot(b.vx, b.vy) < 520) {
      b.state = "loaded"; b.x = h.cannon.x; b.y = h.cannon.y; b.vx = b.vy = 0; return;
    }

    if (h.swing && !b.air && !b.shot && !(b.skipPipe > 0) && Math.hypot(b.x - h.swing.x, b.y - h.swing.y) < h.swing.r && Math.hypot(b.vx, b.vy) < 480) { b.state = "loaded"; b.hold = 0; b.vx = b.vy = 0; return; }

    if (h.pipes && !b.air && !(b.skipPipe > 0)) for (let i = 0; i < h.pipes.length; i++) { const p = h.pipes[i]; if (p.dock && gondolaAt(h.gondola, t) > 0.002) continue; if (Math.hypot(b.x - p.in[0], b.y - p.in[1]) < p.r) { b.state = "pipe"; b.pipe = i; b.wait = p.wait || 0.9; b.push = Math.max(p.min || 150, Math.min(p.max || 330, Math.hypot(b.vx, b.vy) * 0.8)); b.vx = b.vy = 0; b.event = "gulp"; return; } }

    // ---------- cup ----------
    const cx = h.cup[0] - b.x, cy = h.cup[1] - b.y, cd = Math.hypot(cx, cy);
    if (cd < CUP && b.z < heightAt(h, h.cup[0], h.cup[1], t) + 5) {
      const v = Math.hypot(b.vx, b.vy);
      if (v < SINK_SPEED * (1 - 0.45 * (cd / CUP))) { b.state = "sunk"; b.vx = b.vy = b.vz = 0; b.x = h.cup[0]; b.y = h.cup[1]; b.air = false; return; }
      if (!b.air) { b.vx += (cx / (cd || 1)) * 900 * DT; b.vy += (cy / (cd || 1)) * 900 * DT; } // lip
    }

    if (b.state === "roll" && !b.air) {
      // at rest when it has barely moved for a while, which also covers a ball leaning on a wall on a slope
      b.pt += DT;
      if (b.pt >= 0.35) {
        const still = b.carried || b.turning || b.floe >= 0 ? Math.hypot(b.vx, b.vy) < 3 : Math.hypot(b.x - b.px, b.y - b.py) < 0.9;
        b.px = b.x; b.py = b.y; b.pt = 0;
        if ((still && !(b.st && b.st.some((s) => s[2] || s[3]))) || b.age > 14) {
          b.vx = b.vy = b.vz = 0; b.state = "rest";
          if (deck && !b.carried && !b.turning && !b.wet && !(deck && (deck.sandbar || deck.leaf))) { b.sx = b.x; b.sy = b.y; }
        }
      }
    }
  }
  // ----- the cloud nine -----
  function warp(h, b) { if (b.air || b.skipPipe > 0 || b.state !== "roll") return; for (const w of h.warps) for (const [p, q] of [[w.a, w.b], [w.b, w.a]]) if (Math.hypot(b.x - p[0], b.y - p[1]) < w.r) { const v = Math.hypot(b.vx, b.vy); if (v < 8) return; b.from = p; b.to = q; b.x = q[0]; b.y = q[1]; b.z = heightAt(h, q[0], q[1], 0); const k = Math.max(1, 90 / v); b.vx *= k; b.vy *= k; b.skipPipe = 0.4; b.event = "warp"; b.warpC = w.c; return; } }
  function toSafe(h, b, t) { b.saw = undefined; b.wet = false; b.floe = -1; if (h.seesaw) h.seesaw.k = seesawUp(h.seesaw, b.sy); b.x = b.sx; b.y = b.sy; b.vx = b.vy = b.vz = 0; b.state = "rest"; b.air = b.carried = b.shot = b.turning = false; b.z = heightAt(h, b.x, b.y, t || 0); }

  PP.mod = { roll: 1, wx: 0, sky: "" }; PP.skyOf = (h) => (PP.mod.sky === "night" ? (/lava|space/.test(h.mood) ? h.mood : /sky|sunset/.test(h.mood) ? "starlit" : "night") : PP.mod.sky === "rain" && !/snow|frost|aurora|sky|sunset|space/.test(h.mood) ? "rain" : h.mood); // the day's twist: how fast the greens are, and a breeze across them
  Object.assign(PP, { R, CUP, VMAX, DT, WALL, SEA, MAX_STROKES, inPoly, inRect, smooth, ferryX, sweepAngle, tiltOf, seaLevel, tentacle, cannonAngle, bridgeUp, swingAt, turtleUp, onTurtle, jetOn, jetSoon, flowAt, liftZ, floeX, onFloe, gondolaAt, gustAt, seesawUp, boulderAt, ringAngle, slideX, tableAngle, lift, heightAt, deckAt, overFerry, prepare, newBall, strike, shove, solid, knock, fire, step, toSafe });
})(typeof window !== "undefined" ? window : globalThis);
