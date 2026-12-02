// EVERGLADE - trees (instanced), grass (instanced, wind), clouds, drifting motes
import * as THREE from './three.module.min.js';
import { mulberry32, SEA, SNOW_BASE } from './world.js';
import { GRID, LOD_SIZES } from './config.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _c = new THREE.Color();

// ---------------- trees ----------------
function jitterGeo(geo, amt, seed) {
  const rng = mulberry32(seed);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < 0.01) continue;
    pos.setX(i, pos.getX(i) + (rng() - 0.5) * amt);
    pos.setZ(i, pos.getZ(i) + (rng() - 0.5) * amt);
  }
  geo.computeVertexNormals();
  return geo;
}

export function pineGeos() {
  const trunk = new THREE.CylinderGeometry(0.16, 0.3, 3.4, 6);
  trunk.translate(0, 1.7, 0);
  const c1 = jitterGeo(new THREE.ConeGeometry(2.2, 4.0, 8), 0.22, 11); c1.translate(0, 3.3, 0);
  const c2 = jitterGeo(new THREE.ConeGeometry(1.75, 3.3, 8), 0.2, 22); c2.translate(0, 5.2, 0);
  const c3 = jitterGeo(new THREE.ConeGeometry(1.1, 2.7, 8), 0.16, 33); c3.translate(0, 6.9, 0);
  return { trunk, canopies: [c1, c2, c3] };
}

export class TreeField {
  constructor(scene, world, capacity) {
    this.scene = scene;
    this.world = world;
    this.capacity = capacity;
    this.map = new Map();
    this.cursor = 0;
    this.dirty = false;
    this.removed = new Set();
    try { const r = JSON.parse(localStorage.getItem('ev-trees-cut') || '[]'); if (Array.isArray(r)) r.forEach((k) => this.removed.add(k)); } catch (e) {}

    const { trunk, canopies } = pineGeos();
    this.trunkMesh = new THREE.InstancedMesh(trunk, new THREE.MeshStandardMaterial({ color: 0x4f3b2a, roughness: 1 }), capacity);
    this.canopyMeshes = canopies.map((g) => new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: false, emissive: 0x1c3013, emissiveIntensity: 0.85 }), capacity));
    for (const m of [this.trunkMesh, ...this.canopyMeshes]) {
      m.count = 0;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.castShadow = true;
      m.frustumCulled = false;
      scene.add(m);
    }
  }

  ensureChunk(cx, cz, lod = 0) {
    const key = lod + ':' + cx + ',' + cz;
    if (this.map.has(key)) return;
    const size = LOD_SIZES[lod];
    const rng = mulberry32((cx * 73856093) ^ (cz * 19349663) ^ (0x9e3779b9 + lod * 7919));
    const list = [];
    const cell = lod === 0 ? 7 : 13;
    const n = Math.ceil(size / cell);
    for (let gz = 0; gz < n; gz++) for (let gx = 0; gx < n; gx++) {
      const wx = cx * size + (gx + rng()) * cell;
      const wz = cz * size + (gz + rng()) * cell;
      const score = this.world.treeScore(wx, wz);
      if (rng() > (score - 0.42) * 0.75) continue;
      const h = this.world.height(wx, wz);
      if (h < SEA + 1.6 || h > SNOW_BASE - 14) continue;
      const e = 1.2;
      const slope = Math.hypot(this.world.height(wx + e, wz) - this.world.height(wx - e, wz),
                               this.world.height(wx, wz + e) - this.world.height(wx, wz - e)) / (2 * e);
      if (slope > 0.55) continue;
      if (lod <= 1 && this.removed.has(Math.round(wx * 2) + ',' + Math.round(wz * 2))) continue;
      list.push({
        x: wx, y: h - 0.15, z: wz,
        s: 0.7 + rng() * 0.85,
        rot: rng() * Math.PI * 2,
        lean: (rng() - 0.5) * 0.09,
        tint: 0.8 + rng() * 0.3,
        shade: rng(),
      });
    }
    this.map.set(key, list);
    this.dirty = true;
  }

  // survival: find the tree trunk nearest to a world point (horizontal), within r
  nearestTree(x, z, r) {
    let best = null, bd = r * r;
    for (const [key, list] of this.map) {
      if (key.charCodeAt(0) !== 48) continue; // lod 0 only
      for (const t of list) {
        const dx = t.x - x, dz = t.z - z, d = dx * dx + dz * dz;
        if (d < bd) { bd = d; best = t; }
      }
    }
    return best;
  }
  cut(t) {
    for (const list of this.map.values()) {
      const i = list.indexOf(t);
      if (i >= 0) { list.splice(i, 1); this.dirty = true; }
    }
    this.removed.add(Math.round(t.x * 2) + ',' + Math.round(t.z * 2));
    try { localStorage.setItem('ev-trees-cut', JSON.stringify([...this.removed].slice(-6000))); } catch (e) {}
  }

  dropFar(px, pz, keep) {
    let dropped = false;
    for (const key of this.map.keys()) {
      const [lodS, coords] = key.split(':');
      const lod = Number(lodS);
      const [cx, cz] = coords.split(',').map(Number);
      const size = LOD_SIZES[lod];
      const d = Math.max(Math.abs(cx - Math.floor(px / size)), Math.abs(cz - Math.floor(pz / size)));
      if (d > keep) { this.map.delete(key); dropped = true; }
    }
    if (dropped) this.dirty = true;
  }

  dispose() {
    for (const m of [this.trunkMesh, ...this.canopyMeshes]) {
      this.scene.remove(m);
      m.geometry.dispose();
      m.material.dispose();
      m.dispose();
    }
    this.map.clear();
  }

  rebuild() {
    if (!this.dirty) return;
    this.dirty = false;
    let i = 0;
    outer:
    for (const list of this.map.values()) {
      for (const t of list) {
        if (i >= this.capacity) break outer;
        _p.set(t.x, t.y, t.z);
        _e.set(t.lean, t.rot, t.lean * 0.7);
        _q.setFromEuler(_e);
        _s.set(t.s, t.s * (0.9 + t.shade * 0.25), t.s);
        _m.compose(_p, _q, _s);
        this.trunkMesh.setMatrixAt(i, _m);
        for (const cm of this.canopyMeshes) cm.setMatrixAt(i, _m);
        _c.setRGB(0.17, 0.33, 0.15, THREE.SRGBColorSpace).lerp(new THREE.Color(0.35, 0.47, 0.22), t.shade);
        _c.multiplyScalar(t.tint);
        for (const cm of this.canopyMeshes) cm.setColorAt(i, _c);
        i++;
      }
    }
    this.trunkMesh.count = i;
    this.trunkMesh.instanceMatrix.needsUpdate = true;
    for (const cm of this.canopyMeshes) { cm.count = i; cm.instanceMatrix.needsUpdate = true; if (cm.instanceColor) cm.instanceColor.needsUpdate = true; }
  }
}

