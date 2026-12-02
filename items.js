// EVERGLADE - item catalogue, recipes and procedural icons
export const ITEMS = {
  // resources
  stick:   { name: 'Stick',   color: '#8a6238', max: 64, kind: 'res' },
  stone:   { name: 'Stone',   color: '#9aa0a6', max: 64, kind: 'res' },
  wood:    { name: 'Log',     color: '#6b4a2b', max: 64, kind: 'res' },
  plank:   { name: 'Plank',   color: '#c79a5e', max: 64, kind: 'res' },
  hide:    { name: 'Hide',    color: '#a2764f', max: 32, kind: 'res' },
  shell:   { name: 'Shell',   color: '#f2d9c4', max: 32, kind: 'res' },
  feather: { name: 'Feather', color: '#f4f4f4', max: 32, kind: 'res' },
  crystal: { name: 'Crystal', color: '#6fd6ff', max: 16, kind: 'res' },
  // food
  fish:    { name: 'Raw Fish', color: '#7aa5b8', max: 16, kind: 'food', food: 8, hp: -3, cook: 'cookedfish' },
  cookedfish: { name: 'Cooked Fish', color: '#c88a4a', max: 16, kind: 'food', food: 30, hp: 6 },
  berries: { name: 'Berries', color: '#c2305a', max: 32, kind: 'food', food: 9, hp: 0 },
  flower:  { name: 'Flower',  color: '#f2b134', max: 32, kind: 'res' },
  meat:    { name: 'Raw Meat', color: '#c8505a', max: 16, kind: 'food', food: 10, hp: -4, cook: 'cooked' },
  cooked:  { name: 'Cooked Meat', color: '#8c4a2a', max: 16, kind: 'food', food: 38, hp: 8 },
  // tools / weapons
  axe:     { name: 'Stone Axe', color: '#9aa0a6', max: 1, kind: 'tool', dmg: 9, reach: 3.3, chop: 1 },
  spear:   { name: 'Spear',     color: '#b08a58', max: 1, kind: 'weapon', dmg: 17, reach: 3.9 },
  club:    { name: 'Club',      color: '#7a5430', max: 1, kind: 'weapon', dmg: 11, reach: 3.1 },
  bow:     { name: 'Bow',       color: '#8a6238', max: 1, kind: 'bow' },
  arrow:   { name: 'Arrow',     color: '#d9cfa8', max: 40, kind: 'ammo' },
  // placeables
  campfire:   { name: 'Campfire',   color: '#e8742a', max: 4,  kind: 'place', piece: 'campfire' },
  foundation: { name: 'Foundation', color: '#b98c55', max: 16, kind: 'place', piece: 'foundation' },
  wall:       { name: 'Wall',       color: '#b98c55', max: 32, kind: 'place', piece: 'wall' },
  doorway:    { name: 'Doorway',    color: '#b98c55', max: 16, kind: 'place', piece: 'doorway' },
  roof:       { name: 'Roof',       color: '#8a5a3a', max: 16, kind: 'place', piece: 'roof' },
  road:       { name: 'Road Tile',  color: '#a9a18f', max: 64, kind: 'place', piece: 'road' },
  shelter:    { name: 'Lean-to',    color: '#8a6238', max: 4,  kind: 'place', piece: 'shelter' },
  bed:        { name: 'Bed',        color: '#c2606a', max: 2,  kind: 'place', piece: 'bed' },
  chest:      { name: 'Chest',      color: '#8a5a2a', max: 4,  kind: 'place', piece: 'chest' },
};

// qty = how many you get; needs = ingredients
export const ICONS = {};
export const RECIPES = [
  { out: 'plank',      qty: 2, needs: { wood: 1 },                         tab: 'Basics' },
  { out: 'axe',        qty: 1, needs: { stick: 3, stone: 2 },              tab: 'Tools' },
  { out: 'club',       qty: 1, needs: { wood: 2 },                         tab: 'Tools' },
  { out: 'spear',      qty: 1, needs: { stick: 2, stone: 1 },              tab: 'Weapons' },
  { out: 'bow',        qty: 1, needs: { stick: 3, hide: 1 },               tab: 'Weapons' },
  { out: 'arrow',      qty: 4, needs: { stick: 1, feather: 1, stone: 1 },  tab: 'Weapons' },
  { out: 'campfire',   qty: 1, needs: { wood: 2, stick: 3, stone: 2 },     tab: 'Camp' },
  { out: 'shelter',    qty: 1, needs: { wood: 4, stick: 6 },               tab: 'Camp' },
  { out: 'bed',        qty: 1, needs: { plank: 3, hide: 2 },               tab: 'Camp' },
  { out: 'chest',      qty: 1, needs: { plank: 6 },                        tab: 'Camp' },
  { out: 'foundation', qty: 1, needs: { plank: 4 },                        tab: 'Build' },
  { out: 'wall',       qty: 1, needs: { plank: 3 },                        tab: 'Build' },
  { out: 'doorway',    qty: 1, needs: { plank: 3 },                        tab: 'Build' },
  { out: 'roof',       qty: 1, needs: { plank: 4 },                        tab: 'Build' },
  { out: 'road',       qty: 2, needs: { stone: 2 },                        tab: 'Build' },
];

