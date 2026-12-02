// EVERGLADE - survival core: vitals, crafting, gathering, tools, and hooks for building / fauna
import * as THREE from './three.module.min.js';
import { ITEMS, RECIPES, iconURL } from './items.js';
import { pineGeos } from './vegetation.js';
import { SEA } from './world.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// tiny synth sound effects (WebAudio, no assets)
let actx = null;
export function sfx(kind) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const t = actx.currentTime;
    const o = actx.createOscillator(), g = actx.createGain();
    const cfg = {
      chop: ['square', 130, 55, 0.16, 0.18], hit: ['sawtooth', 220, 70, 0.12, 0.16], pick: ['sine', 520, 880, 0.1, 0.1],
      craft: ['triangle', 330, 660, 0.18, 0.14], place: ['square', 90, 60, 0.16, 0.2], bow: ['triangle', 600, 140, 0.14, 0.12],
      hurt: ['sawtooth', 160, 60, 0.24, 0.2], eat: ['sine', 300, 240, 0.12, 0.1], fell: ['sawtooth', 70, 30, 0.7, 0.25],
    }[kind] || ['sine', 400, 400, 0.1, 0.1];
    o.type = cfg[0]; o.frequency.setValueAtTime(cfg[1], t); o.frequency.exponentialRampToValueAtTime(Math.max(20, cfg[2]), t + cfg[3]);
    g.gain.setValueAtTime(cfg[4] * 0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + cfg[3]);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + cfg[3] + 0.02);
  } catch (e) { /* audio unavailable */ }
}

const CSS = `
#vitals{position:fixed;left:14px;bottom:40px;z-index:6;display:flex;flex-direction:column;gap:5px;pointer-events:none}
#vitals .bar{position:relative;width:170px;height:14px;border-radius:7px;background:rgba(10,14,18,.6);border:1px solid rgba(255,255,255,.2);overflow:hidden}
#vitals .bar i{position:absolute;left:0;top:0;bottom:0;border-radius:6px;transition:width .25s}
#vitals .bar span{position:absolute;left:8px;top:0;font-family:inherit;font-weight:700;font-size:8px;line-height:12px;letter-spacing:.2em;color:rgba(255,255,255,.85);text-shadow:0 1px 2px #000}
#vitals .hp i{background:linear-gradient(90deg,#b8323e,#e8566a)}
#vitals .fd i{background:linear-gradient(90deg,#b97a2c,#e8a948)}
#vitals .st i{background:linear-gradient(90deg,#2e8f6a,#59d1a0)}
#hurt{position:fixed;inset:0;pointer-events:none;z-index:7;background:radial-gradient(ellipse at center,transparent 40%,rgba(200,20,30,.55) 100%);opacity:0;transition:opacity .35s}
#dead{position:fixed;inset:0;z-index:50;display:none;flex-direction:column;align-items:center;justify-content:center;background:rgba(40,4,8,.72);backdrop-filter:blur(3px)}
#dead.open{display:flex}#dead h1{font-weight:200;letter-spacing:.4em;font-size:44px;color:#f2d4d4}#dead p{margin:12px 0 26px;letter-spacing:.2em;font-size:12px;color:rgba(255,255,255,.6)}
#dead button,#craftbtn,#usebtn,#rotbtn,#actbtn{background:rgba(255,255,255,.1);color:#fff;border:1px solid rgba(255,255,255,.3);border-radius:8px;padding:10px 22px;font:600 12px/1 inherit;letter-spacing:.2em}
#craftbtn{position:fixed;left:12px;top:100px;z-index:30;padding:8px 12px;font-size:11px;letter-spacing:.14em;background:rgba(10,14,18,.55)}
body:not(.touch) #craftbtn{top:56px}
#usebtn,#rotbtn,#actbtn{position:fixed;z-index:10;display:none;padding:14px 10px;width:64px;height:64px;border-radius:50%;font-size:10px;letter-spacing:.08em;background:rgba(255,255,255,.1)}
body.touch #usebtn{display:block;right:30px;bottom:122px}body.touch #rotbtn{display:block;right:104px;bottom:44px}body.touch #actbtn{display:block;right:112px;bottom:118px}
#craftpanel{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:rgba(5,8,12,.55);z-index:26;backdrop-filter:blur(4px)}
#craftpanel.open{display:flex}
#craftpanel .card{background:rgba(14,19,25,.94);border:1px solid rgba(255,255,255,.18);border-radius:14px;padding:20px 22px;width:min(560px,94vw);max-height:86vh;display:flex;flex-direction:column}
#craftpanel h2{font-weight:300;letter-spacing:.3em;font-size:16px;text-transform:uppercase;margin-bottom:12px}
#craftpanel .tabs{display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap}
#craftpanel .tabs button{background:rgba(255,255,255,.07);color:rgba(255,255,255,.75);border:1px solid rgba(255,255,255,.14);border-radius:7px;padding:6px 12px;font:600 10px/1 inherit;letter-spacing:.14em;text-transform:uppercase}
#craftpanel .tabs button.on{background:rgba(255,255,255,.88);color:#111}
#craftpanel .list{overflow:auto;display:flex;flex-direction:column;gap:6px}
#craftpanel .rec{display:flex;align-items:center;gap:12px;padding:8px 10px;border-radius:9px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08)}
#craftpanel .rec .ic{width:40px;height:40px;background-size:contain;background-repeat:no-repeat;background-position:center;flex:none}
#craftpanel .rec .nm{font-size:12px;letter-spacing:.1em;color:#fff}
#craftpanel .rec .nd{font-size:10px;letter-spacing:.08em;color:rgba(255,255,255,.5);margin-top:3px}
#craftpanel .rec .nd b{font-weight:600;color:rgba(255,255,255,.85)}#craftpanel .rec .nd b.no{color:#ff7a82}
#craftpanel .rec .go{margin-left:auto;background:rgba(255,255,255,.12);color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:7px;padding:8px 14px;font:700 10px/1 inherit;letter-spacing:.14em}
#craftpanel .rec .go:disabled{opacity:.3}
#craftpanel .foot{margin-top:12px;font-size:10px;letter-spacing:.16em;color:rgba(255,255,255,.4)}
#target{position:fixed;left:50%;top:calc(50% + 22px);transform:translateX(-50%);z-index:6;pointer-events:none;font:600 10px/1 inherit;letter-spacing:.2em;color:rgba(255,255,255,.8);text-shadow:0 1px 3px #000;text-transform:uppercase;white-space:nowrap}
`;

