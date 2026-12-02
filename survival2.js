// EVERGLADE 2.0 - survival systems: thirst, body temperature, weather (rain, storms, snow), day counter,
// difficulty, wild berry bushes, mushrooms, bandages, medicine, torches
import * as THREE from './three.module.min.js';
import { ITEMS, RECIPES, ICONS } from './items.js';
import { HELD } from './hands.js';
import { SEA } from './world.js';
import { sfx } from './survival.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
function hash(x, z, s) {
  let h = (x * 374761393 + z * 668265263 + s * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177 | 0; h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

// ---- new items ----
Object.assign(ITEMS, {
  mushroom:  { name: 'Mushroom',  color: '#a2764f', max: 16, kind: 'food', food: 7, hp: 1 },
  toadstool: { name: 'Red Mushroom', color: '#c8383e', max: 16, kind: 'food', food: 4, hp: 0, poison: true },
  bandage:   { name: 'Bandage',   color: '#e9e1cf', max: 8, kind: 'med' },
  medicine:  { name: 'Herbal Medicine', color: '#7ac27a', max: 6, kind: 'med' },
  torch:     { name: 'Torch',     color: '#e8742a', max: 4, kind: 'tool', torch: true },
});
Object.assign(ICONS, {
  mushroom: (g, h) => { h.poly([[10, 36], [20, 18], [44, 18], [54, 36]], '#a2764f', h.dark); h.poly([[26, 36], [38, 36], [36, 54], [28, 54]], '#efe3cf', h.dark); },
  toadstool: (g, h) => { h.poly([[10, 36], [20, 16], [44, 16], [54, 36]], '#c8383e', h.dark); h.circ(24, 26, 3.5, '#fff'); h.circ(38, 24, 3, '#fff'); h.circ(46, 31, 2.5, '#fff'); h.poly([[26, 36], [38, 36], [36, 54], [28, 54]], '#efe3cf', h.dark); },
  bandage: (g, h) => { h.poly([[10, 26], [54, 26], [54, 42], [10, 42]], '#e9e1cf', h.dark); h.line(32, 26, 32, 42, 6, '#c2303a'); h.line(18, 34, 46, 34, 3, '#c2303a'); },
  medicine: (g, h) => { h.poly([[24, 20], [40, 20], [44, 52], [20, 52]], '#7ac27a', h.dark); h.poly([[26, 10], [38, 10], [38, 20], [26, 20]], '#8a6238', h.dark); h.line(32, 28, 32, 46, 3, '#e8f7e0'); h.line(24, 37, 40, 37, 3, '#e8f7e0'); },
  torch: (g, h) => { h.line(18, 56, 38, 24, 7, '#4a3220'); h.line(18, 56, 38, 24, 4, '#8a6238'); h.poly([[40, 6], [50, 22], [46, 32], [32, 32], [30, 20]], '#e8742a'); h.poly([[40, 14], [46, 26], [34, 26]], '#ffd36a'); },
});
RECIPES.push(
  { out: 'torch',    qty: 2, needs: { stick: 2, wood: 1 },                 tab: 'Survival' },
  { out: 'bandage',  qty: 2, needs: { hide: 1 },                          tab: 'Survival' },
  { out: 'medicine', qty: 1, needs: { flower: 2, berries: 2, mushroom: 1 }, tab: 'Survival' },
);
const mk = (c) => new THREE.MeshLambertMaterial({ color: c });
HELD.mushroom = () => { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6, 0, 6.3, 0, 1.6), mk(0xa2764f)); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.08, 6), mk(0xefe3cf)); s.position.y = -0.04; g.add(c, s); return g; };
HELD.toadstool = () => { const g = HELD.mushroom(); g.children[0].material = mk(0xc8383e); return g; };
HELD.bandage = () => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.1), mk(0xe9e1cf)); const r = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.055, 0.105), mk(0xc2303a)); const g = new THREE.Group(); g.add(m, r); return g; };
HELD.medicine = () => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.12, 8), mk(0x7ac27a)); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.04, 6), mk(0x8a6238)); c.position.y = 0.08; g.add(b, c); return g; };
HELD.torch = () => {
  const g = new THREE.Group();
  const s = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.026, 0.36, 6), mk(0x6b4a2b)); s.rotation.x = Math.PI / 2; s.position.z = -0.06; g.add(s);
  const fl = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 6), new THREE.MeshBasicMaterial({ color: 0xff8a2a })); fl.rotation.x = -Math.PI / 2; fl.position.z = -0.3; g.add(fl);
  const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 6), new THREE.MeshBasicMaterial({ color: 0xffd36a })); f2.rotation.x = -Math.PI / 2; f2.position.z = -0.28; g.add(f2);
  g.userData.flame = [fl, f2];
  return g;
};

