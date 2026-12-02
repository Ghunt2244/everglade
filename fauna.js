// EVERGLADE - wildlife (rabbits, deer, wolves), melee targeting, bow and arrows
import * as THREE from './three.module.min.js';
import { SEA } from './world.js';
import { ITEMS } from './items.js';
import { sfx } from './survival.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const SPECIES = {
  rabbit: { name: 'RABBIT', hp: 8,  walk: 1.6, run: 9.5,  flee: 13, size: 0.5, loot: { meat: 1, hide: 1 } },
  deer:   { name: 'DEER',   hp: 30, walk: 2.2, run: 12,   flee: 24, size: 1.0, loot: { meat: 3, hide: 2 } },
  wolf:   { name: 'WOLF',   hp: 42, walk: 2.6, run: 9.2,  flee: 0,  size: 0.8, loot: { meat: 2, hide: 1 }, hostile: true },
};

let MAT = null;
const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true });
function part(w, h, d, m, x, y, z) { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.set(x, y, z); me.castShadow = true; return me; }
function leg(w, len, m, x, y, z) { const piv = new THREE.Group(); piv.position.set(x, y, z); const l = part(w, len, w, m, 0, -len / 2, 0); piv.add(l); return piv; }

function makeAnimal(sp) {
  const g = new THREE.Group(), legs = [];
  let head = null, tail = null;
  if (sp === 'deer') {
    const body = mat(0xa8794a), belly = mat(0xd9c3a0), dark = mat(0x4a3322), ant = mat(0x6b4a2b);
    g.add(part(0.5, 0.52, 1.15, body, 0, 1.0, 0)); g.add(part(0.4, 0.2, 0.95, belly, 0, 0.78, 0));
    const neck = part(0.2, 0.62, 0.22, body, 0, 1.5, 0.52); neck.rotation.x = -0.45; g.add(neck);
    head = new THREE.Group(); head.position.set(0, 1.75, 0.72); head.add(part(0.2, 0.22, 0.36, body, 0, 0, 0.1)); head.add(part(0.1, 0.1, 0.12, dark, 0, -0.04, 0.3));
    head.add(part(0.05, 0.14, 0.06, body, 0.1, 0.17, -0.02)); head.add(part(0.05, 0.14, 0.06, body, -0.1, 0.17, -0.02));
    for (const sx of [-1, 1]) { const a1 = part(0.03, 0.3, 0.03, ant, sx * 0.08, 0.3, -0.04); a1.rotation.z = -sx * 0.25; head.add(a1); const a2 = part(0.03, 0.18, 0.03, ant, sx * 0.14, 0.42, 0.04); a2.rotation.x = 0.7; head.add(a2); }
    g.add(head);
    tail = part(0.1, 0.14, 0.08, belly, 0, 1.15, -0.62); g.add(tail);
    for (const [x, z] of [[-0.17, 0.42], [0.17, 0.42], [-0.17, -0.42], [0.17, -0.42]]) { const l = leg(0.1, 0.82, dark, x, 0.78, z); g.add(l); legs.push(l); }
  } else if (sp === 'wolf') {
    const body = mat(0x6d7279), light = mat(0xa8adb3), dark = mat(0x2f3236);
    g.add(part(0.38, 0.4, 0.95, body, 0, 0.66, 0)); g.add(part(0.4, 0.42, 0.4, light, 0, 0.7, 0.4));
    head = new THREE.Group(); head.position.set(0, 0.82, 0.74);
    head.add(part(0.26, 0.24, 0.3, body, 0, 0, 0.05)); head.add(part(0.14, 0.12, 0.22, light, 0, -0.04, 0.26)); head.add(part(0.05, 0.05, 0.05, dark, 0, 0, 0.38));
    head.add(part(0.07, 0.12, 0.05, dark, 0.08, 0.16, -0.04)); head.add(part(0.07, 0.12, 0.05, dark, -0.08, 0.16, -0.04));
    g.add(head);
    tail = part(0.12, 0.12, 0.5, body, 0, 0.62, -0.68); tail.rotation.x = 0.55; g.add(tail);
    for (const [x, z] of [[-0.13, 0.34], [0.13, 0.34], [-0.13, -0.34], [0.13, -0.34]]) { const l = leg(0.09, 0.5, dark, x, 0.5, z); g.add(l); legs.push(l); }
  } else {
    const body = mat(0xb9a690), light = mat(0xece4d6), dark = mat(0x5f5242);
    g.add(part(0.24, 0.22, 0.38, body, 0, 0.22, 0)); g.add(part(0.2, 0.2, 0.2, body, 0, 0.3, 0.26));
    head = new THREE.Group(); head.position.set(0, 0.34, 0.34); head.add(part(0.16, 0.15, 0.17, body, 0, 0, 0.04)); head.add(part(0.04, 0.2, 0.04, body, 0.05, 0.16, -0.02)); head.add(part(0.04, 0.2, 0.04, body, -0.05, 0.16, -0.02)); head.add(part(0.04, 0.04, 0.04, dark, 0, 0, 0.14)); g.add(head);
    tail = part(0.1, 0.1, 0.1, light, 0, 0.26, -0.24); g.add(tail);
    for (const [x, z] of [[-0.08, 0.14], [0.08, 0.14], [-0.08, -0.14], [0.08, -0.14]]) { const l = leg(0.06, 0.16, dark, x, 0.16, z); g.add(l); legs.push(l); }
  }
  return { g, legs, head, tail };
}

