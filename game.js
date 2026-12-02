// EVERGLADE - main
import * as THREE from './three.module.min.js';
import { makeWorld, SEA } from './world.js';
import { WORLD_SEED, QUALITY, autoQuality, LOD_SIZES } from './config.js';
import { SkyRig } from './sky.js';
import { makeWater } from './water.js';
import { GenPool, makeTerrainMaterial, TerrainStreamer } from './terrain.js';
import { TreeField, GrassField, CloudField, Motes } from './vegetation.js';
import { Controls } from './controls.js';
import { Hands } from './hands.js';
import { Inventory, ITEMS } from './inventory.js';
import { Survival } from './survival.js';
import { Builder } from './build.js';
import { Fauna } from './fauna.js';
import { Ambient } from './ambient.js';
import { Survival2 } from './survival2.js';
import { Tech } from './tech.js';
import { Extras } from './extras.js';

const params = new URLSearchParams(location.search);
let savedQ = null;
try { savedQ = localStorage.getItem('ev-quality'); } catch (e) {}
let qName = QUALITY[params.get('q')] ? params.get('q') : (QUALITY[savedQ] ? savedQ : autoQuality());
let quality = QUALITY[qName];
const DEV = params.get('dev') !== '0';
const AUTORUN = params.get('autorun') === '1';

// ---------- renderer ----------
const appEl = document.getElementById('app');
const viewW = () => Math.max(320, appEl.clientWidth || window.innerWidth);
const viewH = () => Math.max(240, appEl.clientHeight || window.innerHeight);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(viewW(), viewH());
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, quality.px));
renderer.shadowMap.enabled = quality.shadow > 0;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
appEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(71, viewW() / viewH(), 0.1, 7000);

const onResize = () => {
  camera.aspect = viewW() / viewH();
  camera.updateProjectionMatrix();
  if (typeof hands !== 'undefined') hands.resize(camera.aspect);
  renderer.setSize(viewW(), viewH());
};
addEventListener('resize', onResize);
new ResizeObserver(onResize).observe(appEl);

// ---------- world systems ----------
const world = makeWorld(WORLD_SEED);
const env = {
  timeUniform: { value: 0 },
  horizonUniform: { value: new THREE.Color(0xc3d5e2) },
  zenithUniform: { value: new THREE.Color(0x3a6ea8) },
  cloudDirUniform: { value: new THREE.Vector2(0.008, 0.011) },
};
const pool = new GenPool(WORLD_SEED, 3);
const terrainMat = makeTerrainMaterial(env);
const streamer = new TerrainStreamer(scene, world, pool, terrainMat, quality);
const sky = new SkyRig(scene, quality);
const water = makeWater(env, world);
scene.add(water.mesh);
let trees = new TreeField(scene, world, quality.trees);
const grassPerChunk = quality.grassCount;
let grass = new GrassField(scene, world, grassPerChunk, 64);
let clouds = new CloudField(scene, quality.clouds);
const motes = new Motes(scene);
const controls = new Controls(camera, renderer.domElement, world);
const hands = new Hands(); window.EVHANDS = hands;
hands.resize(camera.aspect);
const inv = new Inventory({ scene, world, camera, onToast: (m) => toast(m) });
renderer.autoClear = false;
const surv = new Survival({
  scene, camera, world, controls, inv, hands, sky, toast: (m) => toast(m),
  getTrees: () => trees,
  toggleCraft: () => toggleCraft(),
  getRespawn: () => (homes[0] ? { x: homes[0].x, z: homes[0].z, dy: 1 } : { x: spawn.x, z: spawn.z }),
  refreshTerrain: () => { streamer.lastCx = 1e9; },
  setModal: (open) => { if (open) { controls.enabled = false; controls.keys.clear(); try { document.exitPointerLock?.(); } catch (e) {} } else { controls.enabled = true; controls.requestLock(); } },
});
const builder = new Builder({ scene, world, camera, inv, surv, toast: (m) => toast(m) });
surv.builder = builder; surv.mods.push(builder);
const fauna = new Fauna({ scene, world, camera, surv });
surv.fauna = fauna; surv.mods.push(fauna);
const ambient = new Ambient({ scene, camera, world, surv });
surv.mods.push(ambient); window.EVAMB = ambient;
const surv2 = new Survival2({ scene, camera, world, surv });
surv.mods.push(surv2); window.EVSURV2 = surv2;
const tech = new Tech({ scene, camera, world, surv }); surv.mods.unshift(tech); surv.mods.push({ update: () => tech.label() });
const extras = new Extras({ scene, camera, world, surv }); surv.mods.push(extras); surv.mods.push({ update: () => extras.label() });
controls.groundFn = (x, z, y) => builder.groundFn(x, z, y);
controls.collide = (p, y) => builder.collide(p, y);

