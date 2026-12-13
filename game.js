/* Roadie: an original desert endless runner. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const cv = $('game'), cx = cv.getContext('2d');
const store = {
  get(k, d) { try { const v = localStorage.getItem('roadie.' + k); return v == null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('roadie.' + k, v); } catch (e) {} }
};
let style = store.get('style', 'pixel');
let soundOn = store.get('sound', 'off') === 'on';
let steady = store.get('steady', 'off') === 'on';
const bestKey = () => steady ? 'bestSteady' : 'best';
let best = +store.get(bestKey(), 0) || 0;

/* ---------- world / sizing ---------- */
const SC = { // world units per source unit, per style
  pixel:   { rr: 2.3, cactus: 1.8, barrel: 1.8, boulder: 2.1, eagle: 2.4, jackal: 2.5, feather: 1.8 },
  cartoon: { rr: .38, cactus: .34, barrel: .3, boulder: .3, eagle: .36, jackal: .38, feather: .3 }
};
let W = 0, H = 0, dpr = 1, scale = 1, groundY = 240, view = { w: 640, h: 300 };
const cache = {}; // style -> name -> canvas
function rasterise(st) {
  const out = {}, s = SPR[st], jobs = [];
  for (const k in s) {
    const sp = s[k], base = k.startsWith('rr_') ? 'rr' : k, f = SC[st][base];
    const w = sp.vb[0] * f, h = sp.vb[1] * f;
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * scale * dpr); c.height = Math.ceil(h * scale * dpr);
    const g = c.getContext('2d');
    out[k] = { c, w, h, foot: k.startsWith('rr_') ? s.rr_runA.foot : sp.foot };
    if (st === 'pixel') {
      // draw grid rects directly: parse rects from the inner svg
      g.imageSmoothingEnabled = false;
      const sx = c.width / sp.vb[0], sy = c.height / sp.vb[1];
      sp.inner.replace(/<rect x="(\d+)" y="(\d+)" width="(\d+)" height="1" fill="([^"]+)"\/>/g, (_, x, y, n, col) => {
        g.fillStyle = col;
        g.fillRect(Math.floor(x * sx), Math.floor(y * sy), Math.ceil(n * sx), Math.ceil(sy));
        return '';
      });
    } else {
      jobs.push(new Promise(res => {
        const img = new Image();
        img.onload = () => { g.drawImage(img, 0, 0, c.width, c.height); res(); };
        img.onerror = res;
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${sp.vb[0]} ${sp.vb[1]}" width="${c.width}" height="${c.height}">${sp.inner}</svg>`);
      }));
    }
  }
  cache[st] = out;
  return Promise.all(jobs);
}
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  scale = Math.min(H / 300, W / 640);
  view.w = W / scale; view.h = H / scale;
  groundY = Math.min(view.h - 56, view.h * .5 + 150);
  rasterise('pixel'); rasterise('cartoon');
}
window.addEventListener('resize', resize);

/* ---------- sound (off by default) ---------- */
let ac = null;
function beep(type) {
  if (!soundOn) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    const P = { jump: [520, 880, .12, 'square'], flap: [300, 640, .18, 'triangle'], hit: [180, 60, .35, 'sawtooth'],
                point: [880, 1320, .12, 'square'], feather: [660, 1480, .22, 'triangle'] }[type];
    o.type = P[3]; o.frequency.setValueAtTime(P[0], t); o.frequency.exponentialRampToValueAtTime(P[1], t + P[2]);
    g.gain.setValueAtTime(.08, t); g.gain.exponentialRampToValueAtTime(.001, t + P[2]);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + P[2] + .02);
  } catch (e) {}
}

