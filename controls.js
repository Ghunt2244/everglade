// EVERGLADE - first-person controls: pointer lock, WASD, sprint, jump, fly, touch
import * as THREE from './three.module.min.js';

export class Controls {
  constructor(camera, dom, world) {
    this.camera = camera;
    this.dom = dom;
    this.world = world;
    this.yaw = 0;
    this.pitch = 0;
    this.keys = new Set();
    this.fly = false;
    this.vel = new THREE.Vector3();
    this.grounded = false;
    this.eyeHeight = 1.7;
    this.bobPhase = 0;
    this.bobAmp = 0;
    this.locked = false;
    this.enabled = false;
    this.invertY = false;
    this._bobApplied = new THREE.Vector3();
    this.onEscape = null;
    this.groundFn = null;   // (x, z, feetY) -> ground height (terrain + built floors)
    this.collide = null;    // (pos, feetY) -> pushes pos out of walls
    this.canSprint = true;
    this.speedMul = 1;
    this.frozen = false;
    this.onKey = null;
    this.touch = { moveId: -1, lookId: -1, mx: 0, mz: 0, lx: 0, ly: 0 };

    document.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (this.onKey) this.onKey(e.code);
    });
    document.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    this._dragging = false;
    dom.addEventListener('mousedown', (e) => { if (!this.locked && this.enabled) { this._dragging = true; this._dragX = e.clientX; this._dragY = e.clientY; } });
    document.addEventListener('mouseup', () => { this._dragging = false; });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) {
        if (!this._dragging) return;
        this.yaw -= (e.clientX - this._dragX) * 0.004;
        this.pitch -= (e.clientY - this._dragY) * 0.004 * (this.invertY ? -1 : 1);
        this.pitch = Math.max(-1.53, Math.min(1.53, this.pitch));
        this._dragX = e.clientX; this._dragY = e.clientY;
        return;
      }
      this.yaw -= e.movementX * 0.0021;
      this.pitch -= e.movementY * 0.0021 * (this.invertY ? -1 : 1);
      this.pitch = Math.max(-1.53, Math.min(1.53, this.pitch));
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.dom;
      if (!this.locked && this.onEscape) this.onEscape();
    });

    // touch
    const joy = document.getElementById('joy');
    const knob = joy.querySelector('.ev-knob');
    const jumpBtn = document.getElementById('jump-btn');
    const joyRect = () => joy.getBoundingClientRect();
    dom.addEventListener('touchstart', (e) => {
      for (const t of e.changedTouches) {
        if (t.clientX < (dom.clientWidth || innerWidth) * 0.45 && this.touch.moveId < 0) {
          this.touch.moveId = t.identifier;
        } else if (this.touch.lookId < 0) {
          this.touch.lookId = t.identifier;
          this.touch.lx = t.clientX; this.touch.ly = t.clientY;
        }
      }
      e.preventDefault();
    }, { passive: false });
    const applyMove = (t) => {
      const r = joyRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let dx = (t.clientX - cx) / (r.width / 2), dy = (t.clientY - cy) / (r.height / 2);
      const len = Math.hypot(dx, dy);
      if (len > 1) { dx /= len; dy /= len; }
      this.touch.mx = dx; this.touch.mz = dy;
      knob.style.transform = `translate(${dx * 34}px, ${dy * 34}px)`;
    };
    // touches landing directly on the joystick overlay never reach the canvas:
    // give the joystick its own handlers so pressing it always drives movement
    joy.addEventListener('touchstart', (e) => {
      for (const t of e.changedTouches) {
        if (this.touch.moveId < 0) { this.touch.moveId = t.identifier; applyMove(t); }
      }
      e.preventDefault(); e.stopPropagation();
    }, { passive: false });
    joy.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.touch.moveId) applyMove(t);
      }
      e.preventDefault(); e.stopPropagation();
    }, { passive: false });
    const endJoyTouch = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.touch.moveId) {
          this.touch.moveId = -1; this.touch.mx = 0; this.touch.mz = 0;
          knob.style.transform = '';
        }
      }
    };
    joy.addEventListener('touchend', endJoyTouch);
    joy.addEventListener('touchcancel', endJoyTouch);
    dom.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.touch.moveId) {
          applyMove(t);
        } else if (t.identifier === this.touch.lookId) {
          this.yaw -= (t.clientX - this.touch.lx) * 0.0052;
          this.pitch -= (t.clientY - this.touch.ly) * 0.0052 * (this.invertY ? -1 : 1);
          this.pitch = Math.max(-1.53, Math.min(1.53, this.pitch));
          this.touch.lx = t.clientX; this.touch.ly = t.clientY;
        }
      }
      e.preventDefault();
    }, { passive: false });
    const endTouch = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.touch.moveId) {
          this.touch.moveId = -1; this.touch.mx = 0; this.touch.mz = 0;
          knob.style.transform = '';
        }
        if (t.identifier === this.touch.lookId) this.touch.lookId = -1;
      }
    };
    dom.addEventListener('touchend', endTouch);
    dom.addEventListener('touchcancel', endTouch);
    jumpBtn.addEventListener('touchstart', (e) => { this._jumpQueued = true; e.preventDefault(); }, { passive: false });
  }

  requestLock() {
    if ('ontouchstart' in window && navigator.maxTouchPoints > 0 && !window.matchMedia('(pointer:fine)').matches) return;
    try { const r = this.dom.requestPointerLock?.(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* headless */ }
  }

  _swimCheck(gnd) {
    const depth = 0 - gnd(this.camera.position.x, this.camera.position.z);
    this.swimming = this.swimming ? depth > 1.0 : depth > 1.25;
    return this.swimming;
  }

  update(dt) {
    if (!this.enabled) return;
    dt = Math.max(0, Math.min(dt, 1 / 20));
    const cam = this.camera;
    const gnd = (x, z) => (this.groundFn ? this.groundFn(x, z, cam.position.y - this.eyeHeight) : this.world.height(x, z));
    cam.position.sub(this._bobApplied);
    this._bobApplied.set(0, 0, 0);
    const k = this.keys;
    let fx = 0, fz = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) fz += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) fz -= 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) fx -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) fx += 1;
    fx += this.touch.mx; fz -= this.touch.mz;
    const len = Math.hypot(fx, fz);
    if (len > 1) { fx /= len; fz /= len; }
    const sprint = (k.has('ShiftLeft') || k.has('ShiftRight')) && this.canSprint;

    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const dirX = (-sin * fz + cos * fx);
    const dirZ = (-cos * fz - sin * fx);


    if (this.fly) {
      const spd = sprint ? 52 : 17;
      let vy = 0;
      if (k.has('Space')) vy += 1;
      if (k.has('KeyC') || k.has('ControlLeft')) vy -= 1;
      cam.position.x += dirX * spd * dt;
      cam.position.z += dirZ * spd * dt;
      cam.position.y += vy * spd * dt;
      this.vel.set(0, 0, 0);
      this.bobAmp = 0;
    } else if (this._swimCheck(gnd)) {
      const gh = gnd(cam.position.x, cam.position.z);
      const spd = sprint ? 4.4 : 3.0;
      this._st = (this._st || 0) + dt;
      this.vel.x += (dirX * spd - this.vel.x) * Math.min(1, 4 * dt);
      this.vel.z += (dirZ * spd - this.vel.z) * Math.min(1, 4 * dt);
      const surfY = 0.55 + Math.sin(this._st * 1.6) * 0.04;
      let tvy = Math.max(-1.6, Math.min(1.6, (surfY - cam.position.y) * 2.2));
      if (k.has('Space') || this._jumpQueued) tvy = 3.0;
      if (k.has('KeyC') || k.has('ControlLeft')) tvy = -3.0;
      this._jumpQueued = false;
      this.vel.y += (tvy - this.vel.y) * Math.min(1, 5 * dt);
      cam.position.x += this.vel.x * dt;
      cam.position.z += this.vel.z * dt;
      cam.position.y += this.vel.y * dt;
      if (cam.position.y > 0.62) { cam.position.y = 0.62; if (this.vel.y > 0) this.vel.y = 0; }
      if (cam.position.y < gh + 0.45) { cam.position.y = gh + 0.45; if (this.vel.y < 0) this.vel.y = 0; }
      this.grounded = false;
      this.bobAmp = 0.5; this.bobPhase += dt * 1.4;
      this.breathing = cam.position.y > -0.05;
    } else {
      this.swimming = false; this.breathing = true;
      const spd = (sprint ? 11.5 : 5.4) * this.speedMul;
      const accel = this.grounded ? 40 : 12;
      this.vel.x += (dirX * spd - this.vel.x) * Math.min(1, accel * dt);
      this.vel.z += (dirZ * spd - this.vel.z) * Math.min(1, accel * dt);
      this.vel.y -= 23 * dt;
      if ((k.has('Space') || this._jumpQueued) && this.grounded) {
        this.vel.y = 8.2;
        this.grounded = false;
      }
      this._jumpQueued = false;
      cam.position.x += this.vel.x * dt;
      cam.position.z += this.vel.z * dt;
      cam.position.y += this.vel.y * dt;
      if (this.collide) this.collide(cam.position, cam.position.y - this.eyeHeight);
      const floor = gnd(cam.position.x, cam.position.z) + this.eyeHeight;
      if (cam.position.y <= floor) {
        if (!this.grounded && this.vel.y < -4) this._dipV = (this._dipV || 0) + Math.max(-1, this.vel.y / 14) * 3.2;
        cam.position.y = floor;
        this.vel.y = 0;
        this.grounded = true;
      } else if (cam.position.y > floor + 0.05) {
        this.grounded = false;
      }
      // head bob
      const hSpeed = Math.hypot(this.vel.x, this.vel.z);
      const target = this.grounded ? Math.min(1, hSpeed / 5) : 0;
      this.bobAmp += (target - this.bobAmp) * Math.min(1, 8 * dt);
      this.bobPhase += hSpeed * dt * 1.65;
    }

    if (this.fly && this.collide) this.collide(cam.position, cam.position.y - this.eyeHeight);
    // camera landing dip: a damped spring (weight), plus a slow breathing sway when standing still
    { const n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n; let x = this._dip || 0, v = this._dipV || 0;
      for (let i = 0; i < n; i++) { v += (190 * (0 - x) - 2 * 0.4 * 13.8 * v) * h; x += v * h; }
      this._dip = x; this._dipV = v; this._br = (this._br || 0) + dt; }
    const idleK = 1 - Math.min(1, this.bobAmp * 2);
    const bobY = Math.sin(this.bobPhase * 2) * 0.045 * this.bobAmp + (this._dip || 0) * 0.16 + Math.sin(this._br * 1.6) * 0.004 * idleK;
    const bobX = Math.cos(this.bobPhase) * 0.03 * this.bobAmp;
    cam.rotation.order = 'YXZ';
    cam.rotation.y = this.yaw;
    cam.rotation.x = this.pitch;
    cam.rotation.z = Math.sin(this.bobPhase) * 0.0035 * this.bobAmp;
    const bx = bobX * Math.cos(this.yaw), bz = -bobX * Math.sin(this.yaw);
    cam.position.x += bx; cam.position.y += bobY; cam.position.z += bz;
    this._bobApplied.set(bx, bobY, bz);
  }
}
