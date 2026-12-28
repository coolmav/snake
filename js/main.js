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
  comboBar: document.getElementById("comboBar"),
  comboText: document.getElementById("comboText"),
  comboBadge: document.getElementById("comboBadge"),
  activateComboBtn: document.getElementById("activateComboBtn"),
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
document.getElementById("activateComboBtn")?.addEventListener("click", () => engine.activateCombo());

const PAD_DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 }
};

document.querySelectorAll(".pad-btn").forEach((btn) => {
  const sendDir = (e) => {
    e.preventDefault();
    const dir = PAD_DIRS[btn.dataset.dir];
    if (dir) engine.queueDirection(dir);
  };
  btn.addEventListener("pointerdown", sendDir);
});

let touchStartX = 0;
let touchStartY = 0;

canvas.addEventListener("touchstart", (e) => {
  const t = e.touches[0];
  if (!t) return;
  touchStartX = t.clientX;
  touchStartY = t.clientY;
}, { passive: true });

canvas.addEventListener("touchmove", (e) => {
  e.preventDefault();
}, { passive: false });

canvas.addEventListener("touchend", (e) => {
  const t = e.changedTouches[0];
  if (!t) return;
  const dx = t.clientX - touchStartX;
  const dy = t.clientY - touchStartY;
  const threshold = 22;

  if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;
  if (Math.abs(dx) > Math.abs(dy)) {
    engine.queueDirection(dx > 0 ? PAD_DIRS.right : PAD_DIRS.left);
  } else {
    engine.queueDirection(dy > 0 ? PAD_DIRS.down : PAD_DIRS.up);
  }
}, { passive: true });

engine.resetGame();