/* ---------- game state ---------- */
const GRAV = 1900, JUMP = 700, FLAP_LIFT = .22, GLIDE = 1.0, METER_REFILL = 8;
let state = 'title', G;
function newGame() {
  G = {
    t: 0, dist: 0, speed: 280, score: 0, nextPoint: 100,
    p: { y: 0, vy: 0, air: false, duck: false, duckT: 0, flap: 0, lift: 0, anim: 0 },
    meter: 1, obs: [], gap: 500, flash: 0, shake: 0, parts: [], crash: null, freeze: 0, red: 0,
    deco: { dashes: Array.from({ length: 24 }, (_, i) => ({ x: i * 40 + Math.random() * 30, y: Math.random() })) }
  };
}
newGame();

/* ---------- input ---------- */
let touch = null, holdTimer = 0;
function jumpOrFlap() {
  if (state !== 'play') return;
  const p = G.p;
  if (!p.air) { p.vy = -JUMP; p.air = true; p.duck = false; beep('jump'); }
  else if (G.meter >= 1 && p.flap <= 0) { G.meter = 0; p.flap = GLIDE + FLAP_LIFT; p.lift = FLAP_LIFT; beep('flap'); }
}
function dropOrDuck(hold) {
  if (state !== 'play') return;
  const p = G.p;
  if (p.air) { p.flap = 0; p.lift = 0; p.vy = Math.max(p.vy, 900); }
  else { p.duck = true; p.duckT = hold ? Infinity : .6; }
}
function endDuck() { if (G.p.duckT === Infinity) { G.p.duck = false; G.p.duckT = 0; } }

cv.addEventListener('touchstart', e => {
  e.preventDefault();
  if (state !== 'play') return;
  const t = e.changedTouches[0];
  touch = { x: t.clientX, y: t.clientY, t: performance.now(), done: false };
  if (G.p.air) { jumpOrFlap(); touch.done = true; return; }
  clearTimeout(holdTimer);
  holdTimer = setTimeout(() => { if (touch && !touch.done) { touch.done = true; touch.hold = true; dropOrDuck(true); } }, 150);
}, { passive: false });
cv.addEventListener('touchmove', e => {
  e.preventDefault();
  if (!touch) return;
  const t = e.changedTouches[0];
  if (t.clientY - touch.y > 30 && !touch.swiped) { touch.swiped = true; clearTimeout(holdTimer); if (!touch.hold) { touch.done = true; dropOrDuck(false); } }
}, { passive: false });
cv.addEventListener('touchend', e => {
  e.preventDefault();
  clearTimeout(holdTimer);
  if (!touch) return;
  if (!touch.done) jumpOrFlap();
  if (touch.hold) endDuck();
  touch = null;
}, { passive: false });
cv.addEventListener('touchcancel', () => { clearTimeout(holdTimer); if (touch && touch.hold) endDuck(); touch = null; });
// mouse for desktop testing
cv.addEventListener('mousedown', () => { if (state === 'play') jumpOrFlap(); });
window.addEventListener('keydown', e => {
  if (e.repeat) return;
  if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) { e.preventDefault(); if (state === 'play') jumpOrFlap(); else if (state === 'title' || !$('over').hidden) start(); }
  if (['ArrowDown', 'KeyS'].includes(e.code)) { e.preventDefault(); dropOrDuck(true); }
});
window.addEventListener('keyup', e => { if (['ArrowDown', 'KeyS'].includes(e.code)) endDuck(); });

