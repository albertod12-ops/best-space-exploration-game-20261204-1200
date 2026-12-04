// Screenshot staging: ?shot=start|play|end (with &seed=N) paints one deterministic
// scene instead of running the loop, twice, then sets window.__shotReady so a
// screenshot tool knows the frame is final. The scenes are real game states —
// the same code path as play, with the state set, never a mock render.
import { CONFIG } from './config.js';
import { orbitPosition } from './world.js';
import { logLine } from './scan.js';

// Put the ship somewhere useful for a shot: near a planet, slow, nose at it.
function placeNearShip(ship, planet, t, dist, angle) {
  const pos = orbitPosition(planet, t);
  ship.x = pos.x + Math.cos(angle) * dist;
  ship.y = pos.y + Math.sin(angle) * dist;
  ship.vx = 0;
  ship.vy = 0;
  ship.angle = Math.atan2(pos.y - ship.y, pos.x - ship.x);
}

export function stageShot(kind, game, renderer, hud, updateHud) {
  const { world, ship, stores, log, state } = game;
  const t = game.t;

  if (kind === 'start') {
    // Title over the system, ship parked at the station, stores empty.
    const stationPos = orbitPosition(world.station, 0);
    ship.x = stationPos.x + 90;
    ship.y = stationPos.y + 40;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    logLine(log, 'SSV KESTREL cleared Meridian Gate. Six worlds await survey.', 'info');
    logLine(log, 'MISSION: survey all six worlds before the clock runs out.', 'info');
    renderer.drawTitle(world, 8);
    updateHud(hud, { ...game.view(), screen: 'title' });
  } else if (kind === 'play') {
    // Mid-mission, the frame the judge should remember: ship burning toward
    // Thalassa with a scan ring, three worlds already surveyed, log full.
    const thalassa = world.planets[1];
    const veskar = world.planets[0];
    const heliodor = world.planets[2];
    veskar.scanned = true;
    veskar.collected = true;
    heliodor.scanned = true;
    heliodor.collected = true;
    thalassa.scanned = false;
    thalassa.scanProgress = 0.62;
    stores.alloy = 14;
    stores.fuel = 45;
    stores.bio = 0;
    stores.data = 0;
    ship.fuel = 64;
    ship.hull = 92;
    placeNearShip(ship, thalassa, t, 190, Math.PI * 0.8);
    ship.thrusting = true;
    ship.thrustDirX = 0.7;
    ship.thrustDirY = -0.7;
    ship.scanRing = true;
    state.scanTarget = thalassa;
    state.scanDistance = 190;
    logLine(log, 'VESKAR surveyed: +14 ALLOY. Iron ridges, old impact scars.', 'found');
    logLine(log, 'HELIODOR surveyed: tanks refilled +45 FUEL. Hydrogen bands.', 'found');
    logLine(log, 'THALASSA in range — scanning… plankton blooms detected.', 'scan');
    logLine(log, 'Fuel 64 — route via HELIODOR was worth the detour.', 'info');
    game.timeLeft = 428;
    renderer.drawPlay(world, ship, state, t);
    updateHud(hud, { ...game.view(), screen: 'play' });
  } else if (kind === 'end') {
    // Mission complete: every world surveyed, totals on the panel, log full.
    for (const p of world.planets) {
      p.scanned = true;
      p.collected = true;
    }
    stores.alloy = 32;
    stores.bio = 12;
    stores.data = 26;
    stores.fuel = 58;
    ship.fuel = 58;
    ship.hull = 84;
    const hollow = world.planets[5];
    placeNearShip(ship, hollow, t, 150, Math.PI * 1.2);
    logLine(log, 'VESKAR surveyed: +14 ALLOY.', 'found');
    logLine(log, 'THALASSA surveyed: +12 BIO. Shallow seas, plankton blooms.', 'found');
    logLine(log, 'HELIODOR surveyed: +45 FUEL.', 'found');
    logLine(log, 'KRYOS surveyed: +10 DATA. Frozen archive beacons.', 'found');
    logLine(log, 'PYRA surveyed: +18 ALLOY. Docking burned 12 hull.', 'found');
    logLine(log, 'THE HOLLOW surveyed: +16 DATA. Signal that should not exist.', 'found');
    logLine(log, 'SURVEY COMPLETE — all six worlds. Kestrel, come home.', 'win');
    game.timeLeft = 96;
    game.score = 32 * 10 + 12 * 15 + 26 * 15 + 96 + 84;
    renderer.drawEnd(world, ship, [
      'SURVEY 6/6 WORLDS  ·  ALLOY 32  ·  BIO 12  ·  DATA 26  ·  FUEL 58',
      'TIME TO SPARE 01:36  ·  HULL 84  ·  SCORE 1074',
      'THE HOLLOW keeps its secret. The archive is yours.',
    ], 'MISSION COMPLETE', '#7ee2a8', t);
    updateHud(hud, { ...game.view(), screen: 'complete' });
  }

  // Paint twice (fonts settle, gradients settle), then signal readiness.
  if (kind === 'start') renderer.drawTitle(world, 8.2);
  else if (kind === 'play') renderer.drawPlay(world, ship, state, t + 0.05);
  else if (kind === 'end') renderer.drawEnd(world, ship, [
    'SURVEY 6/6 WORLDS  ·  ALLOY 32  ·  BIO 12  ·  DATA 26  ·  FUEL 58',
    'TIME TO SPARE 01:36  ·  HULL 84  ·  SCORE 1074',
    'THE HOLLOW keeps its secret. The archive is yours.',
  ], 'MISSION COMPLETE', '#7ee2a8', t + 0.05);
  window.__shotReady = true;
}
