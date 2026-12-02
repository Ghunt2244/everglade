// EVERGLADE - first-person hands: drawn in their own pass on top of the world so they never clip into terrain
import * as THREE from './three.module.min.js';

const SKIN = 0xe2b48f, SLEEVE = 0x3f6b4f, CUFF = 0x2b4a38;
const lerp = (a, b, t) => a + (b - a) * t;

// Damped spring: x follows target with natural frequency w (rad/s) and damping ratio z (<1 gives a little overshoot = weight).
// Sub-stepped semi-implicit Euler, so the result does not depend on frame rate.
function spring(o, key, target, w, z, dt) {
  let x = o[key], v = o[key + 'V'] || 0;
  const n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n;
  for (let i = 0; i < n; i++) { v += (w * w * (target - x) - 2 * z * w * v) * h; x += v * h; }
  o[key] = x; o[key + 'V'] = v;
}
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Swing curve over 0..1: anticipation (wind back), fast strike, overshoot follow-through, settle. Returns {a: pose 0..1 strike amount, wind, over}
function swingCurve(p) {
  const wind = ss(0, 0.2, p) * (1 - ss(0.2, 0.3, p));               // pull back, released as the strike begins
  const strike = ss(0.2, 0.42, p) * (1 - ss(0.58, 1.0, p));          // hits hard, recovers slowly
  const over = Math.sin(ss(0.42, 0.62, p) * Math.PI) * (1 - ss(0.62, 0.9, p)); // overshoot past the target then back
  return { wind, strike, over };
}

function box(w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y, z);
  return m;
}

function makeArm(side) {
  // side: +1 right, -1 left. Arm points along -Z from the shoulder pivot.
  const pivot = new THREE.Group();
  const arm = new THREE.Group();
  pivot.add(arm);
  arm.add(box(0.13, 0.13, 0.34, SLEEVE, 0, 0, -0.17));
  arm.add(box(0.14, 0.14, 0.05, CUFF, 0, 0, -0.36));
  arm.add(box(0.1, 0.1, 0.22, SKIN, 0, 0, -0.5));
  const hand = new THREE.Group();
  hand.position.set(0, 0, -0.63);
  hand.add(box(0.115, 0.05, 0.11, SKIN, 0, 0, -0.05));
  const fingers = [];
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Group();
    f.position.set((i - 1.5) * 0.028, 0, -0.105);
    f.add(box(0.024, 0.03, 0.07, SKIN, 0, 0, -0.035));
    hand.add(f);
    fingers.push(f);
  }
  const thumb = new THREE.Group();
  thumb.position.set(-side * 0.065, -0.005, -0.04);
  thumb.add(box(0.03, 0.03, 0.065, SKIN, 0, 0, -0.03));
  thumb.rotation.y = side * 0.5;
  hand.add(thumb);
  arm.add(hand);
  return { pivot, arm, hand, fingers, thumb };
}

