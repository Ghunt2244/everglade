// EVERGLADE 2.0 - world and UI extras: minimap, death bag, supply crates, ruined camps, achievements,
// stats screen, photo mode, ambient sound, footsteps, wolf howls
import * as THREE from './three.module.min.js';
import { ITEMS } from './items.js';
import { SEA } from './world.js';
import { sfx } from './survival.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function hash(x, z, s) {
  let h = (x * 374761393 + z * 668265263 + s * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177 | 0; h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}
const mkm = (c, r = 0.9) => new THREE.MeshStandardMaterial({ color: c, roughness: r, flatShading: true });
const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; };
const MAT = { wood: mkm(0x8a6238), dark: mkm(0x5a3f22), plank: mkm(0xa87c46), metal: mkm(0x4a4d52, 0.5), stone: mkm(0x8a8a84), cloth: mkm(0x7d6a50), ash: mkm(0x2c2a28), green: mkm(0x4f5f3a) };

const CSS = `
#minimap{position:fixed;right:14px;top:58px;width:128px;height:128px;border-radius:50%;z-index:6;pointer-events:none;border:2px solid rgba(255,255,255,.35);box-shadow:0 2px 10px rgba(0,0,0,.5);overflow:hidden;background:#101820}
#minimap canvas{position:absolute;inset:0;width:100%;height:100%}
#minimap .n{position:absolute;left:50%;top:3px;transform:translateX(-50%);font:700 8px/1 inherit;letter-spacing:.1em;color:#fff;text-shadow:0 1px 2px #000;z-index:2}
#journal{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:rgba(5,8,12,.6);z-index:26;backdrop-filter:blur(4px)}
#journal.open{display:flex}
#journal .card{background:rgba(14,19,25,.95);border:1px solid rgba(255,255,255,.18);border-radius:14px;padding:20px 22px;width:min(620px,94vw);max-height:88vh;overflow:auto;color:#fff}
#journal h2{font-weight:300;letter-spacing:.3em;font-size:16px;text-transform:uppercase;margin-bottom:12px}
#journal .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px;margin-bottom:16px}
#journal .st{background:rgba(255,255,255,.06);border-radius:8px;padding:9px 11px}
#journal .st b{display:block;font-size:18px;font-weight:600}
#journal .st span{font-size:9px;letter-spacing:.16em;color:rgba(255,255,255,.55);text-transform:uppercase}
#journal .ac{display:flex;gap:10px;align-items:center;padding:7px 10px;border-radius:8px;background:rgba(255,255,255,.04);margin-bottom:5px;opacity:.45}
#journal .ac.on{opacity:1;background:rgba(240,190,80,.14)}
#journal .ac i{width:18px;height:18px;border-radius:50%;background:rgba(255,255,255,.2);flex:none}
#journal .ac.on i{background:#f0be50}
#journal .ac div{font-size:12px;letter-spacing:.06em}#journal .ac small{display:block;font-size:10px;color:rgba(255,255,255,.55);letter-spacing:.06em}
#journal .foot{font-size:10px;letter-spacing:.16em;color:rgba(255,255,255,.4);margin-top:10px}
#achtoast{position:fixed;left:50%;top:84px;transform:translate(-50%,-20px);z-index:30;background:rgba(30,24,10,.9);border:1px solid #f0be50;color:#ffe9a8;border-radius:10px;padding:10px 18px;font:700 11px/1.3 inherit;letter-spacing:.18em;opacity:0;transition:all .5s;pointer-events:none;text-align:center}
#achtoast.show{opacity:1;transform:translate(-50%,0)}
body.photo .hud,body.photo #vitals,body.photo #hotbar,body.photo #helditem,body.photo #target,body.photo #daybox,body.photo #minimap,body.photo #menubtn,body.photo #fsbtn,body.photo #craftbtn,body.photo #toast,body.photo #hint,body.photo #stats,body.photo #compass{display:none!important}
#photohint{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:30;font:600 10px/1 inherit;letter-spacing:.25em;color:rgba(255,255,255,.7);text-shadow:0 1px 3px #000;opacity:0;transition:opacity .6s;pointer-events:none}
body.photo #photohint{opacity:1}
`;

