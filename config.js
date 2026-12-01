// EVERGLADE - configuration & quality presets
export const WORLD_SEED = 20261130;

export const GRID = 48;          // quads per chunk edge (L0)
export const LOD_SIZES = [64, 128, 256, 512]; // chunk world sizes per LOD

export const QUALITY = {
  low:    { px: 1.0, shadow: 1024, rings: [2, 3, 3, 2], trees: 2400,  grassCount: 900,  clouds: 16, shadowArea: 90 },
  medium: { px: 1.5, shadow: 2048, rings: [3, 3, 4, 3], trees: 6000,  grassCount: 2600, clouds: 28, shadowArea: 115 },
  high:   { px: 2.0, shadow: 4096, rings: [3, 4, 5, 3], trees: 11000, grassCount: 5200, clouds: 40, shadowArea: 140 },
  ultra:  { px: 2.0, shadow: 4096, rings: [4, 5, 6, 4], trees: 16000, grassCount: 8000, clouds: 54, shadowArea: 165 },
};

export function autoQuality() {
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 820);
  if (mobile) return 'medium';
  const cores = navigator.hardwareConcurrency || 4;
  return cores >= 6 ? 'high' : 'medium';
}

export const DAY_LENGTH = 1260;      // seconds per full day when cycle runs
export const START_TIME = 0.685;     // late golden afternoon
