// EVERGLADE - wildlife (rabbits, deer, wolves), melee targeting, bow and arrows
import * as THREE from './three.module.min.js';
import { SEA } from './world.js';
import { ITEMS } from './items.js';
import { sfx } from './survival.js';
import { SPECIES, makeAnimal } from './models.js';

const rnd = (a, b) => a + Math.random() * (b - a);

export class Fauna {
  constructor(ctx) {
    this.ctx = ctx; this.scene = ctx.scene; this.world = ctx.world; this.camera = ctx.camera; this.surv = ctx.surv;
    this.animals = []; this.arrows = []; this.bits = []; this.puffGeo = new THREE.BoxGeometry(0.06, 0.06, 0.06); this.t = 0; this.spawnT = 0; this.bowCool = 0;
    this.group = new THREE.Group(); this.scene.add(this.group);
    this.arrowGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.7, 5); this.arrowGeo.rotateX(Math.PI / 2);
    this.arrowMat = new THREE.MeshStandardMaterial({ color: 0xd9cfa8, roughness: 1 });
    this.tipGeo = new THREE.ConeGeometry(0.03, 0.1, 5); this.tipGeo.rotateX(Math.PI / 2); this.tipMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.6 });
  }

  isNight() { const e = this.surv.sky.elev; return e < 0.08; }

  spawn(sp, x, z) {
    const s = SPECIES[sp];
    const young = (sp === 'deer' || sp === 'wolf' || sp === 'boar' || sp === 'bear') && Math.random() < 0.18;
    const m = makeAnimal(sp, { fawn: young });
    const sc = (young ? 0.68 : 1) * rnd(0.93, 1.08);
    m.g.scale.setScalar(sc);
    const wy = s.water === 'under' ? SEA - 0.45 : s.water === 'surface' ? SEA : this.world.height(x, z);
    const a = { sp, s, sc, x, z, y: wy, yaw: Math.random() * 6.28, hp: Math.round(s.hp * (young ? 0.6 : 1)), st: 'wander', tm: rnd(1, 4), m, ph: Math.random() * 6, vx: 0, vz: 0, flash: 0, atk: 0, dead: 0, blink: rnd(1, 4), flick: rnd(1, 5), young };
    m.g.position.set(x, a.y, z); m.g.rotation.y = a.yaw;
    this.group.add(m.g); this.animals.push(a);
    return a;
  }
  puff(p, n, col) {
    for (let i = 0; i < n; i++) {
      const me = new THREE.Mesh(this.puffGeo, this.puffMat(col));
      me.position.copy(p); me.scale.setScalar(rnd(0.6, 1.4));
      this.group.add(me);
      this.bits.push({ me, v: new THREE.Vector3(rnd(-1.8, 1.8), rnd(1, 3.2), rnd(-1.8, 1.8)), life: rnd(0.4, 0.8) });
    }
  }
  puffMat(c) { return (this._pm = this._pm || {})[c] || (this._pm[c] = new THREE.MeshBasicMaterial({ color: c })); }
  kill(a) {
    a.dead = 0.001; a.st = 'dead'; this.puff(new THREE.Vector3(a.x, a.y + 0.5 * a.s.size, a.z), 10, a.s.water ? 0x9fd0e0 : 0xb9a690); if (this.surv.stats) this.surv.stats.kills++;
    const lootTxt = [];
    for (const [id, n0] of Object.entries(a.s.loot)) { const n = n0 + (Math.random() < 0.3 ? 1 : 0); this.surv.addLoot(id, n); lootTxt.push(`+${n} ${ITEMS[id].name.toUpperCase()}`); }
    this.surv.toast(lootTxt.join('  '));
    sfx('pick');
  }
  hurt(a, dmg, from) {
    if (a.st === 'dead') return;
    a.hp -= dmg; a.flash = 0.25; sfx('hit'); this.puff(new THREE.Vector3(a.x, a.y + 0.6 * a.s.size * a.sc, a.z), 6, a.s.water ? 0xbfe6f2 : 0xc2503e);
    const dx = a.x - from.x, dz = a.z - from.z, d = Math.hypot(dx, dz) || 1;
    a.vx += dx / d * 4; a.vz += dz / d * 4;
    if (a.hp <= 0) { this.kill(a); return; }
    if (a.s.hostile || a.s.neutral) { a.st = 'chase'; a.angry = true; a.aggro = 14; } else { a.st = 'flee'; a.tm = 5; }
  }

  // ray vs animals -> nearest
  aimAnimal(maxD) {
    const o = this.camera.position, d = this.camera.getWorldDirection(new THREE.Vector3());
    let best = null, bt = maxD;
    for (const a of this.animals) {
      if (a.st === 'dead') continue;
      const z0 = a.s.size * a.sc, r = 0.55 * z0 + 0.2, cy = a.y + 0.55 * z0 + 0.15;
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
      const cnt = {}; for (const k in SPECIES) cnt[k] = 0;
      for (const a of this.animals) if (a.st !== 'dead') cnt[a.sp]++;
      const diff = (surv.difficulty && surv.difficulty.pred) || 1;
      const caps = {}; for (const k in SPECIES) caps[k] = SPECIES[k].cap;
      caps.wolf = night ? Math.round(5 * diff) : 1; caps.bear = Math.round(2 * diff); if (diff < 0.1) { caps.wolf = 0; caps.bear = 0; caps.boar = 0; }
      const want = Object.keys(caps).filter((k) => cnt[k] < caps[k]);
      if (want.length) {
        const sp = want[Math.floor(Math.random() * want.length)], S = SPECIES[sp];
        const tries = S.water ? 16 : 1;
        for (let tt = 0; tt < tries; tt++) {
          const ang = Math.random() * 6.283, dist = S.water ? rnd(18, 90) : rnd(sp === 'wolf' || sp === 'bear' ? 55 : 40, 95);
          const x = cam.x + Math.cos(ang) * dist, z = cam.z + Math.sin(ang) * dist, h = W.height(x, z);
          if (S.water) { if (h < SEA - (S.water === 'under' ? 1.0 : 0.5)) { this.spawn(sp, x, z); break; } continue; }
          const forest = W.treeScore(x, z) > 0.75;
          let ok = h > SEA + 0.8 && h < 80;
          if (sp === 'deer') ok = ok && (forest || Math.random() < 0.3);
          if (sp === 'rabbit') ok = ok && (!forest || Math.random() < 0.4);
          if (sp === 'bear' || sp === 'boar') ok = ok && (forest || Math.random() < 0.1);
          if (sp === 'fox') ok = ok && (!forest || Math.random() < 0.5);
          if (ok) this.spawn(sp, x, z);
        }
      }
    }
    // ---- animals ----
    for (let i = this.animals.length - 1; i >= 0; i--) {
      const a = this.animals[i], s = a.s, g = a.m.g;
      const dx = cam.x - a.x, dz = cam.z - a.z, dist = Math.hypot(dx, dz);
      if (a.st === 'dead') {
        a.dead += dt;
        const side = a.s.water ? Math.PI : 1.5;
        g.rotation.z = Math.min(side, a.dead * 5);
        const base = a.s.water === 'under' ? SEA - 0.05 : a.s.water === 'surface' ? SEA + 0.02 : a.y;
        g.position.y = base + Math.min(0.35, a.dead * 1.2) * 0.4 * s.size;
        if (a.dead > 4.5) { g.scale.multiplyScalar(1 - dt * 0.9); }
        if (a.dead > 6.5) { this.dispose(g); this.animals.splice(i, 1); }
        continue;
      }
      if (dist > 135) { this.dispose(g); this.animals.splice(i, 1); continue; }
      a.tm -= dt; a.atk = Math.max(0, a.atk - dt); a.flash = Math.max(0, a.flash - dt);
      let speed = 0, tyaw = a.yaw;
      const playerNearFire = surv.builder && surv.builder.nearestCampfire && (() => { const f = surv.builder.nearestCampfire(9999); return f && Math.hypot(f.rec.x - cam.x, f.rec.z - cam.z) < 9; })();
      const diff = (surv.difficulty && surv.difficulty.dmg) || 1;
      if (s.hostile || s.neutral) {
        const aggroR = s.hostile ? (night ? 42 : 24) : (s.alert || 7);
        if (a.st !== 'chase' && dist < aggroR && !surv.dead && !surv.controls.fly && (s.hostile || dist < (s.alert || 7) * (surv.controls.keys.has('ShiftLeft') ? 1.3 : 0.9))) { a.st = 'chase'; a.aggro = 14; if (s.neutral) a.angry = true; }
        if (a.st === 'chase') {
          const giveUp = s.hostile ? aggroR * 1.7 : 30;
          if (dist > giveUp || surv.dead) { a.st = 'wander'; a.tm = 3; a.angry = false; }
          else if (s.hostile && playerNearFire && dist < 12) {
            tyaw = Math.atan2(-dx, -dz); speed = s.run * 0.7;
            if (dist < 7.5) { tyaw = Math.atan2(dx, dz); }
            else { tyaw = Math.atan2(dz, -dx); speed = s.walk * 1.2; }
          } else {
            tyaw = Math.atan2(dx, dz); speed = dist > 2.4 * a.sc + 0.3 ? s.run : 0.5;
            const reach = 2.1 * Math.max(1, a.sc);
            if (dist < reach && a.atk <= 0 && Math.abs(cam.y - 1.7 - a.y) < 2.2) {
              a.atk = s.hostile ? 1.15 : 1.5;
              const dmg = (s.hostile ? (night ? 11 : 8) : s.dmg) * diff;
              surv.damage(Math.round(dmg), s.hostile ? 'A wolf tore you apart.' : s.name === 'BEAR' ? 'A bear mauled you.' : 'A boar gored you.'); surv.shake = 0.8; a.bite = 0.3;
              if (surv.onHurtFrom) surv.onHurtFrom(a.x, a.z);
            }
          }
        }
      } else if (dist < s.flee && (a.st === 'flee' || dist < s.flee * 0.8 || (surv.controls.keys.has('ShiftLeft') && dist < s.flee))) {
        a.st = 'flee'; a.tm = Math.max(a.tm, 1.5);
        tyaw = Math.atan2(-dx, -dz) + Math.sin(this.t * 3 + a.ph) * 0.5; speed = s.run;
        if (s.water === 'surface' && dist < s.flee * 0.5) a.fly = 1;
      } else if (a.st === 'flee' && a.tm <= 0) { a.st = 'wander'; a.tm = rnd(2, 5); }
      if (a.st === 'wander') {
        if (a.tm <= 0) { a.tm = rnd(2, 6); a.go = Math.random() < 0.6; a.tyaw = a.yaw + rnd(-1.8, 1.8); }
        if (a.go) { speed = s.walk; tyaw = a.tyaw ?? a.yaw; }
      }
      let dy = tyaw - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      a.yaw += dy * Math.min(1, dt * (a.st === 'flee' || a.st === 'chase' ? 9 : 4));
      const f = Math.sin(a.yaw), b = Math.cos(a.yaw);
      let nx = a.x + f * speed * dt + a.vx * dt, nz = a.z + b * speed * dt + a.vz * dt;
      a.vx *= Math.max(0, 1 - dt * 6); a.vz *= Math.max(0, 1 - dt * 6);
      const nh = W.height(nx, nz);
      if (s.water) {
        if (a.fly) { a.flyT = (a.flyT || 0) + dt; nx = a.x + f * 9 * dt; nz = a.z + b * 9 * dt; a.y = SEA + Math.min(14, a.flyT * 5); if (a.flyT > 5) { this.dispose(g); this.animals.splice(i, 1); continue; } speed = 0; }
        else if (nh > SEA - (s.water === 'under' ? 0.7 : 0.35)) { a.yaw += 1.9; a.tm = 0.4; nx = a.x; nz = a.z; speed = 0; }
      } else {
        if (nh < SEA + 0.15 || Math.abs(nh - a.y) > 1.1 * Math.max(0.1, speed * dt + 0.2)) { a.yaw += 1.8; a.tm = 0.5; nx = a.x; nz = a.z; speed = 0; }
        if (surv.builder) { const pp = { x: nx, z: nz }; surv.builder.collide(pp, a.y); nx = pp.x; nz = pp.z; }
      }
      a.x = nx; a.z = nz;
      if (!s.water) a.y += (W.height(a.x, a.z) - a.y) * Math.min(1, dt * 14);
      else if (!a.fly) a.y = s.water === 'under' ? SEA - 0.5 + Math.sin(this.t * 1.3 + a.ph) * 0.12 : SEA + Math.sin(this.t * 2 + a.ph) * 0.015;
      // animate
      const M = a.m, moving = speed > 0.3 || a.fly;
      a.ph += dt * (moving ? speed * (a.sp === 'rabbit' ? 1.6 : 1.9) : 0);
      const sw = moving ? Math.min(1, speed / 6) * 0.9 : 0;
      M.legs.forEach((l, k) => {
        const ph = a.ph + (k === 0 || k === 3 ? 0 : Math.PI);
        l.rotation.x = Math.sin(ph) * sw;
        if (l.userData.k) l.userData.k.rotation.x = Math.max(0, Math.cos(ph)) * sw * 0.9;
      });
      let hop = 0;
      if (a.sp === 'rabbit' && moving) hop = Math.abs(Math.sin(a.ph * 1.3)) * 0.25;
      g.position.set(a.x, a.y + hop + Math.abs(Math.sin(a.ph * 2)) * 0.02 * (moving && !s.water ? 1 : 0), a.z);
      g.rotation.set(a.sp === 'fish' ? Math.sin(this.t * 6 + a.ph) * 0.05 : 0, a.yaw, 0);
      if (M.head) {
        const grazing = a.st === 'wander' && !a.go && (a.sp === 'deer' || a.sp === 'rabbit' || a.sp === 'boar' || a.sp === 'fox');
        M.head.rotation.x = moving ? Math.sin(a.ph) * 0.06 : Math.sin(this.t * 0.8 + a.ph) * 0.06 + (grazing ? 0.35 + Math.sin(this.t * 3 + a.ph) * 0.06 : 0);
        if (a.sp === 'fish') M.head.rotation.y = 0;
      }
      if (M.tail) {
        if (a.sp === 'wolf' || a.sp === 'fox') M.tail.rotation.z = Math.sin(this.t * (a.st === 'chase' ? 7 : 3.5) + a.ph) * 0.25;
        else if (a.sp === 'deer' || a.sp === 'rabbit') M.tail.rotation.z = Math.sin(this.t * 5 + a.ph) * (a.st === 'flee' ? 0.3 : 0.05);
        else if (a.sp === 'fish') M.tail.rotation.y = Math.sin(this.t * 9 + a.ph) * 0.5;
      }
      if (M.body) { const br = 1 + Math.sin(this.t * (moving ? 7 : 2.2) + a.ph) * 0.015; M.body.scale.set(1, br, 1); }
      // jaw opens when attacking / chasing
      if (M.jaw) { a.bite = Math.max(0, (a.bite || 0) - dt); M.jaw.rotation.x = a.bite > 0 ? 0.6 : (a.st === 'chase' ? 0.22 + Math.sin(this.t * 14) * 0.08 : 0); }
      // ear flicks + blinks
      a.flick -= dt; if (a.flick <= 0) { a.flick = rnd(1.5, 5); a.flickT = 0.25; }
      if (a.flickT > 0) { a.flickT -= dt; const k = Math.sin((1 - a.flickT / 0.25) * Math.PI) * 0.5; M.ears.forEach((e, n) => { if (n === 0) e.rotation.x = -k; }); } else M.ears.forEach((e) => { e.rotation.x = a.st === 'chase' && s.hostile ? -0.6 : (a.st === 'flee' ? 0.4 : 0); });
      a.blink -= dt; if (a.blink <= 0) { a.blink = rnd(2, 6); a.blinkT = 0.12; }
      const closed = a.blinkT > 0; if (closed) a.blinkT -= dt;
      M.eyes.forEach((e) => { e.scale.y = closed ? 0.12 : 1; });
      // wings
      if (M.wings.length) M.wings.forEach((w, k) => { w.rotation.z = (k ? -1 : 1) * (a.fly ? Math.sin(this.t * 22) * 0.9 : 0.15); });
      // water ripples for ducks
      if (a.sp === 'duck' && moving && !a.fly && Math.random() < dt * 4) this.puff(new THREE.Vector3(a.x, SEA + 0.03, a.z), 1, 0xdff4ff);
      // hit flash
      g.traverse((m) => { if (m.isMesh && m.material.emissive) { if (a.flash > 0) m.material.emissive.setRGB(0.7, 0, 0); else if (m.material.userData.glow) m.material.emissive.set(0xffb000); else m.material.emissive.setRGB(0, 0, 0); } });
    }
    // puff particles
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const q = this.bits[i]; q.life -= dt; q.v.y -= 9 * dt; q.me.position.addScaledVector(q.v, dt); q.me.scale.multiplyScalar(1 - dt * 1.5);
      if (q.life <= 0) { this.group.remove(q.me); this.bits.splice(i, 1); }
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
          const dx = a.x - r.p.x, dz = a.z - r.p.z, dyy = a.y + 0.5 * a.s.size * a.sc - r.p.y;
          const z0 = a.s.size * a.sc, rad = 0.5 * z0 + 0.25;
          if (dx * dx + dz * dz < rad * rad && Math.abs(dyy) < 0.7 * z0 + 0.3) {
            this.hurt(a, r.dmg || 26, r.p.clone().addScaledVector(r.v, -0.05)); done = true;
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
    surv.creatureLabel = aimed ? `${aimed.s.name}${aimed.s.hostile ? ' - HOSTILE' : aimed.s.neutral ? ' - TERRITORIAL' : ''}  ${Math.max(0, Math.ceil(aimed.hp))} HP` : '';
  }

  dispose(g) { this.group.remove(g); g.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose && m.material.dispose(); } }); }

  inSolid(p) {
    for (const q of this.surv.builder.near(p.x, p.z, 0)) for (const b of q.boxes) if (p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1 && p.y > b.y0 && p.y < b.y1) return true;
    return false;
  }
}
