import { MAX_SHIELD } from "./config.js";
import { getLevelMeta } from "./renderer.js";

export function createHud(refs) {
  function setBanner(text = "", mode = "") {
    refs.pickupBanner.textContent = text;
    refs.pickupBanner.className = "pickup-banner" + (mode ? ` ${mode}` : "");
  }

  function setStatus(text) {
    refs.statusLabel.textContent = text;
  }

  function setPauseLabel(isPaused) {
    refs.pauseBtn.textContent = isPaused ? "Reanudar" : "Pausar";
  }

  function renderHud(state) {
    if (!state) return;

    const lvl = getLevelMeta(state);
    refs.levelLabel.textContent = state.levelIndex + 1;
    refs.shapeLabel.textContent = lvl.name;
    refs.blocksLabel.textContent = `${state.eatenInCycle}/${state.required}`;
    refs.cycleLabel.textContent = `Ciclo: ${state.eatenInCycle} · Total: ${state.eatenTotal}`;

    const hpPct = Math.max(0, Math.min(100, (state.hp / state.maxHp) * 100));
    refs.hpBar.style.width = `${hpPct}%`;
    refs.hpBar.style.backgroundColor =
      hpPct > 50 ? "#22c55e" : hpPct > 25 ? "#eab308" : "#ef4444";
    refs.hpText.textContent = `${Math.round(state.hp)}/${state.maxHp}`;

    const shieldPct = Math.max(0, Math.min(100, (state.shieldCharges / MAX_SHIELD) * 100));
    refs.shieldBar.style.width = `${shieldPct}%`;
    refs.shieldText.textContent = `${state.shieldCharges}/${MAX_SHIELD}`;

    refs.shieldBadge.textContent = state.shieldFood ? "Escudo: en mapa" : "Escudo: tomado";
    refs.shieldBadge.className = state.shieldFood ? "badge active-shield" : "badge";

    const healLeft = state.healLeft ?? 0;
    const shieldLeft = state.shieldLeft ?? 0;

    if (healLeft > 0 || shieldLeft > 0) {
      const parts = [];
      if (healLeft > 0) parts.push(`Vida ${healLeft}b`);
      if (shieldLeft > 0) parts.push(`Escudo ${shieldLeft}b`);
      refs.eggBadge.textContent = `Huevo: ${parts.join(" · ")}`;
      refs.eggBadge.className = "badge active-egg";
    } else {
      refs.eggBadge.textContent = state.easterEgg ? "Huevo: en mapa" : "Huevo: tomado";
      refs.eggBadge.className = "badge";
    }
  }

  return { setBanner, setStatus, setPauseLabel, renderHud };
}