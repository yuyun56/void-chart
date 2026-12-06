// Rendering for VOID CHART: the star map, the ship, the HUD and the log.
// The camera follows the ship; the minimap shows the whole Reach.

const VIEW_W = 920;
const VIEW_H = 640;
const MINIMAP_SIZE = 240;

// A fixed starfield backdrop, seeded once per system seed.
function makeStars(seed, count) {
  const rng = makeRng(seed * 7919 + 13);
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rng() * WORLD_RADIUS * 2 - WORLD_RADIUS,
      y: rng() * WORLD_RADIUS * 2 - WORLD_RADIUS,
      r: 0.6 + rng() * 1.6,
      tw: rng() * Math.PI * 2,
    });
  }
  return stars;
}

function drawWorld(ctx, system, ship, stars, now) {
  const camX = ship.x - VIEW_W / 2;
  const camY = ship.y - VIEW_H / 2;
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Starfield (parallax 0.4 — the stars are far away).
  ctx.save();
  ctx.translate(-camX * 0.4, -camY * 0.4);
  for (const s of stars) {
    const a = 0.45 + 0.35 * Math.sin(now * 0.8 + s.tw);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#cfd8ec';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(-camX, -camY);

  // Chart edge: a faint ring marking the surveyed disc.
  ctx.strokeStyle = 'rgba(122, 144, 181, 0.35)';
  ctx.setLineDash([8, 10]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, WORLD_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Orbit rings.
  ctx.strokeStyle = 'rgba(122, 144, 181, 0.22)';
  ctx.lineWidth = 1;
  for (const p of system.planets) {
    ctx.beginPath();
    ctx.arc(0, 0, p.orbit, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawStar(ctx, system, now);
  for (const p of system.planets) drawPlanet(ctx, p, ship.time, now);
  drawStation(ctx, system, ship, now);
  for (const a of system.anomalies) drawAnomaly(ctx, a, ship, now);
  for (const c of system.fuelCells) if (!c.taken) drawFuelCell(ctx, c, now);
  for (const s of system.salvage) if (!s.taken) drawSalvage(ctx, s, now);
  for (const a of system.asteroids) drawAsteroid(ctx, a, ship.time);
  drawBeacon(ctx, ship);
  drawShip(ctx, ship, now);
  ctx.restore();

  // Scan ring around the ship while scanning.
  if (ship.scanTarget !== null && ship.scanProgress > 0) {
    const sx = ship.x - camX, sy = ship.y - camY;
    ctx.strokeStyle = '#ffcf5c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, 34, -Math.PI / 2, -Math.PI / 2 + ship.scanProgress * Math.PI * 2);
    ctx.stroke();
  }

  // Vignette: the edge of the chart fades.
  const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.85);
  grad.addColorStop(0, 'rgba(5,7,15,0)');
  grad.addColorStop(1, 'rgba(5,7,15,0.5)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawStar(ctx, system, now) {
  const s = system.star;
  const pulse = 1 + 0.02 * Math.sin(now * 1.3);
  const glow = ctx.createRadialGradient(s.x, s.y, s.r * 0.4, s.x, s.y, s.r * 2.4);
  glow.addColorStop(0, 'rgba(255, 190, 80, 0.5)');
  glow.addColorStop(1, 'rgba(255, 190, 80, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.r * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffbe50';
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.r * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.r * 0.62 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0a0d1a';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KESTREL PRIME', s.x, s.y + s.r + 18);
}

function drawPlanet(ctx, planet, t, now) {
  const pos = planetPos(planet, t);
  ctx.fillStyle = planet.color;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, planet.size, 0, Math.PI * 2);
  ctx.fill();
  // Terminator: the night side.
  ctx.fillStyle = 'rgba(5,7,15,0.35)';
  ctx.beginPath();
  ctx.arc(pos.x + planet.size * 0.3, pos.y + planet.size * 0.2, planet.size * 0.85, 0, Math.PI * 2);
  ctx.fill();
  // Moons.
  for (let i = 0; i < planet.moons; i++) {
    const a = now * 0.3 + i * 2.4;
    ctx.fillStyle = '#cfd8ec';
    ctx.beginPath();
    ctx.arc(pos.x + Math.cos(a) * (planet.size + 14), pos.y + Math.sin(a) * (planet.size + 14), 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#dfe6f2';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(planet.name.toUpperCase(), pos.x, pos.y + planet.size + 17);
}

function drawStation(ctx, system, ship, now) {
  const pos = stationPos(system.station, ship.time);
  const docked = dist(ship.x, ship.y, pos.x, pos.y) < DOCK_RANGE;
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(now * 0.15);
  ctx.strokeStyle = '#ffcf5c';
  ctx.lineWidth = 3;
  ctx.strokeRect(-16, -16, 32, 32);
  ctx.beginPath();
  ctx.moveTo(-26, 0); ctx.lineTo(26, 0);
  ctx.moveTo(0, -26); ctx.lineTo(0, 26);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#ffcf5c';
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KESTREL STATION' + (docked ? ' — REFUELLING' : ''), pos.x, pos.y - 34);
}

function drawAnomaly(ctx, anomaly, ship, now) {
  if (anomaly.scanned) {
    // Scanned: a quiet gold tick.
    ctx.strokeStyle = '#ffcf5c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(anomaly.x - 8, anomaly.y);
    ctx.lineTo(anomaly.x - 2, anomaly.y + 6);
    ctx.lineTo(anomaly.x + 9, anomaly.y - 7);
    ctx.stroke();
    return;
  }
  const pulse = 1 + 0.25 * Math.sin(now * 2.2 + anomaly.pulse);
  const d = dist(ship.x, ship.y, anomaly.x, anomaly.y);
  const inRange = d < SCAN_RANGE;
  // Range ring when the ship is close.
  if (inRange) {
    ctx.strokeStyle = 'rgba(255, 207, 92, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(anomaly.x, anomaly.y, SCAN_RANGE, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.strokeStyle = inRange ? '#ffcf5c' : '#e26a9a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(anomaly.x, anomaly.y, 16 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = inRange ? '#ffcf5c' : '#e26a9a';
  ctx.beginPath();
  ctx.arc(anomaly.x, anomaly.y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#dfe6f2';
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('? ' + anomaly.kind.toUpperCase(), anomaly.x, anomaly.y - 26);
}

function drawFuelCell(ctx, cell, now) {
  const bob = Math.sin(now * 2 + cell.pulse) * 3;
  ctx.fillStyle = '#7ddc8a';
  ctx.fillRect(cell.x - 8, cell.y - 8 + bob, 16, 16);
  ctx.fillStyle = '#0a0d1a';
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('F', cell.x, cell.y + 4 + bob);
}

function drawSalvage(ctx, s, now) {
  const bob = Math.cos(now * 1.7 + s.pulse) * 3;
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(s.x, s.y + bob, 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#c9a86a';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('$', s.x, s.y + 4 + bob);
}

function drawAsteroid(ctx, a, t) {
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(a.rot + a.spin * t);
  ctx.fillStyle = '#6b7280';
  ctx.beginPath();
  ctx.moveTo(-a.r, -a.r * 0.4);
  ctx.lineTo(-a.r * 0.3, -a.r);
  ctx.lineTo(a.r * 0.7, -a.r * 0.6);
  ctx.lineTo(a.r, a.r * 0.3);
  ctx.lineTo(a.r * 0.3, a.r);
  ctx.lineTo(-a.r * 0.6, a.r * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBeacon(ctx, ship) {
  if (!ship.beacon) return;
  ctx.strokeStyle = 'rgba(255, 207, 92, 0.8)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 8]);
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(ship.beacon.x, ship.beacon.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffcf5c';
  ctx.beginPath();
  ctx.arc(ship.beacon.x, ship.beacon.y, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawShip(ctx, ship, now) {
  const blink = ship.invulnerable > 0 && Math.floor(now * 10) % 2 === 0;
  if (blink) return; // post-hit blink
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.heading);
  // Engine flame when thrusting is drawn by main.js setting ship.thrusting.
  if (ship.thrusting && ship.fuel > 0) {
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-22 - Math.random() * 6, 0);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8eefc';
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-10, -10);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffcf5c';
  ctx.beginPath();
  ctx.arc(4, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// The minimap: the whole Reach at a glance.
function drawMinimap(mctx, system, ship) {
  const S = MINIMAP_SIZE;
  const scale = S / (WORLD_RADIUS * 2 + 200);
  const toMap = (x, y) => [S / 2 + x * scale, S / 2 + y * scale];
  mctx.fillStyle = '#05070f';
  mctx.fillRect(0, 0, S, S);
  mctx.strokeStyle = 'rgba(122,144,181,0.4)';
  mctx.beginPath();
  const [cx, cy] = toMap(0, 0);
  mctx.arc(cx, cy, WORLD_RADIUS * scale, 0, Math.PI * 2);
  mctx.stroke();
  mctx.fillStyle = '#ffbe50';
  mctx.beginPath();
  mctx.arc(cx, cy, 5, 0, Math.PI * 2);
  mctx.fill();
  for (const p of system.planets) {
    const pos = planetPos(p, ship.time);
    const [mx, my] = toMap(pos.x, pos.y);
    mctx.fillStyle = p.color;
    mctx.beginPath();
    mctx.arc(mx, my, 3.5, 0, Math.PI * 2);
    mctx.fill();
  }
  for (const a of system.anomalies) {
    const [mx, my] = toMap(a.x, a.y);
    mctx.fillStyle = a.scanned ? '#ffcf5c' : '#e26a9a';
    mctx.beginPath();
    mctx.arc(mx, my, a.scanned ? 2.5 : 4, 0, Math.PI * 2);
    mctx.fill();
  }
  const st = stationPos(system.station, ship.time);
  const [sx, sy] = toMap(st.x, st.y);
  mctx.fillStyle = '#ffcf5c';
  mctx.fillRect(sx - 3, sy - 3, 6, 6);
  const [hx, hy] = toMap(ship.x, ship.y);
  mctx.strokeStyle = '#e8eefc';
  mctx.lineWidth = 1.5;
  mctx.beginPath();
  mctx.arc(hx, hy, 5, 0, Math.PI * 2);
  mctx.stroke();
}

// --- HUD and log (DOM) ---

function fmt(n) {
  return String(Math.max(0, Math.round(n)));
}

function syncHud(ship, system) {
  const hullEl = document.getElementById('hull');
  hullEl.textContent = fmt(ship.hull) + '%';
  hullEl.classList.toggle('low', ship.hull <= 30);
  const fuelEl = document.getElementById('fuel');
  fuelEl.textContent = fmt(ship.fuel);
  fuelEl.classList.toggle('low', ship.fuel <= 20);
  document.getElementById('credits').textContent = fmt(ship.credits);
  document.getElementById('scanned').textContent = ship.scannedCount + ' / ' + system.anomalies.length;
  document.getElementById('timer').textContent = formatTime(ship.time);
}

function renderLog(ship) {
  const ul = document.getElementById('log');
  ul.innerHTML = '';
  if (ship.log.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'No entries yet. Fly out and scan something.';
    ul.appendChild(li);
    return;
  }
  for (const entry of ship.log.slice(-8)) {
    const li = document.createElement('li');
    li.className = entry.kind;
    li.textContent = entry.text;
    ul.appendChild(li);
  }
  ul.scrollTop = ul.scrollHeight;
}

function setMessage(text, kind) {
  const el = document.getElementById('message');
  el.textContent = text;
  el.className = 'message' + (kind ? ' ' + kind : '');
}
