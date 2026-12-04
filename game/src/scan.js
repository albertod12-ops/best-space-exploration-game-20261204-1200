// Scan and collect: the verbs that turn flying into surveying. A scan reveals a
// world (its resource, its hazard, its story); a dock collects it. Both are
// channels — hold range, hold still — so patience is a mechanic, not a wait.
// The discovery log is the game's memory: every find lands there, in order.
import { CONFIG } from './config.js';
import { orbitPosition } from './world.js';

export function createLog() {
  return [];
}

export function logLine(log, text, kind = 'info') {
  log.push({ text, kind, at: performance.now() });
  if (log.length > 40) log.shift();
}

// One fixed step of the scan/collect state machine. scanHeld is true while the
// pilot holds E (or the scan button); dockHeld is true while F is held near a
// world. Returns events for sounds and log lines.
export function stepSurvey(state, world, ship, scanHeld, dockHeld, dt, t) {
  const events = [];
  if (!ship.alive) return events;

  // Find the nearest world in scan range.
  let target = null;
  let targetPos = null;
  let best = Infinity;
  for (const p of world.planets) {
    const pos = orbitPosition(p, t);
    const d = Math.hypot(pos.x - ship.x, pos.y - ship.y);
    if (d < CONFIG.SCAN_RANGE && d < best) {
      best = d;
      target = p;
      targetPos = pos;
    }
  }
  state.scanTarget = target;
  state.scanDistance = target ? Math.round(best) : null;

  if (target && !target.scanned) {
    if (scanHeld && ship.fuel > 0) {
      target.scanProgress += dt / CONFIG.SCAN_SECONDS;
      ship.fuel = Math.max(0, ship.fuel - (CONFIG.FUEL_SCAN_COST / CONFIG.SCAN_SECONDS) * dt);
      if (target.scanProgress >= 1) {
        target.scanned = true;
        target.scanProgress = 1;
        events.push({ type: 'scanned', planet: target });
      }
    } else {
      // Breaking range or releasing E bleeds the channel away.
      target.scanProgress = Math.max(0, target.scanProgress - dt / 1.5);
    }
  }

  // Docking: only a scanned world can be collected — you do not land blind.
  let dockTarget = null;
  if (!ship.dockedAt) {
    for (const p of world.planets) {
      if (!p.scanned || p.collected) continue;
      const pos = orbitPosition(p, t);
      const d = Math.hypot(pos.x - ship.x, pos.y - ship.y);
      const speed = Math.hypot(ship.vx, ship.vy);
      if (d < CONFIG.DOCK_RANGE && speed < CONFIG.DOCK_MAX_SPEED) {
        dockTarget = p;
        break;
      }
    }
  }
  state.dockTarget = dockTarget;

  if (dockTarget && dockHeld) {
    dockTarget.collectProgress += dt / CONFIG.COLLECT_SECONDS;
    if (dockTarget.collectProgress >= 1) {
      dockTarget.collected = true;
      dockTarget.collectProgress = 1;
      ship.dockedAt = dockTarget.key;
      events.push({ type: 'collected', planet: dockTarget });
    }
  } else if (dockTarget) {
    dockTarget.collectProgress = Math.max(0, dockTarget.collectProgress - dt / 1.5);
  }

  // Undock is the main loop's job: any thrust input clears the dock before the
  // ship's step runs, since a docked ship's step returns early.
  return events;
}

// Apply a collected world's yield to the stores. Returns a summary line.
export function applyYield(stores, planet) {
  if (planet.resource === 'FUEL') {
    const before = stores.fuel;
    stores.fuel = Math.min(CONFIG.FUEL_MAX, stores.fuel + planet.yield);
    return `+${Math.round(stores.fuel - before)} FUEL from ${planet.name}`;
  }
  stores[planet.resource.toLowerCase()] += planet.yield;
  return `+${planet.yield} ${planet.resource} from ${planet.name}`;
}

// Fresh survey state: what the HUD reads every frame.
export function createSurveyState() {
  return { scanTarget: null, scanDistance: null, dockTarget: null };
}