export class Fauna {
  constructor(ctx) {
    this.ctx = ctx; this.scene = ctx.scene; this.world = ctx.world; this.camera = ctx.camera; this.surv = ctx.surv;
    this.animals = []; this.arrows = []; this.t = 0; this.spawnT = 0; this.bowCool = 0;
    this.group = new THREE.Group(); this.scene.add(this.group);
    this.arrowGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.7, 5); this.arrowGeo.rotateX(Math.PI / 2);
    this.arrowMat = new THREE.MeshStandardMaterial({ color: 0xd9cfa8, roughness: 1 });
    this.tipGeo = new THREE.ConeGeometry(0.03, 0.1, 5); this.tipGeo.rotateX(Math.PI / 2); this.tipMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.6 });
  }

  isNight() { const e = this.surv.sky.elev; return e < 0.08; }

  spawn(sp, x, z) {
    const s = SPECIES[sp];
    const m = makeAnimal(sp);
    const a = { sp, s, x, z, y: this.world.height(x, z), yaw: Math.random() * 6.28, hp: s.hp, st: 'wander', tm: rnd(1, 4), m, ph: Math.random() * 6, vx: 0, vz: 0, flash: 0, atk: 0, dead: 0 };
    m.g.position.set(x, a.y, z); m.g.rotation.y = a.yaw;
    this.group.add(m.g); this.animals.push(a);
    return a;
  }
  kill(a) {
    a.dead = 0.001; a.st = 'dead';
    const lootTxt = [];
    for (const [id, n0] of Object.entries(a.s.loot)) { const n = n0 + (Math.random() < 0.3 ? 1 : 0); this.surv.addLoot(id, n); lootTxt.push(`+${n} ${ITEMS[id].name.toUpperCase()}`); }
    this.surv.toast(lootTxt.join('  '));
    sfx('pick');
  }
  hurt(a, dmg, from) {
    if (a.st === 'dead') return;
    a.hp -= dmg; a.flash = 0.25; sfx('hit');
    const dx = a.x - from.x, dz = a.z - from.z, d = Math.hypot(dx, dz) || 1;
    a.vx += dx / d * 4; a.vz += dz / d * 4;
    if (a.hp <= 0) { this.kill(a); return; }
    if (a.sp === 'wolf') { a.st = 'chase'; a.aggro = 12; } else { a.st = 'flee'; a.tm = 5; }
  }

  // ray vs animals -> nearest
  aimAnimal(maxD) {
    const o = this.camera.position, d = this.camera.getWorldDirection(new THREE.Vector3());
    let best = null, bt = maxD;
    for (const a of this.animals) {
      if (a.st === 'dead') continue;
      const r = 0.55 * a.s.size + 0.2, cy = a.y + 0.55 * a.s.size + 0.15;
      const px = a.x - o.x, py = cy - o.y, pz = a.z - o.z;
      const t = px * d.x + py * d.y + pz * d.z;
      if (t < 0 || t > bt) continue;
      const qx = px - d.x * t, qy = py - d.y * t, qz = pz - d.z * t;
      if (qx * qx + qy * qy + qz * qz < r * r) { bt = t; best = a; }
    }
    return best;
  }

  strike(h, reach) {
    const a = this.aimAnimal(reach + 0.3);
    if (!a) return false;
    const dmg = h && h.def.dmg ? h.def.dmg : 3;
    this.hurt(a, dmg, this.camera.position);
    this.surv.shake = 0.6;
    return true;
  }

  primary(h) {
    if (!h || h.def.kind !== 'bow') return false;
    if (this.bowCool > 0) return true;
    if (!this.surv.inv.remove('arrow', 1)) { this.surv.toast('NO ARROWS'); return true; }
    this.bowCool = 0.75; this.surv.cool = 0.4;
    this.surv.hands.swing(); sfx('bow');
    const d = this.camera.getWorldDirection(new THREE.Vector3());
    const o = this.camera.position.clone().addScaledVector(d, 0.7); o.y -= 0.12;
    const g = new THREE.Group(); const sh = new THREE.Mesh(this.arrowGeo, this.arrowMat); const tip = new THREE.Mesh(this.tipGeo, this.tipMat); tip.position.z = 0.4; g.add(sh, tip);
    g.position.copy(o); this.scene.add(g);
    this.arrows.push({ g, p: o, v: d.clone().multiplyScalar(62), life: 6, stuck: 0 });
    return true;
  }

  update(dt) {
    this.t += dt; this.bowCool = Math.max(0, this.bowCool - dt);
    const cam = this.camera.position, surv = this.surv, W = this.world;
    const night = this.isNight();
    // ---- spawning ----
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 1.2;
      const cnt = { rabbit: 0, deer: 0, wolf: 0 };
      for (const a of this.animals) if (a.st !== 'dead') cnt[a.sp]++;
      const caps = { rabbit: 6, deer: 5, wolf: night ? 5 : 1 };
      const want = Object.keys(caps).filter((k) => cnt[k] < caps[k]);
      if (want.length) {
        const sp = want[Math.floor(Math.random() * want.length)];
        const ang = Math.random() * 6.283, dist = rnd(sp === 'wolf' ? 55 : 40, 95);
        const x = cam.x + Math.cos(ang) * dist, z = cam.z + Math.sin(ang) * dist, h = W.height(x, z);
        const forest = W.treeScore(x, z) > 0.75;
        if (h > SEA + 0.8 && h < 80 && (sp !== 'deer' || forest || Math.random() < 0.3) && (sp !== 'rabbit' || !forest || Math.random() < 0.4)) this.spawn(sp, x, z);
      }
    }
    // ---- animals ----
    for (let i = this.animals.length - 1; i >= 0; i--) {
      const a = this.animals[i], s = a.s, g = a.m.g;
      const dx = cam.x - a.x, dz = cam.z - a.z, dist = Math.hypot(dx, dz);
      if (a.st === 'dead') {
        a.dead += dt;
        g.rotation.z = Math.min(1.5, a.dead * 5) * (a.sp === 'rabbit' ? 1 : 1);
        g.position.y = a.y + Math.min(0.35, a.dead * 1.2) * 0.4 * s.size;
        if (a.dead > 4.5) { g.scale.multiplyScalar(1 - dt * 0.9); }
        if (a.dead > 6.5) { this.group.remove(g); g.traverse((m) => { if (m.isMesh) m.geometry.dispose(); }); this.animals.splice(i, 1); }
        continue;
      }
      if (dist > 135) { this.group.remove(g); g.traverse((m) => { if (m.isMesh) m.geometry.dispose(); }); this.animals.splice(i, 1); continue; }
      a.tm -= dt; a.atk = Math.max(0, a.atk - dt); a.flash = Math.max(0, a.flash - dt);
      let speed = 0, tyaw = a.yaw;
      const playerNearFire = surv.builder && surv.builder.nearestCampfire && (() => { const f = surv.builder.nearestCampfire(9999); return f && Math.hypot(f.rec.x - cam.x, f.rec.z - cam.z) < 9; })();
      if (s.hostile) {
        const aggroR = night ? 42 : 24;
        if (a.st !== 'chase' && dist < aggroR && !surv.dead && !surv.controls.fly) { a.st = 'chase'; a.aggro = 14; }
        if (a.st === 'chase') {
          if (dist > aggroR * 1.7 || surv.dead) { a.st = 'wander'; a.tm = 3; }
          else if (playerNearFire && dist < 12) { // keeps its distance from the fire
            tyaw = Math.atan2(-dx, -dz); speed = s.run * 0.7;
            if (dist < 7.5) { tyaw = Math.atan2(dx, dz); }
            else { tyaw = Math.atan2(dz, -dx); speed = s.walk * 1.2; } // circle
          } else {
            tyaw = Math.atan2(dx, dz); speed = dist > 2.2 ? s.run : 0.5;
            if (dist < 2.1 && a.atk <= 0 && Math.abs(cam.y - 1.7 - a.y) < 2.2) { a.atk = 1.15; surv.damage(night ? 11 : 8, 'A wolf tore you apart.'); surv.shake = 0.8; }
          }
        }
      } else if (dist < s.flee && (a.st === 'flee' || dist < s.flee * 0.8 || (surv.controls.keys.has('ShiftLeft') && dist < s.flee))) {
        a.st = 'flee'; a.tm = Math.max(a.tm, 1.5);
        tyaw = Math.atan2(-dx, -dz) + Math.sin(this.t * 3 + a.ph) * 0.5; speed = s.run;
      } else if (a.st === 'flee' && a.tm <= 0) { a.st = 'wander'; a.tm = rnd(2, 5); }
      if (a.st === 'wander') {
        if (a.tm <= 0) { a.tm = rnd(2, 6); a.go = Math.random() < 0.6; a.tyaw = a.yaw + rnd(-1.8, 1.8); }
        if (a.go) { speed = s.walk; tyaw = a.tyaw ?? a.yaw; }
      }
      // turn toward target heading
      let dy = tyaw - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      a.yaw += dy * Math.min(1, dt * (a.st === 'flee' || a.st === 'chase' ? 9 : 4));
      // move
      const f = Math.sin(a.yaw), b = Math.cos(a.yaw);
      let nx = a.x + f * speed * dt + a.vx * dt, nz = a.z + b * speed * dt + a.vz * dt;
      a.vx *= Math.max(0, 1 - dt * 6); a.vz *= Math.max(0, 1 - dt * 6);
      const nh = W.height(nx, nz);
      if (nh < SEA + 0.15 || Math.abs(nh - a.y) > 1.1 * Math.max(0.1, speed * dt + 0.2)) { a.yaw += 1.8; a.tm = 0.5; nx = a.x; nz = a.z; speed = 0; }
      if (surv.builder) { const pp = { x: nx, z: nz }; surv.builder.collide(pp, a.y); nx = pp.x; nz = pp.z; }
      a.x = nx; a.z = nz; a.y += (W.height(a.x, a.z) - a.y) * Math.min(1, dt * 14);
      // animate
      const moving = speed > 0.3;
      a.ph += dt * (moving ? speed * (a.sp === 'rabbit' ? 1.6 : 1.9) : 0);
      const sw = moving ? Math.min(1, speed / 6) * 0.9 : 0;
      a.m.legs.forEach((l, k) => { l.rotation.x = Math.sin(a.ph + (k === 0 || k === 3 ? 0 : Math.PI)) * sw; });
      let hop = 0;
      if (a.sp === 'rabbit' && moving) hop = Math.abs(Math.sin(a.ph * 1.3)) * 0.25;
      g.position.set(a.x, a.y + hop + Math.abs(Math.sin(a.ph * 2)) * 0.02 * (moving ? 1 : 0), a.z);
      g.rotation.set(0, a.yaw, 0);
      if (a.m.head) a.m.head.rotation.x = moving ? Math.sin(a.ph) * 0.06 : Math.sin(this.t * 0.8 + a.ph) * 0.12 + (a.st === 'wander' && !a.go ? 0.25 : 0);
      if (a.m.tail && a.sp === 'wolf') a.m.tail.rotation.z = Math.sin(this.t * 4 + a.ph) * 0.2;
      // hit flash
      g.traverse((m) => { if (m.isMesh) m.material.emissive && m.material.emissive.setRGB(a.flash > 0 ? 0.7 : 0, 0, 0); });
    }
    // ---- arrows ----
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const r = this.arrows[i];
      if (r.stuck) { r.stuck -= dt; if (r.stuck <= 0) { this.scene.remove(r.g); this.arrows.splice(i, 1); } continue; }
      r.life -= dt; r.v.y -= 15 * dt;
      const steps = 3;
      let done = false;
      for (let k = 0; k < steps && !done; k++) {
        r.p.addScaledVector(r.v, dt / steps);
        for (const a of this.animals) {
          if (a.st === 'dead') continue;
          const dx = a.x - r.p.x, dz = a.z - r.p.z, dyy = a.y + 0.5 * a.s.size - r.p.y;
          const rad = 0.5 * a.s.size + 0.25;
          if (dx * dx + dz * dz < rad * rad && Math.abs(dyy) < 0.7 * a.s.size + 0.3) {
            this.hurt(a, 26, r.p.clone().addScaledVector(r.v, -0.05)); done = true;
            this.scene.remove(r.g); this.arrows.splice(i, 1); break;
          }
        }
        if (done) break;
        if (r.p.y <= W.height(r.p.x, r.p.z) + 0.05 || (surv.builder && this.inSolid(r.p))) { r.stuck = 14; r.g.position.copy(r.p); break; }
      }
      if (done) continue;
      r.g.position.copy(r.p);
      if (!r.stuck) { const v = r.v; r.g.lookAt(r.p.x + v.x, r.p.y + v.y, r.p.z + v.z); }
      if (r.life <= 0) { this.scene.remove(r.g); this.arrows.splice(i, 1); }
    }
    // label
    const aimed = this.aimAnimal(28);
    surv.creatureLabel = aimed ? `${aimed.s.name}${aimed.s.hostile ? ' - HOSTILE' : ''}  ${Math.max(0, Math.ceil(aimed.hp))} HP` : '';
  }

  inSolid(p) {
    for (const q of this.surv.builder.near(p.x, p.z, 0)) for (const b of q.boxes) if (p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1 && p.y > b.y0 && p.y < b.y1) return true;
    return false;
  }
}
