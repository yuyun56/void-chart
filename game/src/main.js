// VOID CHART — entry point: input, loop, screens, demo states.
// ?shot=start shows the briefing. ?shot=play drops into a mid-mission scan.
// ?shot=end shows the completed chart. Otherwise the game starts normally.

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const minimap = document.getElementById('minimap');
const mctx = minimap.getContext('2d');

const seed = seedFromUrl();
const system = buildSystem(seed);
const stars = makeStars(seed, 260);
let ship = newShip(system);

let running = false;      // true while the mission is live
let paused = false;
let lastTs = 0;
let demoMode = null;      // 'play' | 'end' when a ?shot= demo is active

const keys = {};
const input = { up: false, down: false, left: false, right: false, scan: false };

function readInput() {
  input.up = !!(keys['ArrowUp'] || keys['KeyW']);
  input.down = !!(keys['ArrowDown'] || keys['KeyS']);
  input.left = !!(keys['ArrowLeft'] || keys['KeyA']);
  input.right = !!(keys['ArrowRight'] || keys['KeyD']);
  input.scan = !!keys['Space'];
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') e.preventDefault();
  keys[e.code] = true;
  if (e.code === 'KeyP' && running) {
    paused = !paused;
    setMessage(paused ? 'Paused. Press P to resume.' : 'Back on course.', '');
  }
  if (e.code === 'KeyR') restart();
});

window.addEventListener('keyup', (e) => { keys[e.code] = false; });

// Click the star map to set (or clear) a nav beacon.
canvas.addEventListener('click', (e) => {
  if (!running || paused) return;
  const rect = canvas.getBoundingClientRect();
  const sx = (e.clientX - rect.left) * (VIEW_W / rect.width);
  const sy = (e.clientY - rect.top) * (VIEW_H / rect.height);
  const wx = ship.x - VIEW_W / 2 + sx;
  const wy = ship.y - VIEW_H / 2 + sy;
  if (ship.beacon && Math.hypot(wx - ship.beacon.x, wy - ship.beacon.y) < 30) {
    ship.beacon = null;
    setMessage('Beacon cleared.', '');
  } else {
    ship.beacon = { x: wx, y: wy };
    setMessage('Nav beacon set. Follow the dotted line.', '');
  }
});

document.getElementById('btn-start').addEventListener('click', () => {
  document.getElementById('screen-start').classList.add('hidden');
  startMission();
});

document.getElementById('btn-again').addEventListener('click', () => {
  document.getElementById('screen-end').classList.add('hidden');
  restart();
});

function startMission() {
  running = true;
  paused = false;
  ship.time = 0;
  addLog(ship, 'Departed Kestrel Station. Six anomalies wait in the Reach.', '');
  setMessage('Plot a course, pilot. The anomalies pulse pink on the chart.', '');
  renderLog(ship);
}

function restart() {
  const fresh = newShip(system, ship.time);
  // Keep the system's world; reset only the ship and the anomaly states.
  for (const a of system.anomalies) a.scanned = false;
  for (const c of system.fuelCells) c.taken = false;
  for (const s of system.salvage) s.taken = false;
  ship = fresh;
  document.getElementById('screen-end').classList.add('hidden');
  document.getElementById('screen-start').classList.remove('hidden');
  running = false;
  paused = false;
  document.getElementById('scanbar').classList.add('hidden');
  renderLog(ship);
  syncHud(ship, system);
  setMessage('Plot a course, pilot.', '');
}

function showEnd() {
  running = false;
  const title = document.getElementById('end-title');
  const sub = document.getElementById('end-sub');
  if (ship.status === 'complete') {
    title.textContent = 'Chart complete!';
    sub.textContent = 'All six anomalies scanned. The Reach is mapped.';
  } else {
    title.textContent = 'Mission lost';
    sub.textContent = ship.endReason;
  }
  document.getElementById('final-credits').textContent = fmt(ship.credits);
  document.getElementById('final-scanned').textContent = ship.scannedCount + ' / ' + system.anomalies.length;
  document.getElementById('final-time').textContent = formatTime(ship.time);
  document.getElementById('final-hull').textContent = fmt(ship.hull) + '%';
  const ul = document.getElementById('final-log');
  ul.innerHTML = '';
  for (const entry of ship.log) {
    const li = document.createElement('li');
    li.className = entry.kind;
    li.textContent = entry.text;
    ul.appendChild(li);
  }
  document.getElementById('screen-end').classList.remove('hidden');
  setMessage(ship.status === 'complete' ? ship.endReason : ship.endReason, ship.status === 'complete' ? 'good' : 'bad');
}

