// The Meridian system: one star, six survey worlds on slow orbits, a drifting
// asteroid belt, and the home station. Positions are functions of mission time,
// so the map is alive and a route planned now is not the route in two minutes.
import { CONFIG, PLANETS } from './config.js';
import { createRandom, hashString, randomInt } from './rng.js';

// Orbit period grows with radius (Kepler-ish): inner worlds lap the outer ones.
function orbitPeriodSeconds(orbit) {
  return 240 + orbit * 0.55;
}

export function createWorld(rand) {
  const star = { x: CONFIG.STAR_X, y: CONFIG.STAR_Y, r: CONFIG.STAR_R };

  // Each world starts at its own angle so the map reads at a glance, and drifts
  // on its orbit as the mission clock runs.
  const planets = PLANETS.map((def) => {
    const startAngle = rand() * Math.PI * 2;
    return {
      ...def,
      angle0: startAngle,
      period: orbitPeriodSeconds(def.orbit),
      scanned: false,
      collected: false,
      scanProgress: 0,
      collectProgress: 0,
      seed: hashString(def.key),
    };
  });

  // The station sits on a close orbit, the ship's home and the mission's start.
  const station = {
    name: 'MERIDIAN GATE',
    orbit: 420,
    angle0: rand() * Math.PI * 2,
    period: orbitPeriodSeconds(420),
    size: 30,
  };

  // Asteroids: seeded once, then they drift on near-circular paths in the belt.
  const asteroids = [];
  for (let i = 0; i < CONFIG.BELT_COUNT; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = CONFIG.BELT_INNER + rand() * (CONFIG.BELT_OUTER - CONFIG.BELT_INNER);
    asteroids.push({
      angle,
      radius,
      size: 4 + rand() * 9,
      speed: (rand() - 0.5) * 0.02,
      spin: rand() * Math.PI * 2,
      spinSpeed: (rand() - 0.5) * 0.6,
    });
  }

  // Background stars: three depth layers, fixed in world space, drawn dim.
  const background = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = 90 - layer * 20;
    for (let i = 0; i < count; i++) {
      background.push({
        x: rand() * CONFIG.WORLD_W,
        y: rand() * CONFIG.WORLD_H,
        r: 0.6 + rand() * (1.6 - layer * 0.4),
        twinkle: rand() * Math.PI * 2,
        layer,
      });
    }
  }

  return { star, planets, station, asteroids, background, seed: randomInt(rand, 1, 999999) };
}

// Where a body on a circular orbit is at mission time t (seconds).
export function orbitPosition(body, t) {
  const angle = body.angle0 + (t / body.period) * Math.PI * 2;
  return {
    x: CONFIG.STAR_X + Math.cos(angle) * body.orbit,
    y: CONFIG.STAR_Y + Math.sin(angle) * body.orbit,
    angle,
  };
}

// Where an asteroid is at mission time t.
export function asteroidPosition(rock, t) {
  const angle = rock.angle + rock.speed * t;
  return {
    x: CONFIG.STAR_X + Math.cos(angle) * rock.radius,
    y: CONFIG.STAR_Y + Math.sin(angle) * rock.radius,
  };
}

// How many worlds are fully surveyed (scanned and collected).
export function surveyedCount(world) {
  return world.planets.filter((p) => p.scanned && p.collected).length;
}

// The next world the log should point the pilot at: nearest unscanned, else nearest uncollected.
export function nextTarget(world, shipX, shipY, t) {
  let best = null;
  let bestScore = Infinity;
  for (const p of world.planets) {
    if (p.scanned && p.collected) continue;
    const pos = orbitPosition(p, t);
    const d = Math.hypot(pos.x - shipX, pos.y - shipY) + (p.scanned ? 5000 : 0);
    if (d < bestScore) {
      bestScore = d;
      best = p;
    }
  }
  return best;
}
