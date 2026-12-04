// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play, paused,
// game over and mission complete.
//
// ?seed=N fixes the star system. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { CONFIG, FICTION } from './config.js';
import { createRandom } from './rng.js';
import { createWorld, orbitPosition, surveyedCount, nextTarget } from './world.js';
import { createShip, stepShip, canDock } from './ship.js';
import { createLog, logLine, stepSurvey, createSurveyState, applyYield } from './scan.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER, SCREEN_COMPLETE } from './render.js';
import { createHud, updateHud } from './hud.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const STEP = 1 / 60;
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const hud = createHud();
const input = createInput(canvas);
const audio = createAudio();

function newGame(seedValue) {
  const rand = createRandom(seedValue);
  const world = createWorld(rand);
  const stationPos = orbitPosition(world.station, 0);
  const ship = createShip(stationPos.x + 90, stationPos.y + 40);
  const stores = { alloy: 0, bio: 0, data: 0, fuel: CONFIG.FUEL_START };
  const log = createLog();
  const state = createSurveyState();
  state.navTarget = null;
  const game = {
    world, ship, stores, log, state,
    t: 0,
    timeLeft: CONFIG.MISSION_SECONDS,
    score: 0,
    screen: SCREEN_TITLE,
    heatLoggedAt: -10,
    scanTickAt: -1,
    overReason: '',
    view() {
      return { ship: this.ship, stores: this.stores, world: this.world, t: this.t, timeLeft: this.timeLeft, state: this.state, log: this.log };
    },
  };
  logLine(log, `${FICTION.shipName} cleared ${FICTION.stationName}. Six worlds await survey.`, 'info');
  logLine(log, `MISSION: ${FICTION.mission} — ${Math.floor(CONFIG.MISSION_SECONDS / 60)} minutes on the clock.`, 'info');
  return game;
}

let game = newGame(seed);

function announce(text) {
  status.textContent = text;
}

function scoreNow() {
  return game.stores.alloy * 10 + game.stores.bio * 15 + game.stores.data * 15
    + Math.max(0, Math.round(game.timeLeft)) + Math.round(game.ship.hull);
}

function endMission(complete, reason) {
  game.score = scoreNow();
  if (complete) {
    game.screen = SCREEN_COMPLETE;
    logLine(game.log, `SURVEY COMPLETE — all six worlds. Score ${game.score}.`, 'win');
    announce(`Mission complete. Score ${game.score}.`);
    audio.complete();
  } else {
    game.screen = SCREEN_OVER;
    game.overReason = reason;
    logLine(game.log, `MISSION FAILED — ${reason}.`, 'bad');
    announce(`Mission failed: ${reason}.`);
    audio.alarm();
  }
}

// Click-to-fly: a click on empty space sets an autopilot target in world coords;
// a click on a world targets the world itself. Thrust steers toward it.
function screenToWorld(sx, sy) {
  const cam = renderer.camera(game.ship, game.t);
  return { x: (sx - cam.ox) / cam.zoom, y: (sy - cam.oy) / cam.zoom };
}

function autopilotThrust() {
  const target = game.state.navTarget;
  if (!target) return null;
  const dx = target.x - game.ship.x;
  const dy = target.y - game.ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 60) {
    game.state.navTarget = null;
    return null;
  }
  // Brake as we close in: aim for a stop at the target, not a fly-past.
  const speed = Math.hypot(game.ship.vx, game.ship.vy);
  const want = Math.min(240, d * 0.55);
  const vxWant = (dx / d) * want;
  const vyWant = (dy / d) * want;
  const ax = vxWant - game.ship.vx;
  const ay = vyWant - game.ship.vy;
  const len = Math.hypot(ax, ay);
  if (len < 8) return null;
  if (speed > want + 40 && d < 300) return { x: -game.ship.vx / speed, y: -game.ship.vy / speed };
  return { x: ax / len, y: ay / len };
}

