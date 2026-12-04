// Rendering: everything the pilot sees of the Meridian system, painted on one
// canvas. Camera follows the ship; the starfield, orbits, worlds, belt, station
// and ship are all drawn from world state, nothing is a picture file.
import { CONFIG } from './config.js';
import { orbitPosition, asteroidPosition } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_COMPLETE = 'complete';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(CONFIG.VIEW_W * dpr);
    canvas.height = Math.round(CONFIG.VIEW_H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();

  // World -> screen through the camera (centred on the ship, zoomed out).
  function camera(ship, t) {
    const zoom = CONFIG.CAMERA_ZOOM;
    return {
      zoom,
      ox: CONFIG.VIEW_W / 2 - ship.x * zoom,
      oy: CONFIG.VIEW_H / 2 - ship.y * zoom,
    };
  }
  function toScreen(cam, x, y) {
    return { x: x * cam.zoom + cam.ox, y: y * cam.zoom + cam.oy };
  }

  function drawBackground(t) {
    const g = ctx.createRadialGradient(640, 400, 60, 640, 400, 900);
    g.addColorStop(0, '#0b1026');
    g.addColorStop(0.55, '#070a18');
    g.addColorStop(1, '#04050c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
  }

  function drawStars(world, cam, t) {
    for (const s of world.background) {
      const p = toScreen(cam, s.x, s.y);
      if (p.x < -5 || p.x > CONFIG.VIEW_W + 5 || p.y < -5 || p.y > CONFIG.VIEW_H + 5) continue;
      const tw = 0.55 + 0.45 * Math.sin(t * 1.4 + s.twinkle);
      ctx.globalAlpha = (0.35 + s.layer * 0.25) * tw;
      ctx.fillStyle = s.layer === 0 ? '#cfe0ff' : '#8fa8d8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawStar(world, cam, t) {
    const p = toScreen(cam, world.star.x, world.star.y);
    const r = world.star.r * cam.zoom;
    const glow = ctx.createRadialGradient(p.x, p.y, r * 0.2, p.x, p.y, r * 2.6);
    glow.addColorStop(0, 'rgba(255, 214, 130, 0.55)');
    glow.addColorStop(0.4, 'rgba(255, 170, 60, 0.18)');
    glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 2.6, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.3, r * 0.1, p.x, p.y, r);
    body.addColorStop(0, '#fff3c4');
    body.addColorStop(0.6, '#ffb84d');
    body.addColorStop(1, '#ff7a1a');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 240, 200, 0.9)';
    ctx.font = `bold ${Math.max(11, 13 * cam.zoom + 4)}px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('MERIDIAN PRIME', p.x, p.y + r + 18);
  }

  function drawOrbits(world, cam) {
    ctx.strokeStyle = 'rgba(140, 170, 230, 0.16)';
    ctx.lineWidth = 1;
    for (const p of world.planets) {
      const c = toScreen(cam, CONFIG.STAR_X, CONFIG.STAR_Y);
      ctx.beginPath();
      ctx.arc(c.x, c.y, p.orbit * cam.zoom, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawPlanet(world, planet, t, cam, highlight) {
    const pos = orbitPosition(planet, t);
    const p = toScreen(cam, pos.x, pos.y);
    const r = Math.max(6, planet.size * cam.zoom);
    // Atmosphere halo for scanned worlds, hazard ring for Pyra.
    if (planet.scanned) {
      const halo = ctx.createRadialGradient(p.x, p.y, r * 0.8, p.x, p.y, r * 1.7);
      halo.addColorStop(0, 'rgba(120, 220, 255, 0.20)');
      halo.addColorStop(1, 'rgba(120, 220, 255, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
    const body = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.35, r * 0.1, p.x, p.y, r);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.25, planet.color);
    body.addColorStop(1, '#1a1a2e');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    // Surface bands: two darker arcs so each world reads as a place, not a ball.
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.lineWidth = Math.max(1, r * 0.12);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.62, 0.3, 2.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y - r * 0.2, r * 0.45, 3.4, 5.6);
    ctx.stroke();
    if (planet.key === 'heliodor') {
      ctx.strokeStyle = 'rgba(224, 164, 88, 0.5)';
      ctx.lineWidth = Math.max(1, r * 0.07);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 1.35, r * 0.32, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Label: name always, resource once scanned, collected tick when done.
    ctx.textAlign = 'center';
    ctx.font = `bold ${Math.max(11, 12 * cam.zoom + 4)}px ui-monospace, monospace`;
    ctx.fillStyle = highlight ? '#ffe9a8' : '#dfe8ff';
    const label = planet.scanned
      ? `${planet.name} — ${planet.resource} ${planet.collected ? '✓' : ''}`
      : `${planet.name} — ?`;
    ctx.fillText(label, p.x, p.y - r - 10);
    if (planet.scanProgress > 0 && planet.scanProgress < 1) {
      ctx.fillStyle = '#7ee2ff';
      ctx.fillRect(p.x - r, p.y + r + 8, r * 2 * planet.scanProgress, 4);
    }
    if (planet.collectProgress > 0 && planet.collectProgress < 1) {
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(p.x - r, p.y + r + 8, r * 2 * planet.collectProgress, 4);
    }
  }

  function drawBelt(world, cam, t) {
    ctx.fillStyle = 'rgba(180, 170, 150, 0.75)';
    for (const rock of world.asteroids) {
      if (rock.spent) continue;
      const pos = asteroidPosition(rock, t);
      const p = toScreen(cam, pos.x, pos.y);
      if (p.x < -10 || p.x > CONFIG.VIEW_W + 10 || p.y < -10 || p.y > CONFIG.VIEW_H + 10) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(rock.spin + rock.spinSpeed * t);
      ctx.fillRect(-rock.size / 2, -rock.size / 2, rock.size, rock.size * 0.7);
      ctx.restore();
    }
  }

  function drawStation(world, cam, t) {
    const pos = orbitPosition(world.station, t);
    const p = toScreen(cam, pos.x, pos.y);
    const r = Math.max(8, world.station.size * cam.zoom);
    ctx.strokeStyle = '#9fd8ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x - r * 1.6, p.y);
    ctx.lineTo(p.x + r * 1.6, p.y);
    ctx.moveTo(p.x, p.y - r * 1.6);
    ctx.lineTo(p.x, p.y + r * 1.6);
    ctx.stroke();
    ctx.fillStyle = '#dfe8ff';
    ctx.font = `bold ${Math.max(10, 11 * cam.zoom + 3)}px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(world.station.name, p.x, p.y - r - 8);
  }

  function drawShip(ship, cam, t) {
    const p = toScreen(cam, ship.x, ship.y);
    const r = Math.max(9, CONFIG.SHIP_RADIUS * cam.zoom);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ship.angle + Math.PI / 2);
    // Thrust flame: longer when burning, flickering with time.
    if (ship.thrusting) {
      const flick = 0.8 + 0.35 * Math.sin(t * 42);
      const flame = ctx.createLinearGradient(0, r * 0.6, 0, r * (2.4 * flick));
      flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
      flame.addColorStop(0.5, 'rgba(255, 140, 40, 0.7)');
      flame.addColorStop(1, 'rgba(255, 80, 20, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, r * 0.5);
      ctx.lineTo(0, r * (2.4 * flick));
      ctx.lineTo(r * 0.42, r * 0.5);
      ctx.closePath();
      ctx.fill();
    }
    // Hull: a dart the pilot recognises at a glance.
    ctx.fillStyle = '#e8eefc';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.5);
    ctx.lineTo(r * 0.85, r * 0.9);
    ctx.lineTo(0, r * 0.45);
    ctx.lineTo(-r * 0.85, r * 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2b6cb0';
    ctx.beginPath();
    ctx.arc(0, -r * 0.35, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Scan ring while a scan channel runs.
    if (ship.scanRing) {
      ctx.strokeStyle = 'rgba(126, 226, 255, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 14 + 10 * Math.sin(t * 6), 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawNavTarget(target, cam, t) {
    if (!target) return;
    const p = toScreen(cam, target.x, target.y);
    const pulse = 10 + 3 * Math.sin(t * 5);
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x - pulse - 8, p.y);
    ctx.lineTo(p.x - pulse + 2, p.y);
    ctx.moveTo(p.x + pulse - 2, p.y);
    ctx.lineTo(p.x + pulse + 8, p.y);
    ctx.moveTo(p.x, p.y - pulse - 8);
    ctx.lineTo(p.x, p.y - pulse + 2);
    ctx.moveTo(p.x, p.y + pulse - 2);
    ctx.lineTo(p.x, p.y + pulse + 8);
    ctx.stroke();
  }

  function drawVignette() {
    const g = ctx.createRadialGradient(640, 400, 320, 640, 400, 780);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
  }

  // Paint one frame of the play screen.
  function drawPlay(world, ship, state, t) {
    const cam = camera(ship, t);
    drawBackground(t);
    drawStars(world, cam, t);
    drawOrbits(world, cam);
    drawStar(world, cam, t);
    drawBelt(world, cam, t);
    drawStation(world, cam, t);
    for (const p of world.planets) {
      drawPlanet(world, p, t, cam, state.scanTarget === p || state.dockTarget === p);
    }
    drawNavTarget(state.navTarget, cam, t);
    drawShip(ship, cam, t);
    drawVignette();
  }

  // Title screen: the same system, camera pulled back to the station, no HUD.
  function drawTitle(world, t) {
    const fakeShip = { x: CONFIG.STAR_X, y: CONFIG.STAR_Y - 500 };
    const cam = { zoom: 0.42, ox: CONFIG.VIEW_W / 2 - fakeShip.x * 0.42, oy: CONFIG.VIEW_H / 2 - fakeShip.y * 0.42 };
    drawBackground(t);
    drawStars(world, cam, t);
    drawOrbits(world, cam);
    drawStar(world, cam, t);
    drawBelt(world, cam, t);
    drawStation(world, cam, t);
    for (const p of world.planets) drawPlanet(world, p, t, cam, false);
    drawVignette();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 64px ui-monospace, monospace';
    ctx.fillText('STARFALL SURVEY', 640, 150);
    ctx.fillStyle = '#dfe8ff';
    ctx.font = '20px ui-monospace, monospace';
    ctx.fillText('Six worlds. One tank. Twelve minutes.', 640, 190);
    ctx.fillStyle = '#9fd8ff';
    ctx.font = 'bold 22px ui-monospace, monospace';
    ctx.fillText('PRESS ENTER — LAUNCH FROM MERIDIAN GATE', 640, 752);
    ctx.font = '16px ui-monospace, monospace';
    ctx.fillStyle = '#8fa8d8';
    ctx.fillText('WASD / arrows thrust · CLICK set course · E scan · F dock & collect · P pause', 640, 780);
  }

  // End screens: a dark panel over the frozen system, totals in plain text.
  function drawEnd(world, ship, lines, title, titleColor, t) {
    drawPlay(world, ship, { scanTarget: null, dockTarget: null, navTarget: null }, t);
    ctx.fillStyle = 'rgba(3, 5, 12, 0.70)';
    ctx.fillRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = titleColor;
    ctx.font = 'bold 52px ui-monospace, monospace';
    ctx.fillText(title, 640, 190);
    ctx.font = '20px ui-monospace, monospace';
    ctx.fillStyle = '#dfe8ff';
    lines.forEach((line, i) => ctx.fillText(line, 640, 260 + i * 38));
    ctx.fillStyle = '#9fd8ff';
    ctx.font = 'bold 20px ui-monospace, monospace';
    ctx.fillText('PRESS ENTER TO FLY AGAIN', 640, 260 + lines.length * 38 + 30);
  }

  return { drawPlay, drawTitle, drawEnd, toScreen, camera, resize };
}
