// EVERGLADE 2.0 - detailed low-poly animal models (same flat-shaded style as the world)
import * as THREE from './three.module.min.js';

const rnd = (a, b) => a + Math.random() * (b - a);

export const SPECIES = {
  rabbit: { name: 'RABBIT', hp: 8,   walk: 1.6, run: 9.5, flee: 13, size: 0.5,  loot: { meat: 1, hide: 1 }, cap: 6 },
  deer:   { name: 'DEER',   hp: 30,  walk: 2.2, run: 12,  flee: 24, size: 1.0,  loot: { meat: 3, hide: 2 }, cap: 5 },
  wolf:   { name: 'WOLF',   hp: 42,  walk: 2.6, run: 9.2, flee: 0,  size: 0.8,  loot: { meat: 2, hide: 1 }, hostile: true, dmg: 8, cap: 1 },
  fox:    { name: 'FOX',    hp: 14,  walk: 2.4, run: 11,  flee: 20, size: 0.6,  loot: { meat: 1, hide: 1 }, cap: 3 },
  boar:   { name: 'BOAR',   hp: 55,  walk: 2.0, run: 8.4, flee: 0,  size: 0.85, loot: { meat: 4, hide: 2 }, neutral: true, alert: 6, dmg: 10, cap: 3 },
  bear:   { name: 'BEAR',   hp: 130, walk: 2.0, run: 7.6, flee: 0,  size: 1.35, loot: { meat: 6, hide: 4 }, neutral: true, alert: 8, dmg: 20, cap: 2 },
  duck:   { name: 'DUCK',   hp: 6,   walk: 1.1, run: 4.5, flee: 14, size: 0.4,  loot: { meat: 1, feather: 2 }, water: 'surface', cap: 5 },
  fish:   { name: 'FISH',   hp: 4,   walk: 1.0, run: 3.2, flee: 6,  size: 0.3,  loot: { fish: 1 }, water: 'under', cap: 8 },
};

function mat(c, o) {
  const m = new THREE.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true });
  if (o) Object.assign(m, o);
  return m;
}
function jit(hex, amt = 0.04) {
  const c = new THREE.Color(hex); c.offsetHSL(rnd(-0.012, 0.012), rnd(-0.06, 0.06), rnd(-amt, amt)); return c;
}
function part(w, h, d, m, x, y, z) { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.set(x, y, z); me.castShadow = true; return me; }
function ico(r, sx, sy, sz, m, x, y, z, det = 0) { const me = new THREE.Mesh(new THREE.IcosahedronGeometry(r, det), m); me.scale.set(sx, sy, sz); me.position.set(x, y, z); me.castShadow = true; return me; }
// barrel along z: rf = radius at front (+z), rb = at back
function barrel(rf, rb, len, sx, sy, m, x, y, z, seg = 7) {
  const g = new THREE.CylinderGeometry(rf, rb, len, seg); g.rotateX(Math.PI / 2);
  const me = new THREE.Mesh(g, m); me.scale.set(sx, sy, 1); me.position.set(x, y, z); me.castShadow = true; return me;
}
function cone(r, h, seg, m, x, y, z, rx = 0, rz = 0) { const me = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), m); me.position.set(x, y, z); me.rotation.set(rx, 0, rz); me.castShadow = true; return me; }
function limb(m1, m2, mh, w, up, lo, x, y, z, hh = 0.06) {
  const p = new THREE.Group(); p.position.set(x, y, z);
  p.add(part(w, up, w * 1.15, m1, 0, -up / 2, 0));
  const k = new THREE.Group(); k.position.y = -up;
  k.add(part(w * 0.72, lo, w * 0.72, m2, 0, -lo / 2, 0));
  k.add(part(w * 0.9, hh, w * 1.1, mh, 0, -lo + hh / 2, w * 0.1));
  p.add(k); p.userData.k = k; return p;
}
function eyes(g, m, x, y, z, s = 0.035) {
  const out = [];
  for (const sx of [-1, 1]) { const e = part(s, s, s * 0.6, m, sx * x, y, z); g.add(e); out.push(e); }
  return out;
}

