// Ship state, physics and scanning for VOID CHART.
// All numbers are game design, tuned so a careful pilot finishes with fuel
// to spare and a reckless one learns to love gravity.

const SHIP_RADIUS = 12;
const THRUST = 260;          // px/s^2 while a thrust key is held
const DRAG = 0.4;            // 1/s velocity damping (the Reach is not quite a vacuum)
const STAR_PULL = 26000;     // star gravity constant
const PLANET_PULL = 2600;    // planet gravity constant
const FUEL_BURN = 5;         // fuel per second of thrust
const SCAN_BURN = 1;         // fuel per second of scanning
const DOCK_RANGE = 70;       // refuel when this close to the station
const DOCK_RATE = 14;        // fuel per second while docked
const STAR_HEAT_RANGE = 90;  // beyond the star's edge, heat damage begins
const STAR_HEAT_DPS = 12;    // hull damage per second in the heat
const ASTEROID_HIT = 18;     // hull damage per asteroid hit
const PLANET_HIT = 24;       // hull damage per planet hit

function newShip(system, t) {
  const station = stationPos(system.station, t || 0);
  // Start parked just outside the station, drifting slowly outward.
  return {
    x: station.x + 80, y: station.y + 40,
    vx: 14, vy: -8,
    heading: Math.atan2(-8, 14),
    hull: 100, fuel: 100, credits: 0,
    scannedCount: 0,
    scanTarget: null,      // anomaly id being scanned, or null
    scanProgress: 0,       // 0..1
    invulnerable: 0,       // seconds of post-hit grace
    beacon: null,          // {x, y} nav beacon set by clicking, or null
    log: [],
    status: 'flying',      // flying | complete | lost
    endReason: '',
    time: 0,
  };
}

