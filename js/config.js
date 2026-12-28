export const CELL = 20;
export const MAX_SHIELD = 3;
export const TICK_MS = 130;
export const DRAIN_MS = 500;

export function makeRectGrid(cols, rows) {
  return Array.from({ length: rows }, () => Array(cols).fill(1));
}

export function makeAnimalMask(size) {
  return Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => {
      const inBody = r >= 4 && r <= size - 3 && c >= 3 && c <= size - 4;
      const leftEar = r >= 1 && r <= 4 && c >= 5 && c <= 8;
      const rightEar = r >= 1 && r <= 4 && c >= size - 9 && c <= size - 6;
      return inBody || leftEar || rightEar ? 1 : 0;
    })
  );
}

export const LEVEL_GRIDS = [
  { name: "Cuadro", required: 5, grid: makeRectGrid(20, 20) },
  { name: "Cuadro +", required: 8, grid: makeRectGrid(24, 24) },
  { name: "Silueta Gato", required: 10, grid: makeAnimalMask(24) }
];

export const EGG_BLOCK_RULES = {
  healMinBlocks: 2,
  healMaxBlocks: 6,
  shieldBlocks: 4,
  bothMinBlocks: 2,
  bothMaxBlocks: 6
};