// --- demo states for screenshots (real game state, built through the game) ---

function demoPlay() {
  // Three anomalies scanned through the game's own scan function.
  completeScan(ship, system, system.anomalies[0]);
  completeScan(ship, system, system.anomalies[1]);
  completeScan(ship, system, system.anomalies[2]);
  ship.credits += 50; // two salvage pickups along the way
  ship.time = 174;     // 2:54 into the mission
  ship.fuel = 61;
  ship.hull = 84;
  // Park the ship inside scan range of the fourth anomaly, mid-scan.
  const target = system.anomalies[3];
  ship.x = target.x - 60;
  ship.y = target.y + 40;
  ship.vx = 6; ship.vy = -3;
  ship.heading = Math.atan2(ship.vy, ship.vx);
  ship.scanTarget = target.id;
  ship.scanProgress = 0.62;
  ship.beacon = { x: system.anomalies[4].x, y: system.anomalies[4].y };
  addLog(ship, 'Beacon set: the next anomaly, out past the belt.', '');
  running = true;
  setMessage('Scanning the ' + target.kind + ' — hold Space to finish the scan.', '');
}

function demoEnd() {
  for (const a of system.anomalies) {
    if (!a.scanned) completeScan(ship, system, a);
  }
  ship.credits += 75; // salvage along the way
  ship.time = 431;     // 7:11
  ship.fuel = 22;
  ship.hull = 71;
  const st = stationPos(system.station, ship.time);
  ship.x = st.x + 90;
  ship.y = st.y + 30;
  ship.vx = 0; ship.vy = 0;
  running = false;
  showEnd();
  document.getElementById('screen-start').classList.add('hidden');
}

// --- main loop ---

function frame(ts) {
  requestAnimationFrame(frame);
  const now = ts / 1000;
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;

  if (running && !paused) {
    readInput();
    ship.thrusting = input.up || input.down || input.left || input.right;
    // In the ?shot=play demo the scene is frozen mid-scan for the screenshot.
    if (demoMode !== 'play') {
      stepShip(ship, system, input, dt);
      if (ship.status !== 'flying') showEnd();
    }
    // Scan bar.
    const bar = document.getElementById('scanbar');
    if (ship.scanTarget !== null && ship.scanProgress > 0) {
      bar.classList.remove('hidden');
      document.getElementById('scanfills').style.width = Math.round(ship.scanProgress * 100) + '%';
      document.getElementById('scanlabel').textContent = 'SCANNING — HOLD SPACE';
    } else {
      bar.classList.add('hidden');
    }
    syncHud(ship, system);
    renderLog(ship);
    // Context messages while flying.
    if (demoMode !== 'play' && ship.status === 'flying' && ship.scanTarget === null) {
      let near = null;
      for (const an of system.anomalies) {
        if (!an.scanned && dist(ship.x, ship.y, an.x, an.y) < SCAN_RANGE) { near = an; break; }
      }
      if (near) setMessage('Anomaly in range — hold Space to scan the ' + near.kind + '.', '');
    }
  }

  drawWorld(ctx, system, ship, stars, now);
  drawMinimap(mctx, system, ship);
}

// --- boot ---

demoMode = shotFromUrl();
if (demoMode === 'play') {
  document.getElementById('screen-start').classList.add('hidden');
  demoPlay();
} else if (demoMode === 'end') {
  document.getElementById('screen-start').classList.add('hidden');
  demoEnd();
}
syncHud(ship, system);
renderLog(ship);
requestAnimationFrame(frame);
