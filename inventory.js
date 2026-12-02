// EVERGLADE - inventory: 9-slot hotbar + 27-slot backpack, and things to find in the wild
import * as THREE from './three.module.min.js';
import { SEA } from './world.js';

import { ITEMS, iconURL } from './items.js';
export { ITEMS };
const SIZE = 36, HOT = 9, CELL = 13, RANGE = 52;

function hash(x, z, s) {
  let h = (x * 374761393 + z * 668265263 + s * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177 | 0;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

function pickupMesh(id) {
  const c = new THREE.Color(ITEMS[id].color);
  const mat = new THREE.MeshLambertMaterial({ color: c, emissive: c.clone().multiplyScalar(0.35) });
  let g;
  if (id === 'stick') g = new THREE.CylinderGeometry(0.04, 0.04, 0.7, 6);
  else if (id === 'stone') g = new THREE.DodecahedronGeometry(0.22, 0);
  else if (id === 'berries') g = new THREE.IcosahedronGeometry(0.2, 1);
  else if (id === 'shell') g = new THREE.ConeGeometry(0.22, 0.2, 7);
  else if (id === 'feather') g = new THREE.BoxGeometry(0.08, 0.01, 0.6);
  else if (id === 'flower') g = new THREE.SphereGeometry(0.17, 8, 6);
  else g = new THREE.OctahedronGeometry(0.26, 0);
  const m = new THREE.Mesh(g, mat);
  if (id === 'crystal') m.scale.y = 1.7;
  return m;
}

export class Inventory {
  constructor({ scene, world, camera, onToast, onPick }) {
    this.scene = scene; this.world = world; this.camera = camera;
    this.toast = onToast || (() => {}); this.onPick = onPick || (() => {});
    this.slots = new Array(SIZE).fill(null);
    this.sel = 0;
    this.open = false;
    this.cursor = null;       // stack held by the mouse while the panel is open
    this.taken = new Set();
    this.live = new Map();    // cell key -> mesh
    this.group = new THREE.Group();
    scene.add(this.group);
    this.t = 0;
    try {
      const s = JSON.parse(localStorage.getItem('ev-inv') || 'null');
      if (s && Array.isArray(s.slots)) { this.slots = s.slots.slice(0, SIZE).map((x) => (x && ITEMS[x.id] ? { id: x.id, n: x.n | 0 } : null)); while (this.slots.length < SIZE) this.slots.push(null); }
      const tk = JSON.parse(localStorage.getItem('ev-taken') || '[]');
      if (Array.isArray(tk)) tk.forEach((k) => this.taken.add(k));
    } catch (e) { /* ignore */ }
    this.buildUI();
    this.render();
  }

  // ---- storage ----
  save() {
    try {
      localStorage.setItem('ev-inv', JSON.stringify({ slots: this.slots }));
      const arr = [...this.taken]; if (arr.length > 4000) arr.splice(0, arr.length - 4000);
      localStorage.setItem('ev-taken', JSON.stringify(arr));
    } catch (e) { /* ignore */ }
  }
  add(id, n = 1) {
    const max = ITEMS[id].max;
    for (let i = 0; i < SIZE && n > 0; i++) {
      const s = this.slots[i];
      if (s && s.id === id && s.n < max) { const d = Math.min(n, max - s.n); s.n += d; n -= d; }
    }
    for (let i = 0; i < SIZE && n > 0; i++) {
      if (!this.slots[i]) { const d = Math.min(n, max); this.slots[i] = { id, n: d }; n -= d; }
    }
    this.save(); this.render();
    return n === 0;
  }
  count(id) { return this.slots.reduce((a, s) => a + (s && s.id === id ? s.n : 0), 0); }
  remove(id, n = 1) {
    if (this.count(id) < n) return false;
    for (let i = SIZE - 1; i >= 0 && n > 0; i--) {
      const s = this.slots[i];
      if (s && s.id === id) { const d = Math.min(n, s.n); s.n -= d; n -= d; if (s.n <= 0) this.slots[i] = null; }
    }
    this.save(); this.render();
    return true;
  }
  has(needs) { return Object.entries(needs).every(([id, n]) => this.count(id) >= n); }
  canFit(id, n) {
    const max = ITEMS[id].max; let room = 0;
    for (const s of this.slots) { if (!s) room += max; else if (s.id === id) room += max - s.n; }
    return room >= n;
  }
  held() { const s = this.slots[this.sel]; return s ? s.id : null; }
  select(i) { this.sel = (i + HOT) % HOT; this.render(); }
  dropSelected() {
    const s = this.slots[this.sel]; if (!s) return;
    s.n -= 1; if (s.n <= 0) this.slots[this.sel] = null;
    this.save(); this.render();
  }

  // ---- UI ----
  buildUI() {
    const css = document.createElement('style');
    css.textContent = `
#hotbar{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);display:flex;gap:4px;z-index:6}
.slot{position:relative;width:48px;height:48px;border:2px solid rgba(255,255,255,0.28);border-radius:8px;background:rgba(10,14,18,0.5);display:flex;align-items:center;justify-content:center;cursor:pointer}
.slot.sel{border-color:rgba(255,255,255,0.95);background:rgba(255,255,255,0.18)}
.slot .ic{width:38px;height:38px;background-size:contain;background-repeat:no-repeat;background-position:center;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))}
.slot .n{position:absolute;right:4px;bottom:2px;font:700 11px/1 inherit;color:#fff;text-shadow:0 1px 2px #000}
.slot .k{position:absolute;left:4px;top:2px;font:600 9px/1 inherit;color:rgba(255,255,255,0.5)}
#helditem{position:fixed;left:50%;bottom:70px;transform:translateX(-50%);font:600 11px/1 inherit;letter-spacing:.18em;text-transform:uppercase;color:var(--ink);text-shadow:0 1px 3px #000;z-index:6;opacity:0;transition:opacity .4s}
#invpanel{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:rgba(5,8,12,0.55);z-index:25;backdrop-filter:blur(4px)}
#invpanel.open{display:flex}
#invpanel .card{background:rgba(14,19,25,0.92);border:1px solid rgba(255,255,255,0.18);border-radius:14px;padding:22px 24px;max-width:94vw}
#invpanel h2{font-weight:300;letter-spacing:.3em;font-size:16px;text-transform:uppercase;margin-bottom:14px}
#invpanel .grid{display:grid;grid-template-columns:repeat(9,48px);gap:4px}
#invpanel .lbl{font-size:10px;letter-spacing:.2em;color:var(--ink-dim);margin:14px 0 6px}
#invpanel .foot{margin-top:14px;font-size:10px;letter-spacing:.16em;color:rgba(255,255,255,.4)}
#invcursor{position:fixed;pointer-events:none;z-index:40;display:none}
#invbtn{position:fixed;left:12px;top:12px;z-index:30;padding:8px 12px;border-radius:8px;border:1px solid rgba(255,255,255,.25);background:rgba(10,14,18,.55);color:rgba(255,255,255,.85);font:600 11px/1 inherit;letter-spacing:.14em}
body.touch #invbtn{top:56px}
@media (max-width:520px){.slot,#invpanel .grid{--s:38px}.slot{width:38px;height:38px}#invpanel .grid{grid-template-columns:repeat(9,38px)}.slot .ic{width:30px;height:30px}}
`;
    document.head.appendChild(css);
    this.hot = document.createElement('div'); this.hot.id = 'hotbar'; document.body.appendChild(this.hot);
    this.label = document.createElement('div'); this.label.id = 'helditem'; document.body.appendChild(this.label);
    this.panel = document.createElement('div'); this.panel.id = 'invpanel';
    this.panel.innerHTML = '<div class="card"><h2>Inventory</h2><div class="lbl">BACKPACK</div><div class="grid" id="invmain"></div><div class="lbl">HOTBAR</div><div class="grid" id="invhot"></div><div class="foot">CLICK TO MOVE ITEMS &middot; I OR ESC TO CLOSE &middot; WALK OVER ITEMS TO COLLECT</div></div>';
    document.body.appendChild(this.panel);
    this.curEl = document.createElement('div'); this.curEl.id = 'invcursor'; document.body.appendChild(this.curEl);
    this.btn = document.createElement('button'); this.btn.id = 'invbtn'; this.btn.textContent = 'ITEMS'; document.body.appendChild(this.btn);
    this.panel.addEventListener('mousemove', (e) => { this.curEl.style.left = e.clientX + 6 + 'px'; this.curEl.style.top = e.clientY + 6 + 'px'; });
    this.panel.addEventListener('click', (e) => { if (e.target === this.panel) this.close(); });
    this.hot.addEventListener('wheel', (e) => { this.select(this.sel + (e.deltaY > 0 ? 1 : -1)); });
  }

  slotEl(i, showKey) {
    const s = this.slots[i];
    const d = document.createElement('div');
    d.className = 'slot' + (i === this.sel ? ' sel' : '');
    if (showKey) { const k = document.createElement('div'); k.className = 'k'; k.textContent = i + 1; d.appendChild(k); }
    if (s) {
      const ic = document.createElement('div'); ic.className = 'ic'; ic.style.backgroundImage = `url(${iconURL(s.id)})`; d.appendChild(ic);
      if (s.n > 1) { const n = document.createElement('div'); n.className = 'n'; n.textContent = s.n; d.appendChild(n); }
      d.title = ITEMS[s.id].name;
    }
    return d;
  }

  render() {
    this.hot.innerHTML = '';
    for (let i = 0; i < HOT; i++) {
      const d = this.slotEl(i, false);
      d.addEventListener('click', (e) => { if (!this.open) { this.select(i); e.stopPropagation(); } });
      d.addEventListener('touchstart', (e) => { if (!this.open) { this.select(i); e.stopPropagation(); } }, { passive: true });
      this.hot.appendChild(d);
    }
    const h = this.held();
    this.label.textContent = h ? ITEMS[h].name : '';
    this.label.style.opacity = h ? '1' : '0';
    clearTimeout(this._lt); this._lt = setTimeout(() => { this.label.style.opacity = '0'; }, 1800);
    if (this.open) {
      const main = this.panel.querySelector('#invmain'), hot = this.panel.querySelector('#invhot');
      main.innerHTML = ''; hot.innerHTML = '';
      for (let i = HOT; i < SIZE; i++) { const d = this.slotEl(i, false); d.onclick = () => this.clickSlot(i); main.appendChild(d); }
      for (let i = 0; i < HOT; i++) { const d = this.slotEl(i, true); d.onclick = () => this.clickSlot(i); hot.appendChild(d); }
    }
    if (this.onChange) this.onChange();
    const c = this.cursor;
    this.curEl.style.display = c ? 'block' : 'none';
    if (c) this.curEl.innerHTML = `<div class="slot" style="pointer-events:none"><div class="ic" style="background-image:url(${iconURL(c.id)})"></div>${c.n > 1 ? `<div class="n">${c.n}</div>` : ''}</div>`;
  }

  clickSlot(i) {
    const s = this.slots[i], c = this.cursor;
    if (!c) { if (s) { this.cursor = s; this.slots[i] = null; } }
    else if (!s) { this.slots[i] = c; this.cursor = null; }
    else if (s.id === c.id) {
      const d = Math.min(c.n, ITEMS[s.id].max - s.n); s.n += d; c.n -= d; if (c.n <= 0) this.cursor = null;
    } else { this.slots[i] = c; this.cursor = s; }
    this.save(); this.render();
  }

  toggle() { this.open ? this.close() : this.openPanel(); }
  openPanel() { this.open = true; this.panel.classList.add('open'); this.render(); }
  close() {
    if (this.cursor) { const c = this.cursor; this.cursor = null; this.add(c.id, c.n); }
    this.open = false; this.panel.classList.remove('open'); this.render();
  }

  // ---- things to find in the wild ----
  spawnFor(cx, cz) {
    const r = hash(cx, cz, 11);
    if (r > 0.62) return null;
    const x = (cx + 0.15 + hash(cx, cz, 12) * 0.7) * CELL, z = (cz + 0.15 + hash(cx, cz, 13) * 0.7) * CELL;
    const h = this.world.height(x, z);
    if (h < SEA + 0.15) return null;
    const q = hash(cx, cz, 14);
    let id;
    if (h < SEA + 2.5) id = q < 0.6 ? 'shell' : q < 0.85 ? 'stick' : 'feather';
    else if (h > 90) id = q < 0.5 ? 'stone' : q < 0.8 ? 'crystal' : 'feather';
    else id = q < 0.26 ? 'stick' : q < 0.42 ? 'berries' : q < 0.55 ? 'flower' : q < 0.84 ? 'stone' : 'feather';
    return { x, z, h, id };
  }

  update(dt, pos, canPick) {
    this.t += dt;
    const bx = Math.floor(pos.x / CELL), bz = Math.floor(pos.z / CELL), n = Math.ceil(RANGE / CELL);
    const want = new Set();
    for (let cx = bx - n; cx <= bx + n; cx++) for (let cz = bz - n; cz <= bz + n; cz++) {
      const k = cx + ',' + cz;
      if (this.taken.has(k)) continue;
      want.add(k);
      if (this.live.has(k)) continue;
      const sp = this.spawnFor(cx, cz);
      if (!sp) { this.live.set(k, null); continue; }
      const m = pickupMesh(sp.id); m.userData = { sp, k };
      m.position.set(sp.x, sp.h + 0.35, sp.z);
      this.group.add(m); this.live.set(k, m);
    }
    for (const [k, m] of this.live) {
      if (!want.has(k)) { if (m) { this.group.remove(m); m.geometry.dispose(); m.material.dispose(); } this.live.delete(k); continue; }
      if (!m) continue;
      const { sp } = m.userData;
      m.rotation.y = this.t * 1.4 + sp.x;
      m.position.y = sp.h + 0.4 + Math.sin(this.t * 2 + sp.z) * 0.08;
      if (canPick) {
        const dx = pos.x - sp.x, dz = pos.z - sp.z, dy = pos.y - 1.7 - sp.h;
        if (dx * dx + dz * dz < 2.6 * 2.6 && Math.abs(dy) < 3) {
          if (this.add(sp.id, 1)) {
            this.taken.add(m.userData.k); this.save();
            this.group.remove(m); m.geometry.dispose(); m.material.dispose(); this.live.delete(k);
            this.toast('+1 ' + ITEMS[sp.id].name);
            this.onPick(sp.id);
          } else if (this.t - (this._fullT || -9) > 3) { this._fullT = this.t; this.toast('Inventory full'); }
        }
      }
    }
  }
}