// ---------------- grass ----------------
// InstancedMesh per chunk with Lambert material: real scene lighting, fog and shadow-receive,
// wind sway injected via onBeforeCompile. Per-instance color matches the terrain biome.
function grassMaterial(uniforms) {
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying float vBladeY;')
      .replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
vBladeY = position.y;
#ifdef USE_INSTANCING
  vec4 g_wp0 = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float g_sway = sin(uTime * 1.9 + g_wp0.x * 0.35 + g_wp0.z * 0.27) * 0.6 + sin(uTime * 3.7 + g_wp0.z * 0.9) * 0.25;
  transformed.x += g_sway * 0.20 * position.y;
  transformed.z += g_sway * 0.09 * position.y;
#endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vBladeY;')
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
diffuseColor.rgb *= 0.5 + 0.85 * vBladeY;
diffuseColor.rgb += vec3(0.045, 0.038, 0.0) * vBladeY;`);
  };
  return mat;
}

export class GrassField {
  constructor(scene, world, perChunk, maxChunks) {
    this.scene = scene;
    this.world = world;
    this.perChunk = perChunk;
    this.chunks = new Map();
    this.uniforms = { uTime: { value: 0 } };
    this.mat = grassMaterial(this.uniforms);

    // two crossed tapered triangle blades, y in [0,1]
    const w = 0.09, h = 1.0;
    const tri = [-w, 0, 0, w, 0, 0, 0, h, 0];
    const rot = [0, 0, -w, 0, 0, w, 0, h, 0];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...tri, ...rot]), 3));
    const uv = new Float32Array([0, 0, 1, 0, 0.5, 1, 0, 0, 1, 0, 0.5, 1]);
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 3, 4, 5, 0, 2, 1, 3, 5, 4]), 1));
    // normals straight up so blades take light like the ground beneath them
    const nrm = new Float32Array(18);
    for (let i = 0; i < 6; i++) { nrm[i * 3] = 0; nrm[i * 3 + 1] = 1; nrm[i * 3 + 2] = 0; }
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    this.geo = geo;
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._s = new THREE.Vector3();
    this._p = new THREE.Vector3();
    this._c = new THREE.Color();
  }

  _makeChunkMesh(cx, cz) {
    const size = LOD_SIZES[0];
    const rng = mulberry32((cx * 668265263) ^ (cz * 374761393) ^ 0x51ed27);
    const mesh = new THREE.InstancedMesh(this.geo, this.mat, this.perChunk);
    const col = [0, 0, 0];
    let n = 0;
    let attempts = this.perChunk * 3;
    while (n < this.perChunk && attempts-- > 0) {
      const wx = cx * size + rng() * size;
      const wz = cz * size + rng() * size;
      const mo = this.world.moisture(wx, wz);
      if (rng() > mo * 1.25) continue;
      if (this.world.detail(wx, wz) < 0.4) continue; // clumping
      const h = this.world.height(wx, wz);
      if (h < SEA + 0.9 || h > SNOW_BASE - 8) continue;
      this._p.set(wx, h - 0.04, wz);
      this._e.set(0, rng() * Math.PI, 0);
      this._q.setFromEuler(this._e);
      this._s.set(0.8 + rng() * 0.9, 0.38 + rng() * 0.5, 0.8 + rng() * 0.9);
      this._m.compose(this._p, this._q, this._s);
      mesh.setMatrixAt(n, this._m);
      this.world.biomeColor(wx, wz, h, 0.15, col);
      this._c.setRGB(col[0], col[1], col[2], THREE.SRGBColorSpace);
      this._c.multiplyScalar(0.9 + rng() * 0.35);
      mesh.setColorAt(n, this._c);
      n++;
    }
    mesh.count = n;
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    this.scene.add(mesh);
    return mesh;
  }

  ensureChunk(cx, cz) {
    const key = cx + ',' + cz;
    if (this.chunks.has(key)) return;
    this.chunks.set(key, this._makeChunkMesh(cx, cz));
  }

  dropFar(bcx, bcz, keep) {
    for (const [key, mesh] of this.chunks) {
      const [cx, cz] = key.split(',').map(Number);
      if (Math.max(Math.abs(cx - bcx), Math.abs(cz - bcz)) > keep) {
        this.scene.remove(mesh);
        mesh.dispose();
        this.chunks.delete(key);
      }
    }
  }

  dispose() {
    for (const mesh of this.chunks.values()) {
      this.scene.remove(mesh);
      mesh.dispose();
    }
    this.chunks.clear();
    this.geo.dispose();
    this.mat.dispose();
  }

  update(t) { this.uniforms.uTime.value = t; }
}

// ---------------- clouds ----------------
function makeCloudTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const rng = mulberry32(777);
  for (let i = 0; i < 26; i++) {
    const x = 40 + rng() * 176, y = 78 + rng() * 100;
    const r = 22 + rng() * 42;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const a = 0.10 + rng() * 0.16;
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class CloudField {
  constructor(scene, count) {
    this.scene = scene;
    this.count = count;
    const tex = makeCloudTexture();
    this.mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.85, depthWrite: false, fog: false });
    this.sprites = [];
    const rng = mulberry32(4242);
    for (let i = 0; i < count; i++) {
      const s = new THREE.Sprite(this.mat.clone());
      s.userData = {
        ox: (rng() - 0.5) * 3200, oz: (rng() - 0.5) * 3200,
        y: 260 + rng() * 180,
        sx: 240 + rng() * 400, sy: 55 + rng() * 80,
        speed: 2.5 + rng() * 3.5,
      };
      s.scale.set(s.userData.sx, s.userData.sy, 1);
      s.material.opacity = 0.38 + rng() * 0.22;
      s.renderOrder = 2;
      scene.add(s);
      this.sprites.push(s);
    }
  }
  update(t, camPos, tint) {
    for (const s of this.sprites) {
      const u = s.userData;
      let x = u.ox + camPos.x + t * u.speed;
      let z = u.oz + camPos.z + t * u.speed * 0.4;
      // wrap around camera
      const R = 1800;
      x = camPos.x + (((x - camPos.x) % (2 * R) + 3 * R) % (2 * R)) - R;
      z = camPos.z + (((z - camPos.z) % (2 * R) + 3 * R) % (2 * R)) - R;
      s.position.set(x, u.y, z);
      s.material.color.copy(tint);
    }
  }

  dispose() {
    for (const s of this.sprites) {
      this.scene.remove(s);
      s.material.dispose();
    }
    this.sprites = [];
    if (this.mat.map) this.mat.map.dispose();
    this.mat.dispose();
  }
}

// ---------------- drifting motes ----------------
export class Motes {
  constructor(scene) {
    const N = 150;
    const pos = new Float32Array(N * 3);
    const rng = mulberry32(99);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (rng() - 0.5) * 70;
      pos[i * 3 + 1] = rng() * 5;
      pos[i * 3 + 2] = (rng() - 0.5) * 70;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.mat = new THREE.PointsMaterial({
      color: 0xffe9c0, size: 0.045, transparent: true, opacity: 0.28,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.rngSeeds = new Float32Array(N);
    for (let i = 0; i < N; i++) this.rngSeeds[i] = rng() * 100;
  }
  update(t, camPos) {
    const pos = this.points.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const sd = this.rngSeeds[i];
      pos.array[i * 3 + 1] = 1.3 + Math.sin(t * 0.35 + sd) * 0.8 + Math.sin(sd * 3) * 0.5;
    }
    pos.needsUpdate = true;
    this.points.position.set(camPos.x, Math.max(0, camPos.y - 4.5), camPos.z);
  }
  }