// ---- procedural icons (no emoji fonts needed) ----
const cache = {};
export function iconURL(id) {
  if (cache[id]) return cache[id];
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.lineCap = 'round'; g.lineJoin = 'round';
  const it = ITEMS[id];
  const col = it.color;
  const line = (x1, y1, x2, y2, w, s) => { g.strokeStyle = s; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  const poly = (pts, f, s) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fillStyle = f; g.fill(); if (s) { g.strokeStyle = s; g.lineWidth = 2; g.stroke(); } };
  const circ = (x, y, r, f) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = f; g.fill(); };
  const dark = 'rgba(0,0,0,0.45)';
  switch (id) {
    case 'stick': line(14, 50, 50, 14, 7, '#5a3f22'); line(14, 50, 50, 14, 4, col); line(30, 34, 38, 40, 3, col); break;
    case 'wood': g.fillStyle = col; g.fillRect(10, 24, 44, 18); circ(10, 33, 9, '#c79a5e'); circ(10, 33, 5, '#8a6238'); g.strokeStyle = dark; g.lineWidth = 2; g.strokeRect(10, 24, 44, 18); break;
    case 'plank': poly([[8, 22], [56, 22], [56, 42], [8, 42]], col, dark); line(14, 30, 50, 30, 2, 'rgba(90,60,30,.6)'); line(14, 36, 40, 36, 2, 'rgba(90,60,30,.5)'); break;
    case 'stone': poly([[14, 44], [10, 28], [24, 14], [42, 14], [54, 28], [50, 44], [32, 52]], col, dark); poly([[24, 14], [42, 14], [34, 26]], '#c3c8cd'); break;
    case 'hide': poly([[12, 16], [50, 12], [56, 30], [48, 52], [18, 54], [8, 34]], col, dark); line(20, 30, 44, 34, 2, 'rgba(60,35,15,.5)'); break;
    case 'shell': poly([[32, 10], [54, 44], [10, 44]], col, dark); for (let i = -2; i <= 2; i++) line(32, 14, 32 + i * 9, 44, 2, 'rgba(160,110,90,.6)'); break;
    case 'feather': poly([[12, 52], [20, 28], [44, 8], [52, 14], [40, 40]], '#f6f6f6', dark); line(14, 52, 46, 12, 2, '#aaa'); break;
    case 'crystal': poly([[32, 6], [46, 28], [38, 58], [26, 58], [18, 28]], col, 'rgba(255,255,255,.7)'); poly([[32, 6], [38, 30], [26, 30]], '#c9f1ff'); break;
    case 'berries': circ(22, 38, 11, '#c2305a'); circ(40, 34, 11, '#a82350'); circ(32, 22, 9, '#d5486f'); line(32, 12, 34, 4, 3, '#3d8f3d'); circ(19, 34, 3, 'rgba(255,255,255,.5)'); break;
    case 'fish': poly([[8, 32], [22, 20], [42, 22], [52, 32], [42, 42], [22, 44]], '#7aa5b8', dark); poly([[50, 32], [60, 20], [60, 44]], '#3a5c6a'); circ(18, 30, 2.5, '#0c0c0e'); break;
    case 'cookedfish': poly([[8, 32], [22, 20], [42, 22], [52, 32], [42, 42], [22, 44]], '#c88a4a', dark); poly([[50, 32], [60, 20], [60, 44]], '#8a5a2a'); circ(18, 30, 2.5, '#0c0c0e'); line(24, 26, 24, 38, 2, 'rgba(60,25,10,.6)'); line(32, 26, 32, 38, 2, 'rgba(60,25,10,.6)'); break;
    case 'flower': for (let i = 0; i < 6; i++) { const a = i * 1.047; circ(32 + Math.cos(a) * 13, 28 + Math.sin(a) * 13, 8, '#f6c64e'); } circ(32, 28, 7, '#c2602a'); line(32, 38, 32, 58, 3, '#3d8f3d'); break;
    case 'meat': poly([[10, 30], [24, 14], [46, 14], [56, 30], [48, 50], [22, 52]], col, dark); circ(44, 22, 6, '#f0e0d0'); break;
    case 'cooked': poly([[10, 30], [24, 14], [46, 14], [56, 30], [48, 50], [22, 52]], col, dark); circ(44, 22, 6, '#f0e0d0'); line(20, 32, 40, 40, 3, 'rgba(60,25,10,.6)'); break;
    case 'axe': line(16, 54, 46, 14, 7, '#4a3220'); line(16, 54, 46, 14, 4, '#9a7342'); poly([[34, 10], [58, 18], [52, 36], [38, 28]], '#aeb4ba', dark); break;
    case 'spear': line(10, 56, 50, 12, 5, '#4a3220'); line(10, 56, 50, 12, 3, '#b08a58'); poly([[46, 4], [58, 18], [48, 20], [42, 10]], '#c3c8cd', dark); break;
    case 'club': line(14, 54, 42, 20, 6, '#4a3220'); poly([[36, 8], [52, 14], [54, 30], [40, 34], [32, 22]], '#7a5430', dark); break;
    case 'bow': g.strokeStyle = '#4a3220'; g.lineWidth = 7; g.beginPath(); g.arc(14, 32, 30, -1.1, 1.1); g.stroke(); g.strokeStyle = col; g.lineWidth = 4; g.beginPath(); g.arc(14, 32, 30, -1.1, 1.1); g.stroke(); line(30, 7, 30, 57, 1.5, '#ddd'); break;
    case 'arrow': line(10, 54, 52, 12, 3, '#d9cfa8'); poly([[54, 8], [48, 18], [58, 16]], '#aeb4ba'); poly([[8, 56], [12, 46], [20, 54]], '#f0f0f0'); break;
    case 'campfire': line(12, 50, 52, 40, 6, '#6b4a2b'); line(12, 40, 52, 50, 6, '#5a3f22'); poly([[32, 8], [46, 34], [40, 44], [24, 44], [18, 32]], '#e8742a'); poly([[32, 22], [40, 38], [24, 38]], '#ffd36a'); break;
    case 'foundation': poly([[8, 38], [32, 26], [56, 38], [32, 50]], '#c79a5e', dark); poly([[8, 38], [32, 50], [32, 56], [8, 44]], '#8a6238'); poly([[56, 38], [32, 50], [32, 56], [56, 44]], '#6b4a2b'); break;
    case 'wall': g.fillStyle = '#c79a5e'; g.fillRect(10, 10, 44, 44); g.strokeStyle = dark; g.lineWidth = 2; g.strokeRect(10, 10, 44, 44); for (let i = 1; i < 4; i++) line(10, 10 + i * 11, 54, 10 + i * 11, 2, 'rgba(90,60,30,.55)'); break;
    case 'doorway': g.fillStyle = '#c79a5e'; g.fillRect(8, 10, 48, 44); g.fillStyle = '#20150c'; g.fillRect(22, 24, 20, 30); g.strokeStyle = dark; g.lineWidth = 2; g.strokeRect(8, 10, 48, 44); break;
    case 'roof': poly([[6, 44], [32, 14], [58, 44]], '#8a5a3a', dark); line(32, 14, 32, 44, 2, 'rgba(0,0,0,.35)'); break;
    case 'road': poly([[8, 40], [24, 22], [56, 22], [40, 40]], '#a9a18f', dark); circ(26, 30, 3, '#8a8474'); circ(40, 30, 3, '#8a8474'); circ(32, 35, 2.5, '#c9c2b0'); break;
    case 'shelter': poly([[6, 52], [32, 12], [58, 52]], '#8a6238', dark); poly([[22, 52], [32, 30], [42, 52]], '#20150c'); break;
    case 'bed': g.fillStyle = '#8a6238'; g.fillRect(8, 34, 48, 14); g.fillStyle = '#c2606a'; g.fillRect(10, 24, 44, 14); g.fillStyle = '#f2f2f2'; g.fillRect(10, 24, 12, 10); break;
    case 'chest': g.fillStyle = '#8a5a2a'; g.fillRect(8, 24, 48, 28); poly([[8, 24], [14, 12], [50, 12], [56, 24]], '#a06a34', dark); g.fillStyle = '#e6c15a'; g.fillRect(28, 28, 8, 10); break;
    default: if (ICONS[id]) ICONS[id](g, { line, poly, circ, dark, col }); else circ(32, 32, 16, col);
  }
  cache[id] = c.toDataURL();
  return cache[id];
}

