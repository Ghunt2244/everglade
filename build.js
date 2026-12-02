// EVERGLADE - base building (grid snapped, Rust-style): foundations, walls, doorways with doors,
// roofs, road tiles, campfires, lean-tos, beds and chests. Persists per device.
import * as THREE from './three.module.min.js';
import { ITEMS, iconURL } from './items.js';
import { SEA } from './world.js';
import { sfx } from './survival.js';
const COOK_MS = 10000;

export const G = 4;           // grid size (metres)
const WALL_H = 2.8, WALL_T = 0.24, STEP = 0.75, PR = 0.38;
const KEY = 'ev-build-v1';

// ---------- shared materials ----------
function plankTexture(base, line, seed) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 4; i++) {
    const y = i * 32;
    g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,235,200'},${0.05 + rnd() * 0.08})`;
    g.fillRect(0, y, 128, 32);
    g.fillStyle = line; g.fillRect(0, y, 128, 2);
    for (let k = 0; k < 9; k++) { g.fillStyle = `rgba(60,35,15,${0.05 + rnd() * 0.12})`; g.fillRect(rnd() * 128, y + 3 + rnd() * 26, 20 + rnd() * 60, 1); }
    const bx = rnd() * 100; g.fillStyle = 'rgba(40,24,10,.35)'; g.fillRect(bx, y, 2, 32); // plank end joint
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function brickTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#6f6f69'; g.fillRect(0, 0, 128, 128);
  let sd = 7; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let r = 0; r < 4; r++) for (let k = 0; k < 2; k++) {
    const x = k * 64 + (r % 2) * 32 - 32, y = r * 32;
    const v = 120 + rnd() * 50; g.fillStyle = `rgb(${v},${v},${v - 4})`; g.fillRect(x + 2, y + 2, 60, 28);
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x + 2, y + 22, 60, 8);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
let M = null;
function mats() {
  if (M) return M;
  M = {
    plank: new THREE.MeshStandardMaterial({ map: plankTexture('#b98c55', 'rgba(50,30,12,.7)', 11), roughness: 0.92 }),
    dark: new THREE.MeshStandardMaterial({ map: plankTexture('#7a5430', 'rgba(30,18,8,.7)', 23), roughness: 0.95 }),
    roof: new THREE.MeshStandardMaterial({ map: plankTexture('#7b5237', 'rgba(25,14,8,.8)', 37), roughness: 0.95 }),
    door: new THREE.MeshStandardMaterial({ map: plankTexture('#cfa468', 'rgba(60,35,14,.7)', 51), roughness: 0.9 }),
    stone: new THREE.MeshStandardMaterial({ color: 0x8f8f88, roughness: 1, flatShading: true }),
    log: new THREE.MeshStandardMaterial({ color: 0x5d4128, roughness: 1 }),
    hide: new THREE.MeshStandardMaterial({ color: 0x9c6f48, roughness: 1, side: THREE.DoubleSide }),
    fire: new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.92 }),
    fire2: new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.95 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x4a4d52, roughness: 0.5, metalness: 0.6 }),
    cloth: new THREE.MeshStandardMaterial({ color: 0xb9535c, roughness: 1 }),
    pillow: new THREE.MeshStandardMaterial({ color: 0xeee8dc, roughness: 1 }),
    brick: new THREE.MeshStandardMaterial({ map: brickTexture(), roughness: 1 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xa8dcef, roughness: 0.1, transparent: true, opacity: 0.32, metalness: 0.1 }),
    soil: new THREE.MeshStandardMaterial({ color: 0x3b2a1a, roughness: 1 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x4f9a43, roughness: 1, flatShading: true }),
    lamp: new THREE.MeshBasicMaterial({ color: 0xffd27a }),
    road: new THREE.MeshStandardMaterial({ color: 0xa79f8c, roughness: 1, flatShading: true, vertexColors: true }),
  };
  return M;
}
const ghostMat = { ok: new THREE.MeshBasicMaterial({ color: 0x59d68a, transparent: true, opacity: 0.42, depthWrite: false }),
                   bad: new THREE.MeshBasicMaterial({ color: 0xe0505a, transparent: true, opacity: 0.42, depthWrite: false }) };

function boxMesh(w, h, d, mat, x, y, z, repeat = 2) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; // per face (+x,-x,+y,-y,+z,-z)
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i;
    uv.setXY(k, uv.getX(k) * dims[f][0] / repeat, uv.getY(k) * dims[f][1] / repeat);
  }
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}

// ---------- piece factories: return { group, boxes:[{x0,x1,y0,y1,z0,z1}], floor? } ----------
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const bx = (cx, cy, cz, w, h, d) => ({ x0: cx - w / 2, x1: cx + w / 2, y0: cy - h / 2, y1: cy + h / 2, z0: cz - d / 2, z1: cz + d / 2 });
const rotBox = (b, cx, cz, r) => { // rotate AABB around (cx,cz) by r*90deg
  let { x0, x1, z0, z1 } = b;
  for (let i = 0; i < r; i++) { const n = { x0: cx - (z1 - cz), x1: cx - (z0 - cz), z0: cz + (x0 - cx), z1: cz + (x1 - cx) }; x0 = n.x0; x1 = n.x1; z0 = n.z0; z1 = n.z1; }
  return { x0, x1, z0, z1, y0: b.y0, y1: b.y1 };
};