function step(dt) {
  if (game.screen !== SCREEN_PLAY) return;
  game.t += dt;
  game.timeLeft -= dt;

  // Click handling: a click becomes a nav target (world or empty space).
  const click = input.takeClick();
  if (click) {
    audio.unlock();
    const w = screenToWorld(click.x, click.y);
    let clickedPlanet = null;
    let best = 70 / CONFIG.CAMERA_ZOOM;
    for (const p of game.world.planets) {
      const pos = orbitPosition(p, game.t);
      const d = Math.hypot(pos.x - w.x, pos.y - w.y);
      if (d < best + p.size) { best = d; clickedPlanet = pos; }
    }
    game.state.navTarget = clickedPlanet ? { x: clickedPlanet.x, y: clickedPlanet.y } : w;
  }

  const thrust = input.thrustVector() || autopilotThrust();
  if (game.ship.dockedAt && thrust) {
    logLine(game.log, `Undocked from ${game.ship.dockedAt}.`, 'info');
    game.ship.dockedAt = null;
  }

  const shipEvents = stepShip(game.ship, game.world, thrust, dt, game.t);
  for (const e of shipEvents) {
    if (e.type === 'asteroid') {
      logLine(game.log, 'Asteroid strike — hull -9. The belt does not forgive.', 'bad');
      audio.hit();
    } else if (e.type === 'heat') {
      if (game.t - game.heatLoggedAt > 2) {
        game.heatLoggedAt = game.t;
        logLine(game.log, 'WARNING: corona heat — hull cooking. Pull away from the star.', 'bad');
        audio.alarm();
      }
    } else if (e.type === 'destroyed') {
      endMission(false, e.reason);
      return;
    }
  }

  const surveyEvents = stepSurvey(game.state, game.world, game.ship, input.scanHeld(), input.dockHeld(), dt, game.t);
  for (const e of surveyEvents) {
    if (e.type === 'scanned') {
      const p = e.planet;
      logLine(game.log, `${p.name} scanned: ${p.kind} — ${p.detail}. ${p.resource} here.`, 'found');
      announce(`${p.name} scanned. ${p.resource} found.`);
      audio.scanned();
    } else if (e.type === 'collected') {
      const p = e.planet;
      const line = applyYield(game.stores, p);
      if (p.resource === 'FUEL') game.ship.fuel = game.stores.fuel;
      logLine(game.log, `${p.name} collected: ${line}.`, 'found');
      announce(line);
      audio.collected();
      if (p.key === 'pyra') {
        game.ship.hull = Math.max(0, game.ship.hull - CONFIG.HULL_VOLCANIC_DOCK);
        logLine(game.log, 'PYRA docking burned the hull — 12. Lava does not negotiate.', 'bad');
      }
      if (surveyedCount(game.world) >= 6) {
        endMission(true);
        return;
      }
    }
  }

  // Scan tick sound while a channel runs.
  const scanning = game.state.scanTarget && !game.state.scanTarget.scanned && input.scanHeld();
  game.ship.scanRing = !!scanning;
  if (scanning && game.t - game.scanTickAt > 0.5) {
    game.scanTickAt = game.t;
    audio.scanTick();
  }

  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    endMission(false, surveyedCount(game.world) >= 6 ? 'clock ran out at the finish' : 'the clock ran out with worlds unsurveyed');
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dtMs = Math.min(MAX_FRAME * 1000, now - (frame.last ?? now));
  frame.last = now;
  let remaining = dtMs / 1000;
  while (remaining > 0) {
    const dt = Math.min(STEP, remaining);
    step(dt);
    remaining -= dt;
  }

  if (input.consumeStart()) {
    audio.unlock();
    if (game.screen === SCREEN_TITLE || game.screen === SCREEN_OVER || game.screen === SCREEN_COMPLETE) {
      const freshSeed = game.screen === SCREEN_TITLE ? seed : Math.floor(Math.random() * 4294967296);
      const keepLog = game.screen === SCREEN_TITLE;
      game = newGame(freshSeed);
      game.screen = SCREEN_PLAY;
      if (!keepLog) logLine(game.log, 'Launched again from Meridian Gate.', 'info');
      announce('Launched. Survey all six worlds.');
    } else if (game.screen === SCREEN_PAUSED) {
      game.screen = SCREEN_PLAY;
    }
  }
  if (input.consumePause() && (game.screen === SCREEN_PLAY || game.screen === SCREEN_PAUSED)) {
    game.screen = game.screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
  }

  // Paint.
  if (game.screen === SCREEN_TITLE) {
    renderer.drawTitle(game.world, game.t + 8);
  } else if (game.screen === SCREEN_OVER) {
    renderer.drawEnd(game.world, game.ship, [
      `${game.overReason}.`,
      `SURVEY ${surveyedCount(game.world)}/6 WORLDS  ·  ALLOY ${game.stores.alloy}  ·  BIO ${game.stores.bio}  ·  DATA ${game.stores.data}`,
      `SCORE ${game.score} — the Meridian system keeps the rest.`,
    ], 'MISSION FAILED', '#ff8a7a', game.t);
  } else if (game.screen === SCREEN_COMPLETE) {
    renderer.drawEnd(game.world, game.ship, [
      `SURVEY 6/6 WORLDS  ·  ALLOY ${game.stores.alloy}  ·  BIO ${game.stores.bio}  ·  DATA ${game.stores.data}  ·  FUEL ${Math.round(game.ship.fuel)}`,
      `TIME TO SPARE ${formatClock(game.timeLeft)}  ·  HULL ${Math.round(game.ship.hull)}  ·  SCORE ${game.score}`,
      'THE HOLLOW keeps its secret. The archive is yours.',
    ], 'MISSION COMPLETE', '#7ee2a8', game.t);
  } else {
    renderer.drawPlay(game.world, game.ship, game.state, game.t);
    if (game.screen === SCREEN_PAUSED) {
      renderer.drawEnd(game.world, game.ship, ['Paused — press P to resume.'], 'PAUSED', '#9fd8ff', game.t);
    }
  }

  updateHud(hud, { ...game.view(), screen: game.screen });
}

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

// Screenshot mode stages one scene and never starts the loop.
if (shot === 'start' || shot === 'play' || shot === 'end') {
  game.screen = SCREEN_PLAY;
  stageShot(shot, game, renderer, hud, updateHud);
} else {
  updateHud(hud, { ...game.view(), screen: game.screen });
  requestAnimationFrame(frame);
}