// ---- Everglade 2.0 batch D: building additions ----
Object.assign(ITEMS, {
  window:    { name: 'Window',      color: '#b98c55', max: 16, kind: 'place', piece: 'window' },
  stonewall: { name: 'Stone Wall',  color: '#8f8f88', max: 32, kind: 'place', piece: 'wall', mat: 's' },
  stairs:    { name: 'Stairs',      color: '#b98c55', max: 8,  kind: 'place', piece: 'stairs' },
  ramp:      { name: 'Ramp',        color: '#b98c55', max: 8,  kind: 'place', piece: 'ramp' },
  fence:     { name: 'Fence',       color: '#b98c55', max: 32, kind: 'place', piece: 'fence' },
  planter:   { name: 'Planter Box', color: '#8a5a2a', max: 6,  kind: 'place', piece: 'planter' },
  lantern:   { name: 'Lantern',     color: '#f2b84a', max: 8,  kind: 'place', piece: 'lantern' },
});
Object.assign(ICONS, {
  window: (g, h) => { h.poly([[8, 10], [56, 10], [56, 54], [8, 54]], '#c79a5e', h.dark); h.poly([[20, 20], [44, 20], [44, 44], [20, 44]], '#9fd4e8', h.dark); h.line(32, 20, 32, 44, 2, '#7a5430'); h.line(20, 32, 44, 32, 2, '#7a5430'); },
  stonewall: (g, h) => { h.poly([[8, 10], [56, 10], [56, 54], [8, 54]], '#8f8f88', h.dark); for (let i = 1; i < 4; i++) h.line(8, 10 + i * 11, 56, 10 + i * 11, 2, 'rgba(0,0,0,.35)'); for (let r = 0; r < 4; r++) for (let k = 1; k < 3; k++) h.line(8 + k * 16 + (r % 2) * 8, 10 + r * 11, 8 + k * 16 + (r % 2) * 8, 21 + r * 11, 2, 'rgba(0,0,0,.35)'); },
  stairs: (g, h) => { for (let i = 0; i < 5; i++) h.poly([[8 + i * 10, 54 - i * 9], [58, 54 - i * 9], [58, 54 - i * 9 + 9], [8 + i * 10, 54 - i * 9 + 9]], i % 2 ? '#c79a5e' : '#b98c55', h.dark); },
  ramp: (g, h) => { h.poly([[6, 50], [58, 50], [58, 18]], '#c79a5e', h.dark); h.line(6, 50, 58, 18, 3, '#8a6238'); },
  fence: (g, h) => { for (const x of [12, 32, 52]) h.poly([[x - 4, 54], [x - 4, 16], [x, 10], [x + 4, 16], [x + 4, 54]], '#b98c55', h.dark); h.line(8, 26, 56, 26, 4, '#c79a5e'); h.line(8, 40, 56, 40, 4, '#c79a5e'); },
  planter: (g, h) => { h.poly([[8, 34], [56, 34], [50, 54], [14, 54]], '#8a5a2a', h.dark); h.poly([[8, 34], [56, 34], [56, 40], [8, 40]], '#3b2a1a'); for (const x of [18, 32, 46]) { h.line(x, 36, x, 20, 3, '#3d8f3d'); h.circ(x, 18, 4, '#c2305a'); } },
  lantern: (g, h) => { h.poly([[24, 18], [40, 18], [44, 52], [20, 52]], '#f2b84a', h.dark); h.poly([[26, 24], [38, 24], [40, 48], [24, 48]], '#ffe9a0'); h.line(22, 12, 42, 12, 4, '#4a4d52'); h.line(32, 4, 32, 12, 3, '#4a4d52'); },
});
RECIPES.push(
  { out: 'window',    qty: 1, needs: { plank: 3, stick: 2 },             tab: 'Build' },
  { out: 'stonewall', qty: 1, needs: { stone: 8, plank: 1 },             tab: 'Build' },
  { out: 'stairs',    qty: 1, needs: { plank: 7 },                       tab: 'Build' },
  { out: 'ramp',      qty: 1, needs: { plank: 4, stick: 2 },             tab: 'Build' },
  { out: 'fence',     qty: 2, needs: { plank: 2, stick: 2 },             tab: 'Build' },
  { out: 'planter',   qty: 1, needs: { plank: 4, stone: 2 },             tab: 'Build' },
  { out: 'lantern',   qty: 1, needs: { stick: 2, stone: 2, plank: 1 },   tab: 'Build' },
);