streamer.onChunkReady = (cx, cz, lod) => {
  if (lod > 1) return;
  const scale = LOD_SIZES[lod] / LOD_SIZES[0];
  const d = Math.max(Math.abs(cx - Math.floor(streamer.lastCx / scale)), Math.abs(cz - Math.floor(streamer.lastCz / scale)));
  trees.ensureChunk(cx, cz, lod);
  if (lod === 0 && d <= 2) grass.ensureChunk(cx, cz);
};

// ---------- spawn ----------
function findSpawn() {
  const ox = params.has('x') ? parseFloat(params.get('x')) : null;
  const oz = params.has('z') ? parseFloat(params.get('z')) : null;
  if (ox !== null && oz !== null) return { x: ox, z: oz };
  let best = null;
  for (let r = 0; r < 140 && !best; r += 1) {
    const steps = Math.max(8, r * 6);
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const x = Math.cos(a) * r * 24, z = Math.sin(a) * r * 24;
      const h = world.height(x, z);
      if (h < 9 || h > 46) continue;
      const e = 1.5;
      const slope = Math.hypot(world.height(x + e, z) - world.height(x - e, z),
                               world.height(x, z + e) - world.height(x, z - e)) / (2 * e);
      if (slope > 0.3) continue;
      // wants a view: terrain falling away or water within 260m in some direction
      let viewYaw = null, viewScore = -1e9;
      for (let d = 0; d < 10; d++) {
        const va = (d / 10) * Math.PI * 2;
        const vx = Math.cos(va), vz = Math.sin(va);
        const hNear = world.height(x + vx * 130, z + vz * 130);
        const hFar = world.height(x + vx * 300, z + vz * 300);
        const score = (h - hNear) + (h - hFar) * 0.6 + (hFar < SEA ? 26 : 0) + (hFar > 90 ? 14 : 0);
        if (score > viewScore) { viewScore = score; viewYaw = Math.atan2(-vx, -vz); }
      }
      if (viewScore > 12) { best = { x, z, yaw: viewYaw }; break; }
    }
  }
  return best || { x: 0, z: 0, yaw: 0 };
}

const spawn = findSpawn();
const spawnH = world.height(spawn.x, spawn.z);
camera.position.set(spawn.x, spawnH + 1.7, spawn.z);
controls.yaw = params.has('yaw') ? parseFloat(params.get('yaw')) : (spawn.yaw || 0);
controls.pitch = params.has('pitch') ? parseFloat(params.get('pitch')) : -0.06;
if (params.has('t')) { sky.time = parseFloat(params.get('t')); }

// ---------- HUD ----------
const statsEl = document.getElementById('stats');
const hintEl = document.getElementById('hint');
const compassStrip = document.getElementById('compass-strip');
{
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  let html = '';
  for (let rep = -1; rep <= 1; rep++) {
    for (let d = 0; d < 360; d += 15) {
      const deg = rep * 360 + d;
      const x = deg * 2.2;
      if (d % 45 === 0) {
        html += `<span class="card" style="left:${x}px">${names[d / 45]}</span>`;
      }
      html += `<i style="left:${x}px"></i>`;
    }
  }
  compassStrip.innerHTML = html;
}
function updateCompass() {
  let deg = (-controls.yaw * 180 / Math.PI) % 360;
  const pxPerDeg = 2.2;
  const center = compassStrip.parentElement.clientWidth / 2;
  compassStrip.style.transform = `translateX(${center - deg * pxPerDeg}px)`;
}