export function makeAnimal(sp, opt = {}) {
  const g = new THREE.Group(), legs = [], ears = [];
  let head = null, tail = null, body = null, jaw = null, eyeList = [], wings = [];
  const black = mat(0x0c0c0e);
  const glow = new THREE.MeshStandardMaterial({ color: 0xffd23a, emissive: 0xffb000, emissiveIntensity: 0.7, roughness: 1, flatShading: true });
  glow.userData.glow = true;
  const out = (extra) => Object.assign({ g, legs, head, tail, body, jaw, ears, eyes: eyeList, wings, sc: opt.sc || 1 }, extra || {});

  if (sp === 'deer') {
    const coat = mat(jit(0xa8794a)), belly = mat(jit(0xe3d2b4, 0.02)), dark = mat(0x3d2a1b), hoof = mat(0x1d1612), ant = mat(0x7a5a38), inner = mat(0xd8b6a0);
    const buck = opt.male !== false && Math.random() < 0.6 && !opt.fawn;
    body = new THREE.Group(); g.add(body);
    body.add(barrel(0.27, 0.25, 1.1, 1, 1.0, coat, 0, 1.05, 0));
    body.add(ico(0.3, 1, 1, 1.05, coat, 0, 1.05, 0.38));          // chest
    body.add(ico(0.29, 1, 1.05, 1, coat, 0, 1.08, -0.38));        // haunch
    body.add(barrel(0.2, 0.2, 0.95, 0.95, 0.8, belly, 0, 0.84, 0.02)); // belly
    const neck = barrel(0.1, 0.15, 0.6, 1, 1, coat, 0, 1.45, 0.62, 6); neck.rotation.x = -0.55; body.add(neck);
    head = new THREE.Group(); head.position.set(0, 1.74, 0.82);
    head.add(part(0.2, 0.22, 0.3, coat, 0, 0, 0.06));
    head.add(part(0.13, 0.13, 0.22, belly, 0, -0.045, 0.26));
    head.add(part(0.08, 0.07, 0.06, black, 0, -0.025, 0.4));
    eyeList = eyes(head, black, 0.105, 0.045, 0.13, 0.04); eyeList.forEach((e) => head.add(e));
    for (const sx of [-1, 1]) {
      const ear = new THREE.Group(); ear.position.set(sx * 0.1, 0.12, -0.04); ear.rotation.z = -sx * 0.6;
      ear.add(part(0.05, 0.2, 0.09, coat, 0, 0.09, 0)); ear.add(part(0.02, 0.15, 0.06, inner, 0, 0.09, 0.025)); head.add(ear); ears.push(ear);
      if (buck) {
        const a = new THREE.Group(); a.position.set(sx * 0.07, 0.12, -0.02);
        const m1 = part(0.035, 0.34, 0.035, ant, 0, 0.17, 0); m1.rotation.z = -sx * 0.22; a.add(m1);
        for (const [h, t, z] of [[0.12, 0.5, 0.06], [0.22, 0.45, -0.02], [0.3, 0.2, 0.0]]) { const tine = part(0.025, 0.17, 0.025, ant, sx * -0.02 * 0 + (-sx * 0.06 - sx * h * 0.35), h + 0.1, z); tine.rotation.z = -sx * (0.22 + t); tine.rotation.x = z > 0 ? 0.5 : -0.2; a.add(tine); }
        head.add(a);
      }
    }
    g.add(head);
    tail = part(0.1, 0.16, 0.08, belly, 0, 1.18, -0.66); tail.rotation.x = 0.4; g.add(tail);
    for (const [x, z, f] of [[-0.15, 0.4, 1], [0.15, 0.4, 1], [-0.15, -0.42, 0], [0.15, -0.42, 0]]) { const l = limb(f ? coat : coat, dark, hoof, 0.11, 0.46, 0.48, x, 0.96, z, 0.07); g.add(l); legs.push(l); }
    // white rump patch
    body.add(part(0.2, 0.2, 0.05, belly, 0, 1.08, -0.64));
    return out({ g, buck });
  }
  if (sp === 'wolf') {
    const fur = mat(jit(0x6d7279)), light = mat(jit(0xb6bbc1, 0.03)), dark = mat(0x2c2f33), paw = mat(0x1d1f22), tongue = mat(0xc4505a);
    body = new THREE.Group(); g.add(body);
    body.add(barrel(0.2, 0.17, 0.95, 1, 1, fur, 0, 0.7, -0.02));
    body.add(ico(0.26, 1, 1.05, 1.1, fur, 0, 0.74, 0.28));            // chest
    body.add(ico(0.2, 1, 1, 1, light, 0, 0.58, 0.32));                // chest light
    body.add(ico(0.2, 1, 1, 1, fur, 0, 0.7, -0.4));
    // ruff
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; body.add(cone(0.07, 0.16, 4, fur, Math.cos(a) * 0.2, 0.82 + Math.sin(a) * 0.17, 0.58, Math.PI / 2 + 0.2, 0)); }
    const mane = part(0.18, 0.1, 0.55, dark, 0, 0.94, 0.12); body.add(mane);
    head = new THREE.Group(); head.position.set(0, 0.88, 0.7);
    head.add(part(0.25, 0.24, 0.26, fur, 0, 0, 0.05));
    head.add(part(0.15, 0.11, 0.24, light, 0, -0.04, 0.26));
    head.add(part(0.07, 0.06, 0.06, black, 0, 0.0, 0.4));
    jaw = part(0.12, 0.05, 0.2, dark, 0, -0.1, 0.24); head.add(jaw);
    jaw.add(part(0.1, 0.02, 0.14, tongue, 0, 0.03, 0.0));
    for (const sx of [-1, 1]) { const f = part(0.02, 0.04, 0.03, white(), sx * 0.052, -0.04, 0.34); head.add(f); }
    eyeList = eyes(head, glow, 0.1, 0.045, 0.16, 0.038); eyeList.forEach((e) => head.add(e));
    for (const sx of [-1, 1]) { const e = new THREE.Group(); e.position.set(sx * 0.08, 0.13, -0.04); e.add(cone(0.06, 0.19, 4, dark, 0, 0.09, 0)); head.add(e); ears.push(e); }
    g.add(head);
    tail = new THREE.Group(); tail.position.set(0, 0.74, -0.52); tail.rotation.x = 0.7;
    tail.add(barrel(0.09, 0.05, 0.52, 1, 1, fur, 0, 0, -0.26, 6)); tail.add(cone(0.06, 0.14, 5, dark, 0, 0, -0.56, -Math.PI / 2, 0)); g.add(tail);
    for (const [x, z] of [[-0.12, 0.4], [0.12, 0.4], [-0.12, -0.4], [0.12, -0.4]]) { const l = limb(fur, light, paw, 0.1, 0.28, 0.28, x, 0.58, z, 0.05); g.add(l); legs.push(l); }
    return out({ g });
  }
  if (sp === 'rabbit') {
    const fur = mat(jit(0xb9a690, 0.06)), light = mat(0xf0e8da), dark = mat(0x5f5242), pink = mat(0xe8a0a6);
    body = new THREE.Group(); g.add(body);
    body.add(ico(0.17, 0.95, 0.95, 1.35, fur, 0, 0.23, 0.0, 1));
    body.add(ico(0.16, 1.05, 1.0, 1.0, fur, 0, 0.25, -0.1, 1));      // haunch
    body.add(ico(0.11, 1, 0.9, 1, light, 0, 0.16, 0.08));            // belly
    head = new THREE.Group(); head.position.set(0, 0.33, 0.2);
    head.add(ico(0.1, 1, 0.95, 1.1, fur, 0, 0.03, 0.04, 1));
    head.add(part(0.06, 0.05, 0.06, light, 0, -0.01, 0.13));
    head.add(part(0.025, 0.02, 0.02, pink, 0, 0.01, 0.17));
    eyeList = eyes(head, black, 0.07, 0.07, 0.07, 0.03); eyeList.forEach((e) => head.add(e));
    for (const sx of [-1, 1]) { const e = new THREE.Group(); e.position.set(sx * 0.04, 0.1, 0); e.rotation.z = -sx * 0.16; e.add(part(0.04, 0.26, 0.03, fur, 0, 0.13, 0)); e.add(part(0.02, 0.2, 0.01, pink, 0, 0.13, 0.016)); head.add(e); ears.push(e); }
    for (const sx of [-1, 1]) for (const k of [0, 1]) { const w = part(0.14, 0.004, 0.004, light, sx * 0.1, 0.02 - k * 0.015, 0.13); w.rotation.y = sx * (0.2 - k * 0.3); head.add(w); }
    g.add(head);
    tail = ico(0.06, 1, 1, 1, light, 0, 0.26, -0.27); g.add(tail);
    for (const [x, z, f] of [[-0.07, 0.13, 1], [0.07, 0.13, 1], [-0.1, -0.1, 0], [0.1, -0.1, 0]]) { const l = limb(fur, dark, dark, f ? 0.05 : 0.07, 0.09, 0.09, x, 0.18, z, 0.03); g.add(l); legs.push(l); }
    return out({ g });
  }
  if (sp === 'fox') {
    const fur = mat(jit(0xc4622a)), white = mat(0xf3ece0), dark = mat(0x2a1d16), blk = mat(0x1c1512);
    body = new THREE.Group(); g.add(body);
    body.add(barrel(0.15, 0.13, 0.72, 1, 1.05, fur, 0, 0.5, 0));
    body.add(ico(0.17, 1, 1.05, 1.1, fur, 0, 0.52, 0.24)); body.add(ico(0.16, 1, 1, 1, white, 0, 0.42, 0.28));
    head = new THREE.Group(); head.position.set(0, 0.62, 0.5);
    head.add(part(0.2, 0.18, 0.2, fur, 0, 0, 0.03)); head.add(part(0.11, 0.09, 0.2, white, 0, -0.03, 0.2)); head.add(part(0.045, 0.04, 0.04, black, 0, 0, 0.31));
    eyeList = eyes(head, black, 0.08, 0.04, 0.12, 0.03); eyeList.forEach((e) => head.add(e));
    for (const sx of [-1, 1]) { const e = new THREE.Group(); e.position.set(sx * 0.07, 0.1, -0.03); e.add(cone(0.06, 0.2, 4, fur, 0, 0.1, 0)); e.add(cone(0.03, 0.12, 4, blk, 0, 0.1, 0.02)); head.add(e); ears.push(e); }
    g.add(head);
    tail = new THREE.Group(); tail.position.set(0, 0.5, -0.38); tail.rotation.x = 0.35;
    tail.add(barrel(0.1, 0.08, 0.55, 1, 1, fur, 0, 0, -0.28, 6)); tail.add(cone(0.1, 0.2, 6, white, 0, 0, -0.62, -Math.PI / 2, 0)); g.add(tail);
    for (const [x, z] of [[-0.09, 0.28], [0.09, 0.28], [-0.09, -0.26], [0.09, -0.26]]) { const l = limb(fur, dark, blk, 0.07, 0.22, 0.2, x, 0.44, z, 0.04); g.add(l); legs.push(l); }
    return out({ g });
  }
  if (sp === 'boar') {
    const fur = mat(jit(0x4a3a30)), light = mat(0x75604f), dark = mat(0x1e1814), tusk = mat(0xe9e0c8), snout = mat(0x8a6458);
    body = new THREE.Group(); g.add(body);
    body.add(barrel(0.33, 0.27, 1.0, 1, 0.95, fur, 0, 0.7, 0));
    body.add(ico(0.36, 1, 0.95, 1, fur, 0, 0.74, 0.3));
    body.add(ico(0.28, 1, 1, 1, fur, 0, 0.7, -0.4));
    for (let i = 0; i < 6; i++) body.add(cone(0.05, 0.18, 4, dark, 0, 1.0 - i * 0.012, 0.4 - i * 0.16)); // bristle ridge
    head = new THREE.Group(); head.position.set(0, 0.64, 0.66);
    head.add(part(0.3, 0.3, 0.32, fur, 0, 0.0, 0.1)); head.add(part(0.22, 0.2, 0.22, light, 0, -0.06, 0.34)); head.add(part(0.2, 0.18, 0.04, snout, 0, -0.06, 0.46));
    for (const sx of [-1, 1]) { const t = cone(0.03, 0.17, 5, tusk, sx * 0.1, -0.1, 0.42, -0.3, -sx * 0.6); head.add(t); }
    eyeList = eyes(head, black, 0.13, 0.07, 0.18, 0.04); eyeList.forEach((e) => head.add(e));
    for (const sx of [-1, 1]) { const e = new THREE.Group(); e.position.set(sx * 0.12, 0.16, 0.0); e.rotation.z = -sx * 0.5; e.add(part(0.09, 0.12, 0.04, fur, 0, 0.06, 0)); head.add(e); ears.push(e); }
    g.add(head);
    tail = part(0.04, 0.2, 0.04, dark, 0, 0.8, -0.58); tail.rotation.x = 0.4; g.add(tail);
    for (const [x, z] of [[-0.2, 0.4], [0.2, 0.4], [-0.2, -0.4], [0.2, -0.4]]) { const l = limb(fur, dark, dark, 0.13, 0.28, 0.26, x, 0.58, z, 0.06); g.add(l); legs.push(l); }
    return out({ g });
  }
  if (sp === 'bear') {
    const fur = mat(jit(0x6e4b30, 0.05)), light = mat(0x9c7a58), dark = mat(0x1c140f), claw = mat(0xddd6c4);
    body = new THREE.Group(); g.add(body);
    body.add(barrel(0.42, 0.46, 1.15, 1, 0.95, fur, 0, 1.0, 0));
    body.add(ico(0.5, 1, 1.0, 1, fur, 0, 1.18, 0.34));            // shoulder hump
    body.add(ico(0.44, 1, 0.95, 1, fur, 0, 1.0, -0.44));
    head = new THREE.Group(); head.position.set(0, 1.08, 0.88);
    head.add(part(0.4, 0.36, 0.38, fur, 0, 0, 0.1));
    head.add(part(0.24, 0.2, 0.26, light, 0, -0.07, 0.36)); head.add(part(0.1, 0.08, 0.06, black, 0, -0.02, 0.5));
    jaw = part(0.18, 0.05, 0.2, dark, 0, -0.17, 0.34); head.add(jaw);
    eyeList = eyes(head, black, 0.14, 0.07, 0.24, 0.04); eyeList.forEach((e) => head.add(e));
    for (const sx of [-1, 1]) { const e = new THREE.Group(); e.position.set(sx * 0.17, 0.2, 0.0); e.add(ico(0.08, 1, 1, 0.6, fur, 0, 0, 0)); head.add(e); ears.push(e); }
    g.add(head);
    tail = part(0.12, 0.1, 0.1, fur, 0, 0.98, -0.78); g.add(tail);
    for (const [x, z] of [[-0.28, 0.5], [0.28, 0.5], [-0.28, -0.5], [0.28, -0.5]]) {
      const l = limb(fur, fur, dark, 0.22, 0.46, 0.42, x, 0.9, z, 0.05);
      for (let c = -1; c <= 1; c++) l.userData.k.add(part(0.025, 0.02, 0.1, claw, c * 0.06, -0.42 + 0.03, 0.14));
      g.add(l); legs.push(l);
    }
    return out({ g });
  }
  if (sp === 'duck') {
    const green = mat(0x2a6b46), brown = mat(jit(0x8b6a48)), white = mat(0xf2efe8), bill = mat(0xe8b82a), gray = mat(0x9a9a98);
    body = new THREE.Group(); g.add(body);
    body.add(ico(0.12, 0.9, 0.85, 1.5, brown, 0, 0.1, 0, 1)); body.add(ico(0.1, 1, 0.8, 1.1, gray, 0, 0.14, -0.04));
    body.add(part(0.03, 0.03, 0.14, white, 0, 0.17, -0.2));
    head = new THREE.Group(); head.position.set(0, 0.26, 0.15);
    head.add(ico(0.065, 1, 1, 1, green, 0, 0.0, 0.0)); head.add(part(0.05, 0.02, 0.1, bill, 0, -0.01, 0.1)); head.add(part(0.09, 0.012, 0.04, white, 0, -0.05, 0.0));
    eyeList = eyes(head, black, 0.045, 0.02, 0.03, 0.02); eyeList.forEach((e) => head.add(e));
    g.add(head);
    g.add(part(0.05, 0.18, 0.05, brown, 0, 0.2, 0.1));
    for (const sx of [-1, 1]) { const w = new THREE.Group(); w.position.set(sx * 0.1, 0.14, 0); w.add(part(0.2, 0.02, 0.2, brown, sx * 0.1, 0, 0)); g.add(w); wings.push(w); }
    tail = cone(0.05, 0.12, 4, brown, 0, 0.12, -0.2, -Math.PI / 2, 0); g.add(tail);
    return out({ g });
  }
  // fish
  const c = [0x6aa3b8, 0x7aa05a, 0xc88a4a, 0x8f9cb5][Math.floor(Math.random() * 4)];
  const sk = mat(jit(c)), belly = mat(0xe8eef0), fin = mat(0x3a5c6a);
  body = new THREE.Group(); g.add(body);
  body.add(barrel(0.05, 0.08, 0.32, 0.8, 1.1, sk, 0, 0, 0, 6)); body.add(part(0.05, 0.03, 0.26, belly, 0, -0.04, 0));
  head = new THREE.Group(); head.position.set(0, 0, 0.16); head.add(part(0.03, 0.03, 0.01, black, 0.04, 0.02, -0.02)); g.add(head);
  tail = new THREE.Group(); tail.position.set(0, 0, -0.16); tail.add(part(0.01, 0.12, 0.09, fin, 0, 0, -0.04)); g.add(tail);
  body.add(part(0.01, 0.07, 0.1, fin, 0, 0.08, 0));
  return out({ g });
}
function white() { return mat(0xeeeeee); }
