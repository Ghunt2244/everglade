// EVERGLADE - shared world generation (main thread + worker)
// Deterministic seeded noise, height field, moisture, biome colors.

export const SEA = 0;            // water level
export const SNOW_BASE = 86;     // snow line base altitude

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeNoise2D(seed) {
  const rand = mulberry32(seed);
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const n = Math.floor(rand() * (i + 1));
    const q = p[i]; p[i] = p[n]; p[n] = q;
  }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const GX = [1, -1, 1, -1, 1, -1, 0, 0];
  const GY = [1, 1, -1, -1, 0, 0, 1, -1];
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const lerp = (t, a, b) => a + t * (b - a);
  function grad(h, x, y) {
    const g = h & 7;
    return GX[g] * x + GY[g] * y;
  }
  return function noise2(x, y) {
    const X = Math.floor(x), Y = Math.floor(y);
    const xf = x - X, yf = y - Y;
    const xi = X & 255, yi = Y & 255;
    const aa = perm[perm[xi] + yi], ab = perm[perm[xi] + yi + 1];
    const ba = perm[perm[xi + 1] + yi], bb = perm[perm[xi + 1] + yi + 1];
    const u = fade(xf), v = fade(yf);
    const x1 = lerp(u, grad(aa, xf, yf), grad(ba, xf - 1, yf));
    const x2 = lerp(u, grad(ab, xf, yf - 1), grad(bb, xf - 1, yf - 1));
    return lerp(v, x1, x2) * 1.42; // normalize roughly to [-1,1]
  };
}

export function makeWorld(seed) {
  const nBase = makeNoise2D(seed);
  const nWarp = makeNoise2D(seed + 101);
  const nMoist = makeNoise2D(seed + 202);
  const nDetail = makeNoise2D(seed + 303);

  function fbm(n, x, y, oct, lac = 2.0, gain = 0.5) {
    let a = 1, f = 1, s = 0, norm = 0;
    for (let i = 0; i < oct; i++) {
      s += a * n(x * f, y * f);
      norm += a;
      a *= gain; f *= lac;
    }
    return s / norm;
  }
  function ridged(n, x, y, oct) {
    let a = 1, f = 1, s = 0, norm = 0;
    for (let i = 0; i < oct; i++) {
      const nn = n(x * f, y * f);
      s += a * (1 - Math.sqrt(nn * nn + 0.09)); // soft abs: rounds knife-edge creases so fold walls keep light
      norm += a;
      a *= 0.5; f *= 2.05;
    }
    return s / norm; // 0..1
  }
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smooth = (a, b, v) => {
    const t = clamp01((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  // ---- height field ----
  function continent(x, z) { return fbm(nBase, x / 1100, z / 1100, 3); }
  function mountainMask(x, z) {
    return smooth(0.10, 0.52, fbm(nBase, x / 520 + 13.7, z / 520 - 7.3, 4));
  }
  function height(x, z) {
    const c = continent(x, z);
    const wx = x + 260 * fbm(nWarp, x / 640, z / 640, 3);
    const wz = z + 260 * fbm(nWarp, x / 640 + 5.2, z / 640 + 1.3, 3);
    const m = mountainMask(x, z);
    const r = ridged(nBase, wx / 520, wz / 520, 5);
    const hills = fbm(nBase, x / 170, z / 170, 4);
    const detail = nDetail(x / 43, z / 43);
    const mg = m * m * (3 - 2 * m); // gate ridged relief (and its fold creases) to true mountain zones
    // clamp r: the soft-abs ridged sum can dip below 0, and pow(negative, 1.7) is
    // NaN - NaN vertices used to punch holes in chunks (the "tearing" glitch)
    return c * 42 + mg * Math.pow(Math.max(0, r), 1.7) * 150 + hills * 9 + detail * 2.4 + 5;
  }
  function moisture(x, z) {
    return clamp01(fbm(nMoist, x / 700 + 3.1, z / 700 - 8.7, 4) * 0.5 + 0.5);
  }
  function detail(x, z) {
    return fbm(nDetail, x / 6.3, z / 6.3, 2) * 0.5 + 0.5;
  }

  // ---- biome colors ----
  // hex -> [r,g,b] 0..1 (sRGB)
  const C = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
  const PAL = {
    sand: C(0xcdb87f),
    grassLush: C(0x55853d),
    grassDry: C(0x87994e),
    meadow: C(0x6d9145),
    forestFloor: C(0x4c7036),
    rock: C(0x8a857b),
    rockDark: C(0x6e6a62),
    snow: C(0xeef2f6),
    lakebed: C(0x6a6f52),
  };
  function mix3(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }

  // returns [r,g,b] sRGB 0..1
  function biomeColor(x, z, h, slope, out) {
    const mo = moisture(x, z);
    const d = detail(x, z);
    const d2 = nDetail(x / 31 + 11, z / 31 - 4) * 0.5 + 0.5;

    // base grass: moisture drives lush vs dry, patchiness via d2
    let col = mix3(PAL.grassDry, PAL.grassLush, clamp01(mo * 1.15 + (d2 - 0.5) * 0.5));
    col = mix3(col, PAL.meadow, smooth(0.35, 0.75, d2) * 0.65);
    // forest floor tint where moisture high
    col = mix3(col, PAL.forestFloor, smooth(0.55, 0.85, mo) * 0.42);

    // beaches
    col = mix3(col, PAL.sand, 1 - smooth(1.4, 4.2, h + (d - 0.5) * 2));
    // underwater bed
    if (h < SEA + 0.5) {
      const t = smooth(SEA + 0.5, SEA - 6, h);
      col = mix3(PAL.sand, PAL.lakebed, t);
    }

    // rock: steep slopes and high altitude
    const rockW = Math.max(smooth(0.55, 0.9, slope), smooth(68, 105, h + (d2 - 0.5) * 26));
    let rock = mix3(PAL.rock, PAL.rockDark, d2);
    col = mix3(col, rock, rockW);

    // snow above line (line wobbles with noise), not on the steepest cliffs
    const snowLine = SNOW_BASE + (d2 - 0.5) * 26;
    const snowW = smooth(snowLine, snowLine + 9, h) * (1 - smooth(0.75, 0.95, slope));
    col = mix3(col, PAL.snow, snowW);

    // subtle brightness variation
    const b = 0.9 + 0.2 * d;
    out[0] = col[0] * b; out[1] = col[1] * b; out[2] = col[2] * b;
    return out;
  }

  // tree presence at a point (also used for placement)
  function treeScore(x, z) {
    const mo = moisture(x, z);
    return mo + 0.35 * fbm(nMoist, x / 140 + 9.7, z / 140 + 2.2, 3);
  }

  return { height, moisture, detail, biomeColor, treeScore, continent, mountainMask, fbm, nBase, nDetail, nWarp, nMoist, clamp01, smooth };
}