let fps = 60, frames = 0, fpsTime = 0;
let hudTime = 0;
function updateHUD(dt) {
  hudTime += dt;
  if (hudTime < 0.25) return;
  hudTime = 0;
  if (!DEV) return;
  const p = camera.position;
  const alt = Math.max(0, p.y - 1.7);
  statsEl.innerHTML = `<b>${Math.round(p.x)}, ${Math.round(p.z)}</b> &nbsp;ALT ${alt.toFixed(0)}M &nbsp;&middot;&nbsp; ${fps.toFixed(0)} FPS`;
  updateCompass();
}

// ---------- title / pause ----------
const titleEl = document.getElementById('title');
const pauseEl = document.getElementById('pause');
const loadingEl = document.getElementById('loading');
let started = false;

function start() {
  if (started) { resume(); return; }
  started = true;
  titleEl.classList.add('hidden');
  controls.enabled = true;
  controls.requestLock();
  setTimeout(() => { hintEl.style.opacity = '0'; }, 9000);
}
function resume() {
  pauseEl.classList.remove('open');
  controls.requestLock();
}
function openPause() {
  if (!started) return;
  pauseEl.classList.add('open');
}
titleEl.addEventListener('click', start);
pauseEl.addEventListener('click', (e) => { if (e.target === pauseEl || e.target.classList.contains('ev-foot')) resume(); });
controls.onEscape = () => { if (inv.open || surv.uiOpen) return; if (started && !('ontouchstart' in window && !window.matchMedia('(pointer:fine)').matches)) openPause(); };

// pause menu buttons
// quality applies in place: navigating to change ?q= would kill the File viewer's
// content lease ("content lease expired or invalid"), so rebuild live instead.
const qbtns = document.getElementById('qbtns');
const qbtnEls = {};
for (const name of ['low', 'medium', 'high', 'ultra']) {
  const b = document.createElement('button');
  b.textContent = name.toUpperCase();
  if (name === qName) b.classList.add('on');
  b.onclick = () => applyQuality(name);
  qbtnEls[name] = b;
  qbtns.appendChild(b);
}

