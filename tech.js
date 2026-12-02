// EVERGLADE 2.0 - tech: fishing rod, stew, canteen, workbench, pickaxe, rock and iron deposits, furnace,
// iron tools, crossbow, snare and spike traps
import * as THREE from './three.module.min.js';
import { ITEMS, RECIPES, ICONS } from './items.js';
import { HELD } from './hands.js';
import { SEA } from './world.js';
import { sfx } from './survival.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function hash(x, z, s) {
  let h = (x * 374761393 + z * 668265263 + s * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177 | 0; h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}
Object.assign(ITEMS, {
  rod:       { name: 'Fishing Rod', color: '#a07a48', max: 1, kind: 'tool', rod: true },
  stew:      { name: 'Fish Stew', color: '#b5702f', max: 8, kind: 'food', food: 46, hp: 12, warm: 25 },
  canteen:   { name: 'Canteen', color: '#6e8f5a', max: 1, kind: 'tool', canteen: true },
  workbench: { name: 'Workbench', color: '#b98c55', max: 2, kind: 'station', st: 'workbench' },
  furnace:   { name: 'Furnace', color: '#8f8f88', max: 2, kind: 'station', st: 'furnace' },
  snare:     { name: 'Snare Trap', color: '#8a6238', max: 6, kind: 'station', st: 'snare' },
  spiketrap: { name: 'Spike Trap', color: '#7a5430', max: 6, kind: 'station', st: 'spiketrap' },
  pickaxe:   { name: 'Stone Pickaxe', color: '#9aa0a6', max: 1, kind: 'tool', dmg: 7, reach: 3.2, pick: 1 },
  ironore:   { name: 'Iron Ore', color: '#a8643a', max: 32, kind: 'res' },
  ironingot: { name: 'Iron Ingot', color: '#c9ced4', max: 32, kind: 'res' },
  ironaxe:   { name: 'Iron Axe', color: '#c9ced4', max: 1, kind: 'tool', dmg: 14, reach: 3.4, chop: 1 },
  ironpick:  { name: 'Iron Pickaxe', color: '#c9ced4', max: 1, kind: 'tool', dmg: 11, reach: 3.3, pick: 2 },
  ironsword: { name: 'Iron Sword', color: '#d6dbe0', max: 1, kind: 'weapon', dmg: 30, reach: 3.5 },
  crossbow:  { name: 'Crossbow', color: '#6b4a2b', max: 1, kind: 'xbow' },
  bolt:      { name: 'Bolt', color: '#c9ced4', max: 40, kind: 'ammo' },
});
const P = (h, pts, c) => h.poly(pts, c, h.dark);
Object.assign(ICONS, {
  rod: (g, h) => { h.line(12, 56, 50, 10, 4, '#a07a48'); h.line(50, 10, 54, 36, 1.5, '#e8e8e8'); h.circ(54, 40, 4, '#d6453a'); },
  stew: (g, h) => { P(h, [[10, 30], [54, 30], [48, 52], [16, 52]], '#4a4a52'); h.poly([[14, 30], [50, 30], [50, 34], [14, 34]], '#b5702f'); h.circ(26, 31, 3, '#e8c27a'); h.circ(38, 32, 3, '#c2305a'); },
  canteen: (g, h) => { h.circ(32, 36, 18, '#6e8f5a'); h.circ(32, 36, 10, '#86a870'); P(h, [[27, 10], [37, 10], [37, 20], [27, 20]], '#8a6238'); },
  workbench: (g, h) => { P(h, [[8, 24], [56, 24], [56, 32], [8, 32]], '#c79a5e'); P(h, [[12, 32], [18, 32], [18, 54], [12, 54]], '#8a6238'); P(h, [[46, 32], [52, 32], [52, 54], [46, 54]], '#8a6238'); h.line(22, 18, 40, 18, 4, '#9aa0a6'); },
  furnace: (g, h) => { P(h, [[12, 54], [18, 20], [46, 20], [52, 54]], '#8f8f88'); P(h, [[26, 54], [26, 38], [38, 38], [38, 54]], '#2a2a2e'); h.poly([[28, 54], [32, 42], [36, 54]], '#ff8a2a'); P(h, [[26, 6], [38, 6], [40, 20], [24, 20]], '#7a7a74'); },
  snare: (g, h) => { h.circ(32, 38, 18, '#8a6238'); h.circ(32, 38, 12, '#2a2418'); h.line(10, 50, 54, 26, 2, '#e0d6b0'); },
  spiketrap: (g, h) => { P(h, [[8, 48], [56, 48], [56, 56], [8, 56]], '#7a5430'); for (let i = 0; i < 5; i++) h.poly([[12 + i * 10, 48], [17 + i * 10, 20], [22 + i * 10, 48]], '#c9ced4'); },
  pickaxe: (g, h) => { h.line(16, 56, 46, 18, 5, '#8a6238'); h.line(14, 26, 54, 12, 6, '#9aa0a6'); },
  ironore: (g, h) => { P(h, [[10, 44], [20, 22], [44, 18], [56, 40], [40, 54], [18, 54]], '#7d7a74'); h.circ(26, 36, 5, '#c8743a'); h.circ(42, 32, 4, '#d9853f'); h.circ(36, 46, 4, '#b8622e'); },
  ironingot: (g, h) => { P(h, [[10, 42], [22, 26], [54, 26], [44, 44]], '#e3e7ec'); P(h, [[10, 42], [44, 44], [44, 52], [10, 50]], '#a9afb6'); },
  ironaxe: (g, h) => { h.line(20, 58, 40, 14, 5, '#8a6238'); P(h, [[34, 10], [56, 14], [54, 34], [38, 28]], '#c9ced4'); },
  ironpick: (g, h) => { h.line(16, 56, 46, 18, 5, '#8a6238'); h.line(14, 26, 54, 12, 6, '#c9ced4'); },
  ironsword: (g, h) => { h.line(14, 56, 50, 10, 7, '#d6dbe0'); h.line(14, 56, 50, 10, 2, '#fff'); h.line(14, 40, 28, 50, 5, '#6b4a2b'); h.line(10, 58, 20, 48, 5, '#4a3220'); },
  crossbow: (g, h) => { h.line(8, 32, 56, 32, 4, '#6b4a2b'); h.line(20, 44, 44, 44, 3, '#8a6238'); h.line(10, 22, 32, 44, 2, '#e8e8e8'); h.line(54, 22, 32, 44, 2, '#e8e8e8'); h.line(32, 44, 32, 56, 6, '#6b4a2b'); },
  bolt: (g, h) => { h.line(14, 52, 48, 18, 3, '#8a6238'); P(h, [[44, 14], [54, 10], [50, 22]], '#c9ced4'); },
});
RECIPES.push(
  { out: 'pickaxe',   qty: 1, needs: { stick: 3, stone: 3 },                tab: 'Tech' },
  { out: 'rod',       qty: 1, needs: { stick: 3, hide: 1, feather: 1 },     tab: 'Tech' },
  { out: 'canteen',   qty: 1, needs: { hide: 2, wood: 1 },                  tab: 'Tech' },
  { out: 'stew',      qty: 1, needs: { fish: 1, berries: 2, mushroom: 1 },  tab: 'Tech' },
  { out: 'workbench', qty: 1, needs: { plank: 8, stick: 4 },                tab: 'Tech' },
  { out: 'furnace',   qty: 1, needs: { stone: 14, wood: 1 },                tab: 'Tech' },
  { out: 'snare',     qty: 1, needs: { stick: 6, hide: 1 },                 tab: 'Tech' },
  { out: 'spiketrap', qty: 1, needs: { plank: 4, stick: 6, stone: 2 },      tab: 'Workshop', bench: 1 },
  { out: 'ironaxe',   qty: 1, needs: { ironingot: 3, stick: 2 },            tab: 'Workshop', bench: 1 },
  { out: 'ironpick',  qty: 1, needs: { ironingot: 3, stick: 2 },            tab: 'Workshop', bench: 1 },
  { out: 'ironsword', qty: 1, needs: { ironingot: 3, stick: 1, hide: 1 },   tab: 'Workshop', bench: 1 },
  { out: 'crossbow',  qty: 1, needs: { plank: 4, ironingot: 2, hide: 2 },   tab: 'Workshop', bench: 1 },
  { out: 'bolt',      qty: 4, needs: { stick: 1, ironingot: 1, feather: 2 }, tab: 'Workshop', bench: 1 },
);
const mk = (c) => new THREE.MeshLambertMaterial({ color: c });
const flat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true });
const box = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mk(c)); m.position.set(x, y, z); return m; };
const cyl = (r1, r2, h, c, x, y, z, seg = 6) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mk(c)); m.position.set(x, y, z); return m; };
function shaft(c, len = 0.5, head) { const g = new THREE.Group(); const s = cyl(0.018, 0.022, len, 0x6b4a2b, 0, 0, 0); s.rotation.x = Math.PI / 2; s.position.z = -0.05; g.add(s); if (head) { head.position.z = -0.05 - len / 2; g.add(head); } return g; }
HELD.rod = () => { const g = shaft(0, 0.8); g.children[0].material = mk(0xa07a48); g.add(cyl(0.02, 0.02, 0.05, 0x666666, 0, -0.03, 0.02)); return g; };
HELD.stew = () => { const g = new THREE.Group(); g.add(cyl(0.07, 0.05, 0.07, 0x4a4a52, 0, 0, 0, 10), cyl(0.065, 0.065, 0.01, 0xb5702f, 0, 0.035, 0, 10)); return g; };
HELD.canteen = () => { const g = new THREE.Group(); const b = cyl(0.07, 0.07, 0.05, 0x6e8f5a, 0, 0, 0, 12); b.rotation.x = Math.PI / 2; g.add(b, cyl(0.015, 0.015, 0.04, 0x8a6238, 0, 0.08, 0)); return g; };
HELD.workbench = () => { const g = new THREE.Group(); g.add(box(0.2, 0.03, 0.12, 0xc79a5e, 0, 0.03, 0), box(0.02, 0.06, 0.02, 0x8a6238, -0.08, 0, 0), box(0.02, 0.06, 0.02, 0x8a6238, 0.08, 0, 0)); return g; };
HELD.furnace = () => { const g = new THREE.Group(); g.add(cyl(0.05, 0.08, 0.12, 0x8f8f88, 0, 0, 0, 7)); return g; };
HELD.snare = () => { const g = new THREE.Group(); const t = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.01, 4, 10), mk(0x8a6238)); t.rotation.x = Math.PI / 2; g.add(t); return g; };
HELD.spiketrap = () => { const g = new THREE.Group(); g.add(box(0.18, 0.02, 0.12, 0x7a5430, 0, -0.03, 0)); for (let i = 0; i < 4; i++) g.add(cyl(0, 0.015, 0.07, 0xc9ced4, -0.06 + i * 0.04, 0.01, 0, 4)); return g; };
HELD.pickaxe = () => { const g = shaft(0, 0.5); const h = box(0.24, 0.025, 0.03, 0x9aa0a6, 0, 0, 0); h.position.set(0, 0, -0.3); g.add(h); return g; };
HELD.ironore = () => { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.05, 0), flat(0x7d7a74)); const o = new THREE.Mesh(new THREE.SphereGeometry(0.016, 5, 4), mk(0xc8743a)); o.position.set(0.03, 0.02, 0.03); const g = new THREE.Group(); g.add(m, o); return g; };
HELD.ironingot = () => { const g = new THREE.Group(); g.add(box(0.12, 0.04, 0.06, 0xc9ced4, 0, 0, 0)); return g; };
HELD.ironaxe = () => { const g = shaft(0, 0.5); g.add(box(0.14, 0.1, 0.02, 0xc9ced4, 0.06, 0, -0.28)); return g; };
HELD.ironpick = () => { const g = shaft(0, 0.5); const h = box(0.24, 0.025, 0.03, 0xc9ced4, 0, 0, -0.3); g.add(h); return g; };
HELD.ironsword = () => { const g = new THREE.Group(); const b = box(0.035, 0.012, 0.5, 0xdfe3e8, 0, 0, -0.25); g.add(b, box(0.14, 0.02, 0.025, 0x6b4a2b, 0, 0, 0), box(0.02, 0.02, 0.1, 0x4a3220, 0, 0, 0.06)); return g; };
HELD.crossbow = () => { const g = new THREE.Group(); g.add(box(0.04, 0.04, 0.4, 0x6b4a2b, 0, 0, -0.1), box(0.36, 0.012, 0.012, 0x8a6238, 0, 0, -0.26)); const s = box(0.3, 0.004, 0.004, 0xe8e8e8, 0, 0, -0.2); g.add(s); g.add(box(0.012, 0.012, 0.3, 0xc9ced4, 0, 0.026, -0.12)); return g; };
HELD.bolt = () => box(0.012, 0.012, 0.3, 0xc9ced4, 0, 0, -0.1);

