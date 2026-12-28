import { DRAIN_MS, EGG_BLOCK_RULES, LEVEL_GRIDS, MAX_SHIELD, TICK_MS } from "./config.js";
import { createInitialState, relocateVisiblePickupsOnBlockChange, samePos, setupLevelPickups } from "./state.js";
import { renderCanvas, syncCanvasSize } from "./renderer.js";

export function getLevelSpec(levelGrids, levelNumber, baseTickMs = TICK_MS) {
  const base = levelGrids[(levelNumber - 1) % levelGrids.length];
  const isMax = levelNumber % 5 === 0;
  const tier = Math.floor((levelNumber - 1) / 5);

  return {
    ...base,
    levelNumber,
    isMax,
    name: isMax ? `${base.name} · MAX` : base.name,
    required: base.required + Math.min(10, Math.floor(levelNumber / 2)),
    tickMs: Math.max(65, baseTickMs - (levelNumber - 1) * 3 - (isMax ? 12 : 0)),
    hpDrainMultiplier: Math.min(2.4, 1 + (levelNumber - 1) * 0.05 + (isMax ? 0.35 : 0)),
    tier,
  };
}

export function applyEasterEggBanner(state, hud, healBlocks, shieldBlocks, maxShield) {
  if (state.lastEggRoll === 0) {
    state.eggHealUntilBlock = Math.min(state.required, state.eatenInCycle + healBlocks);
    const blocks = state.eggHealUntilBlock - state.eatenInCycle;
    state.hp = state.maxHp;
    hud.setBanner(`Vida ${blocks}b`, "egg-heal");
  } else if (state.lastEggRoll === 1) {
    state.eggShieldUntilBlock = Math.min(state.required, state.eatenInCycle + shieldBlocks);
    const blocks = state.eggShieldUntilBlock - state.eatenInCycle;
    state.shieldCharges = maxShield;
    hud.setBanner(`Escudo ${blocks}b`, "egg-shield");
  } else {
    state.eggHealUntilBlock = Math.min(state.required, state.eatenInCycle + healBlocks);
    state.eggShieldUntilBlock = Math.min(state.required, state.eatenInCycle + shieldBlocks);
    const hBlocks = state.eggHealUntilBlock - state.eatenInCycle;
    const sBlocks = state.eggShieldUntilBlock - state.eatenInCycle;
    state.hp = state.maxHp;
    state.shieldCharges = maxShield;
    hud.setBanner(`Ambos · Vida ${hBlocks}b / Escudo ${sBlocks}b`, "egg-both");
  }
}

