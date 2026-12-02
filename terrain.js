// EVERGLADE - infinite terrain: LOD quadtree chunks, worker-generated heightmaps,
// skirted geometry, triplanar rock shader, cloud shadows.
import * as THREE from './three.module.min.js';
import { makeWorld, mulberry32 } from './world.js';
import { GRID, LOD_SIZES, WORLD_SEED } from './config.js';

const EDGE = 2; // skirt/gradient ring in grid cells

// ---------------- generation pool (workers with main-thread fallback) ----------------
export class GenPool {
  constructor(seed, workers = 3) {
    this.seed = seed;
    this.nextId = 1;
    this.pending = new Map();
    this.queue = [];
    this.busy = 0;
    this.fallbackWorld = null;
    this.workers = [];
    try {
      for (let i = 0; i < workers; i++) {
        const w = new Worker(new URL('./gen-worker.js', import.meta.url), { type: 'module' });
        w.onmessage = (e) => this._onMsg(e.data);
        w.onerror = () => this._killWorkers();
        w.postMessage({ type: 'init', seed });
        this.workers.push(w);
      }
    } catch (err) {
      this.workers = [];
    }
  }
  _killWorkers() {
    for (const w of this.workers) w.terminate();
    this.workers = [];
    this.busy = 0;
    // requeue in-flight jobs so a dead worker never orphans a chunk
    for (const job of this.pending.values()) this.queue.unshift(job);
    this.pending.clear();
  }
  request(cx, cz, lod, cb) {
    const id = this.nextId++;
    this.queue.push({ id, cx, cz, lod, cb });
  }
  _onMsg(m) {
    if (m.type !== 'chunk') return;
    this.busy--;
    const job = this.pending.get(m.id);
    if (job) { this.pending.delete(m.id); job.cb(m.h); }
  }
  // call each frame; starts up to `budget` generations
  pump(budget = 4) {
    // watchdog: a job silent for >6s means a worker died without an error event
    if (this.workers.length && this.pending.size) {
      const now = performance.now();
      for (const job of this.pending.values()) {
        if (now - job.t0 > 6000) { this._killWorkers(); break; }
      }
    }
    let started = 0;
    while (this.queue.length && started < budget) {
      if (this.workers.length && this.busy >= this.workers.length) break;
      const job = this.queue.shift();
      const size = LOD_SIZES[job.lod];
      if (this.workers.length) {
        this.busy++;
        job.t0 = performance.now();
        this.pending.set(job.id, job);
        this.workers[(job.id % this.workers.length)].postMessage(
          { type: 'gen', id: job.id, cx: job.cx, cz: job.cz, size, grid: GRID, edge: EDGE });
        started++;
      } else {
        if (!this.fallbackWorld) this.fallbackWorld = makeWorld(this.seed);
        const n = GRID + 1 + EDGE * 2;
        const h = new Float32Array(n * n);
        const x0 = job.cx * size, z0 = job.cz * size, step = size / GRID;
        for (let j = 0; j < n; j++) {
          const wz = z0 + (j - EDGE) * step;
          for (let i = 0; i < n; i++) h[j * n + i] = this.fallbackWorld.height(x0 + (i - EDGE) * step, wz);
        }
        job.cb(h);
        started++;
      }
    }
  }
}