// One fixed physics step. `input` is {up, down, left, right, scan} booleans.
function stepShip(ship, system, input, dt) {
  if (ship.status !== 'flying') return;
  ship.time += dt;

  // --- thrust
  let ax = 0, ay = 0;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;
  if (input.left) ax -= 1;
  if (input.right) ax += 1;
  const thrusting = (ax !== 0 || ay !== 0) && ship.fuel > 0;
  if (thrusting) {
    const len = Math.hypot(ax, ay);
    ax /= len; ay /= len;
    ship.vx += ax * THRUST * dt;
    ship.vy += ay * THRUST * dt;
    ship.heading = Math.atan2(ship.vy, ship.vx);
    ship.fuel = Math.max(0, ship.fuel - FUEL_BURN * dt);
  }

  // --- gravity: the star pulls hard, planets pull a little
  const dStar = dist(ship.x, ship.y, 0, 0);
  const pull = STAR_PULL / Math.max(dStar * dStar, 40000);
  ship.vx += (-ship.x / dStar) * pull * dt;
  ship.vy += (-ship.y / dStar) * pull * dt;
  for (const p of system.planets) {
    const pos = planetPos(p, ship.time);
    const d = dist(ship.x, ship.y, pos.x, pos.y);
    const pp = PLANET_PULL / Math.max(d * d, 9000);
    ship.vx += ((pos.x - ship.x) / d) * pp * dt;
    ship.vy += ((pos.y - ship.y) / d) * pp * dt;
  }

  // --- drag and integrate
  ship.vx *= (1 - DRAG * dt);
  ship.vy *= (1 - DRAG * dt);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  if (ship.invulnerable > 0) ship.invulnerable -= dt;

  // --- star heat (continuous: bypasses post-hit invulnerability)
  if (dStar < system.star.r + STAR_HEAT_RANGE) {
    damageShip(ship, system, STAR_HEAT_DPS * dt, 'The star is scorching the hull!', true);
  }

  // --- planet collisions: bounce off with damage
  for (const p of system.planets) {
    const pos = planetPos(p, ship.time);
    const d = dist(ship.x, ship.y, pos.x, pos.y);
    if (d < p.size + SHIP_RADIUS) {
      const nx = (ship.x - pos.x) / d, ny = (ship.y - pos.y) / d;
      ship.x = pos.x + nx * (p.size + SHIP_RADIUS + 1);
      ship.y = pos.y + ny * (p.size + SHIP_RADIUS + 1);
      const vn = ship.vx * nx + ship.vy * ny;
      if (vn < 0) { ship.vx -= 1.8 * vn * nx; ship.vy -= 1.8 * vn * ny; }
      damageShip(ship, system, PLANET_HIT, 'Clipped the surface of ' + p.name + '!');
    }
  }

  // --- asteroid collisions
  for (const a of system.asteroids) {
    const d = dist(ship.x, ship.y, a.x, a.y);
    if (d < a.r + SHIP_RADIUS) {
      const nx = (ship.x - a.x) / d, ny = (ship.y - a.y) / d;
      ship.x = a.x + nx * (a.r + SHIP_RADIUS + 1);
      ship.y = a.y + ny * (a.r + SHIP_RADIUS + 1);
      const vn = ship.vx * nx + ship.vy * ny;
      if (vn < 0) { ship.vx -= 1.6 * vn * nx; ship.vy -= 1.6 * vn * ny; }
      damageShip(ship, system, ASTEROID_HIT, 'Asteroid strike!');
    }
  }

  // --- pickups: fuel cells and salvage
  for (const c of system.fuelCells) {
    if (!c.taken && dist(ship.x, ship.y, c.x, c.y) < 34) {
      c.taken = true;
      ship.fuel = Math.min(100, ship.fuel + FUEL_CELL_VALUE);
      addLog(ship, 'Fuel cell collected (+' + FUEL_CELL_VALUE + ' fuel).', 'gold');
    }
  }
  for (const s of system.salvage) {
    if (!s.taken && dist(ship.x, ship.y, s.x, s.y) < 34) {
      s.taken = true;
      ship.credits += SALVAGE_VALUE;
      addLog(ship, 'Salvage recovered (+' + SALVAGE_VALUE + ' credits).', 'gold');
    }
  }

  // --- dock at the station: refuel, slowly
  const st = stationPos(system.station, ship.time);
  if (dist(ship.x, ship.y, st.x, st.y) < DOCK_RANGE) {
    if (ship.fuel < 100) {
      ship.fuel = Math.min(100, ship.fuel + DOCK_RATE * dt);
      if (Math.floor(ship.time * 2) !== Math.floor((ship.time - dt) * 2)) {
        addLog(ship, 'Docked at Kestrel Station — refuelling…', '');
      }
    }
  }

  // --- scanning: hold Space near an unscanned anomaly
  let near = null;
  for (const an of system.anomalies) {
    if (!an.scanned && dist(ship.x, ship.y, an.x, an.y) < SCAN_RANGE) { near = an; break; }
  }
  if (near && input.scan && ship.fuel > 0) {
    if (ship.scanTarget !== near.id) { ship.scanTarget = near.id; ship.scanProgress = 0; }
    ship.scanProgress += dt / SCAN_SECONDS;
    ship.fuel = Math.max(0, ship.fuel - SCAN_BURN * dt);
    if (ship.scanProgress >= 1) completeScan(ship, system, near);
  } else {
    ship.scanTarget = null;
    ship.scanProgress = 0;
  }

  // --- out of fuel, adrift far from the station: lost
  if (ship.fuel <= 0 && dist(ship.x, ship.y, st.x, st.y) > DOCK_RANGE * 2) {
    ship.status = 'lost';
    ship.endReason = 'Out of fuel, adrift in the dark. The Reach keeps its secrets.';
    addLog(ship, 'Fuel exhausted — the ship drifts silent.', 'bad');
  }

  // --- out of the charted disc: turned back gently by the edge current
  const dCenter = Math.hypot(ship.x, ship.y);
  if (dCenter > WORLD_RADIUS) {
    const nx = -ship.x / dCenter, ny = -ship.y / dCenter;
    ship.vx += nx * 120 * dt;
    ship.vy += ny * 120 * dt;
  }
}

function damageShip(ship, system, amount, message, ignoreInvuln) {
  if ((!ignoreInvuln && ship.invulnerable > 0) || ship.status !== 'flying') return;
  ship.hull -= amount;
  if (!ignoreInvuln) ship.invulnerable = 1.2;
  if (message) addLog(ship, message, 'bad');
  if (ship.hull <= 0) {
    ship.hull = 0;
    ship.status = 'lost';
    ship.endReason = 'Hull breached. The Kestrel is lost with her chart half drawn.';
    addLog(ship, 'Hull integrity zero — the ship is lost.', 'bad');
  }
}

// A scan completes: credit, log, and check for mission completion.
function completeScan(ship, system, anomaly) {
  anomaly.scanned = true;
  ship.scannedCount += 1;
  ship.credits += 100;
  ship.scanTarget = null;
  ship.scanProgress = 0;
  addLog(ship, 'Scanned: ' + anomaly.kind + ' — ' + anomaly.detail + ' (+100 credits).', 'gold');
  if (ship.scannedCount >= system.anomalies.length) {
    ship.status = 'complete';
    ship.endReason = 'All six anomalies scanned. The Reach is mapped.';
    addLog(ship, 'Chart complete — all six anomalies scanned!', 'gold');
  }
}

function addLog(ship, text, kind) {
  const last = ship.log[ship.log.length - 1];
  if (last && last.text === text) return; // don't spam identical lines
  ship.log.push({ text, kind: kind || '', time: ship.time });
  if (ship.log.length > 40) ship.log.shift();
}

function formatTime(seconds) {
  const s = Math.floor(seconds);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
