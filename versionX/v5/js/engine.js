import { DRAIN_MS, EGG_BLOCK_RULES, LEVEL_GRIDS, MAX_SHIELD, TICK_MS } from "./config.js";
import { createInitialState, relocateVisiblePickupsOnBlockChange, samePos, setupLevelPickups } from "./state.js";
import { renderCanvas, syncCanvasSize } from "./renderer.js";

export function createGameEngine({ canvas, ctx, hud }) {
  let state = null;
  let shieldFlashUntil = 0;
  let moveTimer = null;
  let hpDrainTimer = null;
  let lastEggRoll = -1;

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
    return pick; // 0: Vida, 1: Escudo, 2: Ambos
  }

  function triggerEasterEgg() {
    const roll = rollEggOutcome();
    state.easterEgg = null;

    const healBlocks = randomIntInclusive(
      EGG_BLOCK_RULES.healMinBlocks,
      EGG_BLOCK_RULES.healMaxBlocks
    );
    const shieldBlocks = EGG_BLOCK_RULES.shieldBlocks;

    if (roll === 0) {
      state.eggHealUntilBlock = Math.min(state.required, state.eatenInCycle + healBlocks);
      const blocks = state.eggHealUntilBlock - state.eatenInCycle;
      state.hp = state.maxHp;
      hud.setBanner(`Vida ${blocks}b`, "egg-heal");
    } else if (roll === 1) {
      state.eggShieldUntilBlock = Math.min(state.required, state.eatenInCycle + shieldBlocks);
      const blocks = state.eggShieldUntilBlock - state.eatenInCycle;
      state.shieldCharges = MAX_SHIELD;
      hud.setBanner(`Escudo ${blocks}b`, "egg-shield");
    } else {
      state.eggHealUntilBlock = Math.min(state.required, state.eatenInCycle + healBlocks);
      state.eggShieldUntilBlock = Math.min(state.required, state.eatenInCycle + shieldBlocks);
      const hBlocks = state.eggHealUntilBlock - state.eatenInCycle;
      const sBlocks = state.eggShieldUntilBlock - state.eatenInCycle;
      state.hp = state.maxHp;
      state.shieldCharges = MAX_SHIELD;
      hud.setBanner(`Ambos · Vida ${hBlocks}b / Escudo ${sBlocks}b`, "egg-both");
    }
  }

  function syncEggBlockLimits() {
    if (
      state.eggHealUntilBlock !== null &&
      state.eatenInCycle >= state.eggHealUntilBlock
    ) {
      state.eggHealUntilBlock = null;
    }
    if (
      state.eggShieldUntilBlock !== null &&
      state.eatenInCycle >= state.eggShieldUntilBlock
    ) {
      state.eggShieldUntilBlock = null;
    }
  }

  function advanceLevel() {
    const ratio = Math.min(1, state.eatenInCycle / Math.max(1, state.required));
    const carriedHp = Math.max(15, Math.round(25 + ratio * 75));

    state.levelIndex = Math.min(LEVEL_GRIDS.length - 1, state.levelIndex + 1);
    const nextLvl = LEVEL_GRIDS[state.levelIndex];

    state.cols = nextLvl.grid[0].length;
    state.rows = nextLvl.grid.length;
    state.grid = nextLvl.grid;
    state.required = nextLvl.required;
    state.eatenInCycle = 0;
    state.eggHealUntilBlock = null;
    state.eggShieldUntilBlock = null;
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

  function startTimers() {
    clearInterval(moveTimer);
    clearInterval(hpDrainTimer);

    hpDrainTimer = setInterval(() => {
      if (!state || state.gameOver || state.paused) return;

      const hpProtected =
        state.eggHealUntilBlock !== null && state.eatenInCycle < state.eggHealUntilBlock;
      if (hpProtected) return;

      const drain = 2.5 + state.levelIndex * 0.8;
      state.hp = Math.max(0, state.hp - drain);
      if (state.hp <= 0) {
        state.gameOver = true;
        hud.setStatus("Te quedaste sin vida");
        renderAll();
      }
    }, DRAIN_MS);

    moveTimer = setInterval(() => {
      if (!state) return;
      stepSnake();
      renderAll();
    }, TICK_MS);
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
    hud.setPauseLabel(state.paused);
    hud.setStatus(state.paused ? "Juego en pausa" : "Flechas o WASD · P para pausar");
    renderAll();
  }

  function resetGame() {
    state = createInitialState();
    lastEggRoll = -1;
    hud.setPauseLabel(false);
    hud.setBanner("");
    syncCanvasSize(canvas, state);
    setupLevelPickups(state);
    hud.setStatus("Flechas o WASD · P para pausar");
    startTimers();
    renderAll();
  }

  return { resetGame, togglePause, queueDirection };
}

function randomIntInclusive(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}