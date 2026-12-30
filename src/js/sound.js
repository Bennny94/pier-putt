/* Pier Putt: every sound is made here in code. Nothing plays until the first tap, as phones require. */
(function (G) {
  "use strict";
  const PP = G.PP; let ac = null, out, fx, wet, mus, amb, noise, on = true, music = true, rollF, rollG, rolling = 0, mood = "noon", timer = 0, next = 0, beat = 0, gullAt = 0, rainG = null;
  const S = (PP.sound = {
    set(sound, m) { on = sound; music = m; if (ac) { out.gain.setTargetAtTime(on ? 1.15 : 0, ac.currentTime, 0.05); mus.gain.setTargetAtTime(music ? 0.5 : 0, ac.currentTime, 0.2); } if (on) S.unlock(); },
    unlock() {
      if (!on) return;
      try { if (!ac) build(); if (ac.state !== "running") ac.resume(); } catch (e) { ac = null; }
    },
    mood(m) { mood = m; if (ac && rainG) rainG.gain.setTargetAtTime(m === "rain" ? 0.16 : 0, ac.currentTime, 0.8); },
    // Follows the ball every frame: soft on felt and sand, a rumble on planks, a rattle on stone
    roll(v, ground) { if (!ready() || !rollG) return; const k = ground === "planks" ? [0.3, 210, 0.5] : ground === "stone" ? [0.2, 420, 1.1] : ground === "ice" ? [0.09, 1500, 2.4] : ground === "snow" ? [0.13, 700, 1.1] : ground === "sand" ? [0.12, 900, 1.6] : [0.14, 330, 0.9], g = v > 14 ? Math.min(1, v / 420) * k[0] : 0; if (!g && !rolling) return; rolling = g; rollG.gain.setTargetAtTime(g, ac.currentTime, g ? 0.03 : 0.06); rollF.frequency.setTargetAtTime(k[1] + v * k[2], ac.currentTime, 0.05); },
    get state() { return ac ? ac.state : "none"; },
  });
  function build() {
    ac = new (G.AudioContext || G.webkitAudioContext)();
    out = ac.createGain(); out.gain.value = 1.15; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 3; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.14; out.connect(lim).connect(ac.destination);
    fx = ac.createGain(); fx.connect(out); mus = ac.createGain(); mus.gain.value = music ? 0.5 : 0; mus.connect(out); amb = ac.createGain(); amb.gain.value = 0.0001; amb.connect(out); amb.gain.setTargetAtTime(0.5, ac.currentTime, 1.5);
    const n = ac.sampleRate * 2, b = (noise = ac.createBuffer(1, n, ac.sampleRate)), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const ir = ac.createBuffer(2, ac.sampleRate * 1.3, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); }
    const cv = ac.createConvolver(); cv.buffer = ir; wet = ac.createGain(); wet.gain.value = 0.22; wet.connect(cv).connect(out); fx.connect(wet); const mw = ac.createGain(); mw.gain.value = 0.6; mus.connect(mw).connect(wet);
    // two slow swells of filtered noise make the sea
    for (const [f, r, g] of [[420, 0.11, 0.075], [900, 0.17, 0.032]]) { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = f; const v = ac.createGain(); v.gain.value = g; const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = r; lg.gain.value = g * 0.75; l.connect(lg).connect(v.gain); l.start(); s.connect(lp).connect(v).connect(amb); s.start(0, Math.random()); }
    { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; rollF = ac.createBiquadFilter(); rollF.type = "bandpass"; rollF.Q.value = 0.9; rollF.frequency.value = 200; rollG = ac.createGain(); rollG.gain.value = 0; s.connect(rollF).connect(rollG).connect(out); s.start(); } // the ball rolling
    { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const f = ac.createBiquadFilter(), q = ac.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 1400; q.type = "lowpass"; q.frequency.value = 7000; rainG = ac.createGain(); rainG.gain.value = mood === "rain" ? 0.16 : 0; s.connect(f).connect(q).connect(rainG).connect(amb); s.start(0, 0.7); }
    clearInterval(timer); timer = setInterval(tick, 90);
  }
  const ready = () => ac && on && ac.state === "running";
  function tone(f, f2, len, vol, type = "sine", at = 0, dest = fx) { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(dest); o.start(t); o.stop(t + len + 0.02); }
  function hiss(f, f2, q, len, vol, type = "bandpass", at = 0, dest = fx) { const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(b).connect(g).connect(dest); s.start(t, Math.random() * 1.5, len + 0.05); }
  const FX = {
    putt(p) { tone(1250, 520, 0.045, 0.16 + p * 0.2, "triangle"); tone(330, 150, 0.09, 0.1 + p * 0.2); hiss(2600, 900, 1.2, 0.05, 0.1 + p * 0.25); },
    wall(v) { const g = Math.min(0.42, 0.06 + v / 1100); tone(410, 190, 0.075, g, "triangle"); hiss(1500, 500, 2, 0.05, g * 0.8); },
    post(v) { const g = Math.min(0.3, 0.05 + v / 1500); tone(820, 610, 0.16, g, "triangle"); tone(1660, 1200, 0.1, g * 0.4); },
    stone(v) { const g = Math.min(0.34, 0.05 + v / 1300); tone(240, 90, 0.09, g); hiss(900, 300, 1, 0.06, g); },
    boom(v) { const g = Math.min(0.36, 0.08 + v / 1000); tone(180, 70, 0.16, g, "triangle"); hiss(700, 200, 1, 0.09, g); },
    kick() { tone(210, 640, 0.13, 0.3, "triangle"); tone(420, 1180, 0.16, 0.15, "sine", 0.02); tone(300, 210, 0.3, 0.1, "sine", 0.13); },
    land(v) { const g = Math.min(0.3, 0.04 + v / 1500); tone(170, 70, 0.1, g); hiss(800, 250, 0.8, 0.07, g * 0.8); },
    tentacle() { tone(120, 45, 0.26, 0.4); hiss(600, 140, 0.7, 0.2, 0.34); },
    slam() { tone(95, 38, 0.3, 0.3); hiss(500, 110, 0.6, 0.24, 0.24); hiss(2600, 1200, 0.8, 0.18, 0.05, "bandpass", 0.04); },
    splash() { hiss(1900, 380, 0.7, 0.5, 0.4); hiss(4200, 1500, 0.6, 0.34, 0.14, "bandpass", 0.05); tone(420, 120, 0.2, 0.2); for (let i = 0; i < 5; i++) tone(500 + Math.random() * 700, 1100 + Math.random() * 700, 0.06, 0.05, "sine", 0.2 + i * 0.07 + Math.random() * 0.04); },
    cup() { for (let i = 0; i < 4; i++) { tone(900 - i * 90, 620 - i * 60, 0.06, 0.42 / (i + 1), "triangle", i * 0.065); hiss(1600, 700, 3, 0.03, 0.3 / (i + 1), "bandpass", i * 0.065); } },
    win(d) { const n = d <= -2 ? [523, 659, 784, 1047, 1319, 1568] : d < 0 ? [523, 659, 784, 1047, 1319] : d === 0 ? [523, 659, 784, 1047] : [440, 523, 659]; n.forEach((f, i) => { tone(f, f, 0.34, 0.2, "triangle", 0.28 + i * 0.09); tone(f * 2, f * 2, 0.2, 0.07, "sine", 0.28 + i * 0.09); }); },
    blast() { tone(110, 26, 0.7, 0.7); hiss(1800, 70, 0.4, 0.8, 0.75, "lowpass"); hiss(5200, 700, 0.6, 0.22, 0.28); for (let i = 0; i < 5; i++) tone(300 + Math.random() * 300, 150, 0.07, 0.1, "triangle", 0.25 + Math.random() * 0.5); },
    bang() { hiss(2600, 300, 0.6, 0.35, 0.16, "lowpass"); tone(150, 50, 0.2, 0.16); for (let i = 0; i < 6; i++) hiss(5000, 3000, 3, 0.03, 0.05, "bandpass", 0.12 + Math.random() * 0.3); },
    bridge() { for (let i = 0; i < 3; i++) { tone(1320, 1310, 0.5, 0.05, "sine", i * 0.32); tone(2640, 2620, 0.3, 0.02, "sine", i * 0.32); } hiss(240, 420, 9, 0.7, 0.25, "bandpass", 0.2); hiss(320, 210, 12, 0.6, 0.2, "bandpass", 0.8); },
    plip() { tone(700, 1300, 0.07, 0.05); hiss(2400, 900, 1, 0.12, 0.05); },
    clack(v) { const g = Math.min(0.35, 0.06 + v / 900); hiss(1300, 900, 3, 0.05, g * 1.2); tone(410, 330, 0.11, g, "triangle"); tone(960, 880, 0.05, g * 0.5); },
    honk() { for (let i = 0; i < 2; i++) { tone(430 + i * 60, 330, 0.13, 0.07, "sawtooth", i * 0.16); tone(860 + i * 90, 640, 0.11, 0.03, "square", i * 0.16); } },
    gust() { hiss(380, 900, 1.1, 1.5, 0.16, "bandpass", 0, amb); hiss(700, 420, 1.4, 1.2, 0.1, "bandpass", 0.5, amb); },
    blip() { const f = [523, 659, 784, 988][(Math.random() * 4) | 0]; for (let i = 0; i < 4; i++) tone(f * (i % 2 ? 1.5 : 1), f * (i % 2 ? 1.5 : 1), 0.12, 0.022, "sine", i * 0.19, amb); hiss(300, 1400, 5, 1.6, 0.05, "bandpass", 0.5, amb); },
    warp() { tone(300, 1500, 0.22, 0.1, "sine"); tone(1500, 500, 0.24, 0.08, "sine", 0.12); tone(600, 2400, 0.3, 0.04, "triangle", 0.04); hiss(1200, 4200, 2, 0.3, 0.08); },
    burner() { hiss(420, 260, 0.8, 0.9, 0.22); hiss(1600, 900, 0.7, 0.7, 0.06); },
    boing() { tone(150, 330, 0.12, 0.17, "triangle"); tone(98, 60, 0.35, 0.2); hiss(500, 200, 1.2, 0.12, 0.12); tone(330, 250, 0.4, 0.06, "sine", 0.06); },
    parrot() { const f = 1500 + Math.random() * 900; for (let i = 0; i < 2 + Math.random() * 3; i++) { tone(f, f * 1.45, 0.09, 0.018, "sine", i * 0.17, amb); tone(f * 1.45, f * 0.9, 0.08, 0.014, "sine", i * 0.17 + 0.08, amb); } },
    frog() { for (let i = 0; i < 3; i++) hiss(520, 620, 18, 0.07, 0.12, "bandpass", i * 0.13, amb); },
    rumble() { hiss(70, 45, 0.8, 2.6, 0.5, "lowpass", 0, amb); for (let i = 0; i < 4; i++) tone(90 + Math.random() * 60, 210, 0.12, 0.03, "sine", 0.4 + i * 0.35 + Math.random() * 0.2, amb); },
    jet() { hiss(700, 2600, 0.8, 0.5, 0.35); tone(160, 420, 0.25, 0.2); },
    geyser() { hiss(900, 2200, 0.7, 0.7, 0.09); },
    ratchet() { for (let i = 0; i < 9; i++) { hiss(1800, 1200, 4, 0.03, 0.09, "bandpass", i * 0.17); tone(210, 170, 0.04, 0.05, "triangle", i * 0.17); } },
    letgo() { hiss(500, 1500, 1, 0.22, 0.3); tone(300, 520, 0.16, 0.16, "triangle"); },
    creak() { hiss(260, 420, 11, 0.4, 0.4); hiss(380, 240, 13, 0.35, 0.3, "bandpass", 0.35); },
    gulp() { tone(420, 110, 0.2, 0.3); tone(240, 70, 0.3, 0.2, "sine", 0.09); hiss(700, 260, 3, 0.4, 0.12, "bandpass", 0.05); },
    pop() { tone(170, 720, 0.09, 0.34); hiss(900, 2400, 1.4, 0.12, 0.2); },
    load() { hiss(500, 200, 2, 0.18, 0.45); tone(150, 90, 0.2, 0.4, "triangle"); },
    fire() { tone(130, 32, 0.55, 0.65); hiss(1400, 90, 0.5, 0.6, 0.65, "lowpass"); hiss(3800, 900, 0.7, 0.16, 0.2); },
    cheer() { tone(660, 670, 0.09, 0.1, "triangle"); tone(990, 1000, 0.16, 0.1, "triangle", 0.08); },
    tap() { tone(700, 900, 0.045, 0.16, "sine"); },
    gull() { const v = 0.035 + Math.random() * 0.03; for (let i = 0; i < 2 + Math.random() * 3; i++) { const t = i * 0.27; tone(1500 + Math.random() * 150, 2150, 0.09, v, "sawtooth", t, amb); tone(2150, 1250, 0.16, v, "sawtooth", t + 0.09, amb); } },
  };
  Object.assign(FX, {
    bell() { const v = 0.05 + Math.random() * 0.03; for (let i = 0; i < 2 + Math.random() * 2; i++) for (const [m, g] of [[1, 1], [2.76, 0.45], [5.4, 0.2]]) tone(620 * m, 618 * m, 2.2 / m + 0.2, v * g, "sine", i * (0.7 + Math.random() * 0.2), amb); },
    horn() { for (const f of [116, 146.8]) { tone(f, f * 0.985, 1.9, 0.09, "sawtooth", 0, amb); } hiss(180, 160, 1, 1.8, 0.05, "lowpass", 0, amb); },
    cricket() { for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) tone(4300, 4250, 0.035, 0.014, "sine", j * 0.62 + i * 0.055, amb); },
  });
  S.play = (k, a) => { if (ready() && FX[k]) try { FX[k](a); } catch (e) {} };

  // ---------- a quiet tune that never quite repeats: plucked chords, a soft bass and a wandering melody ----------
  const TUNE = { day: { bpm: 104, ch: [[60, 64, 67, 71], [57, 60, 64, 67], [65, 69, 72, 76], [67, 71, 74, 77], [60, 64, 67, 71], [64, 67, 71, 74], [65, 69, 72, 76], [67, 71, 72, 76]], sc: [72, 74, 76, 79, 81, 84] }, gold: { bpm: 92, ch: [[62, 66, 69, 73], [59, 62, 66, 69], [55, 59, 62, 66], [57, 61, 64, 69]], sc: [74, 76, 78, 81, 83, 86] }, dusk: { bpm: 84, ch: [[57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65], [52, 55, 59, 62]], sc: [69, 72, 74, 76, 79, 81] }, night: { bpm: 96, ch: [[50, 53, 57, 62], [46, 50, 53, 58], [43, 46, 50, 55], [45, 49, 52, 57]], sc: [62, 65, 67, 69, 70, 74] },
    sky: { bpm: 100, ch: [[65, 69, 72, 76], [62, 65, 69, 72], [58, 65, 70, 74], [60, 64, 67, 74], [65, 69, 72, 77], [57, 60, 64, 69], [58, 62, 65, 69], [60, 65, 67, 72]], sc: [77, 79, 81, 84, 86, 89] },
    sunset: { bpm: 84, bell: 1, ch: [[61, 65, 68, 72], [58, 61, 65, 68], [54, 61, 66, 70], [56, 60, 63, 70]], sc: [73, 75, 77, 80, 82, 85] },
    space: { bpm: 72, bell: 1, ch: [[52, 59, 64, 67], [48, 55, 64, 71], [50, 57, 66, 69], [47, 54, 62, 66]], sc: [71, 74, 76, 78, 81, 83] },
    frost: { bpm: 88, bell: 1, ch: [[60, 64, 67, 71], [59, 62, 67, 71], [57, 60, 64, 69], [57, 60, 65, 69], [60, 64, 67, 72], [59, 64, 67, 71], [57, 62, 65, 69], [59, 62, 67, 74]], sc: [76, 79, 81, 83, 84, 88] },
    aurora: { bpm: 76, bell: 1, ch: [[57, 60, 64, 71], [53, 57, 60, 67], [48, 55, 60, 64], [55, 59, 62, 69]], sc: [72, 74, 76, 79, 81, 83] },
    jungle: { bpm: 112, mallet: 1, ch: [[57, 60, 64, 69], [57, 62, 65, 69], [55, 60, 64, 67], [55, 59, 62, 67], [53, 57, 60, 65], [55, 59, 62, 67], [57, 60, 64, 69], [52, 57, 60, 64]], sc: [69, 72, 74, 76, 79, 81] },
    lava: { bpm: 100, mallet: 1, ch: [[50, 53, 57, 62], [50, 53, 58, 62], [51, 55, 58, 63], [50, 53, 57, 60]], sc: [62, 63, 65, 69, 70, 74] } };
  const which = () => (mood === "golden" || mood === "afternoon" ? TUNE.gold : mood === "dusk" || mood === "rain" ? TUNE.dusk : TUNE[mood === "snow" ? "frost" : mood] && mood !== "night" ? TUNE[mood === "snow" ? "frost" : mood] : mood === "night" || mood === "starlit" ? TUNE.night : TUNE.day), hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function pluck(m, t, v, len = 0.7) { const f = hz(m), o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter(); o.type = "triangle"; o2.type = "sine"; o.frequency.value = f; o2.frequency.value = f * 2.003; lp.type = "lowpass"; lp.frequency.setValueAtTime(3200, t); lp.frequency.exponentialRampToValueAtTime(500, t + len * 0.7); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(lp); const h = ac.createGain(); h.gain.value = 0.35; o2.connect(h).connect(lp); lp.connect(g).connect(mus); o.start(t); o2.start(t); o.stop(t + len + 0.05); o2.stop(t + len + 0.05); }
  function shake(t, v) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = "highpass"; b.frequency.value = 6200; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07); s.connect(b).connect(g).connect(mus); s.start(t, Math.random(), 0.09); }
  function wood(t, v, f) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.8, t + 0.05); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06); o.connect(g).connect(mus); o.start(t); o.stop(t + 0.08); }
  function thump(t, v) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.1); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); o.connect(g).connect(mus); o.start(t); o.stop(t + 0.2); }
  function mallet(m, t, v) { const f = hz(m); for (const [k, g, l] of [[1, 1, 0.38], [3.93, 0.28, 0.09], [9.2, 0.08, 0.04]]) { const o = ac.createOscillator(), e = ac.createGain(); o.frequency.value = f * k; e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(v * g, t + 0.004); e.gain.exponentialRampToValueAtTime(0.0001, t + l); o.connect(e).connect(mus); o.start(t); o.stop(t + l + 0.03); } }
  function chime(m, t, v) { const f = hz(m); for (const [k, g, l] of [[1, 1, 1.3], [2.76, 0.3, 0.6], [5.4, 0.12, 0.25]]) { const o = ac.createOscillator(), e = ac.createGain(); o.frequency.value = f * k; e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(v * g, t + 0.004); e.gain.exponentialRampToValueAtTime(0.0001, t + l); o.connect(e).connect(mus); o.start(t); o.stop(t + l + 0.03); } }
  let mel = 3;
  function tick() {
    if (!ready() || document.hidden) { next = 0; return; }
    const now = ac.currentTime; if (now > gullAt) { if (gullAt) { const r = Math.random(); if (mood === "lava" || mood === "rain") FX.rumble(); else if (mood === "space") FX.blip(); else if (mood === "sky" || mood === "sunset" || mood === "starlit") FX.gust(); else if (mood === "snow" || mood === "frost" || mood === "aurora") (r < 0.75 ? FX.gust : FX.bell)(); else if (mood === "jungle") (r < 0.7 ? FX.parrot : FX.frog)(); else if (mood === "night") (r < 0.3 ? FX.bell : FX.cricket)(); else if (mood === "dusk") (r < 0.35 ? FX.horn : r < 0.65 ? FX.bell : FX.gull)(); else (r < 0.12 ? FX.horn : r < 0.32 ? FX.bell : FX.gull)(); } gullAt = now + 9 + Math.random() * 16; }
    if (!music) { next = 0; return; } if (!next || next < now - 0.5) next = now + 0.1;
    while (next < now + 0.25) {
      const T = which(), st = 60 / T.bpm / 2, bar = Math.floor(beat / 8), i = beat % 8, c = T.ch[bar % T.ch.length], sw = i % 2 ? st * 0.12 : 0, t = next + sw;
      if (bar % 8 > 1) { const e = i % 2 ? 0.05 : 0.026; shake(t, e * (0.7 + Math.random() * 0.6)); if (i === 2 || i === 6) wood(t, 0.07, i === 6 ? 880 : 760); if (i === 0 || (i === 5 && bar % 2)) thump(t, 0.2); } // light percussion comes and goes
      if (T.mallet && bar % 8 > 1) { if ([0, 3, 6].includes(i)) wood(t, i ? 0.09 : 0.14, i === 3 ? 250 : 190); if (bar % 2 && i === 7) wood(t, 0.08, 330); } if (i === 0) pluck(c[0] - 12, t, 0.2, 1.3); if (i === 4) pluck(c[2] - 12, t, 0.13, 0.9);
      const pat = [0, 2, 1, 3, 2, 1, 3, 2][i]; if (i % 2 || Math.random() > 0.15) (T.bell ? chime : T.mallet ? mallet : pluck)(c[pat] + (T.mallet || T.bell ? 12 : 0), t, (T.bell ? 0.055 : T.mallet ? 0.11 : 0.075) + (i % 4 === 2 ? 0.03 : 0), 0.5);
      if (bar % 4 !== 3 && Math.random() < [0.55, 0.12, 0.4, 0.3, 0.45, 0.12, 0.4, 0.2][i]) { mel = Math.min(T.sc.length - 1, Math.max(0, mel + [-2, -1, -1, 1, 1, 2][(Math.random() * 6) | 0])); pluck(T.sc[mel], t, 0.1, 0.9); }
      beat++; next += st;
    }
  }
})(window);