/* ---------- spawning ---------- */
const DIM = { cactus: [40, 58], barrel: [36, 32], boulder: [42, 38], eagle: [86, 50], jackal: [90, 52], feather: [24, 32] };
function spawn() {
  const s = G.score, r = Math.random(), x = view.w + 40;
  const pool = ['cactus', 'cactus', 'barrel', 'boulder'];
  if (s > 250) pool.push('eagle', 'eagle');
  if (s > 450) pool.push('jackal');
  const type = pool[Math.floor(r * pool.length)];
  const add = (t, xx, extra = {}) => G.obs.push(Object.assign({ type: t, x: xx, w: DIM[t][0], h: DIM[t][1], lift: 0, vx: 0, rot: 0 }, extra));
  if (type === 'cactus' || type === 'barrel') {
    const n = s > 600 && Math.random() < .45 ? 3 : s > 200 && Math.random() < .5 ? 2 : 1;
    let xx = x;
    for (let i = 0; i < n; i++) { const t = Math.random() < .6 ? 'cactus' : 'barrel'; add(t, xx); xx += DIM[t][0] + 6; }
  } else if (type === 'boulder') {
    add('boulder', x, s > 600 && Math.random() < .6 ? { vx: 60 + Math.random() * 80 } : {});
  } else if (type === 'eagle') {
    const lane = [22, 48, 110][Math.floor(Math.random() * (s > 700 ? 3 : 2))];
    add('eagle', x, { lift: lane, vx: 50 });
  } else {
    add('jackal', x + 120, { vx: G.speed * .35 });
  }
  if (Math.random() < .12) add('feather', x + 220 + Math.random() * 120, { lift: 70 + Math.random() * 60 });
  const minGap = G.speed * .62 + 120;
  G.gap = minGap + Math.random() * G.speed * .7 + (type === 'jackal' ? 200 : 0);
}