function build(type, rec, world) {
  const m = mats();
  const g = new THREE.Group();
  const boxes = [];
  const out = { group: g, boxes, floor: null, dyn: null };
  const cx = rec.x, cz = rec.z;
  if (type === 'foundation') {
    const top = rec.y, bot = rec.y - rec.h, hh = top - bot;
    g.add(boxMesh(G, hh, G, m.plank, cx, (top + bot) / 2, cz));
    // edge trim
    g.add(boxMesh(G + 0.12, 0.14, 0.22, m.dark, cx, top - 0.07, cz - G / 2 + 0.05));
    g.add(boxMesh(G + 0.12, 0.14, 0.22, m.dark, cx, top - 0.07, cz + G / 2 - 0.05));
    g.add(boxMesh(0.22, 0.14, G - 0.3, m.dark, cx - G / 2 + 0.05, top - 0.07, cz));
    g.add(boxMesh(0.22, 0.14, G - 0.3, m.dark, cx + G / 2 - 0.05, top - 0.07, cz));
    boxes.push({ x0: cx - G / 2, x1: cx + G / 2, z0: cz - G / 2, z1: cz + G / 2, y0: bot, y1: top });
    out.floor = { x0: cx - G / 2, x1: cx + G / 2, z0: cz - G / 2, z1: cz + G / 2, top };
  } else if (type === 'wall' || type === 'doorway' || type === 'window') {
    const FM = rec.m === 's' ? m.brick : m.plank;
    const along = rec.s === 0; // along X when s==0
    const top = rec.y + WALL_H, bot = rec.y - rec.h, hh = top - bot, cy = (top + bot) / 2;
    const place = (w, h, d, mat, ox, oy, oz) => { // helper in local (length, y, thickness) coords
      const mesh = boxMesh(along ? w : d, h, along ? d : w, mat, cx + (along ? ox : oz), oy, cz + (along ? oz : ox));
      g.add(mesh); return mesh;
    };
    const lbox = (w, y0, y1, ox) => { const b = along ? bx(cx + ox, (y0 + y1) / 2, cz, w, y1 - y0, WALL_T) : bx(cx, (y0 + y1) / 2, cz + ox, WALL_T, y1 - y0, w); boxes.push(b); return b; };
    if (type === 'wall') {
      place(G, hh, WALL_T, FM, 0, cy, 0);
      lbox(G, bot, top, 0);
    } else if (type === 'window') {
      const gap = 1.3, side = (G - gap) / 2, y0 = rec.y + 0.95, y1 = rec.y + 2.0;
      place(side, hh, WALL_T, FM, -(gap / 2 + side / 2), cy, 0);
      place(side, hh, WALL_T, FM, gap / 2 + side / 2, cy, 0);
      place(gap, y0 - bot, WALL_T, FM, 0, (y0 + bot) / 2, 0);
      place(gap, top - y1, WALL_T, FM, 0, (top + y1) / 2, 0);
      lbox(side, bot, top, -(gap / 2 + side / 2)); lbox(side, bot, top, gap / 2 + side / 2); lbox(gap, bot, y0, 0); lbox(gap, y1, top, 0);
      lbox(gap, y0, y1, 0);
      // glass, frame and muntins
      place(gap, y1 - y0, 0.04, m.glass, 0, (y0 + y1) / 2, 0);
      place(gap + 0.14, 0.09, WALL_T + 0.12, m.dark, 0, y0 + 0.02, 0); place(gap + 0.14, 0.09, WALL_T + 0.12, m.dark, 0, y1 - 0.02, 0);
      place(0.09, y1 - y0, WALL_T + 0.12, m.dark, -gap / 2 - 0.02, (y0 + y1) / 2, 0); place(0.09, y1 - y0, WALL_T + 0.12, m.dark, gap / 2 + 0.02, (y0 + y1) / 2, 0);
      place(0.05, y1 - y0, 0.07, m.dark, 0, (y0 + y1) / 2, 0); place(gap, 0.05, 0.07, m.dark, 0, (y0 + y1) / 2, 0);
      place(gap + 0.3, 0.07, 0.3, m.dark, 0, y0 - 0.02, along ? 0.1 : -0.1);
    } else {
      const gap = 1.35, side = (G - gap) / 2, doorH = 2.15;
      place(side, hh, WALL_T, FM, -(gap / 2 + side / 2), cy, 0);
      place(side, hh, WALL_T, FM, gap / 2 + side / 2, cy, 0);
      place(gap, top - (rec.y + doorH), WALL_T, FM, 0, (top + rec.y + doorH) / 2, 0);
      lbox(side, bot, top, -(gap / 2 + side / 2)); lbox(side, bot, top, gap / 2 + side / 2);
      lbox(gap, rec.y + doorH, top, 0);
      // door panel on a hinge
      const hinge = new THREE.Group();
      const hx = -gap / 2 + 0.03;
      hinge.position.set(cx + (along ? hx : 0), rec.y, cz + (along ? 0 : hx));
      const panel = boxMesh(along ? gap - 0.06 : 0.07, doorH - 0.04, along ? 0.07 : gap - 0.06, m.door, along ? (gap - 0.06) / 2 : 0, (doorH - 0.04) / 2 + 0.02, along ? 0 : (gap - 0.06) / 2);
      hinge.add(panel);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), m.metal);
      knob.position.set(along ? gap - 0.2 : 0.07, 1.05, along ? 0.07 : gap - 0.2); hinge.add(knob);
      g.add(hinge);
      out.dyn = { hinge, along, gap, doorH, cx, cz, y: rec.y };
      out.doorBox = along ? bx(cx, rec.y + doorH / 2, cz, gap, doorH, 0.12) : bx(cx, rec.y + doorH / 2, cz, 0.12, doorH, gap);
      if (!rec.o) boxes.push(out.doorBox);
      hinge.rotation.y = rec.o ? (along ? -1.75 : 1.75) : 0;
    }
    // frame posts + top beam
    const lw = (a, h, mat, ox, oy) => place(a, h, WALL_T + 0.1, mat, ox, oy, 0);
    lw(0.26, hh, m.dark, -G / 2 + 0.13, cy); lw(0.26, hh, m.dark, G / 2 - 0.13, cy);
    lw(G, 0.22, m.dark, 0, top - 0.11);
    if (type === 'wall') lw(G, 0.16, m.dark, 0, rec.y + 1.35);
  } else if (type === 'roof') {
    const y = rec.y + WALL_H;
    g.add(boxMesh(G + 0.3, 0.2, G + 0.3, m.roof, cx, y + 0.1, cz));
    for (let i = -1; i <= 1; i++) g.add(boxMesh(0.16, 0.18, G, m.dark, cx + i * G * 0.36, y - 0.09, cz));
    boxes.push({ x0: cx - G / 2 - 0.15, x1: cx + G / 2 + 0.15, z0: cz - G / 2 - 0.15, z1: cz + G / 2 + 0.15, y0: y - 0.05, y1: y + 0.2 });
    out.floor = { x0: cx - G / 2 - 0.15, x1: cx + G / 2 + 0.15, z0: cz - G / 2 - 0.15, z1: cz + G / 2 + 0.15, top: y + 0.2 };
  } else if (type === 'road') {
    const N = 6, x0 = rec.gx * G, z0 = rec.gz * G;
    const pos = [], col = [], idx = [];
    const rng = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7 + rec.gx * 9.3 + rec.gz * 4.1) * 43758.5; return v - Math.floor(v); };
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const x = x0 + i * G / N, z = z0 + j * G / N;
      pos.push(x, world.height(x, z) + 0.07, z);
      const v = 0.82 + rng(i, j) * 0.2; col.push(0.66 * v, 0.62 * v, 0.54 * v);
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; idx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, m.road); mesh.receiveShadow = true; g.add(mesh);
    // edge cobbles
    const cg = new THREE.DodecahedronGeometry(0.16, 0);
    for (let k = 0; k < 10; k++) {
      const t = rng(k, 3) * G, side = k % 4;
      const x = side === 0 ? x0 + t : side === 1 ? x0 + G - 0.1 : side === 2 ? x0 + t : x0 + 0.1;
      const z = side === 0 ? z0 + 0.1 : side === 1 ? z0 + t : side === 2 ? z0 + G - 0.1 : z0 + t;
      const c = new THREE.Mesh(cg, m.stone); c.position.set(x, world.height(x, z) + 0.1, z); c.scale.set(1, 0.5, 1); c.rotation.y = k; c.receiveShadow = true; g.add(c);
    }
  } else if (type === 'fence') {
    const along = rec.s === 0, H = 1.15;
    const P = (w, h, d, mat, ox, oy) => { const mm = boxMesh(along ? w : d, h, along ? d : w, mat, cx + (along ? ox : 0), rec.y + oy, cz + (along ? 0 : ox)); g.add(mm); };
    for (const ox of [-G / 2 + 0.1, -G / 4, 0, G / 4, G / 2 - 0.1]) P(0.14, H, 0.14, m.dark, ox, H / 2);
    P(G, 0.1, 0.07, m.plank, 0, H * 0.82); P(G, 0.1, 0.07, m.plank, 0, H * 0.45); P(G, 0.1, 0.07, m.plank, 0, H * 0.14);
    boxes.push(along ? bx(cx, rec.y + H / 2, cz, G, H, 0.16) : bx(cx, rec.y + H / 2, cz, 0.16, H, G));
  } else if (type === 'stairs' || type === 'ramp') {
    const r = rec.r || 0, N = type === 'stairs' ? 8 : 7, RISE = type === 'stairs' ? 3.0 : 1.4;
    const grp = new THREE.Group(); grp.position.set(cx, rec.y, cz); grp.rotation.y = -r * Math.PI / 2;
    // local: climbs toward -z (r=0 faces north), run G
    if (type === 'stairs') {
      for (let i = 0; i < N; i++) {
        const top = RISE * (i + 1) / N, run = G / N;
        grp.add(boxMesh(G - 0.5, top, run, m.plank, 0, top / 2, G / 2 - run * (i + 0.5), 1.5));
      }
      for (const sx of [-1, 1]) {
        const st = boxMesh(0.18, 0.22, Math.hypot(G, RISE), m.dark, sx * (G / 2 - 0.15), RISE / 2, 0); st.rotation.x = Math.atan2(RISE, G); grp.add(st);
        grp.add(boxMesh(0.14, 1.0, 0.14, m.dark, sx * (G / 2 - 0.15), 0.5, G / 2 - 0.1)); grp.add(boxMesh(0.14, 1.0, 0.14, m.dark, sx * (G / 2 - 0.15), RISE + 0.5, -G / 2 + 0.1));
      }
    } else {
      const len = Math.hypot(G, RISE);
      const sl = boxMesh(G - 0.3, 0.2, len, m.plank, 0, RISE / 2 - 0.1, 0, 1.5); sl.rotation.x = Math.atan2(RISE, G); grp.add(sl);
      for (const sx of [-1, 1]) { const sd = boxMesh(0.16, 0.3, len, m.dark, sx * (G / 2 - 0.1), RISE / 2 - 0.1, 0); sd.rotation.x = Math.atan2(RISE, G); grp.add(sd); }
      for (let i = 1; i < 6; i++) { const t = i / 6; const rb = boxMesh(G - 0.35, 0.05, 0.1, m.dark, 0, RISE * t + 0.01, G / 2 - G * t); rb.rotation.x = Math.atan2(RISE, G); grp.add(rb); }
    }
    g.add(grp);
    // height function in world coords: top surface of the climb, or null outside the footprint
    out.hf = (x, z) => {
      let lx = x - cx, lz = z - cz;
      for (let i = 0; i < r; i++) { const nx = lz, nz = -lx; lx = nx; lz = nz; } // rotate world->local (inverse of -r*90deg)
      if (Math.abs(lx) > G / 2 - 0.25 || Math.abs(lz) > G / 2) return null;
      const t = clamp01((G / 2 - lz) / G);
      return rec.y + (type === 'stairs' ? RISE * Math.min(N, Math.ceil(t * N - 1e-6)) / N : RISE * t);
    };
  } else if (type === 'planter') {
    const grp = new THREE.Group(); grp.position.set(cx, rec.y, cz); grp.rotation.y = -(rec.r || 0) * Math.PI / 2;
    grp.add(boxMesh(1.6, 0.4, 0.8, m.dark, 0, 0.2, 0)); grp.add(boxMesh(1.44, 0.06, 0.64, m.soil, 0, 0.4, 0));
    const sp = new THREE.Group(); sp.position.y = 0.43; grp.add(sp);
    for (let i = 0; i < 5; i++) {
      const pl = new THREE.Group(); pl.position.set(-0.6 + i * 0.3, 0, (i % 2 ? 0.14 : -0.14));
      pl.add(boxMesh(0.04, 0.3, 0.04, m.leaf, 0, 0.15, 0));
      for (const [a, b] of [[0.09, 0.2], [-0.09, 0.24]]) { const lf = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), m.leaf); lf.scale.set(1, 0.5, 0.6); lf.position.set(a, b, 0); pl.add(lf); }
      const bb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), new THREE.MeshStandardMaterial({ color: 0xc2305a, roughness: 0.8 })); bb.position.set(0.03, 0.12, 0.05); bb.userData.berry = 1; pl.add(bb);
      sp.add(pl);
    }
    g.add(grp); out.sprouts = sp;
    boxes.push(rotBox(bx(cx, rec.y + 0.22, cz, 1.6, 0.44, 0.8), cx, cz, rec.r || 0));
  } else if (type === 'lantern') {
    g.add(boxMesh(0.12, 1.3, 0.12, m.dark, cx, rec.y + 0.65, cz)); g.add(boxMesh(0.5, 0.06, 0.06, m.dark, cx + 0.18, rec.y + 1.26, cz));
    const lg = new THREE.Group(); lg.position.set(cx + 0.4, rec.y + 1.08, cz);
    lg.add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.22), m.lamp)); lg.add(boxMesh(0.28, 0.05, 0.28, m.metal, 0, 0.16, 0)); lg.add(boxMesh(0.28, 0.05, 0.28, m.metal, 0, -0.16, 0));
    for (const [x, z] of [[-0.11, -0.11], [0.11, -0.11], [-0.11, 0.11], [0.11, 0.11]]) lg.add(boxMesh(0.03, 0.3, 0.03, m.metal, x, 0, z));
    g.add(lg);
    boxes.push(bx(cx, rec.y + 0.65, cz, 0.3, 1.3, 0.3));
  } else if (type === 'campfire') {
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 0), m.stone); s.position.set(cx + Math.cos(a) * 0.62, rec.y + 0.1, cz + Math.sin(a) * 0.62); s.scale.set(1, 0.7, 1); s.rotation.y = i; s.castShadow = true; g.add(s); }
    for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.9, 6), m.log); l.position.set(cx, rec.y + 0.16 + (i % 2) * 0.1, cz); l.rotation.set(Math.PI / 2 - 0.15, i * 0.8, 0, 'YXZ'); l.rotation.z = Math.PI / 2; l.rotation.y = i * 0.8; g.add(l); }
    const f = new THREE.Group(); f.position.set(cx, rec.y + 0.2, cz);
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 7), m.fire); c1.position.y = 0.45;
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.6, 6), m.fire2); c2.position.y = 0.32;
    f.add(c1, c2); g.add(f); out.flame = f;
  } else if (type === 'shelter') {
    const r = rec.r;
    const grp = new THREE.Group(); grp.position.set(cx, rec.y, cz); grp.rotation.y = -r * Math.PI / 2;
    // local: width 3 (x), depth 3 (z), back at -z lower, open front at +z
    const roof = boxMesh(3.4, 0.14, 3.7, m.hide, 0, 1.55, -0.1); roof.rotation.x = 0.55; grp.add(roof);
    const back = boxMesh(3.2, 1.5, 0.16, m.dark, 0, 0.75, -1.45); grp.add(back);
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.ExtrudeGeometry((() => { const sh = new THREE.Shape(); sh.moveTo(-1.5, 0); sh.lineTo(1.5, 0); sh.lineTo(-1.5, 1.5); return sh; })(), { depth: 0.12, bevelEnabled: false }), m.dark);
      side.rotation.y = Math.PI / 2; side.position.set(sx * 1.6 + (sx > 0 ? 0.06 : -0.06), 0, 0); side.castShadow = true; grp.add(side);
      const post = boxMesh(0.14, 2.1, 0.14, m.log, sx * 1.55, 1.05, 1.35); grp.add(post);
    }
    const ridge = boxMesh(3.5, 0.14, 0.14, m.log, 0, 2.08, 1.3); grp.add(ridge);
    const floorMat = boxMesh(2.6, 0.06, 2.4, m.hide, 0, 0.04, 0.1); grp.add(floorMat);
    g.add(grp);
    boxes.push(rotBox(bx(cx, rec.y + 0.75, cz - 1.45, 3.2, 1.5, 0.2), cx, cz, r));
    boxes.push(rotBox(bx(cx - 1.6, rec.y + 0.7, cz, 0.2, 1.4, 3), cx, cz, r));
    boxes.push(rotBox(bx(cx + 1.6, rec.y + 0.7, cz, 0.2, 1.4, 3), cx, cz, r));
  } else if (type === 'bed') {
    const grp = new THREE.Group(); grp.position.set(cx, rec.y, cz); grp.rotation.y = -rec.r * Math.PI / 2;
    grp.add(boxMesh(1.0, 0.3, 2.0, m.dark, 0, 0.15, 0));
    grp.add(boxMesh(0.92, 0.18, 1.9, m.cloth, 0, 0.38, 0.02));
    grp.add(boxMesh(0.7, 0.14, 0.4, m.pillow, 0, 0.55, -0.7));
    grp.add(boxMesh(1.0, 0.7, 0.1, m.dark, 0, 0.5, -1.0));
    g.add(grp);
    boxes.push(rotBox(bx(cx, rec.y + 0.3, cz, 1.0, 0.6, 2.0), cx, cz, rec.r));
  } else if (type === 'chest') {
    const grp = new THREE.Group(); grp.position.set(cx, rec.y, cz); grp.rotation.y = -rec.r * Math.PI / 2;
    grp.add(boxMesh(1.0, 0.55, 0.62, m.dark, 0, 0.28, 0));
    const lid = boxMesh(1.04, 0.22, 0.66, m.plank, 0, 0.66, 0); grp.add(lid);
    grp.add(boxMesh(0.1, 0.8, 0.68, m.metal, -0.3, 0.4, 0)); grp.add(boxMesh(0.1, 0.8, 0.68, m.metal, 0.3, 0.4, 0));
    grp.add(boxMesh(0.12, 0.16, 0.08, m.metal, 0, 0.58, 0.33));
    g.add(grp);
    boxes.push(rotBox(bx(cx, rec.y + 0.4, cz, 1.04, 0.8, 0.66), cx, cz, rec.r));
  }
  return out;
}

