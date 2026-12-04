// The ship: position, velocity, fuel, hull, and the one Newtonian truth of this
// game — thrust changes velocity, nothing stops you but your own counter-thrust.
// The star pulls weakly; the belt and the volcanic world punish carelessness.
import { CONFIG } from './config.js';
import { orbitPosition } from './world.js';

export function createShip(startX, startY) {
  return {
    x: startX,
    y: startY,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // nose up
    fuel: CONFIG.FUEL_START,
    hull: CONFIG.HULL_START,
    thrusting: false,
    thrustDirX: 0,
    thrustDirY: 0,
    dockedAt: null, // planet key while docked, else null
    dockedTime: 0,
    alive: true,
  };
}

// One fixed step of ship physics. thrust is {x, y} unit vector or null.
// Returns events the main loop turns into log lines and sounds.
export function stepShip(ship, world, thrust, dt, t) {
  const events = [];
  if (!ship.alive || ship.dockedAt) return events;

  ship.thrusting = false;
  if (thrust && ship.fuel > 0) {
    const len = Math.hypot(thrust.x, thrust.y);
    if (len > 0.01) {
      const nx = thrust.x / len;
      const ny = thrust.y / len;
      ship.vx += nx * CONFIG.SHIP_THRUST * dt;
      ship.vy += ny * CONFIG.SHIP_THRUST * dt;
      ship.angle = Math.atan2(ny, nx);
      ship.fuel = Math.max(0, ship.fuel - CONFIG.FUEL_BURN_PER_SEC * dt);
      ship.thrusting = true;
      ship.thrustDirX = nx;
      ship.thrustDirY = ny;
    }
  }

  // The star's gravity: a gentle hand at planet range, a grip close in.
  const dx = CONFIG.STAR_X - ship.x;
  const dy = CONFIG.STAR_Y - ship.y;
  const dist = Math.max(CONFIG.GRAVITY_MIN_DIST, Math.hypot(dx, dy));
  const pull = CONFIG.GRAVITY / (dist * dist);
  ship.vx += (dx / dist) * pull * dt;
  ship.vy += (dy / dist) * pull * dt;

  // Barely-there drag keeps drift readable instead of endless.
  const drag = Math.max(0, 1 - CONFIG.SHIP_DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;

  // Cap speed so a long burn does not turn the map into a blur.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * CONFIG.SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * CONFIG.SHIP_MAX_SPEED;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // World edge: the map ends, the ship bounces softly back in.
  const m = 60;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > CONFIG.WORLD_W - m) { ship.x = CONFIG.WORLD_W - m; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > CONFIG.WORLD_H - m) { ship.y = CONFIG.WORLD_H - m; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Too close to the star: the hull cooks, and the log says so once.
  if (dist < CONFIG.STAR_R + 70) {
    ship.hull = Math.max(0, ship.hull - 14 * dt);
    events.push({ type: 'heat' });
    if (ship.hull <= 0) {
      ship.alive = false;
      events.push({ type: 'destroyed', reason: 'burned in the corona of Meridian Prime' });
    }
  }

  // Asteroid strikes: a hit costs hull, shoves the ship, and the rock is spent.
  for (const rock of world.asteroids) {
    if (rock.spent) continue;
    const rp = { x: CONFIG.STAR_X + Math.cos(rock.angle + rock.speed * t) * rock.radius, y: CONFIG.STAR_Y + Math.sin(rock.angle + rock.speed * t) * rock.radius };
    const d = Math.hypot(rp.x - ship.x, rp.y - ship.y);
    if (d < rock.size + CONFIG.SHIP_RADIUS) {
      rock.spent = true;
      ship.hull = Math.max(0, ship.hull - CONFIG.HULL_ASTEROID_HIT);
      ship.vx += ((ship.x - rp.x) / Math.max(1, d)) * 90;
      ship.vy += ((ship.y - rp.y) / Math.max(1, d)) * 90;
      events.push({ type: 'asteroid' });
      if (ship.hull <= 0) {
        ship.alive = false;
        events.push({ type: 'destroyed', reason: 'hull shattered in the asteroid belt' });
      }
    }
  }
  return events;
}

// Can the ship dock at this planet right now: close and slow.
export function canDock(ship, planetPos) {
  const d = Math.hypot(planetPos.x - ship.x, planetPos.y - ship.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  return d < CONFIG.DOCK_RANGE && speed < CONFIG.DOCK_MAX_SPEED;
}

// Docking distance, for the HUD hint ("CLOSE: 84u — SLOW DOWN").
export function dockDistance(ship, planetPos) {
  return Math.hypot(planetPos.x - ship.x, planetPos.y - ship.y);
}