/* ---------- update ---------- */
function hitbox(o) {
  const ins = { cactus: [.2, .08], barrel: [.12, .15], boulder: [.14, .14], eagle: [.18, .28], jackal: [.12, .22], feather: [0, 0] }[o.type];
  const y = groundY - o.lift - o.h;
  return [o.x + o.w * ins[0], y + o.h * ins[1], o.w * (1 - 2 * ins[0]), o.h * (1 - 2 * ins[1])];
}
function playerBox() {
  const p = G.p, px = 70;
  return p.duck && !p.air ? [px + 6, groundY - 28, 56, 26] : [px + 14, groundY + p.y - 56, 40, 50];
}
const overlap = (a, b) => a[0] < b[0] + b[2] && a[0] + a[2] > b[0] && a[1] < b[1] + b[3] && a[1] + a[3] > b[1];
function update(dt) {
  const p = G.p;
  G.t += dt;
  G.speed = steady ? 300 : Math.min(680, 280 + G.t * 4.5);
  G.dist += G.speed * dt;
  G.score = Math.floor(G.dist / 40);
  if (G.score >= G.nextPoint) { G.nextPoint += 100; G.flash = .6; beep('point'); }
  G.flash = Math.max(0, G.flash - dt);
  G.meter = Math.min(1, G.meter + (p.flap > 0 ? 0 : dt / METER_REFILL));
  // player
  if (p.air) {
    if (p.flap > 0) {
      p.flap -= dt;
      if (p.lift > 0) { p.lift -= dt; p.vy = -330; }
      else p.vy += (25 - p.vy) * Math.min(1, dt * 8);
    } else p.vy += GRAV * dt;
    p.y += p.vy * dt;
    if (p.y >= 0) { p.y = 0; p.vy = 0; p.air = false; p.flap = 0; }
  }
  if (p.duck && p.duckT !== Infinity) { p.duckT -= dt; if (p.duckT <= 0) p.duck = false; }
  p.anim += dt * G.speed / 300;
  // obstacles
  G.gap -= G.speed * dt;
  if (G.gap <= 0) spawn();
  const pb = playerBox();
  for (const o of G.obs) {
    o.x -= (G.speed + o.vx) * dt;
    if (o.type === 'boulder' && o.vx) o.rot -= (G.speed + o.vx) * dt / 21;
    if (o.type === 'feather') { if (!o.got && overlap(pb, hitbox(o))) { o.got = true; G.meter = 1; beep('feather'); } continue; }
    if (overlap(pb, hitbox(o))) return die();
  }
  G.obs = G.obs.filter(o => o.x + o.w > -60 && !o.got);
  for (const d of G.deco.dashes) { d.x -= G.speed * dt; if (d.x < -20) { d.x += view.w + 60; d.y = Math.random(); } }
}
function die() {
  state = 'crash'; beep('hit');
  const p = G.p;
  G.freeze = .14; G.shake = .45; G.red = .3;
  G.crash = { t: 0, x: 70, y: p.y, vy: -620, vx: -90, rot: 0, vr: -11, bounced: false };
  const cxp = 100, cyp = groundY + p.y - 30;
  for (let i = 0; i < 16; i++) {
    const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 260;
    G.parts.push({ k: 'f', x: cxp, y: cyp, vx: Math.cos(a) * v - 80, vy: Math.sin(a) * v - 160, r: Math.random() * 6, vr: (Math.random() - .5) * 14,
      c: ['#9b6b43', '#5e3b22', '#2b8a9a', '#ead2a6'][i % 4], life: 1.3 + Math.random() * .5 });
  }
  for (let i = 0; i < 10; i++) G.parts.push({ k: 'd', x: cxp - 20 + Math.random() * 50, y: groundY - 4, vx: (Math.random() - .5) * 160, vy: -40 - Math.random() * 80, s: 6 + Math.random() * 10, life: .7 + Math.random() * .4 });
}
function updateCrash(dt) {
  if (G.freeze > 0) { G.freeze -= dt; return; }
  const c = G.crash;
  c.t += dt;
  G.speed *= Math.max(0, 1 - dt * 3.5);
  for (const o of G.obs) o.x -= (G.speed + o.vx * .3) * dt;
  for (const d of G.deco.dashes) d.x -= G.speed * dt;
  c.vy += GRAV * dt; c.y += c.vy * dt; c.x += c.vx * dt;
  if (!c.bounced || c.y < 0) c.rot += c.vr * dt;
  if (c.y >= 0) { c.y = 0; if (!c.bounced) { c.bounced = true; c.vy = -c.vy * .35; c.vx *= .4; c.vr = -3;
      for (let i = 0; i < 8; i++) G.parts.push({ k: 'd', x: c.x + 20 + Math.random() * 40, y: groundY - 4, vx: (Math.random() - .5) * 140, vy: -30 - Math.random() * 60, s: 6 + Math.random() * 9, life: .6 + Math.random() * .3 });
    } else { c.vy = 0; c.vx = 0; c.rot += (-Math.PI - c.rot) * Math.min(1, dt * 10); } }
  if (c.t > 1.6 && state === 'crash') gameOver();
}
function updateParts(dt) {
  for (const q of G.parts) {
    q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt;
    if (q.k === 'f') { q.vy += 380 * dt; q.vx *= 1 - dt * 1.5; q.vy = Math.min(q.vy, 90); q.r += q.vr * dt; }
    else { q.vx *= 1 - dt * 3; q.vy *= 1 - dt * 3; q.s += dt * 14; }
  }
  G.parts = G.parts.filter(q => q.life > 0 && q.y < groundY + 10);
}
function gameOver() {
  state = 'over';
  if (G.score > best) { best = G.score; store.set(bestKey(), best); $('newBest').hidden = false; } else $('newBest').hidden = true;
  $('overScore').textContent = G.score; $('overBest').textContent = best;
  $('over').hidden = false;
}