export const HELD = {
  stick: () => box(0.035, 0.035, 0.55, 0x7a5430, 0, 0, -0.1),
  stone: () => { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.075, 0), new THREE.MeshLambertMaterial({ color: 0x8b8f94 })); return m; },
  berries: () => { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), new THREE.MeshLambertMaterial({ color: 0xb02a4a })); b.position.set((i - 1) * 0.05, i === 1 ? 0.04 : 0, 0); g.add(b); } return g; },
  shell: () => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.07, 7), new THREE.MeshLambertMaterial({ color: 0xf2d9c4 })); m.rotation.x = Math.PI / 2; return m; },
  feather: () => box(0.03, 0.005, 0.3, 0xeeeeee, 0, 0, -0.05),
  flower: () => { const g = new THREE.Group(); g.add(box(0.012, 0.012, 0.3, 0x3d8f3d, 0, 0, 0.05)); const h = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshLambertMaterial({ color: 0xf2b134 })); h.position.z = -0.12; g.add(h); return g; },
  crystal: () => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), new THREE.MeshLambertMaterial({ color: 0x6fd6ff, emissive: 0x1a5f80 })); m.scale.y = 1.6; return m; },

  wood: () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8), new THREE.MeshLambertMaterial({ color: 0x6b4a2b })); m.rotation.z = Math.PI / 2; m.rotation.y = 0.4; return m; },
  plank: () => box(0.22, 0.03, 0.4, 0xc79a5e, 0, 0, -0.05),
  hide: () => box(0.24, 0.02, 0.26, 0xa2764f, 0, 0, -0.04),
  meat: () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 1), new THREE.MeshLambertMaterial({ color: 0xc8505a })); m.scale.set(1.3, 0.9, 1); return m; },
  cooked: () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 1), new THREE.MeshLambertMaterial({ color: 0x8c4a2a })); m.scale.set(1.3, 0.9, 1); return m; },
  axe: () => { const g = new THREE.Group(); g.add(box(0.035, 0.035, 0.55, 0x7a5430, 0, 0, -0.1)); g.add(box(0.03, 0.15, 0.13, 0xaeb4ba, 0, 0.04, -0.34)); g.add(box(0.03, 0.05, 0.05, 0x8a8f95, 0, -0.04, -0.3)); g.rotation.x = 0.35; g.scale.setScalar(0.72); return g; },
  spear: () => { const g = new THREE.Group(); g.add(box(0.03, 0.03, 0.95, 0x8a6238, 0, 0, -0.25)); const t = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 4), new THREE.MeshLambertMaterial({ color: 0xc3c8cd })); t.rotation.x = -Math.PI / 2; t.position.z = -0.78; g.add(t); g.rotation.x = 0.25; return g; },
  club: () => { const g = new THREE.Group(); g.add(box(0.035, 0.035, 0.4, 0x7a5430, 0, 0, -0.05)); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.22, 7), new THREE.MeshLambertMaterial({ color: 0x6b4a2b })); h.rotation.x = Math.PI / 2; h.position.z = -0.32; g.add(h); g.rotation.x = 0.35; return g; },
  bow: () => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.014, 5, 20, Math.PI * 0.85), new THREE.MeshLambertMaterial({ color: 0x8a6238 })); m.rotation.z = Math.PI / 2 - Math.PI * 0.425; g.add(m); g.add(box(0.004, 0.008, 0.01, 0xdddddd, 0, 0, 0)); g.userData.bow = true; g.rotation.y = -Math.PI / 2; g.position.set(0, 0, -0.1); return g; },
  arrow: () => box(0.012, 0.012, 0.5, 0xd9cfa8, 0, 0, -0.1),
  campfire: () => { const g = new THREE.Group(); g.add(box(0.05, 0.05, 0.22, 0x6b4a2b, 0, 0, 0).rotateY(0.4)); g.add(box(0.05, 0.05, 0.22, 0x5a3f22, 0, 0.04, 0).rotateY(-0.5)); const f = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 6), new THREE.MeshBasicMaterial({ color: 0xff9a3a })); f.position.y = 0.11; g.add(f); return g; },
  foundation: () => box(0.2, 0.05, 0.2, 0xc79a5e, 0, 0, 0),
  wall: () => box(0.22, 0.2, 0.03, 0xc79a5e, 0, 0, 0),
  doorway: () => { const g = new THREE.Group(); g.add(box(0.22, 0.2, 0.03, 0xc79a5e, 0, 0, 0)); g.add(box(0.08, 0.13, 0.04, 0x20150c, 0, -0.03, 0)); return g; },
  roof: () => box(0.22, 0.04, 0.2, 0x8a5a3a, 0, 0, 0).rotateX(0.3),
  road: () => box(0.2, 0.03, 0.2, 0xa9a18f, 0, 0, 0),
  shelter: () => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.17, 4), new THREE.MeshLambertMaterial({ color: 0x8a6238 })); m.rotation.y = Math.PI / 4; return m; },
  bed: () => { const g = new THREE.Group(); g.add(box(0.22, 0.05, 0.14, 0x8a6238, 0, -0.03, 0)); g.add(box(0.2, 0.05, 0.12, 0xc2606a, 0, 0.01, 0)); return g; },
  chest: () => { const g = new THREE.Group(); g.add(box(0.2, 0.12, 0.13, 0x8a5a2a, 0, 0, 0)); g.add(box(0.2, 0.05, 0.13, 0xa06a34, 0, 0.08, 0)); return g; },
};

