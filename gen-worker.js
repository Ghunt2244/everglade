// EVERGLADE - heightmap generation worker
import { makeWorld } from './world.js';

let world = null;

onmessage = (e) => {
  const m = e.data;
  if (m.type === 'init') {
    world = makeWorld(m.seed);
    postMessage({ type: 'ready' });
    return;
  }
  if (m.type === 'gen') {
    const { cx, cz, size, grid, edge, id } = m;
    const n = grid + 1 + edge * 2;
    const h = new Float32Array(n * n);
    const x0 = cx * size, z0 = cz * size;
    const step = size / grid;
    for (let j = 0; j < n; j++) {
      const wz = z0 + (j - edge) * step;
      for (let i = 0; i < n; i++) {
        h[j * n + i] = world.height(x0 + (i - edge) * step, wz);
      }
    }
    postMessage({ type: 'chunk', id, cx, cz, h }, [h.buffer]);
  }
};