function applyQuality(name) {
  if (!QUALITY[name] || name === qName) return;
  qName = name;
  quality = QUALITY[name];
  try { localStorage.setItem('ev-quality', name); } catch (e) {}
  for (const n of Object.keys(qbtnEls)) qbtnEls[n].classList.toggle('on', n === name);

  // resolution + shadows
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, quality.px));
  renderer.setSize(viewW(), viewH());
  renderer.shadowMap.enabled = quality.shadow > 0;
  const sun = sky.sun;
  sun.castShadow = quality.shadow > 0;
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  sun.shadow.mapSize.set(Math.max(quality.shadow, 1), Math.max(quality.shadow, 1));
  const sc = sun.shadow.camera;
  sc.left = -quality.shadowArea; sc.right = quality.shadowArea;
  sc.top = quality.shadowArea; sc.bottom = -quality.shadowArea;
  sc.updateProjectionMatrix();

  // terrain detail rings: streamer rebuilds its wanted set and culls the rest
  streamer.rings = quality.rings;
  streamer.lastCx = 1e9;

  // vegetation: rebuild fields at the new densities, repopulate loaded chunks
  const oldTrees = trees, oldGrass = grass, oldClouds = clouds;
  trees = new TreeField(scene, world, quality.trees);
  grass = new GrassField(scene, world, quality.grassCount, 64);
  clouds = new CloudField(scene, quality.clouds);
  oldTrees.dispose(); oldGrass.dispose(); oldClouds.dispose();
  const bcx = Math.floor(camera.position.x / LOD_SIZES[0]);
  const bcz = Math.floor(camera.position.z / LOD_SIZES[0]);
  for (const chunk of streamer.chunks.values()) {
    if (chunk.lod > 1) continue;
    trees.ensureChunk(chunk.cx, chunk.cz, chunk.lod);
    if (chunk.lod === 0 && Math.max(Math.abs(chunk.cx - bcx), Math.abs(chunk.cz - bcz)) <= 2) {
      grass.ensureChunk(chunk.cx, chunk.cz);
    }
  }
  trees.rebuild();
}
const timebtn = document.getElementById('timebtn');
timebtn.textContent = sky.paused ? 'PAUSED' : 'RUNNING';
timebtn.classList.toggle('on', !sky.paused);
timebtn.onclick = () => {
  sky.paused = !sky.paused;
  timebtn.textContent = sky.paused ? 'PAUSED' : 'RUNNING';
  timebtn.classList.toggle('on', !sky.paused);
};
const menubtn = document.getElementById('menubtn');
if (menubtn) menubtn.onclick = () => openPause();
const invybtn = document.getElementById('invybtn');
function setInvertY(v) {
  controls.invertY = v;
  invybtn.textContent = v ? 'ON' : 'OFF';
  invybtn.classList.toggle('on', v);
}
invybtn.onclick = () => setInvertY(!controls.invertY);
const touchbtn = document.getElementById('touchbtn');
const stageEl = document.querySelector('.ev-stage');
function setTouchUI(v) {
  if (stageEl) stageEl.classList.toggle('hide-touch', !v);
  touchbtn.textContent = v ? 'SHOWN' : 'HIDDEN';
  touchbtn.classList.toggle('on', v);
}
touchbtn.onclick = () => setTouchUI(!stageEl || !stageEl.classList.contains('hide-touch') ? false : true);
const fsbtn = document.getElementById('fsbtn');
if (fsbtn) {
  if (!document.fullscreenEnabled) fsbtn.style.display = 'none';
  else fsbtn.onclick = () => { try { (stageEl || document.querySelector('.ev-stage')).requestFullscreen()?.catch(() => {}); } catch (e) {} };
}
const flybtn = document.getElementById('flybtn');
function setFly(v) {
  controls.fly = v;
  flybtn.textContent = v ? 'ON' : 'OFF';
  flybtn.classList.toggle('on', v);
}
flybtn.onclick = () => setFly(!controls.fly);

// ---------- home spots ----------
// Multiple saved spots: H sets one at the current position, number keys 1-9
// jump back, and the pause menu lists them with GO / DEL. Persisted per device.
const MAX_HOMES = 9;
let homes = [];
try {
  const raw = JSON.parse(localStorage.getItem('ev-homes') || '[]');
  if (Array.isArray(raw)) homes = raw.filter((h) => h && isFinite(h.x) && isFinite(h.z)).slice(0, MAX_HOMES);
} catch (e) {}

const toastEl = document.getElementById('toast');
let toastTimer = 0;
function toast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

function saveHomes() {
  try { localStorage.setItem('ev-homes', JSON.stringify(homes)); } catch (e) {}
}

const homelistEl = document.getElementById('homelist');
function renderHomes() {
  if (!homelistEl) return;
  homelistEl.innerHTML = '';
  if (!homes.length) {
    const d = document.createElement('div');
    d.className = 'hempty';
    d.textContent = 'NONE YET - PRESS H OR SET HERE';
    homelistEl.appendChild(d);
    return;
  }
  homes.forEach((h, i) => {
    const row = document.createElement('div');
    row.className = 'hrow';
    const name = document.createElement('span');
    name.className = 'hname';
    name.textContent = `HOME ${i + 1}  (${Math.round(h.x)}, ${Math.round(h.z)})`;
    const go = document.createElement('button');
    go.textContent = 'GO';
    go.onclick = () => { goHome(i); resume(); };
    const del = document.createElement('button');
    del.textContent = 'DEL';
    del.onclick = () => {
      homes.splice(i, 1);
      saveHomes();
      renderHomes();
      toast(`HOME ${i + 1} DELETED`);
    };
    row.appendChild(name); row.appendChild(go); row.appendChild(del);
    homelistEl.appendChild(row);
  });
}