const ACH = [
  ['firstblood', 'First Blood', 'Take down an animal', (s) => s.stats.kills >= 1],
  ['hunter', 'Pack Hunter', 'Take down 15 animals', (s) => s.stats.kills >= 15],
  ['lumber', 'Lumberjack', 'Fell 10 trees', (s) => (s.stats.trees || 0) >= 10],
  ['thirst', 'Hydrated', 'Drink from water 5 times', (s) => s.stats.drinks >= 5],
  ['forager', 'Forager', 'Pick or harvest 10 things', (s) => s.stats.picks >= 10],
  ['maker', 'Craftsman', 'Craft 10 items', (s) => s.stats.crafted >= 10],
  ['walker', 'Wanderer', 'Travel 2 km on foot', (s) => s.stats.distance >= 2000],
  ['angler', 'Angler', 'Catch a fish with a rod', (s) => (s.stats.fished || 0) >= 1],
  ['iron', 'Ironworker', 'Smelt an iron ingot', (s) => (s.stats.smelted || 0) >= 1 || s.inv.count('ironingot') > 0],
  ['builder', 'Homesteader', 'Place 12 building pieces', (s) => s.builder && s.builder.pieces.length >= 12],
  ['week', 'Survivor', 'Reach day 3', (s) => s.survival2 && s.survival2.day >= 3],
  ['storm', 'Caught in the Storm', 'Be outside in a thunderstorm', (s) => s.weather && s.weather.type === 'storm' && s.weather.k > 0.6],
  ['ruin', 'Explorer', 'Loot a ruined camp', (s, x) => x.ruinsLooted >= 1],
  ['xbow', 'Marksman', 'Own a crossbow', (s) => s.inv.count('crossbow') > 0],
];

export class Extras {
  constructor(ctx) {
    this.ctx = ctx; const S = this.surv = ctx.surv; this.scene = ctx.scene; this.camera = ctx.camera; this.world = ctx.world;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    this.group = new THREE.Group(); this.scene.add(this.group);
    this.live = new Map(); this.looted = {}; this.t = 0; this.scanT = 0; this.mmT = 0; this.ruinsLooted = 0; this.bag = null; this.bagMesh = null;
    try { this.looted = JSON.parse(localStorage.getItem('ev-looted') || '{}') || {}; this.ruinsLooted = +localStorage.getItem('ev-ruins') || 0; } catch (e) {}
    try { this.got = JSON.parse(localStorage.getItem('ev-ach') || '{}') || {}; } catch (e) { this.got = {}; }
    try { const b = JSON.parse(localStorage.getItem('ev-bag') || 'null'); if (b && b.items) this.setBag(b); } catch (e) {}
    S.stats = S.stats || { kills: 0, drinks: 0, picks: 0, distance: 0, crafted: 0, trees: 0 };
    S.stats.trees = S.stats.trees || 0;
    try { const x = JSON.parse(localStorage.getItem('ev-stats2') || 'null'); if (x) for (const k of ['trees', 'fished', 'smelted', 'deaths']) S.stats[k] = Math.max(S.stats[k] || 0, +x[k] || 0); } catch (e) {}
    const oft = S.fellTree.bind(S); S.fellTree = (tr) => { S.stats.trees = (S.stats.trees || 0) + 1; return oft(tr); };
    // death bag
    const od = S.die.bind(S);
    S.die = () => { try { this.dropBag(); } catch (e) {} S.stats.deaths = (S.stats.deaths || 0) + 1; od(); };
    // minimap
    this.mm = document.createElement('div'); this.mm.id = 'minimap'; this.mm.innerHTML = '<canvas width="256" height="256"></canvas>'; document.body.appendChild(this.mm);
    this.mmc = this.mm.querySelector('canvas').getContext('2d');
    this.mmGrid = document.createElement('canvas'); this.mmGrid.width = this.mmGrid.height = 48; this.mmg = this.mmGrid.getContext('2d');
    this.mmOn = true;
    // journal
    this.jr = document.createElement('div'); this.jr.id = 'journal'; document.body.appendChild(this.jr);
    this.jr.addEventListener('click', (e) => { if (e.target === this.jr) S.closeModal(); });
    const ocm = S.closeModal.bind(S); S.closeModal = () => { this.jr.classList.remove('open'); ocm(); };
    this.at = document.createElement('div'); this.at.id = 'achtoast'; document.body.appendChild(this.at);
    this.ph = document.createElement('div'); this.ph.id = 'photohint'; this.ph.textContent = 'PHOTO MODE - P TO EXIT'; document.body.appendChild(this.ph);
    this.audio = new Sound(this);
    window.EVEXTRAS = this;
  }
  save() { try { localStorage.setItem('ev-looted', JSON.stringify(this.looted)); localStorage.setItem('ev-ruins', this.ruinsLooted); localStorage.setItem('ev-ach', JSON.stringify(this.got)); const s = this.surv.stats; localStorage.setItem('ev-stats2', JSON.stringify({ trees: s.trees, fished: s.fished, smelted: s.smelted, deaths: s.deaths })); } catch (e) {} }