const CSS = `
#vitals .th i{background:linear-gradient(90deg,#2d6fb8,#58b4f0)}
#vitals .wm i{background:linear-gradient(90deg,#4f7fd0,#f0a050)}
#vitals .bar.alert{box-shadow:0 0 8px rgba(255,90,90,.7)}
#daybox{position:fixed;left:50%;top:42px;transform:translateX(-50%);z-index:6;pointer-events:none;font:600 10px/1 inherit;letter-spacing:.3em;color:rgba(255,255,255,.75);text-shadow:0 1px 3px #000}
#wxtint{position:fixed;inset:0;pointer-events:none;z-index:4;background:rgba(36,46,58,0);transition:background .8s}
#flash{position:fixed;inset:0;pointer-events:none;z-index:8;background:#dfe8ff;opacity:0}
#diffrow button{min-width:110px}
`;

const DIFFS = {
  PEACEFUL: { pred: 0, dmg: 0.5, drain: 0.6 },
  NORMAL: { pred: 1, dmg: 1, drain: 1 },
  HARD: { pred: 1.6, dmg: 1.5, drain: 1.4 },
};

export class Survival2 {
  constructor(ctx) {
    this.ctx = ctx; this.surv = ctx.surv; this.scene = ctx.scene; this.camera = ctx.camera; this.world = ctx.world;
    const S = this.surv;
    this.thirst = 90; this.temp = 55; this.poison = 0; this.regen = 0;
    this.t = 0; this.day = 1; this.lastTime = S.sky.time;
    try { const v = JSON.parse(localStorage.getItem('ev-vit2') || 'null'); if (v) { this.thirst = clamp(+v.th || 90, 5, 100); this.day = Math.max(1, v.day | 0 || 1); } } catch (e) {}
    S.stats = S.stats || { kills: 0, drinks: 0, picks: 0, distance: 0, crafted: 0, trees: 0 };
    try { const st = JSON.parse(localStorage.getItem('ev-stats') || 'null'); if (st) for (const k in st) if (k in S.stats) S.stats[k] = Math.max(S.stats[k], +st[k] || 0); } catch (e) {}
    this.diffName = localStorage.getItem('ev-diff') || 'NORMAL'; if (!DIFFS[this.diffName]) this.diffName = 'NORMAL';
    S.difficulty = DIFFS[this.diffName];
    S.weather = this.w = { type: 'clear', k: 0, target: 0, calm: 1, next: 40, lightning: 8, snow: false };
    S.survival2 = this;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const v = document.getElementById('vitals');
    v.insertAdjacentHTML('beforeend', '<div class="bar th"><i></i><span>THIRST</span></div><div class="bar wm"><i></i><span>WARMTH</span></div>');
    this.thEl = v.querySelector('.th'); this.wmEl = v.querySelector('.wm');
    this.dayEl = document.createElement('div'); this.dayEl.id = 'daybox'; document.body.appendChild(this.dayEl);
    this.tint = document.createElement('div'); this.tint.id = 'wxtint'; document.body.appendChild(this.tint);
    this.flash = document.createElement('div'); this.flash.id = 'flash'; document.body.appendChild(this.flash);
    // difficulty row in pause menu
    const card = document.querySelector('#pause .card');
    if (card) {
      const row = document.createElement('div'); row.className = 'row'; row.id = 'diffrow';
      row.innerHTML = '<span>DIFFICULTY</span><span class="btns"><button id="diffbtn"></button></span>';
      const foot = card.querySelector('.foot'); card.insertBefore(row, foot);
      const btn = row.querySelector('button'); btn.textContent = this.diffName;
      btn.onclick = (e) => { e.stopPropagation(); const ks = Object.keys(DIFFS); this.diffName = ks[(ks.indexOf(this.diffName) + 1) % ks.length]; S.difficulty = DIFFS[this.diffName]; btn.textContent = this.diffName; localStorage.setItem('ev-diff', this.diffName); };
    }
    // weather particles
    const N = 900; this.rainN = N;
    this.rainPos = new Float32Array(N * 6); this.rainSeed = Array.from({ length: N }, () => ({ x: rnd(-18, 18), y: rnd(0, 22), z: rnd(-18, 18) }));
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xb8cde0, transparent: true, opacity: 0.45 })); this.rain.frustumCulled = false; this.rain.visible = false; this.scene.add(this.rain);
    const M = 700; this.snowN = M; this.snowPos = new Float32Array(M * 3);
    this.snowSeed = Array.from({ length: M }, () => ({ x: rnd(-20, 20), y: rnd(0, 20), z: rnd(-20, 20), ph: rnd(0, 6) }));
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(this.snowPos, 3));
    this.snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.14, transparent: true, opacity: 0.9, depthWrite: false })); this.snow.frustumCulled = false; this.snow.visible = false; this.scene.add(this.snow);
    // torch light
    this.light = new THREE.PointLight(0xff9a4a, 0, 20, 1.5); this.scene.add(this.light);
    // forage
    this.group = new THREE.Group(); this.scene.add(this.group);
    this.live = new Map(); this.scanT = 0;
    try { this.gone = JSON.parse(localStorage.getItem('ev-forage') || '{}') || {}; } catch (e) { this.gone = {}; }
    // respawn + craft hooks
    const oR = S.respawn.bind(S); S.respawn = () => { oR(); this.thirst = Math.max(this.thirst, 60); this.temp = 55; this.poison = 0; };
    const oC = S.craft.bind(S); S.craft = (r) => { const had = S.inv.count(r.out); oC(r); if (S.inv.count(r.out) > had) S.stats.crafted++; };
    this.px = this.camera.position.x; this.pz = this.camera.position.z;
    this.mat = { leaf: new THREE.MeshStandardMaterial({ color: 0x3f7a3a, roughness: 1, flatShading: true }), leaf2: new THREE.MeshStandardMaterial({ color: 0x2f6a30, roughness: 1, flatShading: true }),
      berry: new THREE.MeshStandardMaterial({ color: 0xc2305a, roughness: 0.7, emissive: 0x3a0a18 }), stem: new THREE.MeshStandardMaterial({ color: 0xefe3cf, roughness: 1, flatShading: true }),
      cap1: new THREE.MeshStandardMaterial({ color: 0xa2764f, roughness: 1, flatShading: true }), cap2: new THREE.MeshStandardMaterial({ color: 0xc8383e, roughness: 1, flatShading: true }),
      dot: new THREE.MeshBasicMaterial({ color: 0xffffff }) };
  }

  // ---------- foraging ----------
  forageAt(cx, cz) {
    const h = hash(cx, cz, 77), z0 = this.world;
    if (h > 0.115) return null;
    const x = (cx + 0.15 + hash(cx, cz, 5) * 0.7) * 11, z = (cz + 0.15 + hash(cx, cz, 6) * 0.7) * 11, y = z0.height(x, z);
    if (y < SEA + 1.2 || y > 62) return null;
    const forest = z0.treeScore(x, z);
    if (h < 0.07) { if (forest > 0.8) return null; return { type: 'bush', x, y, z }; }
    if (forest < 0.25) return null;
    return { type: hash(cx, cz, 9) < 0.4 ? 'toadstool' : 'mushroom', x, y, z };
  }
  makeForage(f) {
    const g = new THREE.Group(), M = this.mat;
    if (f.type === 'bush') {
      for (const [x, y, z, r, m] of [[0, 0.35, 0, 0.5, M.leaf], [0.35, 0.28, 0.1, 0.36, M.leaf2], [-0.3, 0.3, -0.15, 0.4, M.leaf2], [0.05, 0.3, 0.38, 0.34, M.leaf]]) {
        const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), m); s.position.set(x, y, z); s.castShadow = true; g.add(s);
      }
      g.userData.berries = [];
      for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), M.berry); const a = (i / 9) * 6.283 + hash(i, 3, 1); b.position.set(Math.cos(a) * 0.55, 0.3 + (i % 3) * 0.14, Math.sin(a) * 0.55); g.add(b); g.userData.berries.push(b); }
    } else {
      const toad = f.type === 'toadstool';
      for (let k = 0; k < (toad ? 2 : 3); k++) {
        const s = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.22 - k * 0.04, 6), M.stem); const ox = (k - 1) * 0.13, oz = k === 1 ? 0.08 : -0.05;
        s.position.set(ox, 0.11 - k * 0.02, oz); g.add(s);
        const c = new THREE.Mesh(new THREE.SphereGeometry(0.12 - k * 0.02, 8, 5, 0, 6.3, 0, 1.4), toad ? M.cap2 : M.cap1); c.position.set(ox, 0.2 - k * 0.04, oz); g.add(c);
        if (toad) for (let d = 0; d < 3; d++) { const dt = new THREE.Mesh(new THREE.SphereGeometry(0.018, 4, 3), M.dot); const a = d * 2.1 + k; dt.position.set(ox + Math.cos(a) * 0.06, 0.2 - k * 0.04 + 0.06, oz + Math.sin(a) * 0.06); g.add(dt); }
      }
    }
    g.position.set(f.x, f.y, f.z); g.rotation.y = hash(Math.floor(f.x), Math.floor(f.z), 3) * 6.28;
    return g;
  }
  readyAt(key, f) { const t = this.gone[key]; if (!t) return true; return Date.now() - t > (f.type === 'bush' ? 240000 : 600000); }
  scan() {
    const cam = this.camera.position, c0x = Math.floor(cam.x / 11), c0z = Math.floor(cam.z / 11), R = 5;
    for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) {
      const cx = c0x + dx, cz = c0z + dz, key = cx + ',' + cz;
      let e = this.live.get(key);
      if (!e) { const f = this.forageAt(cx, cz); e = f ? { f, g: null } : { f: null }; this.live.set(key, e); }
      if (!e.f) continue;
      const ready = this.readyAt(key, e.f);
      if (e.f.type !== 'bush' && !ready) { if (e.g) e.g.visible = false; continue; }
      if (!e.g) { e.g = this.makeForage(e.f); this.group.add(e.g); }
      e.g.visible = true;
      if (e.f.type === 'bush' && e.g.userData.berries) e.g.userData.berries.forEach((b) => { b.visible = ready; });
      e.ready = ready;
    }
    for (const [key, e] of this.live) {
      const [cx, cz] = key.split(',').map(Number);
      if (Math.abs(cx - c0x) > R + 2 || Math.abs(cz - c0z) > R + 2) { if (e.g) { this.group.remove(e.g); e.g.traverse((m) => { if (m.isMesh) m.geometry.dispose(); }); } this.live.delete(key); }
    }
  }
  aimForage(maxD = 3.6) {
    const o = this.camera.position, d = this.camera.getWorldDirection(new THREE.Vector3());
    let best = null, bt = maxD;
    for (const [key, e] of this.live) {
      if (!e.f || !e.g || !e.g.visible) continue;
      const px = e.f.x - o.x, py = e.f.y + 0.3 - o.y, pz = e.f.z - o.z, t = px * d.x + py * d.y + pz * d.z;
      if (t < 0 || t > bt) continue;
      const qx = px - d.x * t, qy = py - d.y * t, qz = pz - d.z * t, r = e.f.type === 'bush' ? 0.8 : 0.4;
      if (qx * qx + qy * qy + qz * qz < r * r) { bt = t; best = { key, e }; }
    }
    return best;
  }
  aimWater(maxD = 5.5) {
    const o = this.camera.position, d = this.camera.getWorldDirection(new THREE.Vector3());
    if (d.y >= -0.02) return false;
    const t = (SEA - o.y) / d.y;
    if (t < 0 || t > maxD) return false;
    const x = o.x + d.x * t, z = o.z + d.z * t;
    return this.world.height(x, z) < SEA - 0.05;
  }

  // ---------- actions ----------
  secondary(h) {
    const S = this.surv;
    if (h && h.def.kind === 'med') {
      if (h.id === 'bandage') { if (S.hp > 95 && !this.poison) { S.toast('HEALTH IS FINE'); return true; } S.inv.remove('bandage', 1); this.regen += 30; sfx('craft'); S.hands.swing(); S.toast('BANDAGED - HEALING'); return true; }
      if (h.id === 'medicine') { S.inv.remove('medicine', 1); this.poison = 0; S.heal(25); this.temp = Math.min(100, this.temp + 15); sfx('eat'); S.hands.swing(); S.toast('MEDICINE - POISON CURED'); return true; }
    }
    if (h && h.id === 'toadstool') {
      S.inv.remove('toadstool', 1); S.food = clamp(S.food + 4, 0, 100); this.poison = 9; sfx('eat'); S.hands.swing(); S.toast('THAT WAS POISONOUS!'); return true;
    }
    const f = this.aimForage();
    if (f) {
      const e = f.e;
      if (e.f.type === 'bush') {
        if (!e.ready) { S.toast('NO BERRIES YET - GROWING BACK'); return true; }
        const n = 3 + Math.floor(Math.random() * 3); S.addLoot('berries', n); if (Math.random() < 0.4) S.addLoot('stick', 1);
        this.gone[f.key] = Date.now(); S.toast(`+${n} BERRIES`); e.ready = false; e.g.userData.berries.forEach((b) => { b.visible = false; });
      } else {
        S.addLoot(e.f.type, 1); this.gone[f.key] = Date.now(); e.g.visible = false; S.toast('+1 ' + ITEMS[e.f.type].name.toUpperCase());
      }
      S.stats.picks++; sfx('pick'); S.hands.swing();
      try { localStorage.setItem('ev-forage', JSON.stringify(this.gone)); } catch (er) {}
      return true;
    }
    if (this.aimWater() && !(h && (h.def.kind === 'place' || h.def.kind === 'bow'))) {
      if (this.thirst > 96) { S.toast('NOT THIRSTY'); return true; }
      this.thirst = clamp(this.thirst + 22, 0, 100); S.stats.drinks++; sfx('eat'); S.hands.swing(); S.toast('DRANK WATER');
      return true;
    }
    return false;
  }

  // ---------- update ----------
  update(dt) {
    const S = this.surv, cam = this.camera.position, sky = S.sky, c = S.controls, w = this.w, D = S.difficulty;
    this.t += dt;
    const dd = Math.hypot(cam.x - this.px, cam.z - this.pz); if (dd < 20) S.stats.distance += dd; this.px = cam.x; this.pz = cam.z;
    // day counter
    const nt = sky.time, jump = nt - this.lastTime;
    if (jump < -0.5 || (jump > 0.05 && nt > 0.2 && nt < 0.36 && this.lastTime > 0.5)) { this.day++; }
    this.lastTime = nt;
    const e = sky.elev, phase = e > 0.35 ? 'DAY' : e > 0.05 ? (nt < 0.5 ? 'DAWN' : 'DUSK') : 'NIGHT';
    this.dayEl.textContent = `DAY ${this.day} \u00b7 ${phase}` + (w.type !== 'clear' && w.k > 0.3 ? ` \u00b7 ${w.snow ? 'SNOW' : w.type === 'storm' ? 'STORM' : 'RAIN'}` : '');
    // ---- weather state ----
    w.next -= dt;
    if (w.next <= 0) {
      const r = Math.random();
      if (w.target > 0 || r < 0.55) { w.target = 0; w.next = rnd(80, 200); }
      else { w.type = r < 0.85 ? 'rain' : 'storm'; w.target = w.type === 'storm' ? rnd(0.85, 1) : rnd(0.45, 0.8); w.next = rnd(70, 150); }
    }
    w.k += (w.target - w.k) * Math.min(1, dt * 0.35);
    w.calm = 1 - w.k;
    const ground = this.world.height(cam.x, cam.z);
    w.snow = w.k > 0.05 && ground > 52;
    const inten = w.k;
    this.rain.visible = inten > 0.04 && !w.snow; this.snow.visible = inten > 0.04 && w.snow;
    if (this.rain.visible) {
      const n = Math.floor(this.rainN * clamp(inten * 1.2, 0, 1)), P = this.rainPos, wind = w.type === 'storm' ? 4 : 1.2;
      for (let i = 0; i < this.rainN; i++) {
        const s = this.rainSeed[i]; s.y -= dt * (w.type === 'storm' ? 30 : 24); if (s.y < -2) { s.y += 24; s.x = rnd(-18, 18); s.z = rnd(-18, 18); }
        const x = cam.x + s.x, y = cam.y + s.y, z = cam.z + s.z, k = i * 6;
        P[k] = x; P[k + 1] = y; P[k + 2] = z; P[k + 3] = x + wind * 0.05; P[k + 4] = y + (i < n ? 0.9 : 0); P[k + 5] = z;
      }
      this.rain.geometry.attributes.position.needsUpdate = true; this.rain.material.opacity = 0.2 + 0.3 * inten;
    }
    if (this.snow.visible) {
      const P = this.snowPos;
      for (let i = 0; i < this.snowN; i++) {
        const s = this.snowSeed[i]; s.y -= dt * 2.2; if (s.y < -2) { s.y += 22; s.x = rnd(-20, 20); s.z = rnd(-20, 20); }
        P[i * 3] = cam.x + s.x + Math.sin(this.t + s.ph) * 0.6; P[i * 3 + 1] = cam.y + s.y - 2; P[i * 3 + 2] = cam.z + s.z + Math.cos(this.t * 0.8 + s.ph) * 0.6;
      }
      this.snow.geometry.attributes.position.needsUpdate = true;
    }
    this.tint.style.background = `rgba(36,46,58,${(inten * (w.type === 'storm' ? 0.42 : 0.26)).toFixed(3)})`;
    // lightning
    if (w.type === 'storm' && inten > 0.5 && !w.snow) {
      w.lightning -= dt;
      if (w.lightning <= 0) { w.lightning = rnd(6, 18); this.flashT = 0.5; this.thunderAt = this.t + rnd(0.4, 2.2); }
    }
    if (this.flashT > 0) { this.flashT -= dt; const f = this.flashT > 0.38 ? 0.8 : this.flashT > 0.3 ? 0.1 : this.flashT > 0.22 ? 0.65 : Math.max(0, this.flashT * 0.4); this.flash.style.opacity = String(f); } else this.flash.style.opacity = '0';
    if (this.thunderAt && this.t >= this.thunderAt) { this.thunderAt = 0; this.thunder(); }
    // ---- vitals ----
    if (!S.dead) {
      const dr = D.drain, fly = c.fly;
      const moving = Math.hypot(c.vel.x, c.vel.z) > 3;
      const sprint = (c.keys.has('ShiftLeft') || c.keys.has('ShiftRight')) && moving;
      if (!fly) {
        this.thirst = Math.max(0, this.thirst - dt * (sprint ? 0.55 : 0.2) * dr);
        if (this.thirst <= 0) { this.thSt = (this.thSt || 0) + dt; if (this.thSt > 2) { this.thSt = 0; S.damage(Math.round(3 * D.dmg) || 1, 'You died of thirst.'); } }
        else if (this.thirst < 15) { c.speedMul *= 0.9; }
      }
      const alt = Math.max(0, ground - 28);
      let target = 58;
      if (e < 0.1) target -= 26 * clamp((0.1 - e) / 0.2, 0, 1) + 4;
      target -= alt * 0.45; target -= inten * (w.snow ? 22 : w.type === 'storm' ? 16 : 10);
      if (sprint) target += 6;
      const cf = S.builder && S.builder.nearestCampfire && S.builder.nearestCampfire(10);
      if (cf) { const dd2 = Math.hypot(cf.rec.x - cam.x, cf.rec.z - cam.z); target += 45 * clamp(1 - dd2 / 9, 0, 1); }
      const h = S.held(); if (h && h.def.torch) target += 9;
      if (ground < SEA - 0.4) target -= 14;
      if (!fly) this.temp += (target - this.temp) * Math.min(1, dt * 0.06 * (target < this.temp ? dr : 1));
      this.temp = clamp(this.temp, 0, 100);
      if (this.temp < 18 && !fly) { this.coldT = (this.coldT || 0) + dt; if (this.coldT > 3) { this.coldT = 0; S.damage(Math.max(1, Math.round(2 * D.dmg)), 'You froze to death.'); } }
      if (this.temp < 30) c.speedMul *= 0.92;
      if (this.poison > 0) { this.poison -= dt; this.poiT = (this.poiT || 0) + dt; if (this.poiT > 1) { this.poiT = 0; S.damage(2, 'The mushroom poisoned you.'); } }
      if (this.regen > 0) { const g = Math.min(this.regen, dt * 5); this.regen -= g; S.heal(g); }
    }
    this.thEl.firstChild.style.width = this.thirst + '%'; this.wmEl.firstChild.style.width = this.temp + '%';
    this.thEl.classList.toggle('alert', this.thirst < 15); this.wmEl.classList.toggle('alert', this.temp < 25);
    // ---- torch ----
    const h2 = S.held(), hasTorch = !!(h2 && h2.def.torch) && !S.dead;
    const want = hasTorch ? 1.7 + Math.sin(this.t * 17) * 0.25 + Math.sin(this.t * 7.3) * 0.2 : 0;
    this.light.intensity += (want - this.light.intensity) * Math.min(1, dt * 10);
    const dir = this.camera.getWorldDirection(new THREE.Vector3());
    this.light.position.copy(cam).addScaledVector(dir, 0.6); this.light.position.y += 0.2;
    if (hasTorch && S.hands.heldMesh && S.hands.heldMesh.userData.flame) S.hands.heldMesh.userData.flame.forEach((f, i) => { f.scale.set(1 + Math.sin(this.t * 20 + i) * 0.15, 1 + Math.sin(this.t * 14 + i * 2) * 0.25, 1); });
    // ---- forage ----
    this.scanT -= dt; if (this.scanT <= 0) { this.scanT = 0.6; this.scan(); }
    const fa = this.aimForage();
    if (fa && !S.creatureLabel) {
      S.creatureLabel = fa.e.f.type === 'bush' ? (fa.e.ready ? 'BERRY BUSH - RIGHT-CLICK TO PICK' : 'BERRY BUSH - GROWING BACK') : fa.e.f.type === 'toadstool' ? 'RED MUSHROOM - LOOKS RISKY' : 'MUSHROOM - RIGHT-CLICK TO PICK';
    } else if (!S.creatureLabel && this.aimWater(5.5)) S.creatureLabel = 'WATER - RIGHT-CLICK TO DRINK';
    this.saveT = (this.saveT || 0) + dt;
    if (this.saveT > 5) { this.saveT = 0; try { localStorage.setItem('ev-vit2', JSON.stringify({ th: this.thirst, day: this.day })); localStorage.setItem('ev-stats', JSON.stringify(S.stats)); } catch (er) {} }
  }

  thunder() {
    try {
      const A = window.AudioContext || window.webkitAudioContext; this.ac = this.ac || new A(); const ac = this.ac; if (ac.state === 'suspended') ac.resume();
      const len = ac.sampleRate * 2.2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
      const src = ac.createBufferSource(); src.buffer = buf; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; const g = ac.createGain(); g.gain.value = 0.7;
      src.connect(f); f.connect(g); g.connect(ac.destination); src.start();
    } catch (e) { /* audio unavailable */ }
  }
}