// extra held models for items that had none
HELD.fish = () => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), new THREE.MeshLambertMaterial({ color: 0x7aa5b8 })); b.scale.set(2.0, 0.7, 0.8); g.add(b); const t = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.08, 3), new THREE.MeshLambertMaterial({ color: 0x5c8aa0 })); t.rotation.z = Math.PI / 2; t.position.x = 0.19; g.add(t); g.rotation.y = Math.PI / 2; return g; };
HELD.cookedfish = () => { const g = HELD.fish(); g.children.forEach((c) => c.material.color.setHex(c === g.children[0] ? 0xc88a4a : 0x9a6a38)); return g; };
HELD.window = () => { const g = new THREE.Group(); g.add(box(0.22, 0.2, 0.03, 0xc79a5e, 0, 0, 0)); g.add(box(0.12, 0.1, 0.035, 0x9fd0e6, 0, 0.01, 0)); return g; };
HELD.stonewall = () => box(0.22, 0.2, 0.04, 0x8b8f94, 0, 0, 0);
HELD.stairs = () => { const g = new THREE.Group(); for (let i = 0; i < 4; i++) g.add(box(0.2, 0.04, 0.05, 0xc79a5e, 0, i * 0.04, -i * 0.05)); return g; };
HELD.ramp = () => box(0.2, 0.03, 0.26, 0xc79a5e, 0, 0, 0).rotateX(0.35);
HELD.fence = () => { const g = new THREE.Group(); g.add(box(0.03, 0.2, 0.03, 0x6b4a2b, -0.09, 0, 0), box(0.03, 0.2, 0.03, 0x6b4a2b, 0.09, 0, 0), box(0.22, 0.03, 0.02, 0x8a6238, 0, 0.04, 0), box(0.22, 0.03, 0.02, 0x8a6238, 0, -0.03, 0)); return g; };
HELD.planter = () => { const g = new THREE.Group(); g.add(box(0.2, 0.08, 0.14, 0x8a6238, 0, 0, 0), box(0.17, 0.02, 0.11, 0x4a3320, 0, 0.045, 0)); return g; };
HELD.lantern = () => { const g = new THREE.Group(); g.add(box(0.06, 0.02, 0.06, 0x333333, 0, -0.06, 0), box(0.06, 0.02, 0.06, 0x333333, 0, 0.06, 0)); const gl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.05), new THREE.MeshBasicMaterial({ color: 0xffc96a })); g.add(gl); const h = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 4, 8, Math.PI), new THREE.MeshLambertMaterial({ color: 0x333333 })); h.position.y = 0.07; g.add(h); return g; };