// ---------- builder ----------
export class Builder {
  constructor(ctx) {
    this.ctx = ctx; this.scene = ctx.scene; this.world = ctx.world; this.camera = ctx.camera;
    this.inv = ctx.inv; this.surv = ctx.surv; this.toast = ctx.toast;
    this.pieces = [];                // {type, rec, mesh, boxes, floor, ...}
    this.byKey = new Map();          // grid uniqueness
    this.cells = new Map();          // "gx,gz" -> pieces overlapping the cell
    this.group = new THREE.Group(); this.scene.add(this.group);
    this.ghost = null; this.ghostKey = ''; this.ghostOK = false; this.ghostRec = null;
    this.rot = 0; this.t = 0;
    this.lights = [0, 1].map(() => { const l = new THREE.PointLight(0xff9a4a, 0, 24, 1.6); l.castShadow = false; this.scene.add(l); return l; });
    this.target = null;
    this.llights = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffc266, 0, 18, 1.7); l.castShadow = false; this.scene.add(l); return l; });
    this.speedBoost = 1;
    this.chestOpen = null;
    this.load();
    this.buildChestUI();
  }

  // ----- persistence -----
  load() {
    try {
      const arr = JSON.parse(localStorage.getItem(KEY) || '[]');
      if (Array.isArray(arr)) for (const rec of arr.slice(0, 1500)) this.add(rec.t, rec, true);
    } catch (e) {}
  }
  save() {
    clearTimeout(this._sv);
    this._sv = setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify(this.pieces.map((p) => ({ ...p.rec, t: p.type })))); } catch (e) {}
    }, 400);
  }

  keyOf(type, rec) {
    if (type === 'wall' || type === 'doorway' || type === 'window') return `e|${rec.gx}|${rec.gz}|${rec.s}`;
    if (type === 'fence') return `f|${rec.gx}|${rec.gz}|${rec.s}`;
    if (type === 'stairs' || type === 'ramp') return `s|${rec.gx}|${rec.gz}`;
    if (type === 'foundation' || type === 'roof' || type === 'road') return `${type}|${rec.gx}|${rec.gz}`;
    return null;
  }

  add(type, rec, silent) {
    rec = { ...rec }; delete rec.t;
    const k = this.keyOf(type, rec);
    if (k && this.byKey.has(k)) return null;
    const b = build(type, rec, this.world);
    const p = { type, rec, mesh: b.group, boxes: b.boxes, floor: b.floor, dyn: b.dyn, doorBox: b.doorBox, flame: b.flame, key: k, hf: b.hf, sprouts: b.sprouts };
    this.group.add(b.group);
    this.pieces.push(p);
    if (k) this.byKey.set(k, p);
    this.index(p);
    if (!silent) this.save();
    return p;
  }
  cellKeys(p) {
    const ks = new Set();
    const all = p.boxes.length ? p.boxes : [{ x0: p.rec.x - 1, x1: p.rec.x + 1, z0: p.rec.z - 1, z1: p.rec.z + 1 }];
    if (p.type === 'road' || p.type === 'campfire') { ks.add(Math.floor((p.rec.x ?? (p.rec.gx + 0.5) * G) / G) + ',' + Math.floor((p.rec.z ?? (p.rec.gz + 0.5) * G) / G)); return ks; }
    for (const b of all) for (let gx = Math.floor(b.x0 / G); gx <= Math.floor((b.x1 - 1e-4) / G); gx++) for (let gz = Math.floor(b.z0 / G); gz <= Math.floor((b.z1 - 1e-4) / G); gz++) ks.add(gx + ',' + gz);
    return ks;
  }
  index(p) { p.cellKs = this.cellKeys(p); for (const k of p.cellKs) { let a = this.cells.get(k); if (!a) this.cells.set(k, (a = [])); a.push(p); } }
  remove(p) {
    if (p.cm) { this.scene.remove(p.cm); p.cm = null; }
    this.group.remove(p.mesh);
    p.mesh.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    for (const k of p.cellKs) { const a = this.cells.get(k); if (a) { const i = a.indexOf(p); if (i >= 0) a.splice(i, 1); } }
    const i = this.pieces.indexOf(p); if (i >= 0) this.pieces.splice(i, 1);
    if (p.key) this.byKey.delete(p.key);
    this.save();
  }
  near(x, z, rad = 1) {
    const cx = Math.floor(x / G), cz = Math.floor(z / G), out = new Set();
    for (let a = -rad; a <= rad; a++) for (let b = -rad; b <= rad; b++) { const l = this.cells.get((cx + a) + ',' + (cz + b)); if (l) for (const p of l) out.add(p); }
    return out;
  }

  // ----- physics hooks -----
  groundFn(x, z, feetY) {
    let h = this.world.height(x, z);
    const l = this.cells.get(Math.floor(x / G) + ',' + Math.floor(z / G));
    if (l) for (const p of l) {
      if (p.hf) { const v = p.hf(x, z); if (v !== null && v <= feetY + STEP && v > h) h = v; }
      const f = p.floor;
      if (f && x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1 && f.top <= feetY + STEP && f.top > h) h = f.top;
    }
    return h;
  }
  collide(pos, feetY) {
    for (let iter = 0; iter < 2; iter++) {
      for (const p of this.near(pos.x, pos.z, 1)) {
        const list = p.type === 'doorway' ? this.activeBoxes(p) : p.boxes;
        for (const b of list) {
          if (feetY + STEP >= b.y1 || feetY + 1.75 <= b.y0) continue;
          const nx = Math.max(b.x0, Math.min(pos.x, b.x1)), nz = Math.max(b.z0, Math.min(pos.z, b.z1));
          let dx = pos.x - nx, dz = pos.z - nz;
          const d2 = dx * dx + dz * dz;
          if (d2 >= PR * PR) continue;
          if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (PR - d) / d; pos.x += dx * k; pos.z += dz * k; }
          else {
            const l = pos.x - b.x0, r = b.x1 - pos.x, t = pos.z - b.z0, bt = b.z1 - pos.z, m = Math.min(l, r, t, bt);
            if (m === l) pos.x = b.x0 - PR; else if (m === r) pos.x = b.x1 + PR; else if (m === t) pos.z = b.z0 - PR; else pos.z = b.z1 + PR;
          }
        }
      }
    }
  }
  activeBoxes(p) { return p.rec.o ? p.boxes.filter((b) => b !== p.doorBox) : p.boxes; }
  playerInside(rec, type) { return false; }

  // ----- aiming -----
  groundAt(x, z, y) { return this.groundFn(x, z, y + 0.6); }
  aim(maxD = 9) {
    const o = this.camera.position, d = this.camera.getWorldDirection(new THREE.Vector3());
    let last = null;
    for (let t = 0.8; t <= maxD; t += 0.2) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      const gh = this.groundAt(x, z, y);
      if (y <= gh) return { x, y: gh, z, hit: true, t };
      let inBox = false;
      for (const p of this.near(x, z, 0)) for (const b of p.boxes) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && y > b.y0 && y < b.y1 && p.type !== 'foundation') inBox = true;
      if (inBox) return { x, y, z, hit: true, t, solid: true };
      last = { x, y, z };
    }
    return { ...last, hit: false };
  }

  levelOfCell(gx, gz) {
    const f = this.byKey.get(`foundation|${gx}|${gz}`);
    if (f) return f.rec.y;
    let mx = -1e9;
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]]) mx = Math.max(mx, this.world.height((gx + a) * G, (gz + b) * G));
    return mx;
  }

  compute(item, a) {
    const gx = Math.floor(a.x / G), gz = Math.floor(a.z / G);
    const type = ITEMS[item].piece;
    const W = this.world;
    if (type === 'foundation') {
      let sum = 0, mn = 1e9, mx = -1e9;
      for (const [u, v] of [[0.05, 0.05], [0.95, 0.05], [0.05, 0.95], [0.95, 0.95], [0.5, 0.5], [0.5, 0.05], [0.5, 0.95], [0.05, 0.5], [0.95, 0.5]]) { const h = W.height((gx + u) * G, (gz + v) * G); sum += h; mn = Math.min(mn, h); mx = Math.max(mx, h); }
      const mean = sum / 9;
      if (mean < SEA + 0.4) return { err: 'TOO WET' };
      let y = mx + 0.12;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = this.byKey.get(`foundation|${gx + dx}|${gz + dz}`);
        if (n) { if (n.rec.y < y - 0.5) return { err: 'GROUND TOO UNEVEN' }; y = n.rec.y; break; }
      }
      const h = Math.max(0.7, y - mn + 0.45);
      return { type, key: `foundation|${gx}|${gz}`, rec: { gx, gz, x: (gx + 0.5) * G, z: (gz + 0.5) * G, y, h } };
    }
    if (type === 'stairs' || type === 'ramp') {
      const y = this.levelOfCell(gx, gz);
      if (y < SEA + 0.2) return { err: 'TOO WET' };
      return { type, key: `s|${gx}|${gz}`, rec: { gx, gz, x: (gx + 0.5) * G, z: (gz + 0.5) * G, y, r: this.rot & 3 } };
    }
    if (type === 'wall' || type === 'doorway' || type === 'window' || type === 'fence') {
      const swap = (type === 'doorway' || type === 'window' || ITEMS[item].mat) ? this.rayPiece(7) : null;
      if (swap && (swap.type === 'wall' || swap.type === 'doorway' || swap.type === 'window')) {
        const rc = { ...swap.rec }; delete rc.o; if (ITEMS[item].mat) rc.m = ITEMS[item].mat; else if (swap.rec.m) rc.m = swap.rec.m;
        return { type, key: swap.key, rec: rc, replace: swap };
      }
      const fx = a.x / G - gx, fz = a.z / G - gz;
      const ds = [fz, 1 - fz, fx, 1 - fx], m = Math.min(...ds), side = ds.indexOf(m);
      const s = side < 2 ? 0 : 1;
      const egx = side === 3 ? gx + 1 : gx, egz = side === 1 ? gz + 1 : gz;
      const cx = s === 0 ? (egx + 0.5) * G : egx * G, cz = s === 0 ? egz * G : (egz + 0.5) * G;
      const A = s === 0 ? this.byKey.get(`foundation|${egx}|${egz}`) : this.byKey.get(`foundation|${egx}|${egz}`);
      const B = s === 0 ? this.byKey.get(`foundation|${egx}|${egz - 1}`) : this.byKey.get(`foundation|${egx - 1}|${egz}`);
      let y, h;
      let mn = 1e9, mx = -1e9;
      for (let i = 0; i <= 4; i++) { const x = s === 0 ? egx * G + i : cx, z = s === 0 ? cz : egz * G + i; const hh = W.height(x, z); mn = Math.min(mn, hh); mx = Math.max(mx, hh); }
      if (A || B) { y = Math.max(A ? A.rec.y : -1e9, B ? B.rec.y : -1e9); h = 0.35; }
      else { if (mx < SEA + 0.2) return { err: 'TOO WET' }; y = mx; h = y - mn + 0.4; }
      const rc = { gx: egx, gz: egz, s, x: cx, z: cz, y, h }; if (ITEMS[item].mat) rc.m = ITEMS[item].mat;
      return { type, key: `${type === 'fence' ? 'f' : 'e'}|${egx}|${egz}|${s}`, rec: rc };
    }
    if (type === 'roof') {
      let y = this.levelOfCell(gx, gz);
      for (const k of [`e|${gx}|${gz}|0`, `e|${gx}|${gz + 1}|0`, `e|${gx}|${gz}|1`, `e|${gx + 1}|${gz}|1`]) { const w = this.byKey.get(k); if (w) y = Math.max(y, w.rec.y); }
      return { type, key: `roof|${gx}|${gz}`, rec: { gx, gz, x: (gx + 0.5) * G, z: (gz + 0.5) * G, y } };
    }
    if (type === 'road') {
      if (this.byKey.has(`foundation|${gx}|${gz}`)) return { err: 'FOUNDATION HERE' };
      const h = W.height((gx + 0.5) * G, (gz + 0.5) * G);
      if (h < SEA + 0.3) return { err: 'TOO WET' };
      return { type, key: `road|${gx}|${gz}`, rec: { gx, gz, x: (gx + 0.5) * G, z: (gz + 0.5) * G, y: h } };
    }
    // free props
    const y = this.groundAt(a.x, a.z, a.y);
    if (y < SEA + 0.2) return { err: 'TOO WET' };
    return { type, key: null, rec: { x: a.x, z: a.z, y, r: this.rot & 3 } };
  }

  // ----- primary / secondary / keys -----
  primary(h) {
    if (!h || h.def.kind !== 'place') return false;
    if (!this.ghostRec || !this.ghostOK) { this.toast(this.ghostErr || 'CANNOT PLACE HERE'); return true; }
    if (!this.inv.remove(h.id, 1)) return true;
    let old = null;
    if (this.ghostRec.replace) { old = this.ghostRec.replace; this.remove(old); }
    const p = this.add(this.ghostRec.type, this.ghostRec.rec);
    if (!p) { if (old) this.add(old.type, old.rec); this.inv.add(h.id, 1); return true; }
    if (old) this.toast(this.ghostRec.type === 'doorway' ? 'DOOR PLACED - OPENING CUT' : this.ghostRec.type === 'window' ? 'WINDOW PLACED - OPENING CUT' : 'WALL UPGRADED');
    this.surv.hands.swing(); sfx('place'); this.surv.cool = 0.25;
    this.ghostKey = '';
    return true;
  }
  rayPiece(maxD = 6) {
    const o = this.camera.position, d = this.camera.getWorldDirection(new THREE.Vector3());
    let best = null, bt = maxD;
    for (const p of this.near(o.x + d.x * 3, o.z + d.z * 3, 2)) {
      if (p.type === 'road') continue;
      for (const b of p.boxes) {
        let t0 = 0, t1 = bt, ok = true;
        for (const [oo, dd, lo, hi] of [[o.x, d.x, b.x0, b.x1], [o.y, d.y, b.y0, b.y1], [o.z, d.z, b.z0, b.z1]]) {
          if (Math.abs(dd) < 1e-6) { if (oo < lo || oo > hi) { ok = false; break; } continue; }
          let a = (lo - oo) / dd, c = (hi - oo) / dd; if (a > c) { const s = a; a = c; c = s; }
          t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) { ok = false; break; }
        }
        if (ok && t0 < bt) { bt = t0; best = p; }
      }
      if (p.type === 'campfire') { const dx = p.rec.x - o.x, dz = p.rec.z - o.z; if (dx * dx + dz * dz < 36 && Math.abs((dx * d.z - dz * d.x)) < 0.9 && dx * d.x + dz * d.z > 0) { if (!best) best = p; } }
    }
    return best;
  }
  nearestCampfire(maxD) {
    const o = this.camera.position; let best = null, bd = maxD * maxD;
    for (const p of this.pieces) if (p.type === 'campfire') { const dx = p.rec.x - o.x, dz = p.rec.z - o.z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = p; } }
    return best;
  }
  secondary(h) {
    const p = this.rayPiece(5);
    if (p && p.type === 'planter') {
      const now = Date.now(), pl = p.rec.pl;
      if (!pl) {
        if (h && h.id === 'berries') { this.inv.remove('berries', 1); p.rec.pl = now; this.save(); sfx('place'); this.surv.hands.swing(); this.toast('PLANTED - READY IN ~3 MIN'); }
        else this.toast('HOLD BERRIES AND RIGHT-CLICK TO PLANT');
        return true;
      }
      if (now - pl < 180000) { this.toast(`GROWING - ${Math.ceil((180000 - (now - pl)) / 1000)}S LEFT`); return true; }
      const n = 4 + Math.floor(Math.random() * 3); this.surv.addLoot('berries', n); delete p.rec.pl; this.save(); sfx('pick'); this.surv.hands.swing(); this.toast(`HARVESTED +${n} BERRIES`);
      if (this.surv.stats) this.surv.stats.picks++;
      return true;
    }
    if (p && p.type === 'doorway') { p.rec.o = p.rec.o ? 0 : 1; p.mesh.userData.animTo = p.rec.o ? 1 : 0; this.save(); sfx('place'); return true; }
    if (p && p.type === 'bed') { this.useBed(p); return true; }
    if (p && p.type === 'chest') { this.openChest(p); return true; }
    if (p && p.type === 'campfire' && p.rec.cook && !(h && h.def.cook && false)) {
      const ck = p.rec.cook, left = COOK_MS - (Date.now() - ck.t0);
      if (left > 0) { this.toast('STILL COOKING - ' + Math.ceil(left / 1000) + 'S'); return true; }
      if (!this.inv.canFit(ck.out, 1)) { this.toast('INVENTORY FULL'); return true; }
      this.inv.add(ck.out, 1); delete p.rec.cook; this.save(); sfx('eat'); this.toast('TOOK ' + ITEMS[ck.out].name.toUpperCase()); return true;
    }
    if (h && h.def.cook && p && p.type === 'campfire') {
      const cf = p;
      if (cf.rec.cook) { this.toast('FIRE IS BUSY - RIGHT-CLICK THE FIRE TO TAKE FOOD'); return true; }
      this.inv.remove(h.id, 1); cf.rec.cook = { raw: h.id, out: h.def.cook, t0: Date.now() }; this.save(); sfx('place'); this.surv.hands.swing(); this.toast('COOKING ' + ITEMS[h.id].name.toUpperCase() + ' - READY IN ' + (COOK_MS / 1000) + 'S');
      return true;
    }
    return false;
  }
  onKey(code) {
    if (code === 'KeyR') { this.rot = (this.rot + 1) & 3; return true; }
    if (code === 'KeyX') {
      const p = this.rayPiece(6);
      if (p) {
        const id = Object.keys(ITEMS).find((k) => ITEMS[k].piece === p.type && (p.type !== 'wall' || (ITEMS[k].mat || '') === (p.rec.m || '')));
        if (p.type === 'chest' && p.rec.items) for (const it of p.rec.items) if (it) this.inv.add(it.id, it.n);
        this.remove(p);
        if (id) this.inv.add(id, 1);
        this.toast('PICKED UP ' + (id ? ITEMS[id].name.toUpperCase() : ''));
        sfx('pick');
        return true;
      }
    }
    return false;
  }
  useBed(p) {
    this.surv.setBed({ x: p.rec.x, z: p.rec.z, y: p.rec.y });
    const sky = this.surv.sky;
    const night = sky.elev < 0.12;
    if (night) { sky.time = 0.27; this.surv.food = Math.max(5, this.surv.food - 12); this.surv.heal(30); this.toast('SLEPT UNTIL MORNING - SPAWN SET'); }
    else this.toast('SPAWN POINT SET - SLEEP AT NIGHT');
  }

  // ----- chest UI -----
  buildChestUI() {
    const el = document.createElement('div'); el.id = 'chestpanel';
    el.innerHTML = '<div class="card"><h2>Chest</h2><div class="lbl">CHEST - CLICK TO TAKE</div><div class="grid" id="chestgrid"></div><div class="lbl">BACKPACK - CLICK TO STORE</div><div class="grid" id="chestinv"></div><div class="foot">ESC TO CLOSE</div></div>';
    const css = document.createElement('style');
    css.textContent = '#chestpanel{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:rgba(5,8,12,.55);z-index:26;backdrop-filter:blur(4px)}#chestpanel.open{display:flex}#chestpanel .card{background:rgba(14,19,25,.94);border:1px solid rgba(255,255,255,.18);border-radius:14px;padding:20px 22px;max-width:94vw}#chestpanel h2{font-weight:300;letter-spacing:.3em;font-size:16px;text-transform:uppercase;margin-bottom:10px}#chestpanel .grid{display:grid;grid-template-columns:repeat(9,48px);gap:4px}#chestpanel .lbl{font-size:10px;letter-spacing:.2em;color:rgba(255,255,255,.55);margin:12px 0 6px}#chestpanel .foot{margin-top:12px;font-size:10px;letter-spacing:.16em;color:rgba(255,255,255,.4)}';
    document.head.appendChild(css); document.body.appendChild(el); this.chestEl = el;
    el.addEventListener('click', (e) => { if (e.target === el) this.surv.closeModal(); });
  }
  openChest(p) {
    if (!p.rec.items) p.rec.items = new Array(18).fill(null);
    this.chestOpen = p; this.chestEl.classList.add('open'); this.surv.openModal('chest'); this.renderChest();
  }
  closeChest() { this.chestOpen = null; this.chestEl.classList.remove('open'); this.save(); }
  renderChest() {
    const p = this.chestOpen; if (!p) return;
    const mk = (s, onClick) => {
      const d = document.createElement('div'); d.className = 'slot';
      if (s) { const ic = document.createElement('div'); ic.className = 'ic'; ic.style.backgroundImage = `url(${iconURL(s.id)})`; d.appendChild(ic); if (s.n > 1) { const n = document.createElement('div'); n.className = 'n'; n.textContent = s.n; d.appendChild(n); } d.title = ITEMS[s.id].name; }
      d.onclick = onClick; return d;
    };
    const cg = this.chestEl.querySelector('#chestgrid'), ig = this.chestEl.querySelector('#chestinv');
    cg.innerHTML = ''; ig.innerHTML = '';
    p.rec.items.forEach((s, i) => cg.appendChild(mk(s, () => {
      if (!s) return;
      if (this.inv.canFit(s.id, s.n)) { this.inv.add(s.id, s.n); p.rec.items[i] = null; } else this.toast('INVENTORY FULL');
      this.renderChest();
    })));
    this.inv.slots.forEach((s, i) => ig.appendChild(mk(s, () => {
      if (!s) return;
      const items = p.rec.items; let n = s.n;
      for (const t of items) if (t && t.id === s.id && t.n < ITEMS[s.id].max && n > 0) { const d = Math.min(n, ITEMS[s.id].max - t.n); t.n += d; n -= d; }
      for (let k = 0; k < items.length && n > 0; k++) if (!items[k]) { const d = Math.min(n, ITEMS[s.id].max); items[k] = { id: s.id, n: d }; n -= d; }
      if (n === s.n) { this.toast('CHEST FULL'); return; }
      this.inv.remove(s.id, s.n - n);
      this.renderChest();
    })));
  }

  // ----- per-frame -----
  update(dt) {
    this.t += dt;
    const o = this.camera.position;
    const h = this.surv.held();
    // ghost preview
    const want = h && h.def.kind === 'place' && !this.surv.uiOpen;
    if (want) {
      const a = this.aim(10);
      let r = null; this.ghostErr = null;
      if (a.hit) { r = this.compute(h.id, a); if (r.err) { this.ghostErr = r.err; r = null; } }
      else this.ghostErr = 'TOO FAR';
      if (r) {
        const sig = JSON.stringify([r.type, r.rec.gx, r.rec.gz, r.rec.s, r.rec.y.toFixed(2), r.rec.h && r.rec.h.toFixed(2), r.rec.r, r.rec.m, !!r.replace, r.rec.x.toFixed(1), r.rec.z.toFixed(1)]);
        this.ghostRec = r;
        let ok = r.replace ? (r.replace.type !== r.type || (r.replace.rec.m || '') !== (r.rec.m || '')) : !(r.key && this.byKey.has(r.key));
        if (!ok) this.ghostErr = 'ALREADY BUILT';
        if (ok && Math.hypot(r.rec.x - o.x, r.rec.z - o.z) > 14) { ok = false; this.ghostErr = 'TOO FAR'; }
        if (ok && ['wall', 'doorway', 'window', 'fence', 'planter', 'lantern', 'campfire', 'shelter', 'chest', 'bed'].includes(r.type)) {
          const tmp = build(r.type, { ...r.rec }, this.world);
          const feet = o.y - 1.7;
          for (const b of tmp.boxes) { if (feet + STEP >= b.y1 || feet + 1.75 <= b.y0) continue; if (o.x > b.x0 - 0.5 && o.x < b.x1 + 0.5 && o.z > b.z0 - 0.5 && o.z < b.z1 + 0.5) { ok = false; this.ghostErr = 'YOU ARE IN THE WAY'; } }
          tmp.group.traverse((x) => { if (x.isMesh && x.geometry) x.geometry.dispose(); });
        }
        if (this.pieces.length >= 1400) { ok = false; this.ghostErr = 'BUILD LIMIT'; }
        this.ghostOK = ok;
        if (sig !== this.ghostKey || this.ghostLast !== ok) {
          if (this.ghost) { this.scene.remove(this.ghost); this.ghost.traverse((x) => { if (x.isMesh && x.geometry) x.geometry.dispose(); }); }
          const b = build(r.type, { ...r.rec, o: 0 }, this.world);
          b.group.traverse((x) => { if (x.isMesh) { x.material = ok ? ghostMat.ok : ghostMat.bad; x.castShadow = false; x.receiveShadow = false; } });
          this.ghost = b.group; this.scene.add(this.ghost); this.ghostKey = sig; this.ghostLast = ok;
        }
        this.surv.targetEl.textContent = ok ? `${ITEMS[h.id].name.toUpperCase()} - CLICK TO PLACE - R ROTATE` : this.ghostErr;
      } else {
        this.ghostRec = null; this.ghostOK = false;
        if (this.ghost) { this.scene.remove(this.ghost); this.ghost.traverse((x) => { if (x.isMesh && x.geometry) x.geometry.dispose(); }); this.ghost = null; this.ghostKey = ''; }
        this.surv.targetEl.textContent = this.ghostErr || '';
      }
    } else {
      this.ghostRec = null; this.ghostOK = false;
      if (this.ghost) { this.scene.remove(this.ghost); this.ghost.traverse((x) => { if (x.isMesh && x.geometry) x.geometry.dispose(); }); this.ghost = null; this.ghostKey = ''; }
      if (!this.surv.uiOpen) {
        const p = this.rayPiece(5);
        const names = { window: 'WINDOW - X PICK UP', fence: 'FENCE - X PICK UP', stairs: 'STAIRS - X PICK UP', ramp: 'RAMP - X PICK UP', planter: 'PLANTER - HOLD BERRIES, RIGHT-CLICK TO PLANT', lantern: 'LANTERN - X PICK UP', doorway: 'DOORWAY - RIGHT-CLICK DOOR - X PICK UP', bed: 'BED - RIGHT-CLICK SET SPAWN / SLEEP', chest: 'CHEST - RIGHT-CLICK OPEN', campfire: 'CAMPFIRE - RIGHT-CLICK WITH RAW FOOD TO COOK', wall: 'WALL - X PICK UP', foundation: 'FOUNDATION - X PICK UP', roof: 'ROOF - X PICK UP', shelter: 'LEAN-TO - X PICK UP' };
        this.surv.targetEl.textContent = this.surv.creatureLabel || (p ? names[p.type] || '' : '');
      }
    }
    // doors animate
    for (const p of this.pieces) {
      if (!p.dyn) continue;
      const tgt = p.rec.o ? 1 : 0; p.anim = p.anim === undefined ? tgt : p.anim;
      if (p.anim !== tgt) { p.anim += Math.sign(tgt - p.anim) * Math.min(Math.abs(tgt - p.anim), dt * 3.2); }
      p.dyn.hinge.rotation.y = p.anim * (p.dyn.along ? -1.75 : 1.75);
    }
    // campfires: flames, lights, warmth/burn
    const fires = [];
    for (const p of this.pieces) if (p.type === 'campfire') {
      const dx = p.rec.x - o.x, dz = p.rec.z - o.z, d2 = dx * dx + dz * dz;
      p.flame.visible = d2 < 160 * 160;
      if (p.flame.visible) {
        const f = 1 + Math.sin(this.t * 11 + p.rec.x) * 0.12 + Math.sin(this.t * 17) * 0.08;
        p.flame.scale.set(1 / f * 0.95, f, 1 / f * 0.95); p.flame.rotation.y = this.t * 2;
      }
      { const ck = p.rec.cook;
        if (ck && !p.cm) {
          const cm = new THREE.Group(); const col = ck.out === 'cookedfish' ? 0x7aa5b8 : 0xc8505a;
          const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.1, 5), new THREE.MeshLambertMaterial({ color: 0x5a3f22 })); stick.rotation.z = Math.PI / 2; cm.add(stick);
          const food = new THREE.Mesh(ck.out === 'cookedfish' ? new THREE.OctahedronGeometry(0.2, 0) : new THREE.DodecahedronGeometry(0.18, 0), new THREE.MeshLambertMaterial({ color: col }));
          if (ck.out === 'cookedfish') food.scale.set(1.8, 0.7, 0.8); cm.add(food); p.cmFood = food;
          cm.position.set(p.rec.x, p.rec.y + 0.75, p.rec.z); p.cm = cm; this.scene.add(cm);
        }
        if (!ck && p.cm) { this.scene.remove(p.cm); p.cm = null; p.cmFood = null; }
        if (p.cm) { const k = Math.min(1, (Date.now() - ck.t0) / COOK_MS); p.cmFood.material.color.setHex(0x000000).lerpColors(new THREE.Color(ck.out === 'cookedfish' ? 0x7aa5b8 : 0xc8505a), new THREE.Color(ck.out === 'cookedfish' ? 0xc88a4a : 0x8c4a2a), k); p.cm.rotation.y = 0.6; } }
      fires.push([d2, p]);
      if (d2 < 0.75 * 0.75 && Math.abs(o.y - 1.7 - p.rec.y) < 1) { this.burn = (this.burn || 0) + dt; if (this.burn > 0.5) { this.burn = 0; this.surv.damage(6, 'You stood in a fire.'); } }
    }
    fires.sort((a, b) => a[0] - b[0]);
    this.lights.forEach((l, i) => {
      const f = fires[i];
      if (f && f[0] < 90 * 90) { l.position.set(f[1].rec.x, f[1].rec.y + 1.1, f[1].rec.z); l.intensity = (28 + Math.sin(this.t * 13 + i) * 5 + Math.sin(this.t * 7.3) * 4) * 1.0; } else l.intensity = 0;
    });
    // lanterns: light pool on the nearest three
    const lans = [];
    for (const p of this.pieces) {
      if (p.type === 'lantern') { const dx = p.rec.x - o.x, dz = p.rec.z - o.z; lans.push([dx * dx + dz * dz, p]); }
      else if (p.type === 'planter' && p.sprouts) {
        const gr = p.rec.pl ? Math.min(1, (Date.now() - p.rec.pl) / 180000) : 0;
        p.sprouts.visible = !!p.rec.pl; p.sprouts.scale.setScalar(0.25 + gr * 0.75);
        p.sprouts.traverse((x) => { if (x.userData.berry) x.visible = gr >= 1; });
      }
    }
    lans.sort((a, b) => a[0] - b[0]);
    this.llights.forEach((l, i) => { const f = lans[i]; if (f && f[0] < 70 * 70) { l.position.set(f[1].rec.x + 0.4, f[1].rec.y + 1.1, f[1].rec.z); l.intensity = 14 + Math.sin(this.t * 9 + i) * 1.5; } else l.intensity = 0; });
    // road speed boost
    const l = this.cells.get(Math.floor(o.x / G) + ',' + Math.floor(o.z / G));
    this.onRoad = !!(l && l.some((p) => p.type === 'road'));
  }
}
