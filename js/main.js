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


// Touch

const TOUCH_DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 }
};

function attachTouchpad(el, { threshold = 22 } = {}) {
  if (!el) return;

  let activePointerId = null;
  let lastX = 0;
  let lastY = 0;

  el.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") return;
    activePointerId = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
    el.classList.add("is-active");
    el.setPointerCapture?.(e.pointerId);
  });

  el.addEventListener("pointermove", (e) => {
    if (e.pointerId !== activePointerId) return;

    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    if (Math.hypot(dx, dy) < threshold) return;

    const dir =
      Math.abs(dx) > Math.abs(dy)
        ? (dx > 0 ? TOUCH_DIRS.right : TOUCH_DIRS.left)
        : (dy > 0 ? TOUCH_DIRS.down : TOUCH_DIRS.up);

    engine.queueDirection(dir);
    lastX = e.clientX;
    lastY = e.clientY;
  });

  const endGesture = (e) => {
    if (e.pointerId !== activePointerId) return;
    activePointerId = null;
    el.classList.remove("is-active");
  };

  el.addEventListener("pointerup", endGesture);
  el.addEventListener("pointercancel", endGesture);
}

attachTouchpad(document.getElementById("touchpad"), { threshold: 22 });

engine.resetGame();