// ---------------- terrain material ----------------
export function makeTerrainMaterial(env) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1.0, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = env.timeUniform;
    shader.uniforms.uHorizon = env.horizonUniform;
    shader.uniforms.uCloudDir = env.cloudDirUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(position, 1.0)).xyz;\nvWNormal = normalize(mat3(modelMatrix) * normal);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */`#include <common>
varying vec3 vWPos;
varying vec3 vWNormal;
uniform float uTime;
uniform vec3 uHorizon;
uniform vec2 uCloudDir;
float ev_hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float ev_vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(ev_hash(i), ev_hash(i + vec2(1.0, 0.0)), u.x),
             mix(ev_hash(i + vec2(0.0, 1.0)), ev_hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float ev_fbm3(vec2 p){
  float v = 0.0; float a = 0.5;
  for (int k = 0; k < 3; k++) { v += a * ev_vnoise(p); p *= 2.03; a *= 0.5; }
  return v;
}`)
      .replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
{
  float slope = 1.0 - clamp(vWNormal.y, 0.0, 1.0);
  float rockW = smoothstep(0.44, 0.68, slope) * smoothstep(16.0, 42.0, vWPos.y);
  if (rockW > 0.001) {
    vec3 an = pow(abs(vWNormal), vec3(4.0));
    an /= (an.x + an.y + an.z);
    float sc = 0.16;
    float tx = ev_fbm3(vWPos.zy * sc);
    float ty = ev_fbm3(vWPos.xz * sc);
    float tz = ev_fbm3(vWPos.xy * sc);
    float rock = tx * an.x + ty * an.y + tz * an.z;
    float strata = 0.5 + 0.5 * sin(vWPos.y * 0.35 + rock * 6.0);
    vec3 rockCol = mix(vec3(0.36, 0.34, 0.31), vec3(0.6, 0.57, 0.52), rock * 0.72 + strata * 0.28);
    diffuseColor.rgb = mix(diffuseColor.rgb, rockCol, rockW * 0.92);
  }
  float dtl = ev_vnoise(vWPos.xz * 1.9) * 0.6 + ev_vnoise(vWPos.xz * 0.43) * 0.4;
  diffuseColor.rgb *= 0.86 + 0.26 * dtl;
  diffuseColor.rgb *= 0.93 + 0.14 * ev_hash(floor(vWPos.xz * 6.0));
  float cw = ev_fbm3(vWPos.xz * 0.00115 - uCloudDir * uTime);
  float cloudShadow = mix(1.0, 0.66, smoothstep(0.52, 0.74, cw));
  diffuseColor.rgb *= cloudShadow;
}`)
      .replace('#include <fog_fragment>', /* glsl */`#include <fog_fragment>
