/* Pier Putt: light, colour and scenery for each hole. */
(function (G) {
  "use strict";
  const PP = G.PP, T = G.THREE, P = PP.props, C = PP.PAL, { SH, rod, CX, CY } = PP.K, H = Math.PI / 2;
  // sun: direction the light comes from. sky: top, horizon. sea: deep, shallow.
  PP.MOODS = {
    morning: { sun: [-0.62, 0.72, 0.36], light: "#ffe2b8", power: 3.1, hemi: ["#cfeefa", "#6f9a86", 1.25], sky: ["#5fc3df", "#ffe9c9"], sea: ["#1c8ea6", "#7fdcd3"], fog: "#ccecea", exposure: 1.0 },
    noon: { sun: [-0.4, 0.86, 0.3], light: "#fff3dd", power: 3.3, hemi: ["#c8ecff", "#6c9a82", 1.3], sky: ["#2f9fdc", "#d5f3fa"], sea: ["#0f7fae", "#57d0d2"], fog: "#bfe9f2", exposure: 1.0 },
    afternoon: { sun: [0.62, 0.66, 0.3], light: "#ffe6b0", power: 3.2, hemi: ["#c9eaf5", "#a08a62", 1.2], sky: ["#3fa9d6", "#ffeccb"], sea: ["#138aa8", "#83ddc9"], fog: "#d9ecdf", exposure: 1.0 },
    golden: { sun: [0.7, 0.56, 0.24], light: "#ffd39a", power: 3.7, hemi: ["#ffe0c4", "#7f8a90", 1.55], sky: ["#5c9fce", "#ffc48a"], sea: ["#177d9c", "#7fd0c0"], fog: "#f6cfa6", exposure: 1.12 },
    dusk: { sun: [0.66, 0.4, -0.18], light: "#ff9f86", power: 2.3, hemi: ["#a58ad0", "#3a3f6a", 1.35], sky: ["#3b3a78", "#ff9d7c"], sea: ["#3b4287", "#a672a8"], fog: "#a4719a", exposure: 1.3, night: 0.6 },
    night: { sun: [-0.5, 0.72, -0.1], light: "#b9ceff", power: 2.1, hemi: ["#5a6fc0", "#1f2548", 1.35], sky: ["#0c1440", "#39457f"], sea: ["#121d4e", "#3f6fa6"], fog: "#1d2857", exposure: 1.45, night: 1 },
  };
  Object.assign(PP.MOODS, {
    sky: { sun: [-0.45, 0.76, 0.38], light: "#fff2d2", power: 2.7, hemi: ["#dff0ff", "#b9cfe8", 1.35], sky: ["#3f9be6", "#d8effc"], sea: ["#6db7ec", "#ffffff"], fog: "#d3ebfb", exposure: 1.0, air: 1 },
    sunset: { sun: [0.55, 0.5, 0.3], light: "#ffc48e", power: 2.7, hemi: ["#ffd9d2", "#a583c4", 1.35], sky: ["#7a6fd0", "#ffc7a6"], sea: ["#c77bb6", "#ffe3cf"], fog: "#f4b9b4", exposure: 1.0, air: 1 },
    starlit: { sun: [-0.45, 0.74, 0.32], light: "#c3d2ff", power: 2.1, hemi: ["#7383d8", "#4a4f8a", 1.4], sky: ["#0d1548", "#55599f"], sea: ["#172058", "#8f9ad6"], fog: "#3c4386", exposure: 1.3, night: 1, air: 1 },
    space: { sun: [-0.5, 0.66, 0.42], light: "#dfe6ff", power: 2.3, hemi: ["#9aa4ff", "#46307c", 1.15], sky: ["#0a0820", "#2b1a5c"], sea: ["#0b0826", "#5a2f9c"], fog: "#150f38", exposure: 1.15, night: 1, air: 2 },
    snow: { sun: [-0.5, 0.72, 0.34], light: "#fff3dc", power: 2.35, hemi: ["#d9ecff", "#8fb4cc", 1.35], sky: ["#5aa6d6", "#e4f3fb"], sea: ["#1d6f97", "#8fd6e4"], fog: "#dbeef7", exposure: 1.08, snow: 1 },
    frost: { sun: [0.56, 0.44, 0.34], light: "#ffc9a0", power: 2.5, hemi: ["#ffdfe6", "#7f86b4", 1.35], sky: ["#7a86c8", "#ffd2bd"], sea: ["#3c5a94", "#c9a9c9"], fog: "#f0cbc8", exposure: 0.95, snow: 0.6 },
    aurora: { sun: [-0.42, 0.7, 0.38], light: "#a9d8ff", power: 1.75, hemi: ["#7fe0cf", "#3a3f8c", 1.35], sky: ["#0b1440", "#1d5a6e"], sea: ["#0b2350", "#2f8f96"], fog: "#1b4a62", exposure: 1.2, night: 1, aurora: 1, snow: 0.7 },
    rain: { sun: [-0.32, 0.86, 0.3], light: "#dfe9f2", power: 1.35, hemi: ["#c3d2de", "#6a7a80", 1.75], sky: ["#6f8494", "#b9c7cd"], sea: ["#2b5f70", "#7fb3b5"], fog: "#aebec6", exposure: 1.0 },
    jungle: { sun: [-0.5, 0.78, 0.36], light: "#fff0c4", power: 3.2, hemi: ["#d4f3dc", "#5f8f5a", 1.3], sky: ["#4fbfc4", "#e9f6d0"], sea: ["#0f8d8a", "#7be0bf"], fog: "#c9ecd8", exposure: 1.02 },
    lava: { sun: [0.5, 0.62, -0.25], light: "#ffb089", power: 2.5, hemi: ["#a86a70", "#ff6a2a", 1.25], sky: ["#2a1a30", "#d9562f"], sea: ["#8c1a08", "#ff8a26"], fog: "#7a2f28", exposure: 1.22, night: 0.6, foam: "#ffd45a", lava: true },
  });
  const at = (x, y) => [x - CX, y - CY]; // course to scene
  PP.LOOKS = {
    slipway: { surface: "felt", tint: "#62c46f", accent: C.coral, build(k, r, s) {
      P.town(k, -400, r); s.boat(110, 190, -0.5, 1.5, C.coral); s.boat(20, 118, 1.3, 1.05, C.sun); s.sail(-250, -210, 0.7, 1.15, C.teal); s.sail(262, 250, -0.4, 1.0, "#fff6e6", C.coral);
      for (const [x, y] of [[4, 420], [356, 300], [4, 230]]) P.barrel(k, x - CX, y - CY, 7, 17, 0); P.crate(k, 190, -60, 17, 17, 15, 0); P.crate(k, 191, -39, 13, 13, 12, 0);
      for (let i = 0; i < 3; i++) k.add(new T.TorusGeometry(8, 1.7, 7, 20), C.rope, { x: -90, y: 1 + i * 2.6, z: 286, rx: H });
    } },
    ferry: { surface: "felt", tint: "#54bd68", accent: C.teal, build(k, r, s) {
      P.town(k, -420, r); s.sail(-262, -60, 0.4, 1.15, C.coral); s.boat(250, 60, -0.6, 1.3, C.sun); s.sail(300, -230, -0.5, 0.95, C.teal, C.coral);
      for (const [x, z] of [[-161, 90], [161, 90], [-161, -40], [161, -40]]) { P.lantern(k, x, 0, z, 30); }
      P.barrel(k, -160, 190, 7, 17); P.barrel(k, -160, 172, 6, 14); P.crate(k, 160, 190, 16, 16, 14);
    }, glow: [[-161, 36, 90], [161, 36, 90], [-161, 36, -40], [161, 36, -40]] },
    buoys: { surface: "felt", tint: "#3fb1a4", accent: C.sun, build(k, r, s) {
      P.town(k, -430, r); s.sail(-255, 120, 0.3, 1.2, C.teal, C.coral); s.boat(248, 210, -0.8, 1.3, C.coral); s.float(-230, -90, C.coral); s.float(236, -20, C.sun); s.float(-222, 250, C.sun); s.float(214, 120, C.coral);
      for (let i = 0; i < 4; i++) k.add(new T.TorusGeometry(9, 3, 8, 20), i % 2 ? C.cream : C.coral, { x: i < 2 ? -160 : 160, y: 3 + (i % 2) * 5.6, z: 30, rx: H });
    } },
    castle: { surface: "sand", tint: "#f6dca0", accent: C.teal, border: "sand", build(k, r, s) {
      s.beach(); for (const [x, z, h] of [[-226, -190, 92], [-196, -232, 74], [218, -210, 98], [236, 60, 84], [-232, 120, 80]]) P.palm(k, x, z, h, r, -2);
      P.umbrella(k, -196, 214, -2, C.coral); P.umbrella(k, 206, 170, -2, C.teal); for (const [x, z, c] of [[-206, 240, C.teal], [212, 200, C.sun]]) k.add(SH.box(), c, { x, y: -1, z, ry: 0.3, s: [22, 1.4, 44] });
      P.crab(k, -196, 20, -2, 0.7); P.crab(k, 196, -60, -2, -0.6); k.add(PP.K.lathe([[0, 0], [7, 0], [9, 14], [8, 14], [6.5, 1], [0, 1]], 18), C.teal, { x: 198, y: -2, z: 10 }); rod(k, [205, -2, 24], [214, 16, 30], 0.9, C.wood); k.add(SH.box(), C.coral, { x: 203, y: -1, z: 20, ry: 0.6, rz: 0.5, s: [7, 1, 9] });
      for (const x of [-42, 42]) for (const z of [-158, -100]) P.flagpole(k, x, 58, z, 20, z < -120 ? C.coral : C.sun);
    } },
    tide: { surface: "felt", tint: "#6cc271", accent: C.sun, build(k, r, s) {
      for (const [x, z, q] of [[-150, 20, 26], [170, 60, 22], [-210, -70, 34], [225, -80, 30], [120, -10, 12], [-110, 70, 11], [-240, 190, 26], [235, 210, 24]]) s.rock(k, x, z, q, r);
      s.islet(-250, -330, 80, 3); s.islet(250, -350, 95, 4); s.boat(-215, 90, 0.5, 1.2, C.teal); P.palm(k, 166, 238, 70, r, 0); P.palm(k, -166, -226, 78, r, 0);
      P.crab(k, -84, 126, 11, 0.4);
    } },
    cannon: { surface: "stone", tint: "#b9c3b0", accent: C.brick, build(k, r, s) {
      for (const [x, z, q] of [[-150, -250, 34], [150, -262, 30], [-200, 20, 28], [210, -20, 32], [225, 170, 24], [-222, 180, 28]]) s.rock(k, x, z, q, r); s.islet(-255, -400, 90, 4); s.islet(235, -420, 100, 5);
      s.sail(-190, -120, 0.9, 1.25, C.dark, C.cream); s.sail(210, -170, -0.7, 1.1, C.brick, C.cream);
      for (const [x, z] of [[-152, 236], [-152, 160], [152, 236], [152, 160]]) P.barrel(k, x, z, 7, 17); for (let i = 0; i < 6; i++) k.add(SH.ball(12), C.iron, { x: 58 + (i % 3) * 8 + (i > 2 ? 4 : 0), y: i > 2 ? 9.6 : 4, z: 142, s: 4 });
      P.flagpole(k, -86, 0, -165, 60, C.brick);
    } },
    deck: { surface: "planks", tint: "#d8a06a", accent: C.teal, ship: true, build(k, r, s) { s.islet(-280, -380, 110, 5); s.islet(290, -420, 90, 3); s.sail(-262, -120, 0.5, 1.1, C.coral); s.sail(268, 90, -0.5, 1.15, C.teal, C.coral); s.rock(k, 250, -210, 28, r); } },
    lighthouse: { surface: "felt", tint: "#3f9a74", accent: C.coral, build(k, r, s) {
      for (const [x, z, q] of [[-196, 150, 36], [200, 168, 40], [-190, -150, 42], [186, -176, 38], [-225, 20, 26], [230, 0, 28], [120, 262, 20], [-120, 258, 18]]) s.rock(k, x, z, q, r); s.boat(-222, 226, 0.5, 1.25, C.sun); s.sail(240, -290, -0.5, 1.1, C.coral);
      for (const p of PP.LOOKS.lighthouse.lamps) P.lantern(k, p[0], 0, p[1], 28);
    }, lamps: [[-158, 124], [158, 124], [-158, -100], [158, -100], [-88, -240], [88, -240], [-80, 262], [80, 262]] },
    leap: { surface: "felt", tint: "#4fbf86", accent: C.sun, build(k, r, s) {
      s.islet(-255, -330, 90, 4); s.islet(262, -360, 100, 5); for (const [x, z, q] of [[-190, -110, 26], [196, -70, 30], [-150, 40, 14], [160, 52, 13], [230, 200, 26], [-226, 170, 24]]) s.rock(k, x, z, q, r); s.sail(-262, 20, 0.5, 1.15, C.coral, C.teal); s.boat(214, 100, -0.7, 1.25, C.teal);
      P.barrel(k, 162, 190, 7, 17); P.barrel(k, 162, 172, 6, 14); P.flagpole(k, -72, -2, 74, 44, C.coral); P.flagpole(k, 72, -2, 74, 44, C.coral);
    } },
    windmill: { surface: "felt", tint: "#79c95c", accent: C.coral, build(k, r, s) {
      P.town(k, -430, r); for (const x of [-159, 159]) for (const z of [-200, -120, 90, 170, 215]) P.planter(k, x, z, 6, r); s.boat(-240, 60, 0.4, 1.3, C.sun); s.sail(250, 10, -0.4, 1.15, C.teal, C.coral); s.boat(238, 250, -0.8, 1.1, C.coral); P.barrel(k, 160, 20, 7, 17); P.crate(k, -160, 10, 17, 17, 15);
    } },
    dock: { surface: "stone", tint: "#c9cfca", accent: C.sun, build(k, r, s) {
      k.add(SH.box(), "#9aa3a6", { x: 0, y: PP.SEA + 10, z: -470, s: [1100, 42, 200], c2: "#5f686c" }); const cs = [[C.coral, "#d8452b"], [C.teal, "#156f7a"], [C.sun, "#dba520"], ["#f1ead9", "#cfc5ae"], ["#5b7fb5", "#446596"]]; for (let i = 0; i < 11; i++) for (let j = 0; j < 1 + ((i * 5) % 3); j++) { const c = cs[(i * 3 + j * 2) % 5], q = new PP.K.Kit(); P.container(q, 74, 32, 30, c[0], c[1]); for (let v = 0; v < q.pos.length; v += 3) { q.pos[v] += -400 + i * 80; q.pos[v + 1] += PP.SEA + 30 + j * 31; q.pos[v + 2] += -400 - (i % 2) * 40; } k.pos.push(...q.pos); k.nor.push(...q.nor); k.col.push(...q.col); k.uv.push(...q.uv); }
      P.crane(k, -210, -350, 1.5, 0.5, C.coral); P.crane(k, 190, -356, 1.6, -0.5, C.sun); s.boat(-236, 60, 0.3, 1.5, C.coral); s.boat(240, 180, -0.5, 1.3, C.teal); s.float(-218, -120, C.coral); s.float(222, -60, C.sun);
      for (const [x, z] of [[-160, 200], [160, 200], [-160, 20], [160, 20]]) P.bollard(k, x, z, 7, 0, C.sun); P.crate(k, 161, 110, 16, 16, 15); P.barrel(k, -160, 110, 7, 17);
    } },
    market: { surface: "planks", tint: "#dcae7c", accent: C.teal, build(k, r, s) {
      P.town(k, -420, r); P.stall(k, -178, 180, H, C.coral, r); P.stall(k, -178, 60, H, C.sun, r); P.stall(k, -178, -70, H, C.teal, r); P.stall(k, 178, 200, -H, C.teal, r); P.stall(k, 178, 40, -H, C.coral, r); P.stall(k, 178, -100, -H, C.sun, r); for (const x of [-1, 1]) k.add(SH.box(), "#c08450", { x: x * 178, y: -2, z: 40, s: [48, 3, 400], c2: "#9a6238" });
      s.boat(-250, 130, 0.2, 1.4, C.sun); s.boat(254, 110, -0.3, 1.35, C.coral); s.sail(-268, -190, 0.5, 1.1, C.teal);
    } },
    drawbridge: { surface: "felt", tint: "#55b972", accent: C.brick, build(k, r, s) {
      P.town(k, -430, r); for (const x of [-78, 78]) for (const z of [47, -58]) P.gate(k, x, z, C.brick); s.boat(-236, 200, 0.4, 1.3, C.coral); s.boat(242, -190, -0.6, 1.2, C.sun); s.float(-232, -160, C.sun); P.barrel(k, -160, 170, 7, 17); P.crate(k, 160, 170, 17, 17, 15); P.crate(k, 160, -150, 16, 16, 14);
    } },
    capstan: { surface: "planks", tint: "#d39c66", accent: C.teal, build(k, r, s) {
      s.islet(-262, -350, 95, 4); s.islet(262, -370, 90, 4); s.sail(-248, -120, 0.4, 1.2, C.coral); s.sail(256, 190, -0.5, 1.15, C.teal, C.coral); s.boat(-240, 190, 0.6, 1.3, C.sun); s.rock(k, 240, -90, 26, r); P.anchor(k, 118, 196, 1, 0.5); P.anchor(k, -118, 200, 1, -0.5); for (let i = 0; i < 3; i++) for (const [x, z] of [[-104, -196], [104, -200]]) k.add(new T.TorusGeometry(9, 1.9, 7, 20), C.rope, { x, y: 1 + i * 2.8, z, rx: H }); P.barrel(k, 126, -160, 7, 17); P.barrel(k, 124, 150, 7, 17);
    } },
    smugglers: { surface: "stone", tint: "#cfcabd", accent: "#2f6fa6", build(k, r, s) {
      for (const [x, z, q] of [[-226, -190, 46], [230, -220, 50], [-240, 30, 34], [248, 60, 36], [-226, 250, 34], [226, 240, 34]]) s.rock(k, x, z, q, r); s.islet(-240, -410, 100, 5); s.islet(250, -430, 95, 4); s.sail(-262, 130, 0.5, 1.1, C.dark, C.brick); s.boat(258, 150, -0.5, 1.3, C.brick);
      for (const [x, z] of [[-160, -150], [-160, -168], [-168, -159], [160, 200]]) P.barrel(k, x, z, 7, 17); P.crate(k, -160, -30, 17, 17, 15); P.crate(k, -161, -30, 12, 12, 10, 15); for (const p of PP.LOOKS.smugglers.lamps) P.lantern(k, p[0], 0, p[1], 28);
    }, lamps: [[-158, 226], [158, 150], [-158, -80]] },
    whirlpool: { surface: "stone", tint: "#8e9cc8", accent: "#ffc93d", build(k, r, s) {
      for (const [x, z, q] of [[-210, 60, 40], [214, 40, 42], [-190, -140, 34], [196, -160, 36], [-150, 226, 26], [156, 220, 28], [-120, -240, 24], [126, -244, 26]]) s.rock(k, x, z, q, r, PP.SEA, "#7a7f9c"); s.sail(-262, -230, 0.6, 1.1, C.coral); s.boat(248, 160, -0.4, 1.2, C.sun); for (const p of PP.LOOKS.whirlpool.lamps) P.lantern(k, p[0], 0, p[1], 30);
    }, lamps: [[-158, 124], [158, 124], [-158, -112], [158, -112], [-82, -238], [82, -238], [-82, 276], [82, 276]] },
    powder: { surface: "stone", tint: "#9aa4c4", accent: C.coral, build(k, r, s) {
      P.fort(k, -400); for (const [x, z] of [[-160, 190], [-160, 172], [160, 60], [160, 42], [-160, -90], [160, -170]]) P.barrel(k, x, z, 7.5, 18); P.crate(k, 160, 190, 17, 17, 15); P.crate(k, -160, 60, 17, 17, 15); for (const [x, z, q] of [[-230, 30, 34], [236, -20, 36], [-224, 240, 30], [230, 230, 30]]) s.rock(k, x, z, q, r, PP.SEA, "#5d6480"); s.boat(-236, 130, 0.4, 1.2, C.brick); for (const p of PP.LOOKS.powder.lamps) P.lantern(k, p[0], 0, p[1], 30);
    }, lamps: [[-158, 220], [158, 220], [-158, 20], [158, 20], [-158, -190], [158, -190]] },
    drums: { surface: "felt", tint: "#63b548", accent: "#e0b548", build(k, r, s) {
      s.islet(-262, -330, 100, 3); s.islet(258, -350, 104, 4); for (const [x, z, h] of [[-250, -300, 70], [240, -318, 78]]) P.jungle(k, x, z, h, r, PP.SEA + 20); for (const [x, z] of [[-160, 200], [160, 230], [-160, 150], [160, 160], [-158, -90], [158, -130]]) P.fern(k, x, z, 15, r, -1); P.hut(k, -214, 60, PP.SEA, 0.5); s.boat(226, 70, -0.5, 1.2, "#e0b548"); for (const [x, z, q] of [[-190, -40, 20], [196, -20, 22]]) s.rock(k, x, z, q, r); P.flower(k, -159, 176, -1, "#ff7fb0"); P.flower(k, 160, 198, -1, "#ffb03c");
    } },
    seesaw: { surface: "felt", tint: "#4eb06a", accent: "#e0703a", build(k, r, s) {
      s.islet(-258, -340, 98, 4); s.islet(262, -330, 100, 3); P.jungle(k, 236, -296, 74, r, PP.SEA + 20); for (const [x, z] of [[-160, 170], [160, 190], [-160, -160], [160, -120]]) P.fern(k, x, z, 15, r, -1); for (const [x, z, q] of [[-120, 20, 18], [128, 30, 20], [-210, 150, 30], [220, 170, 30]]) s.rock(k, x, z, q, r); P.hut(k, 226, 20, PP.SEA, -0.6); s.sail(-248, 40, 0.4, 1.1, "#e0703a", C.teal);
    } },
    turtles: { surface: "sand", tint: "#f0d79c", accent: "#2f9c8c", build(k, r, s) {
      s.islet(-258, -350, 96, 5); s.islet(258, -340, 100, 4); for (const [x, z, h] of [[-166, 250, 84], [168, -190, 92], [-168, -200, 78]]) P.palm(k, x, z, h, r, -2); for (const [x, z, q] of [[-190, 20, 26], [196, 40, 28], [-236, 190, 28]]) s.rock(k, x, z, q, r); s.boat(238, 220, -0.6, 1.3, C.coral); P.crab(k, 118, 176, 0, 0.5); P.crab(k, -104, -214, 0, -0.4);
    } },
    swing: { surface: "felt", tint: "#6dbb4c", accent: C.coral, build(k, r, s) {
      s.islet(-268, -330, 100, 4); s.islet(262, -350, 100, 3); P.jungle(k, -250, -290, 80, r, PP.SEA + 20); P.jungle(k, 236, -306, 74, r, PP.SEA + 20); for (const [x, z] of [[-160, 210], [160, 200], [-160, 160]]) P.fern(k, x, z, 15, r, -1); for (const [x, z, q] of [[-206, -90, 34], [212, -60, 30], [-196, 90, 18], [200, 110, 20]]) s.rock(k, x, z, q, r); s.boat(232, 210, -0.5, 1.2, C.sun);
    } },
    jets: { surface: "stone", tint: "#bccbb8", accent: "#2f9c8c", build(k, r, s) {
      for (const [x, z, q] of [[-206, -220, 44], [210, -200, 40], [-214, 40, 30], [218, 60, 32], [-206, 240, 30], [210, 250, 28]]) s.rock(k, x, z, q, r); for (const [x, z] of [[-160, 210], [160, 160], [-160, -40], [160, -140], [-160, 90]]) P.fern(k, x, z, 14, r, -1); P.ruin(k, -164, -170, 34, r, -4); P.ruin(k, 164, 20, 24, r, -4); s.islet(-262, -430, 100, 4); s.islet(262, -430, 96, 4);
    } },
    rapids: { surface: "felt", tint: "#77b44e", accent: "#a9743c", build(k, r, s) {
      s.islet(-262, -350, 100, 3); s.islet(258, -360, 100, 3); P.jungle(k, -246, -310, 80, r, PP.SEA + 20); P.jungle(k, 240, -326, 84, r, PP.SEA + 20); for (const [x, z] of [[-160, 170], [160, 220], [-160, -120], [160, 20], [-160, 230]]) P.fern(k, x, z, 16, r, -1); P.flower(k, -159, 140, -1, "#ff7fb0"); P.flower(k, 159, 60, -1, "#fff1d0"); for (const [x, z, q] of [[-214, 20, 28], [220, -90, 30], [216, 220, 26]]) s.rock(k, x, z, q, r); P.hut(k, 232, 90, PP.SEA, -0.7); s.boat(-236, 180, 0.4, 1.3, C.teal);
    } },
    lift: { surface: "planks", tint: "#cfa070", accent: "#e0b548", torch: true, build(k, r, s) {
      for (const [x, z, q] of [[-206, -60, 38], [212, -70, 40], [-216, 200, 30], [214, 180, 32]]) s.rock(k, x, z, q, r); s.islet(-262, -430, 100, 4); s.islet(262, -430, 96, 4); P.jungle(k, -240, -400, 84, r, PP.SEA + 20); s.sail(248, 60, -0.5, 1.15, C.coral); for (const p of PP.LOOKS.lift.lamps) P.torch(k, p[0], p[2] || 0, p[1], 32);
    }, lamps: [[-158, 214], [158, 214], [-158, 70], [158, 70], [-158, -80, 0], [158, -80, 0]] },
    volcano: { surface: "stone", tint: "#8f8088", accent: "#ff7a2f", build(k, r, s) {
      P.volcano(k, -30, -760, 1.9); for (const [x, z, q] of [[-206, -160, 44], [210, -140, 42], [-216, 60, 34], [220, 80, 36], [-206, 230, 30], [208, 240, 32]]) s.rock(k, x, z, q, r, PP.SEA, "#4a3a42"); P.ruin(k, -164, -90, 30, r, -4, "#7d6f78"); P.ruin(k, 164, -160, 40, r, -4, "#7d6f78"); for (const p of PP.LOOKS.volcano.lamps) P.torch(k, p[0], 0, p[1], 32);
    }, torch: true, lamps: [[-158, 200], [158, 200], [-158, 20], [158, 20]] },
    rings: { surface: "stone", tint: "#97a4c0", accent: "#d9ad4a", torch: true, build(k, r, s) {
      for (const [x, z, q] of [[-120, 200, 24], [122, 200, 26], [-216, -40, 34], [218, -60, 36], [-190, -260, 36], [196, -256, 38]]) s.rock(k, x, z, q, r, PP.SEA, "#5d6480"); for (const [x, z] of [[-178, -150], [178, -150], [-178, -10], [178, -10]]) P.ruin(k, x, z, 40, r, -5, "#8e96ae"); P.fern(k, -86, 240, 14, r, -1); P.fern(k, 86, 190, 14, r, -1); for (const p of PP.LOOKS.rings.lamps) P.torch(k, p[0], 0, p[1], 32);
    }, lamps: [[-84, 128], [84, 128], [-84, 262], [84, 262], [-120, -262], [120, -262]] },
    pond: { surface: "ice", tint: "#d2ecf8", accent: "#3f8fc4", frost: 1, build(k, r, s) {
      s.floe(-250, -300, 120); s.floe(262, -330, 116); P.hut2(k, -238, -300, PP.SEA + 6, 0.5, "#b8502f"); for (const [x, z, h] of [[-196, -330, 70], [-280, -260, 84], [230, -350, 88], [286, -300, 66], [262, -380, 74]]) P.pine(k, x, z, h, PP.SEA + 6); for (const [x, z, q] of [[-212, 20, 44], [218, 60, 50], [-220, 230, 34]]) s.berg(x, z, q, r); P.lampost(k, -160, 0, 240); P.lampost(k, 160, 0, -60); s.boat(228, 240, -0.5, 1.2, "#b8502f");
    } },
    penguins: { surface: "snow", tint: "#eef6fc", accent: "#e8743b", frost: 1, build(k, r, s) {
      s.floe(-262, -330, 124); s.floe(258, -350, 118); P.igloo(k, -246, -326, PP.SEA + 6, 40, 0.5); for (const [x, z, a] of [[-196, -296, 0.4], [-214, -272, 0.8], [226, -300, -0.6], [262, -290, -0.2]]) P.penguin(k, x, PP.SEA + 6, z, a, 1.5); for (const [x, z, q] of [[-214, 30, 46], [222, 90, 42], [226, -140, 34], [-216, 260, 34]]) s.berg(x, z, q, r); P.pine(k, 250, -380, 84, PP.SEA + 6);
    } },
    jump: { surface: "snow", tint: "#eaf4fc", accent: "#d8452b", frost: 1, build(k, r, s) {
      s.floe(-256, -330, 120); s.floe(262, -330, 122); for (const [x, z, h] of [[-226, -350, 92], [-272, -320, 74], [-296, -370, 96], [236, -350, 84], [282, -330, 98], [258, -390, 76]]) P.pine(k, x, z, h, PP.SEA + 6); for (const s1 of [-1, 1]) { for (let i = 0; i < 3; i++) P.pennant(k, s1 * 66, 0, 250 - i * 70, i % 2 ? "#3f8fc4" : "#ffc93d"); } s.berg(-176, 180, 52, r); s.berg(180, 60, 44, r); s.berg(-150, -40, 30, r); s.floe(196, 226, 84); P.hut2(k, 200, 224, PP.SEA + 6, -0.6, "#3f7fae"); P.pine(k, 238, 260, 64, PP.SEA + 6);
    } },
    gusts: { surface: "snow", tint: "#e6f1fa", accent: "#3f8fc4", frost: 1, build(k, r, s) {
      s.floe(-268, -420, 118); s.floe(262, -430, 118); for (const [x, z, h] of [[-240, -410, 90], [-290, -440, 78], [250, -430, 92], [290, -400, 72]]) P.pine(k, x, z, h, PP.SEA + 6); for (const [x, z, q] of [[-236, 214, 40], [236, 230, 40], [-240, -210, 36], [240, -220, 38]]) s.berg(x, z, q, r);
    } },
    curling: { surface: "ice", tint: "#dcebf8", accent: "#c8443f", frost: 1, build(k, r, s) {
      s.floe(-266, -340, 124); s.floe(262, -330, 120); P.hut2(k, 250, -320, PP.SEA + 6, -0.5, "#8c4a35"); for (const [x, z, h] of [[-236, -350, 92], [-280, -310, 76], [-300, -380, 90], [300, -370, 84]]) P.pine(k, x, z, h, PP.SEA + 6); for (const [x, z, q] of [[-168, 70, 44], [176, 120, 46], [-176, 236, 36]]) s.berg(x, z, q, r); for (const [x, z] of [[-104, 200], [104, 200], [-104, 20], [104, 20]]) P.lampost(k, x, 0, z); for (const e of [-1, 1]) P.bench(k, e * 104, 110, e);
    }, lamps: [[-104, 200, 14], [104, 200, 14], [-104, 20, 14], [104, 20, 14]] },
    floes: { surface: "snow", tint: "#f3f1fa", accent: "#6a78c8", frost: 1, build(k, r, s) {
      s.floe(-262, -350, 122); s.floe(260, -340, 118); P.igloo(k, 252, -330, PP.SEA + 6, 36, -0.5); for (const [x, z, a] of [[204, -300, -0.7], [-222, -310, 0.5]]) P.penguin(k, x, PP.SEA + 6, z, a, 1.5); for (const [x, z, q] of [[-232, -30, 48], [236, 20, 50], [-226, 210, 36], [228, 230, 34]]) s.berg(x, z, q, r); P.pine(k, -276, -370, 88, PP.SEA + 6); P.pine(k, -236, -390, 70, PP.SEA + 6);
    } },
    gondola: { surface: "snow", tint: "#cfe2f6", accent: "#45c0b0", frost: 1, build(k, r, s) {
      for (const [x, z, q] of [[-214, -10, 46], [220, 0, 48], [-222, 230, 36], [224, 220, 36]]) s.berg(x, z, q, r); s.floe(-268, -400, 120); s.floe(264, -410, 120); for (const [x, z, h] of [[-240, -390, 92], [-290, -420, 78], [246, -400, 94], [290, -380, 74]]) P.pine(k, x, z, h, PP.SEA + 6);
    } },
    bob: { surface: "ice", tint: "#bfe0f4", accent: "#ff7a59", frost: 1, build(k, r, s) {
      s.floe(130, 190, 104); s.floe(-110, 20, 84); s.floe(110, -210, 92); s.floe(-262, -400, 110); for (const [x, z, h] of [[84, 190, 74], [130, 240, 90], [150, 160, 66], [-120, 30, 80], [-90, -16, 60], [-146, -10, 72], [90, -212, 86], [134, -230, 70], [150, -190, 60], [-250, -400, 90]]) P.pine(k, x, z, h, PP.SEA + 6); s.berg(-214, 220, 38, r); s.berg(226, 40, 36, r);
    } },
    palace: { surface: "ice", tint: "#a9d2f2", accent: "#8f7af0", frost: 1, build(k, r, s) {
      for (const [x, z, h, a] of [[-186, -230, 150, 0], [186, -230, 150, 1], [-186, 70, 110, 2], [186, 70, 110, 3]]) { s.floe(x, z, 58); P.spire(k, x, z, h, PP.SEA + 6); } s.berg(-150, 220, 42, r); s.berg(154, 220, 44, r); for (const [x, z, h] of [[-70, 262, 0], [70, 262, 0]]) P.crystal(k, x, h, z, 9);
    } },
    puffs: { surface: "felt", tint: "#7fd08a", accent: "#ff8fb0", sky: 1, build(k, r, s) { s.puffs(); P.balloon(k, -226, 30, -120, 1.1, ["#ff6f61", "#fff6e6"]); P.balloon(k, 232, -30, -40, 0.9, ["#4aa8ff", "#ffd84a"]); for (const [x, y, z, q] of [[-230, -50, 210, 34], [236, -60, 190, 36], [-240, -70, -330, 44], [240, -70, -300, 40]]) P.cloudlet(k, x, y, z, q, r); } },
    rainbow: { surface: "felt", tint: "#86d38c", accent: "#ffc93d", sky: 1, build(k, r, s) { s.puffs(); for (const [x, y, z, q] of [[-214, -40, 20, 38], [214, -46, 30, 40], [-240, -70, 260, 36], [240, -70, 250, 34]]) P.cloudlet(k, x, y, z, q, r); P.balloon(k, 246, 10, -190, 1, ["#b46bff", "#fff6e6"]); P.arch(k, 0, PP.SEA - 40, -390, 230); } },
    balloon: { surface: "felt", tint: "#8fd6a0", accent: "#4aa8ff", sky: 1, build(k, r, s) { s.puffs(); P.balloon(k, -230, 0, 120, 1.05, ["#ffc93d", "#ff6f61"]); P.balloon(k, 236, 40, -170, 1.2, ["#3fbfae", "#fff6e6"]); P.balloon(k, 262, -60, 40, 0.7, ["#ff8fb0", "#fff6e6"]); for (const [x, y, z, q] of [[-200, -50, -20, 36], [-236, -60, 250, 36]]) P.cloudlet(k, x, y, z, q, r); } },
    warps: { surface: "felt", tint: "#d9b3e6", accent: "#ff8a5c", sky: 1, build(k, r, s) { s.puffs(); for (const [x, y, z, q] of [[-226, -50, -90, 40], [230, -50, 90, 40], [-240, -60, 230, 34], [238, -60, -240, 36]]) P.cloudlet(k, x, y, z, q, r); P.balloon(k, -244, 10, 90, 0.95, ["#ff6f61", "#ffd84a"]); } },
    moon: { surface: "moon", tint: "#c3c6d6", accent: "#6f7bff", sky: 2, build(k, r, s) { s.rocks(); P.planet(k, -250, -90, -380, 74, "#d98a5c", "#f2c79a", 1); P.rocket(k, 206, 0, 150, 1.2); P.flagMoon(k, 118, 0, 252); for (const [x, z, q] of [[-190, 40, 20], [214, -10, 16], [-214, 200, 14]]) k.add(P.rockGeo(), "#7d7a96", { x, y: -30, z, rx: x, ry: z, s: q }); } },
    comets: { surface: "moon", tint: "#a9a5cf", accent: "#ff9a4a", sky: 2, build(k, r, s) { s.rocks(); P.planet(k, 262, -120, -330, 70, "#4aa8d8", "#9fe0f0", 0); P.planet(k, -250, -70, 160, 30, "#e06a8f", "#f7b6c8", 1); for (const [x, z, q] of [[-206, -160, 22], [212, 60, 18], [206, 260, 14]]) k.add(P.rockGeo(), "#7d7a96", { x, y: -30, z, rx: x, ry: z, s: q }); } },
    wells: { surface: "moon", tint: "#8f8cc4", accent: "#45d0c0", sky: 2, build(k, r, s) { s.rocks(); P.planet(k, -262, -140, -340, 84, "#c56ad8", "#f0c2ff", 1); for (const [x, z, q] of [[-210, 30, 20], [214, -40, 22], [-206, 250, 16], [216, 210, 14]]) k.add(P.rockGeo(), "#7d7a96", { x, y: -30, z, rx: x, ry: z, s: q }); } },
    orbit: { dish: 1, surface: "moon", tint: "#9fb0d8", accent: "#ffcf4a", sky: 2, build(k, r, s) { s.rocks(); P.planet(k, 250, -130, 60, 60, "#3f8fd0", "#8fe0a0", 0); P.planet(k, -250, -110, -320, 52, "#e0a050", "#ffe0a0", 1); P.rocket(k, -150, 0, 214, 1); } },
    cloud9: { surface: "felt", tint: "#f0b7cf", accent: "#8f7af0", sky: 1, build(k, r, s) { s.puffs(); P.arch(k, -40, PP.SEA - 60, -400, 250); P.balloon(k, -220, 10, 60, 1.05, ["#ffc93d", "#ff6f61"]); P.balloon(k, 236, 40, 60, 0.95, ["#4aa8ff", "#fff6e6"]); for (const [x, y, z, q] of [[-226, -50, 250, 36], [236, -60, -250, 38], [-232, -60, -190, 36]]) P.cloudlet(k, x, y, z, q, r); } },
    kraken: { surface: "stone", tint: "#93a3c4", accent: "#8f3f8f", build(k, r, s) {
      for (const [x, z, q] of [[-200, 160, 40], [205, 175, 44], [-215, -120, 46], [215, -140, 40], [-130, 270, 22], [135, 266, 24], [-120, -262, 24], [140, -266, 28]]) s.rock(k, x, z, q, r, PP.SEA, "#5d6480"); P.wreck(k, 250, -20, 0.5);
      for (const p of PP.LOOKS.kraken.lamps) P.lantern(k, p[0], 0, p[1], 30);
    }, lamps: [[-158, 128], [158, 128], [-158, -118], [158, -118], [-82, -240], [82, -240], [-82, 262], [82, 262]] },
  };
  void at;
})(window);