// ---- placed station models ----
function stationModel(t) {
  const g = new THREE.Group();
  if (t === 'workbench') {
    g.add(box(1.5, 0.12, 0.8, 0xc79a5e, 0, 0.9, 0), box(1.5, 0.05, 0.1, 0xa87c46, 0, 0.84, 0.4));
    for (const x of [-0.65, 0.65]) for (const z of [-0.3, 0.3]) g.add(box(0.1, 0.9, 0.1, 0x8a6238, x, 0.45, z));
    g.add(box(1.4, 0.06, 0.7, 0x9b7440, 0, 0.3, 0));
    const vise = box(0.14, 0.18, 0.2, 0x7d838a, 0.5, 1.04, 0.2); g.add(vise);
    const hm = box(0.3, 0.06, 0.06, 0x6b4a2b, -0.4, 1.0, 0); hm.rotation.y = 0.5; g.add(hm, box(0.1, 0.12, 0.07, 0x9aa0a6, -0.52, 1.02, 0.12));
  } else if (t === 'furnace') {
    const m = flat(0x8f8f88);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 1.1, 7), m); base.position.y = 0.55; g.add(base);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.7, 0.8, 7), flat(0x7d7d77)); top.position.y = 1.5; g.add(top);
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.5, 6), flat(0x6a6a65)); ch.position.y = 2.1; g.add(ch);
    const hole = box(0.5, 0.4, 0.2, 0x151517, 0, 0.5, 0.8); g.add(hole);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.08), new THREE.MeshBasicMaterial({ color: 0xff7a22 })); glow.position.set(0, 0.34, 0.87); glow.visible = false; g.add(glow);
    g.userData.glow = glow;
    const l = new THREE.PointLight(0xff8a30, 0, 9); l.position.set(0, 0.7, 1.1); g.add(l); g.userData.light = l;
  } else if (t === 'snare') {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.04, 5, 14), mk(0x8a6238)); r.rotation.x = Math.PI / 2; r.position.y = 0.06; g.add(r);
    const lp = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.012, 3, 14), mk(0xe0d6b0)); lp.rotation.x = Math.PI / 2; lp.position.y = 0.09; g.add(lp);
    g.add(cyl(0.03, 0.04, 0.5, 0x6b4a2b, 0.55, 0.25, 0), cyl(0.015, 0.015, 0.7, 0x6b4a2b, 0.4, 0.5, 0));
    g.children[g.children.length - 1].rotation.z = 0.9;
  } else {
    const b = box(1.1, 0.08, 1.1, 0x7a5430, 0, 0.04, 0); g.add(b);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const s = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.45 + ((i * 3 + j * 7) % 3) * 0.06, 4), flat(0xc9ced4)); s.position.set(-0.42 + i * 0.21, 0.3, -0.42 + j * 0.21); g.add(s); }
  }
  g.traverse((m) => { if (m.isMesh) { m.castShadow = true; } });
  return g;
}
function depositModel(iron, seed) {
  const g = new THREE.Group();
  const m = flat(iron ? 0x77746e : 0x8d8d86);
  for (let i = 0; i < 4; i++) {
    const r = 0.55 + hash(seed, i, 3) * 0.7, rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), m);
    const a = i * 1.7 + seed; rock.position.set(i ? Math.cos(a) * 0.8 : 0, r * 0.55, i ? Math.sin(a) * 0.8 : 0);
    rock.scale.set(1, 0.75 + hash(seed, i, 5) * 0.4, 1); rock.rotation.set(i, i * 2, 0); rock.castShadow = true; g.add(rock);
  }
  if (iron) {
    const om = flat(0xc8743a), om2 = flat(0xe0924a);
    for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.16 + (i % 3) * 0.04, 0), i % 2 ? om : om2); const a = i * 1.1 + seed; s.position.set(Math.cos(a) * 0.55, 0.45 + (i % 3) * 0.28, Math.sin(a) * 0.55); s.rotation.set(i, i, 0); g.add(s); }
  }
  return g;
}