/* ---------- drawing ---------- */
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (c1, c2, t) => { const a = parseInt(c1.slice(1), 16), b = parseInt(c2.slice(1), 16);
  const ch = s => Math.round(lerp((a >> s) & 255, (b >> s) & 255, t));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`; };
const SKY = [ // [top, bottom, sun, mesa far, mesa near, ground]
  ['#62bde8', '#bfe6f2', '#fff1a8', '#d38a68', '#bd6c50', '#ecc994'],
  ['#f2a65e', '#ffd99a', '#ffd36b', '#c9775a', '#b35e45', '#e8c48c'],
  ['#7a4a7a', '#f08a5d', '#ff9c5a', '#8f4f4f', '#74403f', '#d9ad7a']];
function sky(t) { // t 0..2
  const i = Math.min(1, Math.floor(t)), f = t - i;
  return SKY[0].map((_, k) => mix(SKY[i][k], SKY[i + 1][k], f));
}
function drawSprite(name, x, yBottom, opts = {}) {
  const s = cache[style] && cache[style][name]; if (!s) return;
  const w = s.w * (opts.k || 1), h = s.h * (opts.k || 1) * (opts.sy || 1);
  cx.save();
  if (opts.rot) { cx.translate(x + w / 2, yBottom - h / 2); cx.rotate(opts.rot); cx.drawImage(s.c, -w / 2, -h / 2, w, h); }
  else cx.drawImage(s.c, x, yBottom - h * s.foot, w, h);
  cx.restore();
}
function draw() {
  const pix = style === 'pixel', vw = view.w, vh = view.h;
  cx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
  cx.imageSmoothingEnabled = !pix;
  if (G.shake > 0) { const m = 14 * G.shake / .45; cx.translate((Math.random() - .5) * m, (Math.random() - .5) * m); }
  // day -> sunset -> dusk and back, one full cycle every 2400 points
  const cyc = (G.score % 2400) / 2400, tt = (1 - Math.cos(cyc * Math.PI * 2)) ; // 0..2..0
  const [top, bot, sun, m1, m2, gr] = sky(Math.min(2, tt));
  if (pix) {
    const bands = 8; for (let i = 0; i < bands; i++) { cx.fillStyle = mix(rgbHex(top), rgbHex(bot), i / (bands - 1)); cx.fillRect(0, groundY * i / bands - 1, vw, groundY / bands + 2); }
  } else { const g = cx.createLinearGradient(0, 0, 0, groundY); g.addColorStop(0, top); g.addColorStop(1, bot); cx.fillStyle = g; cx.fillRect(0, 0, vw, groundY); }
  // sun sinks as the day goes on
  const sx = vw * .78, sy = lerp(groundY - 200, groundY - 40, Math.min(1, tt / 1.6));
  cx.fillStyle = sun;
  if (pix) { cx.fillRect(sx - 22, sy - 30, 44, 60); cx.fillRect(sx - 30, sy - 22, 60, 44); }
  else { cx.globalAlpha = .35; cx.beginPath(); cx.arc(sx, sy, 60, 0, 7); cx.fill(); cx.globalAlpha = 1; cx.beginPath(); cx.arc(sx, sy, 30, 0, 7); cx.fill(); }
  // parallax mesas
  mesas(G.dist * .12, groundY - 60, m1, pix, 1);
  mesas(G.dist * .3, groundY - 26, m2, pix, 2);
  // ground
  cx.fillStyle = gr; cx.fillRect(0, groundY, vw, vh - groundY);
  cx.fillStyle = '#2a1a12'; cx.fillRect(0, groundY - 1.5, vw, 3);
  cx.fillStyle = 'rgba(120,80,40,.35)';
  for (const d of G.deco.dashes) cx.fillRect(Math.round(d.x), groundY + 8 + d.y * Math.min(60, vh - groundY - 14), 10 + d.y * 14, 3);
  // obstacles
  for (const o of G.obs) {
    const yb = groundY - o.lift;
    if (o.type === 'boulder') { const s = cache[style].boulder; drawSprite('boulder', o.x + o.w / 2 - s.w / 2, yb, o.vx ? { rot: o.rot } : {}); }
    else if (o.type === 'eagle') { const s = cache[style].eagle; drawSprite('eagle', o.x + o.w / 2 - s.w / 2, yb + Math.sin(G.t * 10) * 2, { sy: .85 + .15 * Math.abs(Math.sin(G.t * 9)) }); }
    else if (o.type === 'feather') { const s = cache[style].feather; drawSprite('feather', o.x, yb + Math.sin(G.t * 5) * 4); }
    else { const s = cache[style][o.type]; drawSprite(o.type, o.x + o.w / 2 - s.w / 2, yb + (o.type === 'jackal' ? -Math.abs(Math.sin(G.t * 16)) * 4 : 0)); }
  }
  // player
  const p = G.p, rrx = 70 - (pix ? 14 : 12);
  let pose = 'rr_runA';
  if (state === 'title') pose = 'rr_runA';
  else if (p.air) pose = p.flap > 0 ? (p.lift > 0 && Math.floor(G.t * 20) % 2 ? 'rr_jump' : 'rr_fly') : 'rr_jump';
  else if (p.duck) pose = 'rr_duck';
  else pose = Math.floor(p.anim * 9) % 2 ? 'rr_runB' : 'rr_runA';
  if (G.crash) {
    const c = G.crash, s = cache[style].rr_jump;
    if (s) { cx.save(); cx.translate(c.x - 70 + rrx + s.w / 2, groundY + c.y - s.h * .45); cx.rotate(c.rot); cx.drawImage(s.c, -s.w / 2, -s.h / 2, s.w, s.h); cx.restore(); }
    if (c.bounced && c.vy === 0) stars(c.x + 30, groundY - 46);
  } else drawSprite(pose, rrx, groundY + p.y);
  for (const q of G.parts) {
    const a = Math.min(1, q.life * 1.5); cx.globalAlpha = a;
    if (q.k === 'f') { cx.save(); cx.translate(q.x, q.y); cx.rotate(q.r); cx.fillStyle = q.c;
      if (pix) cx.fillRect(-5, -2, 10, 4); else { cx.beginPath(); cx.ellipse(0, 0, 7, 2.6, 0, 0, 7); cx.fill(); cx.strokeStyle = '#2a1a12'; cx.lineWidth = 1; cx.stroke(); }
      cx.restore(); }
    else { cx.fillStyle = '#d9b98a'; if (pix) cx.fillRect(Math.round(q.x - q.s / 2), Math.round(q.y - q.s / 2), Math.round(q.s), Math.round(q.s)); else { cx.beginPath(); cx.arc(q.x, q.y, q.s / 2, 0, 7); cx.fill(); } }
    cx.globalAlpha = 1;
  }
  if (G.red > 0) { cx.fillStyle = `rgba(255,70,40,${(G.red / .3 * .35).toFixed(3)})`; cx.fillRect(-20, -20, vw + 40, vh + 40); }
  if (window.DEBUG_BOXES) { cx.strokeStyle = 'red'; cx.strokeRect(...playerBox()); G.obs.forEach(o => cx.strokeRect(...hitbox(o))); }
  hud();
}
function stars(x, y) {
  cx.fillStyle = '#ffd35a'; cx.strokeStyle = '#2a1a12'; cx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) { const a = G.t * 4 + i * 2.1, sx = x + Math.cos(a) * 18, sy = y + Math.sin(a) * 6;
    cx.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 2.5 : 6, b = k * Math.PI / 5 - Math.PI / 2; cx.lineTo(sx + Math.cos(b) * r, sy + Math.sin(b) * r); } cx.closePath(); cx.fill(); cx.stroke(); }
}
function rgbHex(rgb) { const m = rgb.match(/\d+/g); return '#' + m.map(v => (+v).toString(16).padStart(2, '0')).join(''); }
function mesas(off, base, col, pix, seed) {
  cx.fillStyle = col;
  const period = 520, n = Math.ceil(view.w / period) + 2;
  for (let i = -1; i < n; i++) {
    const x = i * period - (off % period);
    const shapes = seed === 1 ? [[40, 160, 70], [300, 110, 44]] : [[120, 90, 26], [380, 140, 34]];
    for (const [dx, w, h] of shapes) {
      const X = x + dx;
      if (pix) { cx.fillRect(X, base - h, w, h + 70); cx.fillRect(X - 12, base - h + 14, w + 24, h + 70); }
      else { cx.beginPath(); cx.moveTo(X - 24, base + 70); cx.lineTo(X - 24, base); cx.lineTo(X, base - h); cx.lineTo(X + w, base - h); cx.lineTo(X + w + 24, base); cx.lineTo(X + w + 24, base + 70); cx.fill(); }
    }
  }
}
function hud() {
  const s = String(G.score).padStart(5, '0');
  $('score').textContent = s; $('best').textContent = 'HI ' + String(best).padStart(5, '0');
  $('score').classList.toggle('flash', G.flash > 0 && Math.floor(G.flash * 10) % 2 === 0);
  $('meterFill').style.width = (G.meter * 100).toFixed(1) + '%';
  $('meter').classList.toggle('ready', G.meter >= 1);
}

/* ---------- loop ---------- */
let last = 0;
function frame(ts) {
  const dt = Math.min(.033, (ts - last) / 1000 || 0); last = ts;
  if (state === 'play') update(dt);
  else if (state === 'crash') updateCrash(dt);
  if (G.parts.length) updateParts(dt);
  if (G.red > 0 && !(G.freeze > 0)) G.red -= dt;
  else if (state === 'title') { G.dist += 200 * dt; G.p.anim += dt; for (const d of G.deco.dashes) { d.x -= 200 * dt; if (d.x < -20) d.x += view.w + 60; } }
  if (G.shake > 0 && !(G.freeze > 0)) G.shake -= dt;
  draw();
  requestAnimationFrame(frame);
}

/* ---------- menus ---------- */
function start() {
  newGame(); state = 'play';
  $('title').hidden = true; $('over').hidden = true; $('hud').hidden = false;
}
function setStyle(s) {
  style = s; store.set('style', s);
  mark('style', s);
  document.body.dataset.style = s;
}
function setSteady(on) {
  steady = on; store.set('steady', on ? 'on' : 'off');
  best = +store.get(bestKey(), 0) || 0; $('titleBest').textContent = best;
  mark('speed', on ? 'steady' : 'ramp');
}
function mark(set, val) { document.querySelectorAll(`[data-set=${set}]`).forEach(b => { b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', b.dataset.val === val); }); }
document.querySelectorAll('[data-set]').forEach(b => b.addEventListener('click', () => {
  const v = b.dataset.val;
  if (b.dataset.set === 'style') setStyle(v); else if (b.dataset.set === 'sound') setSound(v === 'on'); else setSteady(v === 'steady');
}));
function setSound(on) {
  soundOn = on; store.set('sound', on ? 'on' : 'off');
  mark('sound', on ? 'on' : 'off'); document.querySelectorAll('.snd').forEach(b => { b.textContent = on ? 'Sound: On' : 'Sound: Off'; });
  if (on) beep('point');
}
document.querySelectorAll('.snd').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); setSound(!soundOn); }));
$('play').addEventListener('click', start);
$('again').addEventListener('click', start);
$('menu').addEventListener('click', () => { state = 'title'; newGame(); $('over').hidden = true; $('hud').hidden = true; $('title').hidden = false; $('titleBest').textContent = best; });
document.addEventListener('gesturestart', e => e.preventDefault());

setStyle(style);
mark('sound', soundOn ? 'on' : 'off'); document.querySelectorAll('.snd').forEach(b => { b.textContent = soundOn ? 'Sound: On' : 'Sound: Off'; });
setSteady(steady);
$('titleBest').textContent = best;
resize();
requestAnimationFrame(frame);
if (window.ROADIE_TEST) window.__r = { get G() { return G; }, get state() { return state; }, jumpOrFlap, dropOrDuck, endDuck, groundY: () => groundY };
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const hadSW = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
  // a new version took over: reload once so the fresh game files are used (unless mid-run)
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadSW && state !== 'play') location.reload(); });
}
})();