  // ---------- death bag ----------
  dropBag() {
    const S = this.surv, inv = S.inv;
    if (S.difficulty && S.difficulty.pred === 0) return;
    const items = inv.slots.filter(Boolean).map((s) => ({ id: s.id, n: s.n }));
    if (!items.length) return;
    inv.slots.fill(null); inv.sel = 0; try { inv.save && inv.save(); inv.render(); } catch (e) {}
    const c = this.camera.position;
    this.setBag({ x: c.x, z: c.z, y: this.world.height(c.x, c.z), items });
    try { localStorage.setItem('ev-bag', JSON.stringify(this.bag)); } catch (e) {}
  }
  setBag(b) {
    this.bag = b;
    if (this.bagMesh) { this.group.remove(this.bagMesh); this.bagMesh = null; }
    if (!b) { localStorage.removeItem('ev-bag'); return; }
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), mkm(0x8a6a3c)); body.scale.set(1, 0.85, 1); body.position.y = 0.36; g.add(body);
    g.add(box(0.5, 0.12, 0.5, MAT.dark, 0, 0.0, 0)); const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 0.2, 6), mkm(0x6e5230)); neck.position.y = 0.76; g.add(neck);
    const rope = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 4, 8), mkm(0xd8c9a0)); rope.rotation.x = Math.PI / 2; rope.position.y = 0.7; g.add(rope);
    g.position.set(b.x, this.world.height(b.x, b.z), b.z); this.group.add(g); this.bagMesh = g;
  }
  takeBag() {
    const S = this.surv, b = this.bag; if (!b) return;
    const left = [];
    for (const it of b.items) { if (S.inv.canFit(it.id, it.n)) S.inv.add(it.id, it.n); else left.push(it); }
    if (left.length) { b.items = left; localStorage.setItem('ev-bag', JSON.stringify(b)); S.toast('INVENTORY FULL - SOME ITEMS LEFT IN THE BAG'); }
    else { this.setBag(null); S.toast('RECOVERED YOUR BAG'); }
    sfx('pick'); S.hands.swing();
  }

  // ---------- world features ----------
  crateModel(rich) {
    const g = new THREE.Group();
    const m = rich ? MAT.green : MAT.plank;
    g.add(box(1.0, 0.7, 0.7, m, 0, 0.35, 0));
    for (const x of [-0.38, 0.38]) g.add(box(0.1, 0.74, 0.74, MAT.metal, x, 0.36, 0));
    const lid = new THREE.Group(); lid.position.set(0, 0.7, -0.35); lid.add(box(1.04, 0.1, 0.74, m, 0, 0.05, 0.35)); g.add(lid); g.userData.lid = lid;
    g.add(box(0.14, 0.12, 0.05, MAT.metal, 0, 0.62, 0.37));
    return g;
  }
  ruinModel(seed) {
    const g = new THREE.Group();
    // fire pit
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 0), MAT.stone); s.position.set(Math.cos(a) * 0.7, 0.1, Math.sin(a) * 0.7); s.scale.y = 0.7; g.add(s); }
    const ash = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.06, 8), MAT.ash); ash.position.y = 0.03; g.add(ash);
    g.add(box(0.7, 0.1, 0.12, MAT.dark, 0.1, 0.12, 0.05)); const lg = box(0.7, 0.1, 0.12, MAT.dark, -0.05, 0.15, -0.05); lg.rotation.y = 1.1; g.add(lg);
    // broken walls
    const walls = [[-3.2, 0, 3.4, 1.9, 0.1], [3.1, 1.2, 0.3, 1.2, 0.3], [-1.2, -3.2, 2.2, 2.4, 1.6]];
    walls.forEach(([x, z, w, h, r], i) => {
      const hh = h * (0.6 + hash(seed, i, 2) * 0.4); const wl = box(0.3, hh, w, i === 2 ? MAT.stone : MAT.dark, x, hh / 2, z); wl.rotation.y = r + (i === 1 ? 1.57 : 0); g.add(wl);
      for (let k = 0; k < 3; k++) { const dbr = box(0.3 + k * 0.1, 0.2, 0.4, MAT.dark, x + (k - 1) * 0.9, 0.1, z + 0.7 + k * 0.3); dbr.rotation.y = k; g.add(dbr); }
    });
    // collapsed tent
    const tent = new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.0, 4), MAT.cloth); tent.position.set(2.6, 0.45, -2.3); tent.rotation.set(0.1, 0.8, 0.15); tent.scale.y = 0.6; g.add(tent);
    g.add(box(0.1, 1.6, 0.1, MAT.dark, 3.6, 0.7, -2.8)); const brk = box(0.1, 1.2, 0.1, MAT.dark, 1.8, 0.5, -1.6); brk.rotation.z = 1.2; g.add(brk);
    // barrel
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.8, 8), MAT.wood); bar.position.set(-2.2, 0.4, 2.4); g.add(bar);
    for (const y of [0.2, 0.6]) { const hp = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.025, 4, 10), MAT.metal); hp.rotation.x = Math.PI / 2; hp.position.set(-2.2, y, 2.4); g.add(hp); }
    const cr = this.crateModel(true); cr.position.set(0.9, 0, -1.5); cr.rotation.y = 0.4; g.add(cr); g.userData.crate = cr;
    return g;
  }
  scan() {
    const cam = this.camera.position, W = this.world, seen = new Set();
    const flat = (x, z, r) => { const c = W.height(x, z); for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) if (Math.abs(W.height(x + a, z + b) - c) > 1.1) return false; return true; };
    // supply crates (35 m cells)
    const C = 35, cx = Math.floor(cam.x / C), cz = Math.floor(cam.z / C);
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
      const gx = cx + i, gz = cz + j, key = 'c' + gx + ',' + gz;
      if (hash(gx, gz, 21) > 0.2) continue;
      const x = (gx + 0.15 + hash(gx, gz, 22) * 0.7) * C, z = (gz + 0.15 + hash(gx, gz, 23) * 0.7) * C, y = W.height(x, z);
      if (y < SEA + 1.0 || y > 75 || !flat(x, z, 1.2)) continue;
      seen.add(key);
      const lt = this.looted[key]; if (lt && Date.now() - lt < 720000) { const e = this.live.get(key); if (e) { this.group.remove(e.g); this.live.delete(key); } continue; }
      if (lt) delete this.looted[key];
      if (!this.live.has(key)) { const g = this.crateModel(false); g.position.set(x, y, z); g.rotation.y = hash(gx, gz, 24) * 6.28; this.group.add(g); this.live.set(key, { key, g, x, z, y, kind: 'crate', open: 0 }); }
    }
    // ruined camps (90 m cells)
    const R = 90, rx = Math.floor(cam.x / R), rz = Math.floor(cam.z / R);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const gx = rx + i, gz = rz + j, key = 'r' + gx + ',' + gz;
      if (hash(gx, gz, 31) > 0.45) continue;
      const x = (gx + 0.2 + hash(gx, gz, 32) * 0.6) * R, z = (gz + 0.2 + hash(gx, gz, 33) * 0.6) * R, y = W.height(x, z);
      if (y < SEA + 1.5 || y > 70 || !flat(x, z, 3.5)) continue;
      seen.add(key);
      let e = this.live.get(key);
      if (!e) { const g = this.ruinModel(gx * 31 + gz); g.position.set(x, y, z); g.rotation.y = hash(gx, gz, 34) * 6.28; this.group.add(g); const cr = g.userData.crate; e = { key, g, x, z, y, kind: 'ruin', crate: cr, open: 0 }; this.live.set(key, e); }
      const lt = this.looted[key]; e.empty = !!(lt && Date.now() - lt < 1500000);
      if (lt && !e.empty) delete this.looted[key];
    }
    for (const [key, e] of this.live) if (!seen.has(key) || Math.hypot(e.x - cam.x, e.z - cam.z) > 300) { this.group.remove(e.g); this.live.delete(key); }
  }
  lootWorldPos(e) { if (e.kind === 'crate') return { x: e.x, y: e.y + 0.35, z: e.z }; const v = new THREE.Vector3(); e.crate.getWorldPosition(v); return { x: v.x, y: v.y + 0.35, z: v.z }; }
  aimLoot(maxD = 3.8) {
    const o = this.camera.position, d = this.camera.getWorldDirection(new THREE.Vector3()); let best = null, bt = maxD;
    for (const e of this.live.values()) {
      if (e.kind === 'crate' ? this.looted[e.key] : e.empty) continue;
      const p = this.lootWorldPos(e), px = p.x - o.x, py = p.y - o.y, pz = p.z - o.z, t = px * d.x + py * d.y + pz * d.z;
      if (t < 0 || t > bt) continue;
      const qx = px - d.x * t, qy = py - d.y * t, qz = pz - d.z * t;
      if (qx * qx + qy * qy + qz * qz < 0.9 * 0.9) { bt = t; best = e; }
    }
    return best;
  }
  openLoot(e) {
    const S = this.surv, rich = e.kind === 'ruin';
    const pool = rich
      ? [['ironingot', 1, 3], ['arrow', 6, 12], ['bolt', 3, 7], ['bandage', 1, 3], ['medicine', 1, 1], ['stew', 1, 2], ['cookedfish', 1, 3], ['torch', 1, 3], ['plank', 4, 10], ['canteen', 1, 1]]
      : [['stick', 3, 8], ['hide', 1, 3], ['arrow', 3, 8], ['berries', 3, 8], ['bandage', 1, 2], ['torch', 1, 2], ['stone', 3, 7], ['feather', 2, 5], ['plank', 2, 6], ['mushroom', 1, 3]];
    const picks = new Set(), n = rich ? 4 : 2;
    while (picks.size < n) picks.add(Math.floor(Math.random() * pool.length));
    const txt = [];
    for (const i of picks) { const [id, a, b] = pool[i]; const q = a + Math.floor(Math.random() * (b - a + 1)); if (ITEMS[id]) { S.addLoot(id, q); txt.push(`+${q} ${ITEMS[id].name.toUpperCase()}`); } }
    this.looted[e.key] = Date.now(); if (rich) { this.ruinsLooted++; e.empty = true; } e.open = 1;
    S.toast((rich ? 'RUIN LOOTED  ' : 'CRATE OPENED  ') + txt.join('  ')); sfx('pick'); S.hands.swing(); S.stats.picks++; this.save();
  }
  secondary(h) {
    const S = this.surv;
    if (this.bag && Math.hypot(this.bag.x - this.camera.position.x, this.bag.z - this.camera.position.z) < 3.2 && !(h && h.def.kind === 'place')) { this.takeBag(); return true; }
    const e = this.aimLoot(); if (e && !(h && h.def.kind === 'place')) { this.openLoot(e); return true; }
    return false;
  }
  onKey(code) {
    const S = this.surv;
    if (code === 'KeyP') { document.body.classList.toggle('photo'); S.hands.root.visible = !document.body.classList.contains('photo'); return true; }
    if (code === 'KeyM') { this.mmOn = !this.mmOn; this.mm.style.display = this.mmOn ? '' : 'none'; return true; }
    if (code === 'KeyJ') { this.openJournal(); return true; }
    return false;
  }
  openJournal() {
    const S = this.surv, s = S.stats, s2 = S.survival2;
    const fmt = (n) => Math.round(n).toLocaleString();
    const rows = [['Days survived', s2 ? s2.day : 1], ['Animals taken', s.kills], ['Distance walked', (s.distance / 1000).toFixed(2) + ' km'], ['Items crafted', s.crafted], ['Things foraged', s.picks], ['Water drunk', s.drinks], ['Trees felled', s.trees || 0], ['Fish caught', s.fished || 0], ['Deaths', s.deaths || 0], ['Pieces built', S.builder ? S.builder.pieces.length : 0]];
    const done = ACH.filter((a) => this.got[a[0]]).length;
    this.jr.innerHTML = `<div class="card"><h2>Journal</h2><div class="grid">${rows.map((r) => `<div class="st"><b>${typeof r[1] === 'number' ? fmt(r[1]) : r[1]}</b><span>${r[0]}</span></div>`).join('')}</div><h2>Achievements ${done}/${ACH.length}</h2>${ACH.map((a) => `<div class="ac ${this.got[a[0]] ? 'on' : ''}"><i></i><div>${a[1]}<small>${a[2]}</small></div></div>`).join('')}<div class="foot">ESC TO CLOSE &middot; M MINIMAP &middot; P PHOTO MODE</div></div>`;
    this.jr.classList.add('open'); S.openModal('journal');
  }
  checkAch() {
    for (const [id, name, , test] of ACH) {
      if (this.got[id]) continue;
      let ok = false; try { ok = test(this.surv, this); } catch (e) {}
      if (ok) { this.got[id] = Date.now(); this.save(); this.showAch(name); }
    }
  }
  showAch(name) {
    this.at.innerHTML = 'ACHIEVEMENT UNLOCKED<br>' + name.toUpperCase(); this.at.classList.add('show'); sfx('craft');
    clearTimeout(this._at); this._at = setTimeout(() => this.at.classList.remove('show'), 3800);
  }

  // ---------- minimap ----------
  drawMap() {
    const W = this.world, cam = this.camera.position, g = this.mmg, N = 48, CELL = 4;
    const img = g.createImageData(N, N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = cam.x + (i - N / 2 + 0.5) * CELL, z = cam.z + (j - N / 2 + 0.5) * CELL, h = W.height(x, z);
      let r, gg, b;
      if (h < SEA - 0.3) { const d = clamp(-h / 14, 0, 1); r = 40 - 20 * d; gg = 110 - 40 * d; b = 170 - 40 * d; }
      else if (h < SEA + 1.4) { r = 214; gg = 200; b = 150; }
      else if (h < 45) { const k = clamp(h / 45, 0, 1); r = 78 + 34 * k; gg = 140 - 20 * k; b = 66 + 10 * k; }
      else if (h < 80) { r = 128; gg = 124; b = 116; }
      else { r = 235; gg = 240; b = 245; }
      const sh = (W.height(x + CELL, z) - h) * 6; r = clamp(r - sh, 0, 255); gg = clamp(gg - sh, 0, 255); b = clamp(b - sh, 0, 255);
      const k = (j * N + i) * 4; img.data[k] = r; img.data[k + 1] = gg; img.data[k + 2] = b; img.data[k + 3] = 255;
    }
    g.putImageData(img, 0, 0); this.mmCx = cam.x; this.mmCz = cam.z;
  }
  renderMap() {
    const c = this.mmc, S = this.surv, cam = this.camera.position, yaw = S.controls.yaw, SZ = 256, scale = SZ / (48 * 4);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, SZ, SZ);
    c.translate(SZ / 2, SZ / 2); c.rotate(yaw); c.imageSmoothingEnabled = false;
    const ox = (this.mmCx - cam.x) * scale, oz = (this.mmCz - cam.z) * scale; // map origin shifts as we move between redraws
    c.drawImage(this.mmGrid, -SZ / 2 + ox, -SZ / 2 + oz, SZ, SZ);
    const dot = (x, z, col, r, sq) => { const px = (x - cam.x) * scale, pz = (z - cam.z) * scale; if (Math.hypot(px, pz) > SZ / 2 - 4) return; c.fillStyle = col; c.beginPath(); if (sq) c.rect(px - r, pz - r, r * 2, r * 2); else c.arc(px, pz, r, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 1; c.stroke(); };
    if (S.builder) for (const p of S.builder.pieces) { if (p.type === 'foundation') dot(p.rec.x, p.rec.z, '#d9a85a', 4, true); else if (p.type === 'campfire') dot(p.rec.x, p.rec.z, '#ff8a2a', 3.5); else if (p.type === 'bed') dot(p.rec.x, p.rec.z, '#e0707a', 3.5, true); }
    for (const e of this.live.values()) { if (e.kind === 'ruin') dot(e.x, e.z, e.empty ? '#777' : '#e0505a', 4.5, true); else if (!this.looted[e.key]) dot(e.x, e.z, '#f0d060', 2.8, true); }
    if (this.bag) dot(this.bag.x, this.bag.z, '#ffffff', 5);
    if (S.fauna) for (const a of S.fauna.animals) if (a.st !== 'dead' && (a.s.hostile || a.s.neutral)) dot(a.x, a.z, a.s.hostile ? '#ff3b3b' : '#ff9a3b', 3);
    c.setTransform(1, 0, 0, 1, 0, 0); c.translate(SZ / 2, SZ / 2);
    c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -11); c.lineTo(8, 9); c.lineTo(0, 4); c.lineTo(-8, 9); c.closePath(); c.fill(); c.stroke();
    const R = SZ / 2 - 16; c.fillStyle = '#ff6a6a'; c.strokeStyle = '#000'; c.lineWidth = 3; c.font = '700 22px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.strokeText('N', Math.sin(yaw) * R, -Math.cos(yaw) * R); c.fillText('N', Math.sin(yaw) * R, -Math.cos(yaw) * R);
  }
  label() {
    const S = this.surv, tg = S.targetEl; if (!tg || S.craftOpen || S.uiOpen) return;
    const o = this.camera.position;
    if (this.bag && Math.hypot(this.bag.x - o.x, this.bag.z - o.z) < 3.2) { tg.textContent = 'YOUR BAG - RIGHT-CLICK TO RECOVER ITEMS'; return; }
    const e = this.aimLoot(4.2); if (e) tg.textContent = e.kind === 'ruin' ? 'RUINED CAMP SUPPLIES - RIGHT-CLICK' : 'SUPPLY CRATE - RIGHT-CLICK TO OPEN';
  }
  update(dt) {
    const S = this.surv; this.t += dt;
    this.scanT -= dt; if (this.scanT <= 0) { this.scanT = 0.8; this.scan(); }
    this.mmT -= dt; if (this.mmT <= 0 && this.mmOn) { this.mmT = 0.5; this.drawMap(); }
    if (this.mmOn) this.renderMap();
    for (const e of this.live.values()) {
      const cr = e.kind === 'ruin' ? e.crate : e.g; if (!cr || !cr.userData.lid) continue;
      const open = e.kind === 'ruin' ? e.empty : !!this.looted[e.key]; const lid = cr.userData.lid; lid.rotation.x += ((open ? -1.9 : 0) - lid.rotation.x) * Math.min(1, dt * 6);
    }
    if (this.bagMesh) this.bagMesh.rotation.y += dt * 0.4;
    this.ach = (this.ach || 0) - dt; if (this.ach <= 0) { this.ach = 1.5; if (!S.dead) this.checkAch(); }
    this.audio.update(dt);
    this.swim(dt);
  }
  swim(dt) {
    const S = this.surv, c = S.controls;
    if (!this.br) {
      this.br = document.createElement('div'); this.br.id = 'breath';
      this.br.style.cssText = 'position:fixed;left:50%;bottom:150px;transform:translateX(-50%);width:160px;height:8px;border-radius:4px;background:rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.35);display:none;z-index:4;pointer-events:none';
      this.br.innerHTML = '<div style="height:100%;width:100%;border-radius:3px;background:#7fd8ff"></div>'; document.body.appendChild(this.br); this.breath = 1;
    }
    if (S.dead || !c.swimming) { this.breath = Math.min(1, (this.breath || 1) + dt * 0.5); this.br.style.display = 'none'; this.swimT = 0; return; }
    S.stam = Math.max(0, S.stam - (Math.hypot(c.vel.x, c.vel.z) > 1.5 ? 4 : 0.8) * dt);
    this.swimT = (this.swimT || 0) + dt; if (S.stats) S.stats.swam = (S.stats.swam || 0) + dt;
    if (c.breathing) this.breath = Math.min(1, this.breath + dt * 0.6); else this.breath = Math.max(0, this.breath - dt / 22);
    this.br.style.display = this.breath < 0.999 ? 'block' : 'none';
    this.br.firstChild.style.width = (this.breath * 100) + '%';
    if (this.breath <= 0) { this.drownT = (this.drownT || 0) + dt; if (this.drownT > 1) { this.drownT = 0; S.damage(8, 'You drowned.'); } }
    else this.drownT = 0;
  }
}