if (vWPos.y < -0.5 && gl_FragCoord.z / gl_FragCoord.w > 30.0) {
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uHorizon, 0.3);
}`);
  };
  return mat;
}

// ---------------- geometry builder ----------------
const _col = [0, 0, 0];
const srgb2lin = (v) => Math.pow(Math.min(1, Math.max(0, v)), 2.2);

export function buildChunkGeometry(world, cx, cz, lod, heights) {
  const size = LOD_SIZES[lod];
  const n = GRID + 1 + EDGE * 2;
  const step = size / GRID;
  const x0 = cx * size, z0 = cz * size;
  const inner = GRID + 1;

  const positions = new Float32Array(inner * inner * 3);
  const colors = new Float32Array(inner * inner * 3);
  const uvs = new Float32Array(inner * inner * 2);

  for (let j = 0; j < inner; j++) {
    for (let i = 0; i < inner; i++) {
      const srcJ = j + EDGE, srcI = i + EDGE;
      const h = heights[srcJ * n + srcI];
      const idx = j * inner + i;
      const wx = x0 + i * step, wz = z0 + j * step;
      positions[idx * 3] = wx; positions[idx * 3 + 1] = h; positions[idx * 3 + 2] = wz;
      // slope from heightmap gradient
      const hx = (heights[srcJ * n + srcI + 1] - heights[srcJ * n + srcI - 1]) / (2 * step);
      const hz = (heights[(srcJ + 1) * n + srcI] - heights[(srcJ - 1) * n + srcI]) / (2 * step);
      const ny = 1 / Math.sqrt(hx * hx + hz * hz + 1);
      world.biomeColor(wx, wz, h, 1 - ny, _col);
      colors[idx * 3] = srgb2lin(_col[0]);
      colors[idx * 3 + 1] = srgb2lin(_col[1]);
      colors[idx * 3 + 2] = srgb2lin(_col[2]);
      uvs[idx * 2] = wx; uvs[idx * 2 + 1] = wz;
    }
  }

  // indices with skirts: full edge ring duplicated and dropped
  const quads = GRID * GRID;
  const indices = new Uint32Array(quads * 6 + GRID * 4 * 6);
  let k = 0;
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      const a = j * inner + i, b = a + 1, c = a + inner, d = c + 1;
      indices[k++] = a; indices[k++] = c; indices[k++] = b;
      indices[k++] = b; indices[k++] = c; indices[k++] = d;
    }
  }
  // skirt vertices appended after inner block
  const skirtBase = inner * inner;
  const posArr = positions, colArr = colors, uvArr = uvs;
  // grow arrays
  const skirtCount = (GRID + 1) * 4;
  const P = new Float32Array((skirtBase + skirtCount) * 3);
  const Cl = new Float32Array((skirtBase + skirtCount) * 3);
  const U = new Float32Array((skirtBase + skirtCount) * 2);
  P.set(posArr); Cl.set(colArr); U.set(uvArr);
  // Skirts seal the gaps between chunks (LOD borders especially). They hang
  // straight down at the true border line and slant slightly OUTWARD as they
  // drop. An inward-inset skirt leaves a see-through slit under the edge lip
  // when the neighbor's surface sits lower (the classic chunk crack). The
  // outward slant keeps two same-LOD neighbors' curtains from overlapping,
  // which would z-fight.
  const drop = size * 0.10 + 8;
  const outset = step * 0.6;
  let sv = skirtBase;
  const addSkirtEdge = (edgeIdxFn, outX, outZ) => {
    const start = sv;
    for (let t = 0; t <= GRID; t++) {
      const src = edgeIdxFn(t);
      const dst = start + t;
      P[dst * 3] = P[src * 3] + outX * outset;
      P[dst * 3 + 1] = P[src * 3 + 1] - drop;
      P[dst * 3 + 2] = P[src * 3 + 2] + outZ * outset;
      Cl[dst * 3] = Cl[src * 3]; Cl[dst * 3 + 1] = Cl[src * 3 + 1]; Cl[dst * 3 + 2] = Cl[src * 3 + 2];
      U[dst * 2] = U[src * 2]; U[dst * 2 + 1] = U[src * 2 + 1];
      if (t < GRID) {
        const srcA = edgeIdxFn(t), srcB = edgeIdxFn(t + 1);
        const dstA = start + t, dstB = start + t + 1;
        indices[k++] = srcA; indices[k++] = dstA; indices[k++] = srcB;
        indices[k++] = srcB; indices[k++] = dstA; indices[k++] = dstB;
      }
    }
    sv += GRID + 1;
  };
  addSkirtEdge((t) => t, 0, -1);                           // top row (j=0)
  addSkirtEdge((t) => GRID * inner + t, 0, 1);             // bottom row (j=GRID)
  addSkirtEdge((t) => t * inner, -1, 0);                   // left col (i=0)
  addSkirtEdge((t) => t * inner + GRID, 1, 0);             // right col (i=GRID)

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(Cl, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  geo.setIndex(new THREE.BufferAttribute(indices.subarray(0, k), 1));

  // Normals from the heightfield gradient (central differences) over the FULL
  // sample grid including the edge ring, then two 3x3 smoothing passes to keep
  // fold creases soft. Every input is a world-space sample, so a border vertex
  // gets the identical normal from both chunks that share it. Per-chunk
  // computeVertexNormals averaged faces only inside each chunk, which made
  // border normals differ between neighbors - the visible chunk-grid seams.
  const nrmArr = new Float32Array((skirtBase + skirtCount) * 3);
  {
    const gn = new Float32Array(n * n * 3);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const il = i > 0 ? i - 1 : 0, ir = i < n - 1 ? i + 1 : n - 1;
        const jt = j > 0 ? j - 1 : 0, jb = j < n - 1 ? j + 1 : n - 1;
        const hx = (heights[j * n + ir] - heights[j * n + il]) / ((ir - il) * step);
        const hz = (heights[jb * n + i] - heights[jt * n + i]) / ((jb - jt) * step);
        const d = (j * n + i) * 3;
        const inv = 1 / Math.hypot(hx, 1, hz);
        gn[d] = -hx * inv; gn[d + 1] = inv; gn[d + 2] = -hz * inv;
      }
    }
    for (let pass = 0; pass < 2; pass++) {
      const tmp = gn.slice();
      for (let j = 1; j < n - 1; j++) {
        for (let i = 1; i < n - 1; i++) {
          let nx = 0, ny = 0, nz = 0;
          for (let dj = -1; dj <= 1; dj++) {
            for (let di = -1; di <= 1; di++) {
              const s = ((j + dj) * n + (i + di)) * 3;
              nx += tmp[s]; ny += tmp[s + 1]; nz += tmp[s + 2];
            }
          }
          const d = (j * n + i) * 3;
          const l = Math.hypot(nx, ny, nz) || 1;
          gn[d] = nx / l; gn[d + 1] = ny / l; gn[d + 2] = nz / l;
        }
      }
    }
    for (let j = 0; j < inner; j++) {
      for (let i = 0; i < inner; i++) {
        const s = ((j + EDGE) * n + (i + EDGE)) * 3;
        const d = (j * inner + i) * 3;
        nrmArr[d] = gn[s]; nrmArr[d + 1] = gn[s + 1]; nrmArr[d + 2] = gn[s + 2];
      }
    }
    // skirt walls take light like the ground so LOD gaps never read as black gashes
    for (let vi = skirtBase; vi < skirtBase + skirtCount; vi++) {
      nrmArr[vi * 3] = 0; nrmArr[vi * 3 + 1] = 1; nrmArr[vi * 3 + 2] = 0;
    }
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(nrmArr, 3));
  geo.computeBoundingSphere();
  return geo;
}

// ---------------- chunk manager ----------------
export class TerrainStreamer {
  constructor(scene, world, pool, material, quality) {
    this.scene = scene;
    this.world = world;
    this.pool = pool;
    this.material = material;
    this.rings = quality.rings;
    this.chunks = new Map(); // key -> {mesh, lod, cx, cz}
    this.inflight = new Map();
    this.lastCx = 1e9; this.lastCz = 1e9;
    this.readyCount = 0;
    this.onChunkReady = null;
  }
  key(lod, cx, cz) { return lod + ':' + cx + ':' + cz; }

  update(px, pz) {
    const base = LOD_SIZES[0];
    const bcx = Math.floor(px / base), bcz = Math.floor(pz / base);
    if (bcx === this.lastCx && bcz === this.lastCz) return;
    this.lastCx = bcx; this.lastCz = bcz;

    const needed = new Map(); // key -> {lod,cx,cz,dist}
    // LOD0 fine grid
    const R0 = this.rings[0];
    for (let dz = -R0; dz <= R0; dz++) for (let dx = -R0; dx <= R0; dx++) {
      const cx = bcx + dx, cz = bcz + dz;
      needed.set(this.key(0, cx, cz), { lod: 0, cx, cz, dist: Math.hypot(dx, dz) });
    }
    // coarser LODs
    for (let lod = 1; lod < LOD_SIZES.length; lod++) {
      const size = LOD_SIZES[lod];
      const R = this.rings[lod];
      const ccx = Math.floor(px / size), ccz = Math.floor(pz / size);
      for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
        const cx = ccx + dx, cz = ccz + dz;
        // skip area already covered by finer LOD
        const finer = LOD_SIZES[lod - 1];
        const fx = Math.floor((cx * size) / finer), fz = Math.floor((cz * size) / finer);
        const fw = size / finer;
        const covCx = Math.floor(px / finer), covCz = Math.floor(pz / finer);
        let covered = true;
        for (let j = 0; j < fw && covered; j++) for (let i = 0; i < fw && covered; i++) {
          if (Math.abs(fx + i - covCx) > this.rings[lod - 1] || Math.abs(fz + j - covCz) > this.rings[lod - 1]) covered = false;
        }
        if (covered) continue;
        needed.set(this.key(lod, cx, cz), { lod, cx, cz, dist: Math.hypot(dx, dz) * lod });
      }
    }

    // remove stale
    for (const [key, chunk] of this.chunks) {
      if (!needed.has(key)) {
        this.scene.remove(chunk.mesh);
        chunk.mesh.geometry.dispose();
        this.chunks.delete(key);
      }
    }
    for (const key of this.inflight.keys()) {
      if (!needed.has(key)) this.inflight.delete(key);
    }

    // request missing, nearest first
    const want = [...needed.values()].filter((n) => !this.chunks.has(this.key(n.lod, n.cx, n.cz)) && !this.inflight.has(this.key(n.lod, n.cx, n.cz)));
    want.sort((a, b) => a.dist - b.dist);
    for (const n of want) {
      const key = this.key(n.lod, n.cx, n.cz);
      this.inflight.set(key, true);
      this.pool.request(n.cx, n.cz, n.lod, (h) => {
        this.inflight.delete(key);
        if (this.chunks.has(key)) return;
        // ensure still needed
        const geo = buildChunkGeometry(this.world, n.cx, n.cz, n.lod, h);
        const mesh = new THREE.Mesh(geo, this.material);
        mesh.receiveShadow = true;
        mesh.castShadow = n.lod === 0;
        // seat coarser LODs slightly lower so overlapping finer chunks always win depth
        mesh.position.y = n.lod === 0 ? 0 : -0.3 * Math.pow(2, n.lod);
        mesh.matrixAutoUpdate = false;
        mesh.updateMatrix();
        this.scene.add(mesh);
        this.chunks.set(key, { mesh, lod: n.lod, cx: n.cx, cz: n.cz });
        this.readyCount++;
        if (this.onChunkReady) this.onChunkReady(n.cx, n.cz, n.lod);
      });
    }
  }

  // count ready LOD0 chunks near a point (for spawn readiness)
  readyNear(px, pz, r = 2) {
    const base = LOD_SIZES[0];
    const bcx = Math.floor(px / base), bcz = Math.floor(pz / base);
    let n = 0, total = (2 * r + 1) * (2 * r + 1);
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (this.chunks.has(this.key(0, bcx + dx, bcz + dz))) n++;
    }
    return n / total;
  }
}