// Per-item grip: where the item sits relative to the hand's palm socket.
// pos in metres (palm-local), rot in radians (x, y, z), scale multiplier. Anything not listed uses DEFAULT_GRIP.
// Tune these live: EVHANDS.setGrip('pickaxe', { pos: [0, 0.02, -0.05], rot: [0, 0, 0] })
export const DEFAULT_GRIP = { pos: [0, 0, 0], rot: [0, 0, 0], scale: 1 };
export const BLOCK_SCALE = { scale: 0.62 };
export const GRIP = {};
// long handled tools: slide forward so the butt of the handle sits in the palm instead of running back through the forearm
for (const id of ['axe', 'club', 'pickaxe', 'ironaxe', 'ironpick', 'stick']) GRIP[id] = { pos: [0, -0.005, -0.13], rot: [0.12, 0, 0] };
GRIP.spear = { pos: [0, 0.01, -0.2], rot: [0.1, 0, 0] };
GRIP.rod = { pos: [0, 0.02, -0.14], rot: [0.3, 0, 0] };
GRIP.ironsword = { pos: [0, 0.02, -0.04], rot: [0.1, 0, 0] };
GRIP.bow = { pos: [0, 0.045, -0.06], rot: [0, 0, 0] };
GRIP.crossbow = { pos: [0, 0.02, -0.1], rot: [0.05, 0, 0] };
GRIP.lantern = { pos: [0, 0.07, -0.06] };
GRIP.canteen = { pos: [0, 0.065, -0.05] };
GRIP.stew = { pos: [0, 0.05, -0.05] };
for (const id of ['foundation', 'wall', 'doorway', 'roof', 'road', 'shelter', 'bed', 'chest', 'campfire']) GRIP[id] = { scale: 0.62 };

export class Hands {
  constructor() {
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(62, 1, 0.02, 10);
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    const sun = new THREE.DirectionalLight(0xfff1dd, 1.6);
    sun.position.set(-0.4, 1, 0.6);
    this.scene.add(sun);
    this.root = new THREE.Group();
    this.root.scale.setScalar(0.6);
    this.scene.add(this.root);
    this.R = makeArm(1);
    this.L = makeArm(-1);
    this.root.add(this.R.pivot, this.L.pivot);
    // dedicated palm socket: every held item hangs off this, so the arm animation carries it with no per-frame syncing
    this.handSocket = new THREE.Group(); this.handSocket.name = 'handSocket';
    this.handSocket.position.set(0, 0.03, -0.08);
    this.R.hand.add(this.handSocket);
    this.gripNode = new THREE.Group(); this.gripNode.name = 'gripOffset';
    this.handSocket.add(this.gripNode);
    this.R.pivot.position.set(0.3, -0.36, -0.1);
    this.L.pivot.position.set(-0.3, -0.36, -0.1);
    this.heldId = null;
    this.heldMesh = null;
    this.t = 0;
    this.swingT = -1;
    this.landDip = 0;
    this.wasGrounded = true;
    this.lastVy = 0;
    this.lookX = 0; this.lookY = 0;
    this.lastYaw = 0; this.lastPitch = 0;
    // smoothed pose values
    this.s = { sprint: 0, air: 0, fly: 0, held: 0, rest: 0 };
    this.idleT = 0;
  }

  resize(aspect) { this.cam.aspect = aspect; this.cam.updateProjectionMatrix(); }

  swing() { if (this.swingT < 0) this.swingT = 0; this.idleT = 0; }
  wake() { this.idleT = 0; }

  getGrip(id) { const g = GRIP[id] || {}; return { pos: g.pos || DEFAULT_GRIP.pos, rot: g.rot || DEFAULT_GRIP.rot, scale: g.scale || 1 }; }

  setGrip(id, g) { GRIP[id] = { ...(GRIP[id] || {}), ...g }; if (id === this.heldId) this.applyGrip(); }

  applyGrip() {
    const g = this.getGrip(this.heldId), n = this.gripNode;
    n.position.set(g.pos[0], g.pos[1], g.pos[2]);
    n.rotation.set(g.rot[0], g.rot[1], g.rot[2]);
    n.scale.setScalar(g.scale);
  }

  setHeld(id) {
    if (id === this.heldId) return;
    this.heldId = id; this.idleT = 0;
    if (this.heldMesh) { this.gripNode.remove(this.heldMesh); this.heldMesh = null; }
    if (id && HELD[id]) {
      this.heldMesh = HELD[id]();
      this.gripNode.add(this.heldMesh);
      this.applyGrip();
    }
  }

