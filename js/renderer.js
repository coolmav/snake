import { CELL, LEVEL_GRIDS } from "./config.js";

export function syncCanvasSize(canvas, state) {
  canvas.width = state.cols * CELL;
  canvas.height = state.rows * CELL;
}

function drawStar(ctx, cx, cy, spikes, outerRadius, innerRadius) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;

  ctx.beginPath();
  ctx.moveTo(cx, cy - outerRadius);

  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerRadius, cy + Math.sin(rot) * innerRadius);
    rot += step;
  }

  ctx.closePath();
}

export function renderCanvas(canvas, ctx, state, shieldFlashUntil) {
  if (!state) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < state.rows; y++) {
    for (let x = 0; x < state.cols; x++) {
      if (state.grid[y][x] === 1) {
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(x * CELL, y * CELL, CELL - 1, CELL - 1);
      }
    }
  }

  if (Date.now() < shieldFlashUntil) {
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);
  }

  // Huevo de Pascua como estrellita (mezcla verde + azul)
  if (state.easterEgg) {
    const x0 = state.easterEgg.x * CELL;
    const y0 = state.easterEgg.y * CELL;
    const cx = x0 + CELL / 2;
    const cy = y0 + CELL / 2;
    const pulse = 1 + 0.08 * Math.sin(Date.now() / 180);

    const grad = ctx.createLinearGradient(x0, y0, x0 + CELL, y0 + CELL);
    grad.addColorStop(0, "#22c55e");
    grad.addColorStop(1, "#38bdf8");

    ctx.save();
    drawStar(ctx, cx, cy, 5, CELL * 0.46 * pulse, CELL * 0.21 * pulse);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  // Vida visible (verde)
  if (state.healFood) {
    ctx.fillStyle = "#22c55e";
    ctx.beginPath();
    ctx.arc(state.healFood.x * CELL + CELL / 2, state.healFood.y * CELL + CELL / 2, CELL * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Escudo visible (azul)
  if (state.shieldFood) {
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(state.shieldFood.x * CELL + CELL / 2, state.shieldFood.y * CELL + CELL / 2, CELL * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#bae6fd";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  if (state.comboChoice && state.comboChoice.active) {
    const isHeal = state.comboChoice.reward === "heal";
    const accent = isHeal ? "#22c55e" : "#38bdf8";
    const label = isHeal ? "VIDA LLENA" : "ESCUDO MÁXIMO";
    const secs = Math.max(0, state.comboChoice.timerSec).toFixed(1);

    ctx.save();
    ctx.fillStyle = "rgba(2, 6, 23, 0.78)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 18px system-ui, sans-serif";
    ctx.fillText("COMBO 100% — PREMIO", canvas.width / 2, canvas.height / 2 - 32);

    ctx.fillStyle = accent;
    ctx.font = "800 24px system-ui, sans-serif";
    ctx.fillText(label, canvas.width / 2, canvas.height / 2);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "500 13px system-ui, sans-serif";
    ctx.fillText(
      `Enter / Clic para aplicar · Auto en ${secs}s`,
      canvas.width / 2,
      canvas.height / 2 + 32
    );
    ctx.restore();
    return;
  }
  
  state.snake.forEach((seg, i) => {
    ctx.fillStyle = i === 0 ? "#e2e8f0" : "#64748b";
    ctx.fillRect(seg.x * CELL + 1, seg.y * CELL + 1, CELL - 2, CELL - 2);
    if (i === 0 && state.shieldCharges > 0) {
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2;
      ctx.strokeRect(seg.x * CELL + 1, seg.y * CELL + 1, CELL - 2, CELL - 2);
    }
  });

  if (state.gameOver || state.paused) {
    ctx.save();
    ctx.fillStyle = "rgba(2, 6, 23, 0.72)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const title = state.gameOver ? "GAME OVER" : "PAUSA";
    const subtitle = state.overlayText || (state.paused ? "Presiona P para continuar" : "");

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillStyle = state.gameOver ? "#f87171" : "#38bdf8";
    ctx.font = "700 28px system-ui, sans-serif";
    ctx.fillText(title, canvas.width / 2, canvas.height / 2 - 14);

    if (subtitle) {
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "500 14px system-ui, sans-serif";
      ctx.fillText(subtitle, canvas.width / 2, canvas.height / 2 + 16);
    }
    ctx.restore();
  }

  state.snake.forEach((seg, i) => {
    ctx.fillStyle = i === 0 ? "#e2e8f0" : "#64748b";
    ctx.fillRect(seg.x * CELL + 1, seg.y * CELL + 1, CELL - 2, CELL - 2);
    if (i === 0 && state.shieldCharges > 0) {
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2;
      ctx.strokeRect(seg.x * CELL + 1, seg.y * CELL + 1, CELL - 2, CELL - 2);
    }
  });

  if (state.gameOver || state.paused) {
    ctx.save();
    ctx.fillStyle = "rgba(2, 6, 23, 0.72)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  
    const title = state.gameOver ? "GAME OVER" : "PAUSA";
    const subtitle = state.overlayText || (state.paused ? "Presiona P para continuar" : "");
  
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
  
    ctx.fillStyle = state.gameOver ? "#f87171" : "#38bdf8";
    ctx.font = "700 28px system-ui, sans-serif";
    ctx.fillText(title, canvas.width / 2, canvas.height / 2 - 14);
  
    if (subtitle) {
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "500 14px system-ui, sans-serif";
      ctx.fillText(subtitle, canvas.width / 2, canvas.height / 2 + 16);
    }
    ctx.restore();
  }
}

export function getLevelMeta(state) {
  return LEVEL_GRIDS[state.levelIndex];
}