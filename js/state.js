import { LEVEL_GRIDS } from "./config.js";

export function samePos(a, b) {
  return Boolean(a && b && a.x === b.x && a.y === b.y);
}

export function createInitialState() {
  const lvl = LEVEL_GRIDS[0];
  return {
    levelIndex: 0,
    levelNumber: 1,
    levelName: lvl.name,
    isMaxLevel: false,
    cols: lvl.grid[0].length,
    rows: lvl.grid.length,
    grid: lvl.grid,
    snake: [{ x: 5, y: 10 }, { x: 4, y: 10 }, { x: 3, y: 10 }],
    dir: { x: 1, y: 0 },
    dirQueue: [],
    healFood: null,
    shieldFood: null,
    easterEgg: null,
    eatenTotal: 0,
    eatenInCycle: 0,
    required: lvl.required,
    hp: 100,
    maxHp: 100,
    baseMaxHp: 100,
    eggHealUntilBlock: null,
    eggShieldUntilBlock: null,
    healLeft: 0,
    shieldLeft: 0,
    shieldCharges: 0,
    fullHpComboPct: 0,
    comboReady: false,
    comboReward: null,
    comboChoice: null,
    overlayText: "",
    paused: false,
    gameOver: false
  };
}

export function getFreeCells(state, extra = []) {
  const occupiedList = [
    state.healFood,
    state.shieldFood,
    state.easterEgg,
    ...extra
  ].filter(Boolean);

  const free = [];
  for (let y = 0; y < state.rows; y++) {
    for (let x = 0; x < state.cols; x++) {
      if (state.grid[y][x] !== 1) continue;
      if (state.snake.some(s => s.x === x && s.y === y)) continue;
      if (occupiedList.some(item => item.x === x && item.y === y)) continue;
      free.push({ x, y });
    }
  }
  return free;
}

export function pickFreeCell(state, extra = []) {
  const free = getFreeCells(state, extra);
  if (!free.length) return null;
  return free[Math.floor(Math.random() * free.length)];
}

export function setupLevelPickups(state) {
  state.healFood = null;
  state.shieldFood = null;
  state.easterEgg = null;

  state.healFood = pickFreeCell(state);
  state.shieldFood = pickFreeCell(state);
  state.easterEgg = pickFreeCell(state);
}

export function relocateVisiblePickupsOnBlockChange(state) {
  const prevHeal = state.healFood;
  const prevShield = state.shieldFood;
  state.healFood = null;
  state.shieldFood = null;

  state.healFood = pickFreeCell(state, [prevHeal, prevShield]);
  state.shieldFood = pickFreeCell(state, [state.healFood, prevShield]);
}