  // st: {speed, grounded, vy, sprint, fly, bobPhase, bobAmp, yaw, pitch}
  update(dtRaw, st) {
    const dt = Math.max(0, Math.min(dtRaw, 1 / 20));   // clamped, every spring below is frame-rate independent
    this.t += dt;
    const t = this.t, s = this.s;
    // state blends are damped springs (slight overshoot), not linear lerps
    spring(s, 'sprint', st.sprint && st.speed > 3 && st.grounded ? 1 : 0, 9, 0.8, dt);
    spring(s, 'air', st.grounded || st.fly ? 0 : 1, 13, 0.75, dt);
    spring(s, 'fly', st.fly ? 1 : 0, 5, 0.9, dt);
    spring(s, 'held', this.heldId ? 1 : 0, 10, 0.7, dt);

    // landing: impulse into a spring (weight), instead of a decaying lerp
    if (st.grounded && !this.wasGrounded) { this.landDipV = (this.landDipV || 0) + Math.min(1, -this.lastVy / 14) * 9; }
    this.wasGrounded = st.grounded;
    this.lastVy = st.vy;
    spring(this, 'landDip', 0, 11, 0.45, dt);

    // look lag (spring) so the arms trail the view and settle with a small overshoot
    let dyaw = st.yaw - this.lastYaw, dpit = st.pitch - this.lastPitch;
    this.lastYaw = st.yaw; this.lastPitch = st.pitch;
    if (dyaw > Math.PI) dyaw -= Math.PI * 2; if (dyaw < -Math.PI) dyaw += Math.PI * 2;
    const rate = dt > 0 ? 1 / dt : 0;   // per-second look speed, so lag does not depend on frame rate
    spring(this, 'lookX', Math.max(-0.12, Math.min(0.12, dyaw * rate * 0.05)), 14, 0.7, dt);
    spring(this, 'lookY', Math.max(-0.12, Math.min(0.12, dpit * rate * 0.05)), 14, 0.7, dt);

    // idle rest: arms and held item drop out of view when standing still and not looking around
    const moving = st.speed > 0.4, looking = Math.abs(dyaw) + Math.abs(dpit) > 0.0015;
    if (moving || looking || this.swingT >= 0 || !st.grounded || st.fly || st.sprint) this.idleT = 0; else this.idleT += dt;
    spring(s, 'rest', this.idleT > 2.2 && !this.keepUp ? 1 : 0, this.idleT > 2.2 ? 3.2 : 11, 1.0, dt);

    const walk = st.bobAmp * (0.55 + 0.45 * Math.min(1, st.speed / 5));
    const ph = st.bobPhase;
    const swingAmp = lerp(1, 1.6, s.sprint);
    // breathing: slow chest rise, stronger while idle, small while moving
    const idleK = 1 - Math.min(1, walk * 2);
    const breathe = Math.sin(t * 1.6) * (0.004 + 0.006 * idleK);
    const breathR = Math.sin(t * 1.6 + 0.6) * 0.012 * idleK;

    // swing: anticipation -> strike -> follow-through -> settle. Duration 0.5 s.
    let sc = { wind: 0, strike: 0, over: 0 };
    if (this.swingT >= 0) {
      this.swingT += dt / 0.5;
      if (this.swingT >= 1) this.swingT = -1; else sc = swingCurve(this.swingT);
    }

    // foot-fall hip bob: dips twice per stride (each footfall), sampled from the walk phase
    const hip = -Math.abs(Math.cos(ph)) * 0.02 * walk + Math.sin(ph * 2 + 0.6) * 0.008 * walk;
    // torso twist opposite the stride: whole arm rig yaws a little against the stepping leg
    const twist = Math.sin(ph) * 0.035 * walk * swingAmp;

    for (const side of [1, -1]) {
      const a = side === 1 ? this.R : this.L;
      const isR = side === 1;
      const P = a.pose || (a.pose = {});
      // base: arm pointing forward and slightly inward, rising from the lower corner
      let rx = 0.34 + s.sprint * 0.08;
      let ry = side * (0.1 - s.sprint * 0.05);
      let rz = side * 0.05;
      let px = side * (0.4 - s.sprint * 0.1), py = -0.5 + breathe + hip, pz = -0.1 - s.sprint * 0.02;

      // walk swing: forward/back and up/down, opposite arms alternate
      const w = Math.sin(ph + (isR ? 0 : Math.PI)) * walk * swingAmp;
      rx += w * 0.14 + breathR;
      pz += w * -0.09 * swingAmp;
      py += Math.abs(Math.cos(ph)) * -0.015 * walk + Math.sin(ph * 2) * 0.01 * walk;
      px += Math.cos(ph + (isR ? 0 : Math.PI)) * 0.012 * walk;
      ry += twist;   // counter-rotation against the stride
      rz += -twist * 0.6;

      // airborne
      const lift = st.vy > 0 ? 1 : 0.55;
      rx += s.air * (0.16 * lift + 0.04);
      ry += side * s.air * 0.12;
      py += s.air * 0.05 * lift;
      px += side * s.air * 0.07;

      // flying
      rx += s.fly * 0.12 + Math.sin(t * 1.3 + side) * 0.03 * s.fly;
      ry += side * s.fly * 0.2;
      rz += side * s.fly * 0.25;

      // landing dip (spring, can overshoot upward a little)
      py -= this.landDip * 0.12;
      rx -= this.landDip * 0.3;

      // look lag
      px -= this.lookX * 0.4; py += this.lookY * 0.25;
      ry += this.lookX * 0.6;

      // right arm holds the item toward the centre
      if (isR) { rx += s.held * 0.12; px -= s.held * 0.06; py += s.held * 0.05; ry += s.held * 0.1; }

      // rest pose
      py -= s.rest * 0.85; rx -= s.rest * 0.35; px += side * s.rest * 0.12;

      // smooth the whole base pose through per-axis springs (removes sine snap), keeps a touch of weight
      const tg = [px, py, pz, rx, ry, rz];
      if (!P.v) { P.v = tg.slice(); P.vV = 0; }
      const keys = ['x', 'y', 'z', 'rx', 'ry', 'rz'];
      for (let q = 0; q < 6; q++) { const key = 'p' + keys[q]; if (P[key] === undefined) P[key] = tg[q]; spring(P, key, tg[q], 24, 0.85, dt); }
      let ox = P.px, oy = P.py, oz = P.pz, orx = P.prx, ory = P.pry, orz = P.prz;

      // action pose added after smoothing so it keeps its snap
      if (isR) {
        orx += 0.2 * sc.wind - 0.36 * sc.strike - 0.08 * sc.over;
        ory += -0.45 * sc.strike + 0.1 * sc.wind;
        orz += -0.15 * sc.strike;
        oz += 0.02 * sc.wind - 0.08 * sc.strike - 0.02 * sc.over;
        oy += 0.02 * sc.wind + 0.06 * sc.strike;
      }
      a.pivot.position.set(ox, oy, oz);
      a.pivot.rotation.set(orx, ory, orz, 'YXZ');
      // forearm bend (wrist lags the strike) + hand curl
      a.arm.rotation.x = -0.1 - s.sprint * 0.15 - s.air * 0.05 - (isR ? 0.35 * sc.strike - 0.25 * sc.wind + 0.18 * sc.over : 0);
      const curl = isR && this.heldId ? 1.45 : 0.35 + s.sprint * 0.35 + Math.sin(t * 1.1 + side) * 0.04;
      a.fingers.forEach((f, i) => { f.rotation.x = -curl * (0.8 + (i % 2) * 0.15); });
      a.thumb.rotation.x = -curl * 0.6;
    }
  }

  render(renderer) {
    renderer.clearDepth();
    renderer.render(this.scene, this.cam);
  }
}
