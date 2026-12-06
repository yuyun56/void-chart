// World generation for VOID CHART.
// The Reach is a disc of space around one star. Planets orbit it, anomalies
// wait out in the dark, and an asteroid belt drifts between the orbits.

const WORLD_RADIUS = 2400;
const STAR_RADIUS = 110;
const SCAN_RANGE = 120;      // ship must be within this of an anomaly to scan
const SCAN_SECONDS = 2.5;    // hold Space this long to complete a scan
const FUEL_CELL_VALUE = 30;
const SALVAGE_VALUE = 25;

const ANOMALY_KINDS = [
  { name: 'Derelict freighter', detail: 'a freighter with no crew and a warm reactor' },
  { name: 'Ancient relay', detail: 'a relay broadcasting prime numbers on a loop' },
  { name: 'Ice comet', detail: 'a comet with a frozen ocean inside' },
  { name: 'Ruined observatory', detail: 'an observatory that watched a star die' },
  { name: 'Signal buoy', detail: 'a buoy that answers questions in your own voice' },
  { name: 'Crystal field', detail: 'crystals that hum in harmony with the ship' },
];

const PLANET_NAMES = ['Vess', 'Tarn', 'Ilya', 'Bex', 'Morro', 'Sable'];
const PLANET_COLORS = ['#c97b4a', '#7ba05b', '#5b8dbf', '#b06a9a', '#9a9a7a', '#4a9a8a'];

// Place an angle on a ring, keeping a minimum distance from other angles.
function placeAngle(rng, ring, others, minGap) {
  for (let tries = 0; tries < 40; tries++) {
    const a = rng() * Math.PI * 2;
    let ok = true;
    for (const o of others) {
      let d = Math.abs(a - o);
      if (d > Math.PI) d = Math.PI * 2 - d;
      if (d < minGap) { ok = false; break; }
    }
    if (ok) { others.push(a); return a; }
  }
  const a = rng() * Math.PI * 2;
  others.push(a);
  return a;
}

function buildSystem(seed) {
  const rng = makeRng(seed);
  const planets = [];
  const used = [];
  for (let i = 0; i < 6; i++) {
    const radius = 420 + i * 300 + range(rng, -40, 40);
    const angle = placeAngle(rng, radius, used, 0.8);
    planets.push({
      name: PLANET_NAMES[i],
      color: PLANET_COLORS[i],
      orbit: radius,
      angle,
      speed: (0.02 + rng() * 0.015) * (i % 2 === 0 ? 1 : -1),
      size: intRange(rng, 26, 48),
      moons: intRange(rng, 0, 2),
    });
  }

  const anomalies = [];
  const usedA = [];
  for (let i = 0; i < 6; i++) {
    const radius = range(rng, 500, 2200);
    const angle = placeAngle(rng, radius, usedA, 0.9);
    anomalies.push({
      id: i,
      kind: ANOMALY_KINDS[i].name,
      detail: ANOMALY_KINDS[i].detail,
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      scanned: false,
      pulse: rng() * Math.PI * 2,
    });
  }

  // An asteroid belt between the second and fourth orbits.
  const asteroids = [];
  for (let i = 0; i < 90; i++) {
    const angle = rng() * Math.PI * 2;
    const radius = range(rng, 1050, 1500);
    asteroids.push({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      r: range(rng, 6, 16),
      spin: range(rng, -0.02, 0.02),
      rot: rng() * Math.PI * 2,
      drift: range(rng, 0.05, 0.25),
    });
  }
  // A few strays outside the belt.
  for (let i = 0; i < 24; i++) {
    const angle = rng() * Math.PI * 2;
    const radius = range(rng, 500, 2300);
    asteroids.push({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      r: range(rng, 5, 12),
      spin: range(rng, -0.02, 0.02),
      rot: rng() * Math.PI * 2,
      drift: range(rng, 0.05, 0.2),
    });
  }

  // Fuel cells drift near the station and in the belt gaps.
  const fuelCells = [];
  for (let i = 0; i < 10; i++) {
    const angle = rng() * Math.PI * 2;
    const radius = i < 4 ? range(rng, 380, 560) : range(rng, 800, 2100);
    fuelCells.push({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      taken: false,
      pulse: rng() * Math.PI * 2,
    });
  }

  // Salvage canisters: small credit pickups.
  const salvage = [];
  for (let i = 0; i < 12; i++) {
    const angle = rng() * Math.PI * 2;
    const radius = range(rng, 500, 2200);
    salvage.push({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      taken: false,
      pulse: rng() * Math.PI * 2,
    });
  }

  // The home station orbits close to the star.
  const station = { name: 'Kestrel Station', orbit: 330, angle: rng() * Math.PI * 2, speed: 0.05, size: 26 };

  return {
    seed,
    star: { x: 0, y: 0, r: STAR_RADIUS },
    planets,
    anomalies,
    asteroids,
    fuelCells,
    salvage,
    station,
  };
}

// Planet position at a given time (orbits advance with time).
function planetPos(planet, t) {
  const a = planet.angle + planet.speed * t;
  return { x: Math.cos(a) * planet.orbit, y: Math.sin(a) * planet.orbit };
}

function stationPos(station, t) {
  const a = station.angle + station.speed * t;
  return { x: Math.cos(a) * station.orbit, y: Math.sin(a) * station.orbit };
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
