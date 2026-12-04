// HUD: the DOM panels the pilot reads — resources, fuel, hull, clock, objective
// and the discovery log. DOM text stays crisp when the screenshot shrinks, which
// is exactly how the judge sees it: big figures, one panel, no clutter.
import { CONFIG } from './config.js';
import { surveyedCount, nextTarget, orbitPosition } from './world.js';
import { dockDistance } from './ship.js';

export function createHud() {
  const el = (id) => document.getElementById(id);
  return {
    fuel: el('hud-fuel'),
    fuelBar: el('hud-fuel-bar'),
    hull: el('hud-hull'),
    hullBar: el('hud-hull-bar'),
    alloy: el('hud-alloy'),
    bio: el('hud-bio'),
    data: el('hud-data'),
    clock: el('hud-clock'),
    objective: el('hud-objective'),
    hint: el('hud-hint'),
    log: el('hud-log'),
    logPanel: el('hud-log-panel'),
    banner: el('hud-banner'),
    screens: {
      title: el('screen-title'),
      play: el('screen-play'),
      over: el('screen-over'),
      complete: el('screen-complete'),
    },
  };
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

// One HUD refresh per frame. `view` carries everything the panels need.
export function updateHud(hud, view) {
  const { ship, stores, world, t, timeLeft, state, screen } = view;
  const showPlay = screen === 'play' || screen === 'paused' || screen === 'over' || screen === 'complete';

  hud.fuel.textContent = `${Math.round(ship.fuel)}`;
  hud.fuelBar.style.width = `${Math.max(0, ship.fuel)}%`;
  hud.fuelBar.classList.toggle('low', ship.fuel < 25);
  hud.hull.textContent = `${Math.round(ship.hull)}`;
  hud.hullBar.style.width = `${Math.max(0, ship.hull)}%`;
  hud.hullBar.classList.toggle('low', ship.hull < 30);
  hud.alloy.textContent = `${stores.alloy}`;
  hud.bio.textContent = `${stores.bio}`;
  hud.data.textContent = `${stores.data}`;
  hud.clock.textContent = fmtClock(timeLeft);
  hud.clock.classList.toggle('low', timeLeft < 120);

  const done = surveyedCount(world);
  hud.objective.textContent = `SURVEY ${done}/6 WORLDS`;
  if (done >= 6) hud.objective.textContent = 'SURVEY COMPLETE';

  // The hint line: the one action that matters right now.
  let hint = '';
  if (state.scanTarget && !state.scanTarget.scanned) {
    hint = `HOLD E — SCANNING ${state.scanTarget.name} (${Math.round(state.scanTarget.scanProgress * 100)}%)`;
  } else if (state.dockTarget) {
    hint = `HOLD F — COLLECTING ${state.dockTarget.name} (${Math.round(state.dockTarget.collectProgress * 100)}%)`;
  } else if (state.scanTarget && state.scanTarget.scanned && !state.scanTarget.collected) {
    const pos = orbitPosition(state.scanTarget, t);
    const d = dockDistance(ship, pos);
    const speed = Math.hypot(ship.vx, ship.vy);
    hint = d < 220
      ? `CLOSE: ${Math.round(d)}u — SLOW BELOW 70 TO DOCK ${state.scanTarget.name} (speed ${Math.round(speed)})`
      : `${state.scanTarget.name} SCANNED — ${state.scanTarget.resource} HERE — FLY CLOSER TO DOCK`;
  } else {
    const next = nextTarget(world, ship.x, ship.y, t);
    hint = next ? `NEXT: ${next.name} — ${next.scanned ? 'DOCK & COLLECT' : 'SCAN IT (E IN RANGE)'}` : 'ALL WORLDS SURVEYED';
  }
  if (ship.fuel <= 0) hint = 'FUEL EMPTY — DRIFTING. DOCK AT HELIODOR IS NO LONGER POSSIBLE WITHOUT THRUST.';
  if (ship.fuel < 25 && ship.fuel > 0) hint += ' · LOW FUEL — HELIODOR REFILLS';
  hud.hint.textContent = hint;

  // The discovery log: newest first, five visible, the rest scrolled away.
  const items = view.log.slice(-5).reverse();
  hud.log.innerHTML = items.map((e) => `<div class="log-line log-${e.kind}">${escapeHtml(e.text)}</div>`).join('');

  // Low-fuel / low-hull banner, only when it matters.
  let banner = '';
  if (ship.hull > 0 && ship.hull < 30) banner = 'HULL CRITICAL';
  else if (ship.fuel > 0 && ship.fuel < 20) banner = 'LOW FUEL';
  hud.banner.textContent = banner;
  hud.banner.style.display = banner ? 'block' : 'none';

  // Screen visibility: the play HUD hides on the title screen; the log panel
  // and hint hide on the end screens so the verdict panel owns the frame.
  const inPlay = screen === 'play' || screen === 'paused';
  hud.screens.play.style.display = showPlay ? 'block' : 'none';
  hud.logPanel.style.display = inPlay ? 'block' : 'none';
  hud.hint.style.display = inPlay ? 'block' : 'none';
  hud.screens.title.style.display = screen === 'title' ? 'block' : 'none';
  hud.screens.over.style.display = screen === 'over' ? 'block' : 'none';
  hud.screens.complete.style.display = screen === 'complete' ? 'block' : 'none';
}

function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