export function createGameEngine({ canvas, ctx, hud }) {
  let state = null;
  let shieldFlashUntil = 0;
  let moveTimer = null;
  let hpDrainTimer = null;
  let lastEggRoll = -1;
  let levelNumber = 1;
  let currentSpec = getLevelSpec(LEVEL_GRIDS, 1, TICK_MS);

  function wrapCoord(val, max) {
    return ((val % max) + max) % max;
  }

  function findWrapDestination(x, y, dx, dy) {
    let nx = wrapCoord(x, state.cols);
    let ny = wrapCoord(y, state.rows);
    for (let i = 0; i < Math.max(state.cols, state.rows); i++) {
      if (state.grid[ny][nx] === 1) return { x: nx, y: ny };
      nx = wrapCoord(nx + dx, state.cols);
      ny = wrapCoord(ny + dy, state.rows);
    }
    return null;
  }

  function rollEggOutcome() {
    const pool = [0, 1, 2].filter(n => n !== lastEggRoll);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    lastEggRoll = pick;
    return pick;
  }

  function triggerEasterEgg() {
    const roll = rollEggOutcome();
    state.easterEgg = null;
    state.lastEggRoll = roll;

    const healBlocks = randomIntInclusive(
      EGG_BLOCK_RULES.healMinBlocks,
      EGG_BLOCK_RULES.healMaxBlocks
    );
    const shieldBlocks = EGG_BLOCK_RULES.shieldBlocks;

    applyEasterEggBanner(state, hud, healBlocks, shieldBlocks, MAX_SHIELD);
  }

  function syncEggBlockLimits() {
    if (state.eggHealUntilBlock !== null && state.eatenInCycle >= state.eggHealUntilBlock) {
      state.eggHealUntilBlock = null;
    }
    if (state.eggShieldUntilBlock !== null && state.eatenInCycle >= state.eggShieldUntilBlock) {
      state.eggShieldUntilBlock = null;
    }
    state.healLeft = state.eggHealUntilBlock !== null ? Math.max(0, state.eggHealUntilBlock - state.eatenInCycle) : 0;
    state.shieldLeft = state.eggShieldUntilBlock !== null ? Math.max(0, state.eggShieldUntilBlock - state.eatenInCycle) : 0;
  }

  function advanceComboProgress(amount) {
    if (!state || state.gameOver || state.paused || state.comboReady) return;
    state.fullHpComboPct = Math.min(100, (state.fullHpComboPct || 0) + amount);
    if (state.fullHpComboPct >= 100) {
      state.fullHpComboPct = 100;
      state.comboReady = true;
      state.comboReward = Math.random() < 0.5 ? "heal" : "shield";
      hud.setBanner(
        state.comboReward === "heal" ? "Combo listo: Activar: Vida" : "Combo listo: Activar: Escudo",
        state.comboReward === "heal" ? "egg-heal" : "egg-shield"
      );
    }
  }

  function advanceLevel() {
    const ratio = Math.min(1, state.eatenInCycle / Math.max(1, state.required));
    const carriedHp = Math.max(15, Math.round(25 + ratio * 75));

    if (state.hp >= state.maxHp) {
      advanceComboProgress(currentSpec.isMax ? 35 : 25);
    }

    levelNumber += 1;
    currentSpec = getLevelSpec(LEVEL_GRIDS, levelNumber, TICK_MS);
    state.levelIndex = (levelNumber - 1) % LEVEL_GRIDS.length;
    state.levelNumber = levelNumber;
    state.levelName = currentSpec.name;
    state.isMaxLevel = currentSpec.isMax;

    const nextGrid = currentSpec.grid || state.grid;
    state.cols = nextGrid[0].length;
    state.rows = nextGrid.length;
    state.grid = nextGrid;
    state.required = currentSpec.required;
    state.eatenInCycle = 0;
    state.eggHealUntilBlock = null;
    state.eggShieldUntilBlock = null;
    state.healLeft = 0;
    state.shieldLeft = 0;
    state.dirQueue = [];
    state.hp = Math.min(state.maxHp, carriedHp);
    state.snake = [
      { x: Math.floor(state.cols / 2), y: Math.floor(state.rows / 2) },
      { x: Math.floor(state.cols / 2) - 1, y: Math.floor(state.rows / 2) },
      { x: Math.floor(state.cols / 2) - 2, y: Math.floor(state.rows / 2) }
    ];
    state.dir = { x: 1, y: 0 };

    syncCanvasSize(canvas, state);
    setupLevelPickups(state);
    startMoveTimer(currentSpec.tickMs);
  }

  function stepSnake() {
    if (!state || state.gameOver || state.paused) return;

    if (state.dirQueue.length > 0) {
      state.dir = state.dirQueue.shift();
    }

    const head = state.snake[0];
    let next = { x: head.x + state.dir.x, y: head.y + state.dir.y };

    const outOfBounds =
      next.x < 0 || next.y < 0 || next.x >= state.cols || next.y >= state.rows;
    const blockedCell = !outOfBounds && state.grid[next.y][next.x] !== 1;

    if (outOfBounds || blockedCell) {
      const dest = findWrapDestination(next.x, next.y, state.dir.x, state.dir.y);
      const eggShieldActive =
        state.eggShieldUntilBlock !== null && state.eatenInCycle < state.eggShieldUntilBlock;

      if (eggShieldActive && dest) {
        shieldFlashUntil = Date.now() + 450;
        next = dest;
        hud.setStatus("Escudo de huevo activo: cruce gratis");
      } else if (state.shieldCharges > 0 && dest) {
        state.shieldCharges -= 1;
        shieldFlashUntil = Date.now() + 450;
        next = dest;
        hud.setStatus("Escudo activado: cruzaste al otro lado");
      } else {
        state.gameOver = true;
        state.overlayText = dest ? "Chocaste con el muro" : "Sin salida válida";
        hud.setStatus(dest ? "Game Over — chocaste con el muro" : "Sin salida válida — Game Over");
        return;
      }
    }

    const willEatAny =
      samePos(next, state.healFood) ||
      samePos(next, state.shieldFood) ||
      samePos(next, state.easterEgg);

    const bodyToCheck = willEatAny ? state.snake : state.snake.slice(0, -1);
    if (bodyToCheck.some(seg => seg.x === next.x && seg.y === next.y)) {
      state.gameOver = true;
      state.overlayText = "Te mordiste";
      hud.setStatus("Game Over — te mordiste");
      return;
    }

    state.snake.unshift(next);
    let grew = false;
    let pickedVisibleBlock = false;

    if (samePos(next, state.easterEgg)) {
      grew = true;
      triggerEasterEgg();
    } else if (samePos(next, state.healFood)) {
      grew = true;
      pickedVisibleBlock = true;
      state.healFood = null;
      state.hp = Math.min(state.maxHp, state.hp + 25);
      state.eatenTotal += 1;
      state.eatenInCycle += 1;
    } else if (samePos(next, state.shieldFood)) {
      grew = true;
      pickedVisibleBlock = true;
      state.shieldFood = null;
      state.shieldCharges = Math.min(MAX_SHIELD, state.shieldCharges + 1);
      state.eatenTotal += 1;
      state.eatenInCycle += 1;
    }

    if (!grew) state.snake.pop();

    if (pickedVisibleBlock) {
      syncEggBlockLimits();
      if (state.eatenInCycle >= state.required) {
        advanceLevel();
        return;
      }
      relocateVisiblePickupsOnBlockChange(state);
    }
  }

  function renderAll() {
    renderCanvas(canvas, ctx, state, shieldFlashUntil);
    hud.renderHud(state);
  }

  function startMoveTimer(tickMs) {
    clearInterval(moveTimer);
    moveTimer = setInterval(() => {
      if (!state) return;
      stepSnake();
      renderAll();
    }, tickMs);
  }

  function startTimers() {
    clearInterval(hpDrainTimer);

    hpDrainTimer = setInterval(() => {
      if (!state || state.gameOver || state.paused) return;

      const hpProtected =
        state.eggHealUntilBlock !== null && state.eatenInCycle < state.eggHealUntilBlock;

      if (!hpProtected) {
        const drain = (2.5 + (levelNumber - 1) * 0.8) * currentSpec.hpDrainMultiplier;
        state.hp = Math.max(0, state.hp - drain);
      }

      if (state.hp >= state.maxHp && !state.comboReady) {
        advanceComboProgress(4);
      }

      if (state.hp <= 0) {
        state.gameOver = true;
        state.overlayText = "Te quedaste sin vida";
        hud.setStatus("Te quedaste sin vida");
      }
      renderAll();
    }, DRAIN_MS);

    startMoveTimer(currentSpec.tickMs);
  }

  function queueDirection(candidate) {
    if (!state || state.gameOver) return;
    const lastDir = state.dirQueue.length ? state.dirQueue[state.dirQueue.length - 1] : state.dir;
    if (candidate.x !== -lastDir.x || candidate.y !== -lastDir.y) {
      if (state.dirQueue.length < 2) state.dirQueue.push(candidate);
    }
  }

  function togglePause() {
    if (!state || state.gameOver) return;
    state.paused = !state.paused;
    state.overlayText = state.paused ? "Presiona P para continuar" : "";
    hud.setPauseLabel(state.paused);
    hud.setStatus(state.paused ? "Juego en pausa" : "Flechas o WASD · P para pausar");
    renderAll();
  }

  function activateCombo() {
    if (!state || !state.comboReady) return;

    if (state.comboReward === "heal") {
      state.hp = state.maxHp;
      hud.setBanner("Combo activado: Vida llena", "egg-heal");
    } else {
      state.shieldCharges = MAX_SHIELD;
      hud.setBanner("Combo activado: Escudo máximo", "egg-shield");
    }

    state.comboReady = false;
    state.comboReward = null;
    state.fullHpComboPct = 0;
    renderAll();
  }

  function resetGame() {
    state = createInitialState();
    lastEggRoll = -1;
    levelNumber = 1;
    currentSpec = getLevelSpec(LEVEL_GRIDS, 1, TICK_MS);
    state.levelNumber = 1;
    state.levelName = currentSpec.name;
    state.isMaxLevel = currentSpec.isMax;

    hud.setPauseLabel(false);
    hud.setBanner("");
    syncCanvasSize(canvas, state);
    setupLevelPickups(state);
    hud.setStatus("Flechas o WASD · P para pausar");
    startTimers();
    renderAll();
  }

  return { resetGame, togglePause, queueDirection, activateCombo };
}

function randomIntInclusive(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}