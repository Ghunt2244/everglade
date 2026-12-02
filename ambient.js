// EVERGLADE 2.0 - ambient life: bird flocks, butterflies by day, fireflies at night
import * as THREE from './three.module.min.js';
import { SEA } from './world.js';

const rnd = (a, b) => a + Math.random() * (b - a);

export class Ambient {
  constructor(ctx) {
    this.scene = ctx.scene; this.camera = ctx.camera; this.world = ctx.world; this.surv = ctx.surv;
    this.t = 0; this.group = new THREE.Group(); this.scene.add(this.group);
    // ---- birds ----
    this.flocks = [];
    const wingGeo = new THREE.BufferGeometry();
    wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.12, 0.7, 0, 0, 0, 0, -0.12], 3)); wingGeo.computeVertexNormals();
    this.birdMat = new THREE.MeshBasicMaterial({ color: 0x20262c, side: THREE.DoubleSide });
    this.wingGeo = wingGeo;
    for (let f = 0; f < 3; f++) this.flocks.push(this.makeFlock());
    // ---- butterflies ----
    this.flies = [];
    const bg = new THREE.PlaneGeometry(0.16, 0.12); bg.translate(0.08, 0, 0);
    const cols = [0xf2c14e, 0xe8688a, 0x7ab8f5, 0xffffff, 0xf08a3a];
    for (let i = 0; i < 14; i++) {
      const g = new THREE.Group(), mt = new THREE.MeshBasicMaterial({ color: cols[i % cols.length], side: THREE.DoubleSide });
      const w1 = new THREE.Mesh(bg, mt), w2 = new THREE.Mesh(bg, mt); w2.scale.x = -1; g.add(w1, w2);
      this.group.add(g); this.flies.push({ g, w1, w2, x: 0, z: 0, y: 0, ph: rnd(0, 6), r: rnd(1, 4), sp: rnd(0.6, 1.4), a: rnd(0, 6), seed: 0 });
    }
    // ---- fireflies ----
    const N = 70; this.ffN = N;
    this.ffPos = new Float32Array(N * 3); this.ffSeed = Array.from({ length: N }, () => ({ x: rnd(-30, 30), z: rnd(-30, 30), y: rnd(0.4, 2.8), ph: rnd(0, 6) }));
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(this.ffPos, 3));
    this.ffMat = new THREE.PointsMaterial({ color: 0xd8ff6a, size: 0.3, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.ff = new THREE.Points(geo, this.ffMat); this.ff.frustumCulled = false; this.group.add(this.ff);
  }
  makeFlock() {
    const g = new THREE.Group(), birds = [];
    const n = Math.floor(rnd(4, 9));
    for (let i = 0; i < n; i++) {
      const b = new THREE.Group(), l = new THREE.Mesh(this.wingGeo, this.birdMat), r = new THREE.Mesh(this.wingGeo, this.birdMat); r.scale.x = -1;
      b.add(l, r); b.userData = { l, r, off: new THREE.Vector3(rnd(-6, 6), rnd(-2, 2), rnd(-6, 6)), ph: rnd(0, 6) }; g.add(b); birds.push(b);
    }
    this.group.add(g);
    return { g, birds, a: rnd(0, 6.28), rad: rnd(60, 130), alt: rnd(38, 70), sp: rnd(0.05, 0.1) * (Math.random() < 0.5 ? 1 : -1), cx: 0, cz: 0, init: false };
  }
  update(dt) {
    this.t += dt; const cam = this.camera.position, W = this.world, sky = this.surv.sky;
    const day = Math.max(0, Math.min(1, (sky.elev + 0.02) / 0.3));
    const night = 1 - Math.max(0, Math.min(1, (sky.elev + 0.1) / 0.25));
    const weatherCalm = this.surv.weather ? this.surv.weather.calm : 1;
    // birds
    for (const f of this.flocks) {
      if (!f.init) { f.cx = cam.x; f.cz = cam.z; f.init = true; }
      f.cx += (cam.x - f.cx) * Math.min(1, dt * 0.15); f.cz += (cam.z - f.cz) * Math.min(1, dt * 0.15);
      f.a += f.sp * dt;
      const cx = f.cx + Math.cos(f.a) * f.rad, cz = f.cz + Math.sin(f.a) * f.rad, cy = Math.max(cam.y + 14, W.height(cx, cz) + f.alt);
      const hd = f.sp > 0 ? f.a + Math.PI / 2 : f.a - Math.PI / 2;
      f.g.visible = day > 0.05 && weatherCalm > 0.4;
      for (const b of f.birds) {
        const u = b.userData; u.ph += dt * 7;
        b.position.set(cx + u.off.x, cy + u.off.y + Math.sin(this.t * 0.7 + u.ph * 0.1) * 0.8, cz + u.off.z); b.rotation.y = -hd;
        const fl = Math.sin(u.ph) * 0.6; u.l.rotation.z = fl; u.r.rotation.z = -fl;
      }
    }
    // butterflies
    for (const b of this.flies) {
      const show = day > 0.35 && weatherCalm > 0.7;
      b.g.visible = show; if (!show) continue;
      if (!b.seed || Math.hypot(b.x - cam.x, b.z - cam.z) > 38) { const a = rnd(0, 6.28), d = rnd(5, 30); b.x = cam.x + Math.cos(a) * d; b.z = cam.z + Math.sin(a) * d; b.seed = 1; }
      b.a += dt * rnd(-1, 1.2); b.x += Math.cos(b.a) * b.sp * dt * 1.6; b.z += Math.sin(b.a) * b.sp * dt * 1.6;
      const gh = W.height(b.x, b.z); b.y = Math.max(gh, SEA) + 0.7 + Math.sin(this.t * 1.5 + b.ph) * 0.35;
      b.ph += dt * 14; const fl = Math.sin(b.ph) * 0.9;
      b.g.position.set(b.x, b.y, b.z); b.g.rotation.y = -b.a; b.w1.rotation.z = fl; b.w2.rotation.z = -fl;
    }
    // fireflies
    this.ffMat.opacity += (night * (weatherCalm > 0.5 ? 0.95 : 0) - this.ffMat.opacity) * Math.min(1, dt * 1.5);
    this.ff.visible = this.ffMat.opacity > 0.02;
    if (this.ff.visible) {
      for (let i = 0; i < this.ffN; i++) {
        const s = this.ffSeed[i];
        const x = cam.x + s.x + Math.sin(this.t * 0.4 + s.ph) * 2.5, z = cam.z + s.z + Math.cos(this.t * 0.35 + s.ph * 1.3) * 2.5;
        const gh = Math.max(W.height(x, z), SEA);
        this.ffPos[i * 3] = x; this.ffPos[i * 3 + 1] = gh + s.y + Math.sin(this.t * 1.1 + s.ph) * 0.4; this.ffPos[i * 3 + 2] = z;
      }
      this.ff.geometry.attributes.position.needsUpdate = true;
      this.ffMat.size = 0.26 + 0.08 * Math.sin(this.t * 3);
    }
  }
}