export class Tech {
  constructor(ctx) {
    this.ctx = ctx; const S = this.surv = ctx.surv; this.scene = ctx.scene; this.camera = ctx.camera; this.world = ctx.world;
    this.group = new THREE.Group(); this.scene.add(this.group);
    this.placed = []; this.live = new Map(); this.gone = {}; this.cd = 0; this.t = 0; this.scanT = 0; this.canteen = 0; this.cast = null;
    try { this.gone = JSON.parse(localStorage.getItem('ev-tech-gone') || '{}') || {}; } catch (e) {}
    try { this.canteen = +localStorage.getItem('ev-canteen') || 0; } catch (e) {}
    try { for (const r of JSON.parse(localStorage.getItem('ev-tech') || '[]')) this.addStation(r.t, r.x, r.z, r.rot, r.uses, true); } catch (e) {}
    // bobber + line
    this.bob = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xe0443a })); this.bob.visible = false; this.scene.add(this.bob);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    this.line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xffffff })); this.line.frustumCulled = false; this.line.visible = false; this.scene.add(this.line);
    // bench gating on crafting
    const orig = S.craft.bind(S);
    S.craft = (r) => {
      if (r.bench && !this.near('workbench', 6)) { S.toast('NEEDS A WORKBENCH NEARBY'); sfx('hit'); return; }
      orig(r); if (S.stats) S.stats.crafted = (S.stats.crafted || 0) + 1;
    };
    const tgt = document.getElementById('target'); this.tgt = tgt;
    window.EVTECH = this;
  }
  save() { try { localStorage.setItem('ev-tech', JSON.stringify(this.placed.map((p) => ({ t: p.t, x: p.x, z: p.z, rot: p.rot, uses: p.uses })))); localStorage.setItem('ev-tech-gone', JSON.stringify(this.gone)); localStorage.setItem('ev-canteen', this.canteen); } catch (e) {} }
  addStation(t, x, z, rot, uses, quiet) {
    const g = stationModel(t); const y = this.world.height(x, z); g.position.set(x, y, z); g.rotation.y = rot; this.group.add(g);
    const p = { t, x, z, y, rot, g, uses: uses || (t === 'spiketrap' ? 8 : 1), q: 0, prog: 0, cd: 0 }; this.placed.push(p); return p;
  }
  near(t, r) { const c = this.camera.position; return this.placed.some((p) => p.t === t && Math.hypot(p.x - c.x, p.z - c.z) < r); }
  ray(maxD) { return { o: this.camera.position, d: this.camera.getWorldDirection(new THREE.Vector3()) }; }
  aimStation(maxD = 4.5) {
    const { o, d } = this.ray(); let best = null, bt = maxD;
    for (const p of this.placed) {
      const px = p.x - o.x, py = p.y + 0.7 - o.y, pz = p.z - o.z, t = px * d.x + py * d.y + pz * d.z;
      if (t < 0 || t > bt) continue;
      const qx = px - d.x * t, qy = py - d.y * t, qz = pz - d.z * t, r = p.t === 'furnace' ? 1.0 : p.t === 'workbench' ? 0.95 : 0.7;
      if (qx * qx + qy * qy + qz * qz < r * r) { bt = t; best = p; }
    }
    return best;
  }
  groundHit(maxD = 6) {
    const { o, d } = this.ray();
    for (let t = 0.8; t <= maxD; t += 0.2) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; const h = this.world.height(x, z); if (y <= h) { if (h < SEA + 0.1) return null; return { x, z, y: h }; } }
    return null;
  }
  aimDeposit(maxD) {
    const { o, d } = this.ray(); let best = null, bt = maxD;
    for (const [key, e] of this.live) {
      if (!e.g.visible) continue;
      const px = e.x - o.x, py = e.y + 0.6 - o.y, pz = e.z - o.z, t = px * d.x + py * d.y + pz * d.z;
      if (t < 0 || t > bt) continue;
      const qx = px - d.x * t, qy = py - d.y * t, qz = pz - d.z * t;
      if (qx * qx + qy * qy + qz * qz < 1.5 * 1.5) { bt = t; best = e; }
    }
    return best;
  }
  waterAim(maxD) {
    const { o, d } = this.ray(); if (d.y >= -0.03) return null;
    const t = (SEA - o.y) / d.y; if (t < 1 || t > maxD) return null;
    const x = o.x + d.x * t, z = o.z + d.z * t; return this.world.height(x, z) < SEA - 0.4 ? { x, z } : null;
  }

  primary(h) {
    if (!h || h.def.kind !== 'xbow') return false;
    const F = this.surv.fauna; if (this.cd > 0) return true;
    if (!this.surv.inv.remove('bolt', 1)) { this.surv.toast('NO BOLTS'); return true; }
    this.cd = 1.3; this.surv.cool = 0.5; this.surv.hands.swing(); sfx('bow');
    const d = this.camera.getWorldDirection(new THREE.Vector3()); const o = this.camera.position.clone().addScaledVector(d, 0.7); o.y -= 0.1;
    const g = new THREE.Group(); const tip = new THREE.Mesh(F.tipGeo, F.tipMat); tip.position.z = 0.4; g.add(new THREE.Mesh(F.arrowGeo, F.arrowMat), tip);
    g.position.copy(o); this.scene.add(g); F.arrows.push({ g, p: o, v: d.clone().multiplyScalar(95), life: 5, stuck: 0, dmg: 48 });
    return true;
  }
  strike(h, reach) {
    const def = h && h.def;
    const e = this.aimDeposit(reach + 0.8); if (!e) return false;
    if (!def || !def.pick) { this.surv.toast(e.iron ? 'NEEDS A PICKAXE - IRON ORE' : 'NEEDS A PICKAXE'); sfx('hit'); return true; }
    e.hp -= def.pick; sfx('chop'); this.surv.shake = 0.4; e.g.position.y = e.y - 0.05; e.shk = 0.2;
    if (e.hp <= 0) {
      const n = e.iron ? 2 + (Math.random() < 0.5 ? 1 : 0) : 3 + Math.floor(Math.random() * 3);
      this.surv.addLoot(e.iron ? 'ironore' : 'stone', n); if (e.iron && Math.random() < 0.6) this.surv.addLoot('stone', 2);
      this.surv.toast(`+${n} ${e.iron ? 'IRON ORE' : 'STONE'}`); this.gone[e.key] = Date.now(); e.g.visible = false; this.surv.stats && this.surv.stats.picks++; this.save();
    }
    return true;
  }
  secondary(h) {
    const S = this.surv;
    const st = this.aimStation();
    if (st && (!h || h.def.kind !== 'station')) {
      if (st.t === 'furnace') {
        if (h && h.id === 'ironore') { if (st.q >= 6) { S.toast('FURNACE FULL'); return true; } if (S.inv.count('stick') < 1) { S.toast('NEEDS A STICK AS FUEL'); return true; } S.inv.remove('ironore', 1); S.inv.remove('stick', 1); st.q++; sfx('craft'); S.hands.swing(); S.toast('SMELTING... (' + st.q + ')'); return true; }
        S.toast(st.q ? `SMELTING ${st.q} ORE` : 'HOLD IRON ORE + RIGHT-CLICK TO SMELT (1 STICK FUEL EACH)'); return true;
      }
      if (st.t === 'workbench') { S.toast('WORKBENCH - CRAFT IRON TOOLS IN THE WORKSHOP TAB'); return true; }
    }
    if (!h) return false;
    const d = h.def;
    if (d.canteen) {
      if (this.waterAim(6)) { this.canteen = 4; S.hands.swing(); sfx('eat'); S.toast('CANTEEN FILLED'); this.save(); return true; }
      if (this.canteen > 0) { const s2 = S.survival2; if (s2.thirst > 94) { S.toast('NOT THIRSTY'); return true; } this.canteen--; s2.thirst = clamp(s2.thirst + 30, 0, 100); S.hands.swing(); sfx('eat'); S.toast(`DRANK - ${this.canteen} LEFT`); this.save(); return true; }
      S.toast('CANTEEN EMPTY - FILL AT WATER'); return true;
    }
    if (d.rod) { this.useRod(); return true; }
    if (d.kind === 'station') {
      const g = this.groundHit(6); if (!g) { S.toast('CANNOT PLACE HERE'); return true; }
      for (const p of this.placed) if (Math.hypot(p.x - g.x, p.z - g.z) < 1.4) { S.toast('TOO CLOSE TO ANOTHER'); return true; }
      S.inv.remove(h.id, 1); const rot = Math.atan2(this.camera.position.x - g.x, this.camera.position.z - g.z);
      this.addStation(d.st, g.x, g.z, rot); S.hands.swing(); sfx('place'); S.toast(d.name.toUpperCase() + ' PLACED - X TO PICK UP'); this.save(); return true;
    }
    return false;
  }
  useRod() {
    const S = this.surv;
    if (this.cast) {
      const c = this.cast;
      if (c.bite) { S.addLoot('fish', 1); S.stats && S.stats.picks++; S.toast('CAUGHT A FISH!'); sfx('pick'); }
      else S.toast('REELED IN - TOO EARLY');
      this.cast = null; this.bob.visible = false; this.line.visible = false; S.hands.swing(); return;
    }
    const w = this.waterAim(11); if (!w) { S.toast('CAST THE ROD AT WATER'); return; }
    this.cast = { x: w.x, z: w.z, wait: 3 + Math.random() * 5, bite: 0, t: 0 }; S.hands.swing(); sfx('place'); S.toast('CAST - WAIT FOR A BITE');
    this.bob.position.set(w.x, SEA, w.z); this.bob.visible = true; this.line.visible = true;
  }
  onKey(code) {
    if (code !== 'KeyX') return false;
    const st = this.aimStation(5); if (!st) return false;
    this.group.remove(st.g); this.placed.splice(this.placed.indexOf(st), 1); this.surv.addLoot(st.t, 1); this.surv.toast('PICKED UP'); this.save(); return true;
  }

  update(dt) {
    const S = this.surv, cam = this.camera.position; this.t += dt; if (this.cd > 0) this.cd -= dt;
    // fishing
    if (this.cast) {
      const c = this.cast; c.t += dt; const held = S.held();
      if (!held || !held.def.rod || Math.hypot(cam.x - c.x, cam.z - c.z) > 16) { this.cast = null; this.bob.visible = false; this.line.visible = false; S.toast('LINE REELED IN'); }
      else {
        if (!c.bite && c.t > c.wait) { c.bite = 1.4; sfx('hit'); S.toast('BITE! RIGHT-CLICK NOW'); }
        else if (c.bite) { c.bite -= dt; if (c.bite <= 0) { c.bite = 0; c.t = 0; c.wait = 3 + Math.random() * 5; S.toast('IT GOT AWAY'); } }
        this.bob.position.y = SEA - (c.bite ? 0.12 + Math.sin(this.t * 30) * 0.05 : -0.02 + Math.sin(this.t * 2.2) * 0.03);
        const a = this.line.geometry.attributes.position, d = this.camera.getWorldDirection(new THREE.Vector3());
        a.setXYZ(0, cam.x + d.x * 0.6 + d.z * 0.25, cam.y - 0.1, cam.z + d.z * 0.6 - d.x * 0.25); a.setXYZ(1, c.x, this.bob.position.y, c.z); a.needsUpdate = true;
      }
    }
    // furnaces, snares, spike traps
    const F = S.fauna;
    for (let i = this.placed.length - 1; i >= 0; i--) {
      const p = this.placed[i];
      if (p.t === 'furnace') {
        const on = p.q > 0; if (on) { p.prog += dt; if (p.prog >= 7) { p.prog = 0; p.q--; S.addLoot('ironingot', 1); if (Math.hypot(p.x - cam.x, p.z - cam.z) < 40) { S.toast('+1 IRON INGOT'); sfx('craft'); } } }
        p.g.userData.glow.visible = on; p.g.userData.light.intensity = on ? 1.6 + Math.sin(this.t * 14) * 0.3 : 0;
      } else if ((p.t === 'snare' || p.t === 'spiketrap') && F) {
        p.cd -= dt;
        for (const a of F.animals) {
          if (a.st === 'dead' || a.fly || a.s.water) continue;
          const dd = Math.hypot(a.x - p.x, a.z - p.z);
          if (p.t === 'snare' && dd < 0.8 && !a.s.hostile && a.s.size < 1.1) { F.kill(a); S.toast('SNARE CAUGHT SOMETHING!'); this.group.remove(p.g); this.placed.splice(i, 1); this.save(); break; }
          if (p.t === 'spiketrap' && dd < 1.0 && p.cd <= 0) { p.cd = 1.2; F.hurt(a, 40, { x: p.x, z: p.z }); p.uses--; p.g.position.y = p.y - 0.04; if (p.uses <= 0) { this.group.remove(p.g); this.placed.splice(i, 1); S.toast('SPIKE TRAP BROKE'); this.save(); } break; }
        }
        if (p.g) p.g.position.y += (p.y - p.g.position.y) * Math.min(1, dt * 8);
      }
    }
    // deposits
    this.scanT -= dt;
    if (this.scanT <= 0) {
      this.scanT = 0.6; const CELL = 22, cx = Math.floor(cam.x / CELL), cz = Math.floor(cam.z / CELL), seen = new Set();
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
        const gx = cx + i, gz = cz + j, key = gx + ',' + gz;
        if (hash(gx, gz, 11) > 0.5) continue;
        const x = (gx + 0.15 + hash(gx, gz, 12) * 0.7) * CELL, z = (gz + 0.15 + hash(gx, gz, 13) * 0.7) * CELL;
        const y = this.world.height(x, z); if (y < SEA + 1.2) continue;
        { const hs = [this.world.height(x + 1.4, z), this.world.height(x - 1.4, z), this.world.height(x, z + 1.4), this.world.height(x, z - 1.4)]; if (Math.max(...hs) - Math.min(...hs) > 1.6) continue; }
        const iron = y > 12 && hash(gx, gz, 14) < 0.45;
        seen.add(key);
        if (this.gone[key] && Date.now() - this.gone[key] < 300000) continue;
        if (this.gone[key]) delete this.gone[key];
        if (!this.live.has(key)) { const g = depositModel(iron, gx * 7 + gz); g.position.set(x, y - 0.12, z); g.rotation.y = hash(gx, gz, 15) * 6.28; this.group.add(g); this.live.set(key, { key, g, x, z, y, iron, hp: iron ? 6 : 4, shk: 0 }); }
        else { const e = this.live.get(key); if (!e.g.visible) { e.g.visible = true; e.hp = e.iron ? 6 : 4; } }
      }
      for (const [key, e] of this.live) if (!seen.has(key) || Math.hypot(e.x - cam.x, e.z - cam.z) > CELL * 4.5) { this.group.remove(e.g); this.live.delete(key); }
    }
    for (const e of this.live.values()) if (e.shk > 0) { e.shk -= dt; e.g.position.y += (e.y - e.g.position.y) * 0.3; }
  }
  label() {
    const S = this.surv;
    const a = this.aimDeposit(4.5), st = this.aimStation(4.5), tg = this.tgt;
      if (tg && !S.craftOpen) { let lab = ''; const hh = S.held();
        if (a) lab = (a.iron ? 'IRON ORE DEPOSIT' : 'ROCK DEPOSIT') + (hh && hh.def.pick ? ' - LEFT-CLICK TO MINE' : ' - NEEDS PICKAXE');
        else if (st) lab = { workbench: 'WORKBENCH - CRAFT WORKSHOP ITEMS NEARBY', furnace: 'FURNACE - HOLD ORE, RIGHT-CLICK (' + st.q + ' SMELTING)', snare: 'SNARE TRAP', spiketrap: 'SPIKE TRAP - ' + st.uses + ' USES' }[st.t] + ' - X PICK UP';
        if (lab) tg.textContent = lab; }
  }
}