function setHomeHere() {
  if (homes.length >= MAX_HOMES) { toast(`HOME LIST FULL - DELETE ONE FIRST`); return; }
  homes.push({
    x: camera.position.x,
    y: camera.position.y,
    z: camera.position.z,
    yaw: controls.yaw,
    pitch: controls.pitch,
  });
  saveHomes();
  renderHomes();
  toast(`HOME ${homes.length} SAVED`);
}

function goHome(i) {
  const h = homes[i];
  if (!h) return;
  const y = isFinite(h.y) ? h.y : world.height(h.x, h.z) + 1.7;
  camera.position.set(h.x, y, h.z);
  if (isFinite(h.yaw)) controls.yaw = h.yaw;
  if (isFinite(h.pitch)) controls.pitch = h.pitch;
  controls.vel.set(0, 0, 0);
  controls.grounded = false;
  streamer.lastCx = 1e9; // force terrain refresh around the new spot
  toast(`HOME ${i + 1}`);
}

let homeCycle = -1;
const sethomebtn = document.getElementById('sethomebtn');
if (sethomebtn) sethomebtn.onclick = () => setHomeHere();
renderHomes();

function toggleCraft() {
  if (!started || surv.dead) return;
  if (surv.craftOpen) { surv.closeCraft(); controls.enabled = true; controls.requestLock(); }
  else {
    if (inv.open) toggleInv();
    surv.openCraft(); controls.enabled = false; controls.keys.clear(); try { document.exitPointerLock?.(); } catch (e) {}
  }
}
controls.onKey = (code) => {
  if (surv.modal) { if (code === 'Escape') surv.closeModal(); return; }
  if (surv.craftOpen) { if (code === 'Escape' || code === 'KeyC') toggleCraft(); return; }
  if (started) surv.onKey(code);
  if (started && (code === 'KeyI' || code === 'KeyE')) { toggleInv(); return; }
  if (inv.open) { if (code === 'Escape') toggleInv(); return; }
  if (started && code === 'BracketRight') inv.select(inv.sel + 1);
  if (started && code === 'BracketLeft') inv.select(inv.sel - 1);
  if (started && code === 'KeyQ') inv.dropSelected();
  if (code === 'KeyF') setFly(!controls.fly);
  if (code === 'KeyT') timebtn.onclick();
  if (code === 'KeyH' && started) setHomeHere();
  if (started && /^Digit[1-9]$/.test(code)) {
    if (controls.keys.has('AltLeft') || controls.keys.has('AltRight')) goHome(Number(code.slice(5)) - 1);
    else inv.select(Number(code.slice(5)) - 1);
  }
  if (started && code === 'KeyG' && homes.length) { homeCycle = (homeCycle + 1) % homes.length; goHome(homeCycle); }
  if (code === 'Space') { /* keep page from scrolling */ }
};
function toggleInv() {
  if (!started) return;
  surv.closedAt = performance.now();
  if (inv.open) { inv.close(); controls.enabled = true; controls.requestLock(); }
  else { inv.openPanel(); controls.enabled = false; controls.keys.clear(); try { document.exitPointerLock?.(); } catch (e) {} }
}
inv.btn.onclick = (e) => { e.stopPropagation(); toggleInv(); };
document.addEventListener('keydown', (e) => { if (e.code === 'Escape' && inv.open) toggleInv(); });
document.addEventListener('wheel', (e) => { if (started && controls.locked && !inv.open) inv.select(inv.sel + (e.deltaY > 0 ? 1 : -1)); }, { passive: true });
let mouseHeld = false;
document.addEventListener('mousedown', (e) => {
  if (!started || !controls.locked || inv.open || surv.uiOpen) return;
  if (e.button === 0) { mouseHeld = true; surv.primary(); }
  if (e.button === 2) surv.secondary();
});
document.addEventListener('mouseup', (e) => { if (e.button === 0) mouseHeld = false; });
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  if (e.code === 'Escape' && !controls.locked && !inv.open && !surv.uiOpen && performance.now() - (surv.closedAt || 0) > 400) openPause();
});

