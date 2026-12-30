/* Pier Putt: small building blocks for the 3D scene. Everything is made in code, so there are no model or picture files to load.
   Course x, y become scene x, z (centred on 0) and height becomes y. */
(function (G) {
  "use strict";
  const PP = G.PP, T = G.THREE, CX = 180, CY = 300;
  const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const col = (() => { const m = new Map(); return (h) => { if (h.isColor) return h; if (!m.has(h)) m.set(h, new T.Color(h)); return m.get(h); }; })();

  // Collects many small shapes into one mesh, so a whole hole draws in a few calls
  class Kit {
    constructor() { this.pos = []; this.nor = []; this.col = []; this.uv = []; }
    add(g, color, o = {}) {
      g = g.index ? g.toNonIndexed() : g;
      const M = new T.Matrix4(), q = new T.Quaternion();
      if (o.q) q.copy(o.q); else q.setFromEuler(new T.Euler(o.rx || 0, o.ry || 0, o.rz || 0, "YXZ"));
      const s = o.s === undefined ? 1 : o.s, S = Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s);
      M.compose(new T.Vector3(o.x || 0, o.y || 0, o.z || 0), q, S);
      if (o.m) M.premultiply(o.m);
      const N = new T.Matrix3().getNormalMatrix(M), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, v = new T.Vector3(), c = col(color), c2 = o.c2 && col(o.c2), tmp = new T.Color();
      let lo = 1e9, hi = -1e9; if (c2) for (let i = 0; i < p.count; i++) { lo = Math.min(lo, p.getY(i)); hi = Math.max(hi, p.getY(i)); }
      for (let i = 0; i < p.count; i++) {
        const py = p.getY(i); v.fromBufferAttribute(p, i).applyMatrix4(M); this.pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); this.nor.push(v.x, v.y, v.z);
        const k = c2 ? tmp.copy(c2).lerp(c, (py - lo) / (hi - lo || 1)) : c; this.col.push(k.r, k.g, k.b);
        this.uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
      }
      return this;
    }
    // one flat four-sided face, corners in order, uv taken from the ground plan
    quad(a, b, c, d, color, uvs) {
      const A = new T.Vector3(...a), e = (p) => new T.Vector3(...p).sub(A), n = e(b).cross(e(c)).add(e(c).cross(e(d))).normalize();
      const k = col(color), P = [a, b, c, a, c, d], U = uvs ? [uvs[0], uvs[1], uvs[2], uvs[0], uvs[2], uvs[3]] : null;
      P.forEach((q, i) => { this.pos.push(...q); this.nor.push(n.x, n.y, n.z); this.col.push(k.r, k.g, k.b); if (U) this.uv.push(...U[i]); else this.uv.push(q[0], q[2]); });
      return this;
    }
    get size() { return this.pos.length; }
    mesh(mat, cast = true, receive = true) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(this.pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(this.nor, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(this.col, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
      const m = new T.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = receive; return m;
    }
  }

  // ---------- pictures drawn in code ----------
  function canvasTex(w, h, draw, rep) {
    const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; } return t;
  }
  const tex = {}, get = (k, f) => tex[k] || (tex[k] = f());
  const grain = (c, w, h, n, a, r) => { for (let i = 0; i < n; i++) { c.fillStyle = r() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,20,10,${a})`; c.fillRect(r() * w, r() * h, 1 + r() * 1.6, 1 + r() * 1.6); } };
  // All ground pictures are near white, so the colour of each hole tints them. One tile covers 128 course units.
  const TEX = {
    felt: () => get("felt", () => canvasTex(512, 512, (c, w, h) => { const r = rng(5); c.fillStyle = "#fff"; c.fillRect(0, 0, w, h); c.fillStyle = "#e6eee6"; for (let i = -1; i < 5; i++) { c.beginPath(); c.moveTo(i * 256, 0); c.lineTo(i * 256 + 128, 0); c.lineTo(i * 256 - 128, h); c.lineTo(i * 256 - 256, h); c.fill(); } grain(c, w, h, 26000, 0.07, r); }, true)),
    sand: () => get("sand", () => canvasTex(512, 512, (c, w, h) => { const r = rng(9); c.fillStyle = "#fbf6ee"; c.fillRect(0, 0, w, h); grain(c, w, h, 30000, 0.1, r); c.lineWidth = 3; for (let i = 0; i < 16; i++) { c.strokeStyle = i % 2 ? "rgba(120,80,30,.07)" : "rgba(255,255,255,.35)"; c.beginPath(); for (let x = 0; x <= w; x += 8) c.lineTo(x, i * 32 + 7 * Math.sin((x / w) * Math.PI * 4 + i * 2.1)); c.stroke(); } }, true)),
    planks: () => get("planks", () => canvasTex(512, 512, (c, w, h) => {
      const r = rng(31);
      for (let y = 0; y < 8; y++) { const j = r() * w; for (let k = -1; k < 2; k++) { const v = 205 + r() * 50; c.fillStyle = `rgb(${v | 0},${(v * 0.965) | 0},${(v * 0.91) | 0})`; c.fillRect(j + k * 256 * 2 - 256, y * 64, 512, 64); }
        for (let i = 0; i < 26; i++) { c.strokeStyle = `rgba(70,30,10,${0.05 + r() * 0.09})`; c.lineWidth = 1 + r(); const gy = y * 64 + 4 + r() * 56; c.beginPath(); c.moveTo(0, gy); c.bezierCurveTo(w * 0.3, gy + r() * 8 - 4, w * 0.6, gy + r() * 8 - 4, w, gy); c.stroke(); }
        c.fillStyle = "rgba(45,18,6,.55)"; c.fillRect(0, y * 64 + 61, w, 3); c.fillStyle = "rgba(255,255,255,.25)"; c.fillRect(0, y * 64, w, 2); c.fillStyle = "rgba(45,18,6,.5)"; c.fillRect((j + 256) % w, y * 64, 3, 64);
        for (const o of [-10, 12]) for (const q of [14, 48]) { c.beginPath(); c.arc(((j + 257 + o) % w + w) % w, y * 64 + q, 2.6, 0, 7); c.fill(); } }
    }, true)),
    stone: () => get("stone", () => canvasTex(512, 512, (c, w, h) => { const r = rng(77); c.fillStyle = "#8d939c"; c.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) { const v = 205 + r() * 48, X = x * 128 + (y % 2) * 64; c.fillStyle = `rgb(${v | 0},${v | 0},${(v * 1.0) | 0})`; c.beginPath(); c.roundRect(X + 3, y * 64 + 3, 122, 58, 9); c.fill(); if (X < 0) { c.beginPath(); c.roundRect(X + w + 3, y * 64 + 3, 122, 58, 9); c.fill(); } } grain(c, w, h, 16000, 0.09, r); }, true)),
    snow: () => get("snow", () => canvasTex(512, 512, (c, w, h) => { const r = rng(12); c.fillStyle = "#fdfeff"; c.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { const x = r() * w, y = r() * h, q = 40 + r() * 80; for (const X of [x, x - w, x + w]) for (const Y of [y, y - h, y + h]) { const g = c.createRadialGradient(X, Y, 0, X, Y, q); g.addColorStop(0, i % 2 ? "rgba(150,185,215,.16)" : "rgba(255,255,255,.5)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(X - q, Y - q, q * 2, q * 2); } } grain(c, w, h, 14000, 0.09, r); c.fillStyle = "#fff"; for (let i = 0; i < 260; i++) c.fillRect(r() * w, r() * h, 2, 2); }, true)),
    ice: () => get("ice", () => canvasTex(512, 512, (c, w, h) => { const r = rng(21); c.fillStyle = "#e4f4fb"; c.fillRect(0, 0, w, h); for (let i = 0; i < 30; i++) { const x = r() * w, y = r() * h, q = 50 + r() * 90; for (const X of [x, x - w, x + w]) for (const Y of [y, y - h, y + h]) { const g = c.createRadialGradient(X, Y, 0, X, Y, q); g.addColorStop(0, i % 2 ? "rgba(110,180,215,.3)" : "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(X - q, Y - q, q * 2, q * 2); } } for (let i = 0; i < 34; i++) { c.strokeStyle = `rgba(255,255,255,${0.35 + r() * 0.5})`; c.lineWidth = 0.8 + r() * 2.4; let x = r() * w, y = r() * h; const p = [[x, y]]; for (let j = 0; j < 4; j++) p.push([(x += r() * 120 - 60), (y += r() * 110 - 55)]); for (const ox of [0, -w, w]) for (const oy of [0, -h, h]) { c.beginPath(); p.forEach((q, k) => (k ? c.lineTo(q[0] + ox, q[1] + oy) : c.moveTo(q[0] + ox, q[1] + oy))); c.stroke(); } } c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 1; for (let i = 0; i < 40; i++) { c.beginPath(); c.arc(60 + r() * 392, 60 + r() * 392, 10 + r() * 46, r() * 6, r() * 6 + 1.4); c.stroke(); } }, true)),
    moon: () => get("moon", () => canvasTex(512, 512, (c, w, h) => { const r = rng(64); c.fillStyle = "#eceef4"; c.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { const x = r() * w, y = r() * h, q = i < 8 ? 26 + r() * 26 : 5 + r() * 14; for (const X of [x, x - w, x + w]) for (const Y of [y, y - h, y + h]) { c.beginPath(); c.arc(X, Y, q, 0, 7); c.fillStyle = "rgba(70,70,110,.16)"; c.fill(); c.beginPath(); c.arc(X + q * 0.12, Y + q * 0.14, q * 0.82, 0, 7); c.fillStyle = "rgba(255,255,255,.2)"; c.fill(); c.lineWidth = Math.max(1.5, q * 0.1); c.strokeStyle = "rgba(255,255,255,.55)"; c.beginPath(); c.arc(X, Y, q, 0.4, 2.6); c.stroke(); } } grain(c, w, h, 24000, 0.1, r); }, true)),
    soft: () => get("soft", () => canvasTex(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,.45)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 64, 64); })),
  };

  // Where two edges of an outline meet once each is moved out by its own distance
  function corner(a, b, c, d1, d2, sg) {
    const nr = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(sg * (q[1] - p[1])) / l, (-sg * (q[0] - p[0])) / l, (q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
    const n1 = nr(a, b), n2 = nr(b, c), cr = n1[2] * n2[3] - n1[3] * n2[2];
    if (Math.abs(cr) < 0.02) return { a: [b[0] + n1[0] * d1, b[1] + n1[1] * d1], b: [b[0] + n2[0] * d2, b[1] + n2[1] * d2] };
    const px = b[0] + n1[0] * d1, py = b[1] + n1[1] * d1, qx = b[0] + n2[0] * d2, qy = b[1] + n2[1] * d2, u = ((qx - px) * n2[3] - (qy - py) * n2[2]) / cr, P = [px + n1[2] * u, py + n1[3] * u];
    return { a: P, b: P };
  }
  function rim(poly, open, d) { // for each edge: the two ends of that edge moved out by d (open edges stay put)
    let area = 0; const n = poly.length; poly.forEach((p, i) => { const q = poly[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; });
    const sg = area > 0 ? 1 : -1, D = (i) => (open.includes(i) ? 0 : d), at = poly.map((p, i) => corner(poly[(i + n - 1) % n], p, poly[(i + 1) % n], D((i + n - 1) % n), D(i), sg));
    return poly.map((p, i) => [at[i].b, at[(i + 1) % n].a]);
  }
  const V = (x, y, z) => [x - CX, z, y - CY]; // course point to scene point

  // Ground: cut an outline into small squares and lift each corner, so slopes are smooth
  function clip(poly, x0, y0, x1, y1) {
    const cut = (P, f, g) => { const o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], u = f(a), v = f(b); if (u >= 0) o.push(a); if (u >= 0 !== v >= 0) { const k = u / (u - v); o.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); } } return o; };
    let P = poly; for (const f of [(p) => p[0] - x0, (p) => x1 - p[0], (p) => p[1] - y0, (p) => y1 - p[1]]) { P = cut(P, f); if (P.length < 3) return []; } return P;
  }
  const clampv = (v, a, b) => Math.min(b, Math.max(a, v));
  function ground(h, d, mat, cell) {
    const pos = [], nor = [], uv = [], cl = [], xs = d.poly.map((p) => p[0]), ys = d.poly.map((p) => p[1]);
    const put = (x, y) => { const z = PP.lift(h, x, y), e = 0.6; pos.push(x - CX, z, y - CY); const gx = (PP.lift(h, x + e, y) - PP.lift(h, x - e, y)) / (2 * e), gy = (PP.lift(h, x, y + e) - PP.lift(h, x, y - e)) / (2 * e), l = Math.hypot(gx, 1, gy); nor.push(-gx / l, 1 / l, -gy / l); uv.push(x / 128, -y / 128); const s = Math.hypot(gx, gy), v = clampv(1 + z * 0.008 - gx * 0.3 - gy * 0.35 - s * 0.3, 0.6, 1.25); cl.push(v, v, v); };
    const holed = (P) => (d.hole ? d.hole : null);
    for (let x = Math.floor(Math.min(...xs) / cell) * cell; x < Math.max(...xs); x += cell) for (let y = Math.floor(Math.min(...ys) / cell) * cell; y < Math.max(...ys); y += cell) {
      const P = clip(d.poly, x, y, x + cell, y + cell); if (P.length < 3) continue;
      const c = [x + cell / 2, y + cell / 2], H = holed(P);
      let tris, pts = P;
      if (H && Math.hypot(c[0] - H[0][0], c[1] - H[0][1]) < 400) { const Q = clip(H, x, y, x + cell, y + cell); if (Q.length >= 3) { const A = (q) => Math.abs(T.ShapeUtils.area(q.map((p) => new T.Vector2(...p)))); if (A(Q) > A(P) - 0.5) continue; // the pool's edge: keep the part outside by fine pieces
        const s = cell / 4; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const X = x + i * s, Y = y + j * s; if (!PP.inPoly(H, X + s / 2, Y + s / 2) && PP.inPoly(d.poly, X + s / 2, Y + s / 2)) for (const [p, q] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) put(X + p * s, Y + q * s); } continue; } }
      tris = T.ShapeUtils.triangulateShape(pts.map((p) => new T.Vector2(...p)), []);
      for (const t of tris) { const [a, b, e] = t.map((i) => pts[i]), up = (b[0] - a[0]) * (e[1] - a[1]) - (b[1] - a[1]) * (e[0] - a[0]) < 0; for (const p of up ? [a, b, e] : [a, e, b]) put(p[0], p[1]); }
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new T.Float32BufferAttribute(cl, 3));
    const m = new T.Mesh(g, mat); m.receiveShadow = true; m.castShadow = false; return m;
  }

  // Shapes reused by many props
  const SH = {
    box: () => new T.BoxGeometry(1, 1, 1), cyl: (n = 14, a = 1, b = 1) => new T.CylinderGeometry(a, b, 1, n), ball: (n = 14) => new T.SphereGeometry(1, n, Math.max(6, (n * 0.7) | 0)),
    cone: (n = 14) => new T.ConeGeometry(1, 1, n), rock: (d = 1) => new T.IcosahedronGeometry(1, d), torus: (r = 0.2, n = 18) => new T.TorusGeometry(1, r, 8, n),
  };
  const lathe = (pts, n = 24) => new T.LatheGeometry(pts.map((p) => new T.Vector2(p[0], p[1])), n);
  function rod(kit, a, b, r, color, n = 8) { // a round bar between two scene points
    const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()), m = A.add(B).multiplyScalar(0.5);
    kit.add(SH.cyl(n), color, { x: m.x, y: m.y, z: m.z, q, s: [r, d.length(), r] });
  }
  PP.K = { Kit, rng, col, TEX, canvasTex, rim, V, ground, SH, lathe, rod, CX, CY };
})(window);
