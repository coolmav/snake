import { createHud } from "./hud.js";
import { createGameEngine } from "./engine.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const hud = createHud({
  pickupBanner: document.getElementById("pickupBanner"),
  levelLabel: document.getElementById("levelLabel"),
  shapeLabel: document.getElementById("shapeLabel"),
  blocksLabel: document.getElementById("blocksLabel"),
  hpBar: document.getElementById("hpBar"),
  hpText: document.getElementById("hpText"),
  shieldBar: document.getElementById("shieldBar"),
  shieldText: document.getElementById("shieldText"),
  eggBadge: document.getElementById("eggBadge"),
  shieldBadge: document.getElementById("shieldBadge"),
  statusLabel: document.getElementById("statusLabel"),
  cycleLabel: document.getElementById("cycleLabel"),
  pauseBtn: document.getElementById("pauseBtn")
});

const engine = createGameEngine({ canvas, ctx, hud });

const DIRS = {
  arrowup: { x: 0, y: -1 }, w: { x: 0, y: -1 },
  arrowdown: { x: 0, y: 1 }, s: { x: 0, y: 1 },
  arrowleft: { x: -1, y: 0 }, a: { x: -1, y: 0 },
  arrowright: { x: 1, y: 0 }, d: { x: 1, y: 0 }
};

window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (k === "p") {
    engine.togglePause();
    return;
  }
  const candidate = DIRS[k];
  if (candidate) engine.queueDirection(candidate);
});

document.getElementById("pauseBtn").addEventListener("click", () => engine.togglePause());
document.getElementById("restartBtn").addEventListener("click", () => engine.resetGame());

engine.resetGame();