// touch detection
if ('ontouchstart' in window && navigator.maxTouchPoints > 0 && !window.matchMedia('(pointer:fine)').matches) {
  document.body.classList.add('touch');
}

// ---------- main loop ----------
const clock = new THREE.Clock();
let elapsed = 0;
let vegTimer = 0;

function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, clock.getDelta());
  elapsed += dt;
  frames++; fpsTime += dt;
  if (fpsTime >= 0.5) { fps = frames / fpsTime; frames = 0; fpsTime = 0; }

  env.timeUniform.value = elapsed;
  pool.pump(4);
  streamer.update(camera.position.x, camera.position.z);

  vegTimer += dt;
  if (vegTimer > 0.5) {
    vegTimer = 0;
    trees.dropFar(camera.position.x, camera.position.z, quality.rings[0] + 2);
    trees.rebuild();
    grass.dropFar(streamer.lastCx, streamer.lastCz, 3);
  }

  controls.update(dt);
  if (started) { if (mouseHeld) surv.primary(); surv.update(dt); }
  hands.setHeld(inv.held());
  hands.update(dt, {
    speed: Math.hypot(controls.vel.x, controls.vel.z), grounded: controls.grounded, vy: controls.vel.y,
    sprint: controls.keys.has('ShiftLeft') || controls.keys.has('ShiftRight'), fly: controls.fly,
    bobPhase: controls.bobPhase, bobAmp: controls.bobAmp, yaw: controls.yaw, pitch: controls.pitch,
  });
  if (started) inv.update(dt, camera.position, !inv.open);
  sky.advance(dt);
  sky.update(camera.position);
  env.horizonUniform.value.copy(sky.uniforms.uHorizon.value);
  env.zenithUniform.value.copy(sky.uniforms.uZenith.value);
  water.update(sky, camera.position, scene);
  { const uw = document.getElementById('uw'); if (uw) uw.style.opacity = camera.position.y < 0 ? '1' : '0'; }
  clouds.update(elapsed, camera.position, sky.cloudTint);
  motes.update(elapsed, camera.position);
  grass.update(elapsed, env.cloudDirUniform.value);
  updateHUD(dt);

  if (!started) {
    const r = streamer.readyNear(spawn.x, spawn.z, 2);
    loadingEl.textContent = r >= 1 ? '' : `SHAPING THE VALLEY - ${Math.round(r * 100)}%`;
  }

  renderer.clear();
  renderer.render(scene, camera);
  if (started) hands.render(renderer);
}

// ---------- debug interface ----------
window.THREE = THREE;
window.EVINV = inv;
window.EVSURV = surv;
window.EVBUILD = builder;
window.EVFAUNA = fauna;
window.EVHANDS = hands;
window.__world = { grass, trees, scene, renderer, camera };
window.EV = {
  get ready() { return streamer.readyNear(camera.position.x, camera.position.z, 2) >= 1; },
  get quality() { return qName; },
  get readyFrac() { return streamer.readyNear(camera.position.x, camera.position.z, 2); },
  get chunks() { return streamer.chunks.size; },
  get fps() { return fps; },
  get pos() { return { x: camera.position.x, y: camera.position.y, z: camera.position.z }; },
  get calls() { return renderer.info.render.calls; },
  get tris() { return renderer.info.render.triangles; },
  teleport(x, z, yaw, pitch, t) {
    camera.position.set(x, world.height(x, z) + 1.7, z);
    if (yaw !== undefined) controls.yaw = yaw;
    if (pitch !== undefined) controls.pitch = pitch;
    if (t !== undefined) sky.time = t;
    streamer.lastCx = 1e9; // force refresh
  },
  setTime(t) { sky.time = t; },
  pauseTime(v) { sky.paused = v; },
  fly(v) { setFly(v); },
  get homes() { return homes; },
  setHome: setHomeHere,
  goHome,
  start,
};

if (AUTORUN) {
  start();
  if (!DEV) { statsEl.style.display = 'none'; hintEl.style.display = 'none'; document.getElementById('crosshair').style.display = 'none'; }
}

tick();