export class Survival {
  constructor(ctx) {
    this.ctx = ctx; // { scene, camera, world, controls, inv, hands, getTrees, sky, toast }
    this.scene = ctx.scene; this.camera = ctx.camera; this.world = ctx.world;
    this.controls = ctx.controls; this.inv = ctx.inv; this.hands = ctx.hands; this.sky = ctx.sky;
    this.toast = ctx.toast;
    this.hp = 100; this.food = 90; this.stam = 100;
    this.dead = false; this.hurtT = 0; this.cool = 0; this.t = 0;
    this.treeHits = new Map();
    this.falling = [];
    this.craftOpen = false; this.tab = 'Basics';
    this.mods = [];        // add-on systems (build, fauna): { update(dt), primary(item), secondary(item), onKey(code) }
    try { const v = JSON.parse(localStorage.getItem('ev-vitals') || 'null'); if (v) { this.hp = clamp(+v.hp || 100, 1, 100); this.food = clamp(+v.food || 90, 0, 100); } } catch (e) {}
    try { this.bed = JSON.parse(localStorage.getItem('ev-bed') || 'null'); } catch (e) {}
    this.ui();
    this.dir = new THREE.Vector3();
  }

  // ---------- UI ----------
  ui() {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const v = document.createElement('div'); v.id = 'vitals';
    v.innerHTML = '<div class="bar hp"><i></i><span>HEALTH</span></div><div class="bar fd"><i></i><span>FOOD</span></div><div class="bar st"><i></i><span>STAMINA</span></div>';
    document.body.appendChild(v); this.vEl = v;
    this.hurtEl = document.createElement('div'); this.hurtEl.id = 'hurt'; document.body.appendChild(this.hurtEl);
    this.targetEl = document.createElement('div'); this.targetEl.id = 'target'; document.body.appendChild(this.targetEl);
    this.deadEl = document.createElement('div'); this.deadEl.id = 'dead';
    this.deadEl.innerHTML = '<h1>YOU DIED</h1><p id="deadwhy"></p><button id="respawnbtn">RESPAWN</button>';
    document.body.appendChild(this.deadEl);
    this.deadEl.querySelector('button').onclick = () => this.respawn();
    this.craftBtn = document.createElement('button'); this.craftBtn.id = 'craftbtn'; this.craftBtn.textContent = 'CRAFT'; document.body.appendChild(this.craftBtn);
    this.useBtn = document.createElement('button'); this.useBtn.id = 'usebtn'; this.useBtn.textContent = 'USE'; document.body.appendChild(this.useBtn);
    this.rotBtn = document.createElement('button'); this.rotBtn.id = 'rotbtn'; this.rotBtn.textContent = 'ROTATE'; document.body.appendChild(this.rotBtn);
    this.actBtn = document.createElement('button'); this.actBtn.id = 'actbtn'; this.actBtn.textContent = 'ACT'; document.body.appendChild(this.actBtn);
    this.useBtn.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); this.secondary(); }, { passive: false });
    this.actBtn.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); this.primary(); }, { passive: false });
    this.rotBtn.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); this.onKey('KeyR'); }, { passive: false });
    this.panel = document.createElement('div'); this.panel.id = 'craftpanel';
    this.panel.innerHTML = '<div class="card"><h2>Crafting</h2><div class="tabs"></div><div class="list"></div><div class="foot">C OR ESC TO CLOSE &middot; STICKS, STONES AND FEATHERS LIE IN THE WILD &middot; LOGS COME FROM TREES (AXE)</div></div>';
    document.body.appendChild(this.panel);
    this.panel.addEventListener('click', (e) => { if (e.target === this.panel) this.ctx.toggleCraft(); });
    this.craftBtn.onclick = (e) => { e.stopPropagation(); this.ctx.toggleCraft(); };
    this.inv.onChange = () => { if (this.craftOpen) this.renderCraft(); };
  }

  renderCraft() {
    const tabs = [...new Set(RECIPES.map((r) => r.tab))];
    const tabEl = this.panel.querySelector('.tabs');
    tabEl.innerHTML = '';
    for (const tb of tabs) {
      const b = document.createElement('button'); b.textContent = tb; if (tb === this.tab) b.className = 'on';
      b.onclick = () => { this.tab = tb; this.renderCraft(); };
      tabEl.appendChild(b);
    }
    const list = this.panel.querySelector('.list'); list.innerHTML = '';
    for (const r of RECIPES.filter((x) => x.tab === this.tab)) {
      const row = document.createElement('div'); row.className = 'rec';
      const can = this.inv.has(r.needs);
      const needs = Object.entries(r.needs).map(([id, n]) => `<b class="${this.inv.count(id) >= n ? '' : 'no'}">${this.inv.count(id)}/${n} ${ITEMS[id].name}</b>`).join(' &middot; ');
      row.innerHTML = `<div class="ic" style="background-image:url(${iconURL(r.out)})"></div><div><div class="nm">${ITEMS[r.out].name}${r.qty > 1 ? ' x' + r.qty : ''}</div><div class="nd">${needs}</div></div>`;
      const go = document.createElement('button'); go.className = 'go'; go.textContent = 'CRAFT'; go.disabled = !can;
      go.onclick = () => this.craft(r);
      row.appendChild(go); list.appendChild(row);
    }
  }
  craft(r) {
    if (!this.inv.has(r.needs)) return;
    if (!this.inv.canFit(r.out, r.qty)) { this.toast('INVENTORY FULL'); return; }
    for (const [id, n] of Object.entries(r.needs)) this.inv.remove(id, n);
    this.inv.add(r.out, r.qty);
    sfx('craft'); this.toast('CRAFTED ' + ITEMS[r.out].name.toUpperCase());
    this.renderCraft();
  }
  openCraft() { this.craftOpen = true; this.panel.classList.add('open'); this.renderCraft(); }
  closeCraft() { this.closedAt = performance.now(); this.craftOpen = false; this.panel.classList.remove('open'); }

  get uiOpen() { return this.craftOpen || this.dead || !!this.modal; }
  openModal(kind) { this.modal = kind; this.ctx.setModal(true); }
  closeModal() {
    if (this.modal === 'chest') this.builder && this.builder.closeChest();
    this.closedAt = performance.now(); this.modal = null; this.ctx.setModal(false);
  }
  setBed(b) { this.bed = b; try { localStorage.setItem('ev-bed', JSON.stringify(b)); } catch (e) {} }

  // ---------- vitals ----------
  damage(n, why) {
    if (this.dead) return;
    this.hp -= n; this.hurtT = 1; sfx('hurt');
    this.why = why || 'You did not survive the wild.';
    if (this.hp <= 0) this.die();
  }
  heal(n) { this.hp = clamp(this.hp + n, 0, 100); }
  die() {
    this.hp = 0; this.dead = true;
    this.controls.enabled = false; this.controls.keys.clear();
    try { document.exitPointerLock?.(); } catch (e) {}
    this.deadEl.querySelector('#deadwhy').textContent = (this.why || '').toUpperCase();
    this.deadEl.classList.add('open');
  }
  respawn() {
    this.dead = false; this.hp = 60; this.food = Math.max(this.food, 50); this.stam = 100;
    this.deadEl.classList.remove('open');
    const sp = this.bed ? { x: this.bed.x, z: this.bed.z, dy: this.bed.y - this.world.height(this.bed.x, this.bed.z) + 0.3 } : this.ctx.getRespawn();
    this.camera.position.set(sp.x, this.world.height(sp.x, sp.z) + 1.7 + (sp.dy || 0), sp.z);
    this.controls.vel.set(0, 0, 0);
    this.controls.enabled = true; this.controls.requestLock();
    this.ctx.refreshTerrain();
  }

  // ---------- aim helpers ----------
  aimDir() { return this.camera.getWorldDirection(this.dir); }
  held() { const id = this.inv.held(); return id ? { id, def: ITEMS[id] } : null; }

  findTree(reach) {
    const trees = this.ctx.getTrees();
    const o = this.camera.position, d = this.aimDir();
    let best = null, bt = 1e9;
    const cand = trees.nearestTreesAround ? null : null;
    for (let t = 0.6; t <= reach; t += 0.3) {
      const px = o.x + d.x * t, py = o.y + d.y * t, pz = o.z + d.z * t;
      const tr = trees.nearestTree(px, pz, 1.3);
      if (!tr) continue;
      const rad = 0.28 * tr.s + 0.3;
      const dx = tr.x - px, dz = tr.z - pz;
      if (dx * dx + dz * dz < rad * rad && py > tr.y - 0.3 && py < tr.y + 6.5 * tr.s) {
        if (t < bt) { bt = t; best = tr; }
        break;
      }
    }
    return best;
  }

  fellTree(tr) {
    const trees = this.ctx.getTrees();
    trees.cut(tr);
    sfx('fell');
    const { trunk, canopies } = pineGeos();
    const g = new THREE.Group();
    const tm = new THREE.Mesh(trunk, new THREE.MeshStandardMaterial({ color: 0x4f3b2a, roughness: 1 }));
    g.add(tm);
    const col = new THREE.Color().setRGB(0.17, 0.33, 0.15, THREE.SRGBColorSpace).lerp(new THREE.Color(0.35, 0.47, 0.22), tr.shade).multiplyScalar(tr.tint);
    for (const c of canopies) g.add(new THREE.Mesh(c, new THREE.MeshStandardMaterial({ color: col, roughness: 0.95, emissive: 0x1c3013, emissiveIntensity: 0.85 })));
    g.position.set(tr.x, tr.y, tr.z);
    g.scale.set(tr.s, tr.s * (0.9 + tr.shade * 0.25), tr.s);
    g.traverse((m) => { if (m.isMesh) { m.castShadow = true; } });
    const o = this.camera.position;
    const ax = new THREE.Vector3((tr.z - o.z), 0, -(tr.x - o.x)).normalize(); // axis perpendicular to push direction
    this.scene.add(g);
    this.falling.push({ g, ax, t: 0, tr });
  }

  addLoot(id, n) {
    if (!n) return;
    if (this.inv.canFit(id, n)) this.inv.add(id, n);
    else { const k = Math.max(0, Math.floor(n / 2)); if (k) this.inv.add(id, k); this.toast('INVENTORY FULL'); }
  }

  // ---------- actions ----------
  primary() {
    if (this.dead || this.craftOpen || this.cool > 0) return;
    const h = this.held();
    for (const m of this.mods) if (m.primary && m.primary(h)) return;
    const def = h && h.def;
    this.hands.swing(); this.cool = def && def.kind === 'bow' ? 0.5 : 0.38;
    const reach = def && def.reach ? def.reach : 2.8;
    setTimeout(() => this.strike(h, reach), 110);
  }

  strike(h, reach) {
    if (this.dead) return;
    const def = h && h.def;
    // creatures first
    for (const m of this.mods) if (m.strike && m.strike(h, reach)) return;
    const tr = this.findTree(reach);
    if (tr) {
      const key = Math.round(tr.x * 2) + ',' + Math.round(tr.z * 2);
      const chop = def && def.chop;
      const need = chop ? Math.ceil(3 + tr.s * 2) : Math.ceil(5 + tr.s * 2);
      const c = (this.treeHits.get(key) || 0) + 1;
      this.treeHits.set(key, c);
      sfx('chop');
      this.shake = 0.5;
      if (!chop) {
        if (c % 3 === 0) { this.addLoot('stick', 1); this.toast('+1 STICK'); }
        else this.toast('NEEDS AN AXE TO FELL');
        return;
      }
      if (c >= need) {
        this.treeHits.delete(key);
        this.fellTree(tr);
        const logs = 3 + Math.round(tr.s * 2), sticks = 2 + Math.round(tr.shade * 2);
        this.addLoot('wood', logs); this.addLoot('stick', sticks);
        this.toast(`+${logs} LOGS  +${sticks} STICKS`);
      }
    }
  }

  secondary() {
    if (this.dead || this.craftOpen) return;
    const h = this.held();
    for (const m of this.mods) if (m.secondary && m.secondary(h)) return;
    if (!h) return;
    const d = h.def;
    if (d.kind === 'food') {
      if (this.food > 96) { this.toast('NOT HUNGRY'); return; }
      this.inv.remove(h.id, 1); this.food = clamp(this.food + d.food, 0, 100);
      if (d.hp > 0) this.heal(d.hp); else if (d.hp < 0) this.damage(-d.hp, 'Bad meat.');
      sfx('eat'); this.hands.swing(); this.toast('ATE ' + d.name.toUpperCase());
    }
  }

  onKey(code) {
    if (this.dead) return;
    if (code === 'KeyC') return this.ctx.toggleCraft();
    if (this.modal) { if (code === 'Escape') this.closeModal(); return; }
    for (const m of this.mods) if (m.onKey && m.onKey(code)) return;
  }

  update(dt) {
    this.t += dt;
    if (this.cool > 0) this.cool -= dt;
    if (!this.dead) {
      const c = this.controls;
      const moving = Math.hypot(c.vel.x, c.vel.z) > 3;
      const sprint = (c.keys.has('ShiftLeft') || c.keys.has('ShiftRight')) && moving && c.grounded && !c.fly;
      if (sprint) this.stam = Math.max(0, this.stam - 16 * dt); else this.stam = Math.min(100, this.stam + (moving ? 9 : 20) * dt);
      if (this.stam <= 0) this.exhaust = true; else if (this.stam > 24) this.exhaust = false;
      c.canSprint = !this.exhaust;
      if (!c.fly) {
        this.food = Math.max(0, this.food - dt / 9);
        if (this.food <= 0) { this.starve = (this.starve || 0) + dt; if (this.starve > 2) { this.starve = 0; this.damage(3, 'You starved.'); } }
        else if (this.food > 55 && this.hp < 100) this.hp = Math.min(100, this.hp + dt * 1.1);
      }
      // swimming / deep water drains stamina, slows
      const ground = this.world.height(this.camera.position.x, this.camera.position.z);
      c.speedMul = (ground < SEA - 0.4 ? 0.6 : 1) * (this.builder && this.builder.onRoad ? 1.22 : 1);
    }
    this.hurtT = Math.max(0, this.hurtT - dt * 1.6);
    this.hurtEl.style.opacity = String(Math.min(1, this.hurtT + (this.hp < 25 && !this.dead ? 0.35 + Math.sin(this.t * 5) * 0.15 : 0)));
    const bars = this.vEl.children;
    bars[0].firstChild.style.width = this.hp + '%';
    bars[1].firstChild.style.width = this.food + '%';
    bars[2].firstChild.style.width = this.stam + '%';
    // falling trees
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i]; f.t += dt;
      const a = Math.min(1.5, 0.5 * f.t * f.t * 2.4 + f.t * 0.1);
      f.g.quaternion.setFromAxisAngle(f.ax, a);
      if (f.t > 7) { this.scene.remove(f.g); f.g.traverse((m) => { if (m.isMesh) { m.material.dispose(); } }); this.falling.splice(i, 1); }
      else if (f.t > 5.5) f.g.scale.multiplyScalar(1 - dt * 0.8);
    }
    for (const m of this.mods) m.update && m.update(dt);
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 4); }
    try { if (this.t - (this._sv || 0) > 5) { this._sv = this.t; localStorage.setItem('ev-vitals', JSON.stringify({ hp: this.hp, food: this.food })); } } catch (e) {}
  }
}