// ---------- sound: wind, water, birds, crickets, footsteps, wolf howls (all synthesized) ----------
class Sound {
  constructor(ex) { this.ex = ex; this.ac = null; this.t = 0; this.stepD = 0; this.birdT = 5; this.howlT = 50; this.last = null; this.on = true; this.lastWolf = 0; }
  init() {
    if (this.ac) return true;
    try {
      const ac = this.ac = new (window.AudioContext || window.webkitAudioContext)();
      this.master = ac.createGain(); this.master.gain.value = 0.9; this.master.connect(ac.destination);
      this.an = ac.createAnalyser(); this.an.fftSize = 512; this.master.connect(this.an);
      const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0); let b = 0;
      for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = (b + 0.02 * w) / 1.02; d[i] = w * 0.5 + b * 3.5; }
      this.noise = buf;
      const loop = (freq, q, type) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.master); s.start(); return { f, g }; };
      this.wind = loop(500, 0.7, 'bandpass'); this.water = loop(900, 0.4, 'lowpass'); this.rain = loop(3000, 0.5, 'highpass');
      this.cr = ac.createOscillator(); this.cr.type = 'square'; this.cr.frequency.value = 4300; const lfo = ac.createOscillator(); lfo.frequency.value = 7; const lg = ac.createGain(); lg.gain.value = 1; const cg = ac.createGain(); cg.gain.value = 0; this.crg = cg;
      const am = ac.createGain(); am.gain.value = 0; lfo.connect(am.gain); const lfoScale = ac.createGain(); lfoScale.gain.value = 0.5; this.cr.connect(am); am.connect(cg); cg.connect(this.master); this.cr.start(); lfo.start();
      return true;
    } catch (e) { this.ac = null; this.on = false; return false; }
  }
  burst(kind, vol = 1) {
    const ac = this.ac; if (!ac) return; const t = ac.currentTime;
    const s = ac.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = 0.9 + Math.random() * 0.3;
    const f = ac.createBiquadFilter(), g = ac.createGain();
    const cfg = { grass: ['lowpass', 700, 0.09, 0.16], sand: ['bandpass', 1300, 0.11, 0.13], stone: ['highpass', 1800, 0.06, 0.2], snow: ['bandpass', 2400, 0.14, 0.2], wood: ['lowpass', 380, 0.07, 0.4], water: ['bandpass', 900, 0.22, 0.3] }[kind] || ['lowpass', 700, 0.09, 0.15];
    f.type = cfg[0]; f.frequency.value = cfg[1]; g.gain.setValueAtTime(cfg[3] * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + cfg[2]);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random() * 1.5, cfg[2] + 0.05);
    if (kind === 'wood') { const o = ac.createOscillator(), og = ac.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.08); og.gain.setValueAtTime(0.18 * vol, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.09); o.connect(og); og.connect(this.master); o.start(t); o.stop(t + 0.1); }
  }
  chirp(vol = 1) {
    const ac = this.ac; if (!ac) return; let t = ac.currentTime; const base = 2200 + Math.random() * 1800, n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(base, t); o.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.5), t + 0.07); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05 * vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.1); t += 0.11; }
  }
  howl(vol = 1) {
    const ac = this.ac; if (!ac) return; const t = ac.currentTime, dur = 2.8;
    const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter(), vib = ac.createOscillator(), vg = ac.createGain();
    o.type = 'triangle'; o2.type = 'sine'; lp.type = 'lowpass'; lp.frequency.value = 1400;
    for (const [os, m] of [[o, 1], [o2, 2]]) { os.frequency.setValueAtTime(280 * m, t); os.frequency.linearRampToValueAtTime(520 * m, t + 0.9); os.frequency.linearRampToValueAtTime(470 * m, t + 1.8); os.frequency.linearRampToValueAtTime(300 * m, t + dur); }
    vib.frequency.value = 5.5; vg.gain.value = 9; vib.connect(vg); vg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09 * vol, t + 0.5); g.gain.setValueAtTime(0.09 * vol, t + 1.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(this.master); o.start(t); o2.start(t); vib.start(t); o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1); vib.stop(t + dur + 0.1);
  }
  update(dt) {
    const S = this.ex.surv, c = this.ex.camera.position, W = this.ex.world;
    if (!document.body.classList.contains('started') && !S.controls.enabled && !this.ac) return;
    if (!this.ac) { if (!this.init()) return; }
    const ac = this.ac; if (ac.state === 'suspended') ac.resume();
    this.t += dt; const night = S.sky.elev < 0.08, w = S.weather || { k: 0, type: 'clear' };
    const ctrl = S.controls, h = W.height(c.x, c.z), feet = c.y - 1.7;
    // ambient beds
    const alt = clamp((c.y - 10) / 80, 0, 1), spd = Math.hypot(ctrl.vel ? ctrl.vel.x : 0, ctrl.vel ? ctrl.vel.z : 0);
    let wet = 0; for (const [a, b] of [[8, 0], [-8, 0], [0, 8], [0, -8], [16, 0], [-16, 0], [0, 16], [0, -16], [0, 0]]) if (W.height(c.x + a, c.z + b) < SEA - 0.2) wet += 1;
    const setG = (n, v) => n.g.gain.setTargetAtTime(S.dead ? 0 : v, ac.currentTime, 0.4);
    setG(this.wind, 0.05 + alt * 0.16 + (w.type === 'storm' ? w.k * 0.12 : 0) + Math.min(spd, 9) * 0.004); this.wind.f.frequency.setTargetAtTime(380 + alt * 500 + Math.sin(this.t * 0.3) * 120, ac.currentTime, 0.5);
    setG(this.water, wet > 0 ? Math.min(0.14, wet * 0.02) : 0);
    setG(this.rain, w.type !== 'clear' ? w.k * 0.1 : 0);
    this.crg.gain.setTargetAtTime(night && !S.dead && w.k < 0.3 && wet < 3 ? 0.012 : 0, ac.currentTime, 0.8);
    // birds in daylight
    this.birdT -= dt; if (this.birdT <= 0) { this.birdT = 4 + Math.random() * 9; if (S.sky.elev > 0.2 && w.k < 0.4 && !S.dead) this.chirp(0.5 + Math.random() * 0.6); }
    // wolf howls at night
    this.howlT -= dt; if (this.howlT <= 0) { this.howlT = 45 + Math.random() * 60; if (night && !S.dead && S.difficulty && !S.difficulty.pred === 0) { this.howl(0.6 + Math.random() * 0.5); this.ex.surv.toast('A WOLF HOWLS IN THE DISTANCE'); } }
    // footsteps
    if (this.last) {
      const dx = c.x - this.last.x, dz = c.z - this.last.z, d = Math.hypot(dx, dz);
      if (d < 3 && ctrl.grounded && !ctrl.fly && !S.dead) { this.stepD += d; const sprint = (ctrl.keys.has('ShiftLeft') || ctrl.keys.has('ShiftRight')); if (this.stepD > (sprint ? 1.7 : 1.25)) { this.stepD = 0; this.burst(this.surface(c, feet, h), sprint ? 1.25 : 0.9); } }
      else if (!ctrl.grounded) this.stepD = 1;
    }
    this.last = { x: c.x, z: c.z };
  }
  surface(c, feet, h) {
    const B = this.ex.surv.builder;
    if (B && B.groundFn(c.x, c.z, feet + 0.8) > h + 0.25) return 'wood';
    if (h < SEA - 0.05) return 'water';
    if (h < SEA + 1.2) return 'sand';
    if (h > 52 + 0) return 'snow';
    if (h > 34) return 'stone';
    return 'grass';
  }
}
