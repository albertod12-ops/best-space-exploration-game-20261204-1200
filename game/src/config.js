// Tuning for STARFALL SURVEY: one place for every number the game balances on.
// Fuel is the binding constraint: thrust burns it, distance spends it, and only the
// gas giant refills it, so every route is a decision. Time is the second constraint.
export const CONFIG = {
  // World: a single star system, 4800 x 3000 units, star at the centre.
  WORLD_W: 4800,
  WORLD_H: 3000,
  STAR_X: 2400,
  STAR_Y: 1500,
  STAR_R: 130,

  // Ship physics: Newtonian thrust and drift, no friction in open space.
  SHIP_THRUST: 150, // units/s^2 while a thrust key is held
  SHIP_MAX_SPEED: 340,
  SHIP_RADIUS: 14,
  SHIP_DRAG: 0.12, // per second, barely-there, keeps drift readable
  GRAVITY: 26000, // star pull, GM; weak at planet range, deadly close in
  GRAVITY_MIN_DIST: 220,

  // Fuel: 100 in the tank, thrust burns 7/s, scan costs 2, docking is free.
  FUEL_MAX: 100,
  FUEL_BURN_PER_SEC: 7,
  FUEL_SCAN_COST: 2,
  FUEL_REFILL_PER_DOCK: 45, // gas giant only
  FUEL_START: 100,

  // Hull: asteroids and the volcanic world hurt; 0 hull ends the mission.
  HULL_MAX: 100,
  HULL_ASTEROID_HIT: 9,
  HULL_VOLCANIC_DOCK: 12,
  HULL_START: 100,

  // Mission clock: 12 minutes to survey every world.
  MISSION_SECONDS: 720,

  // Scan: hold within range for the channel time; breaking range cancels it.
  SCAN_RANGE: 240,
  SCAN_SECONDS: 2.5,

  // Dock: slow and close to a world, then a short collection channel.
  DOCK_RANGE: 110,
  DOCK_MAX_SPEED: 70,
  COLLECT_SECONDS: 3,

  // Asteroid belt between the 3rd and 4th orbit.
  BELT_INNER: 1560,
  BELT_OUTER: 1720,
  BELT_COUNT: 90,

  // Camera and screen.
  VIEW_W: 1280,
  VIEW_H: 800,
  CAMERA_ZOOM: 0.62,
};

// The six survey worlds. Orbit radius grows outward; each yields one resource,
// and the volcanic world and the anomaly change what the next move should be.
export const PLANETS = [
  { key: 'veskar', name: 'VESKAR', kind: 'Rocky World', resource: 'ALLOY', yield: 14, orbit: 700, size: 46, color: '#c98a4b', detail: 'Iron ridges, old impact scars' },
  { key: 'thalassa', name: 'THALASSA', kind: 'Ocean World', resource: 'BIO', yield: 12, orbit: 1020, size: 58, color: '#3f8fd2', detail: 'Shallow seas, plankton blooms' },
  { key: 'heliodor', name: 'HELIODOR', kind: 'Gas Giant', resource: 'FUEL', yield: 45, orbit: 1420, size: 96, color: '#e0a458', detail: 'Hydrogen bands — refuel here' },
  { key: 'kryos', name: 'KRYOS', kind: 'Ice World', resource: 'DATA', yield: 10, orbit: 1850, size: 52, color: '#a8d8e8', detail: 'Frozen archive beacons' },
  { key: 'pyra', name: 'PYRA', kind: 'Volcanic World', resource: 'ALLOY', yield: 18, orbit: 2180, size: 50, color: '#d2543a', detail: 'Lava flows — docking burns hull' },
  { key: 'hollow', name: 'THE HOLLOW', kind: 'Anomaly', resource: 'DATA', yield: 16, orbit: 2520, size: 40, color: '#b678e8', detail: 'Signal that should not exist' },
];

// Fixed names for the ship, the station and the mission, so the fiction is one voice.
export const FICTION = {
  gameTitle: 'STARFALL SURVEY',
  subtitle: 'A survey of the Meridian system — six worlds, one tank, twelve minutes.',
  shipName: 'SSV KESTREL',
  stationName: 'MERIDIAN GATE',
  mission: 'SURVEY ALL SIX WORLDS',
};
