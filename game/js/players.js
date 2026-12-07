// Player creation, drawing, stamina and control switching.
// Pure helpers live here too (drainStamina, nearestToBall, moveToward,
// clampToPitch) and are unit-tested; drawing needs only a canvas context.

export const STAMINA_MAX = 100;
const SPRINT_DRAIN_PER_SEC = 34;
const REST_REGEN_PER_SEC = 16;

export function drainStamina(player, sprinting, dt) {
  if (sprinting && player.stamina > 0) {
    player.stamina = Math.max(0, player.stamina - SPRINT_DRAIN_PER_SEC * dt);
  } else {
    player.stamina = Math.min(STAMINA_MAX, player.stamina + REST_REGEN_PER_SEC * dt);
  }
  return player.stamina;
}

export function canSprint(player) {
  return player.stamina > 8;
}

// The teammate (of the given team) nearest the ball — auto-switch target.
export function nearestToBall(players, ball) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

// Move a player toward a target point at a speed; returns true on arrival.
export function moveToward(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return true;
  const step = Math.min(dist, speed * dt);
  player.x += (dx / dist) * step;
  player.y += (dy / dist) * step;
  player.facingX = dx / dist;
  player.facingY = dy / dist;
  return dist <= speed * dt;
}

// Clamp a player inside the pitch.
export function clampToPitch(player, pitch, margin = 14) {
  player.x = Math.max(pitch.left + margin, Math.min(pitch.right - margin, player.x));
  player.y = Math.max(pitch.top + margin, Math.min(pitch.bottom - margin, player.y));
}

// 5-a-side formation. Gold attacks right (+1), teal attacks left (-1).
// lane: -1 left wing, 0 centre, 1 right wing — used by support runs.
export function createTeam(team, attackDir, pitch) {
  const cy = (pitch.top + pitch.bottom) / 2;
  const midX = (pitch.left + pitch.right) / 2;
  const gkX = attackDir === 1 ? pitch.left + 26 : pitch.right - 26;
  const defX = midX - attackDir * 300;
  const midX2 = midX - attackDir * 130;
  const fwdX = midX + attackDir * 110;
  const defs = [
    { role: 'DF', x: defX, y: cy - 130, lane: -1 },
    { role: 'DF', x: defX, y: cy + 130, lane: 1 },
  ];
  const mids = [
    { role: 'MF', x: midX2, y: cy - 70, lane: -1 },
    { role: 'MF', x: midX2, y: cy + 70, lane: 1 },
  ];
  const spots = [
    { role: 'GK', x: gkX, y: cy, lane: 0 },
    ...defs,
    ...mids,
    { role: 'FW', x: fwdX, y: cy, lane: 0 },
  ];
  return spots.map((s, i) => ({
    id: `${team}-${i}`,
    team,
    role: s.role,
    num: i + 1,
    lane: s.lane,
    homeX: s.x,
    homeY: s.y,
    x: s.x,
    y: s.y,
    vx: 0,
    vy: 0,
    facingX: attackDir,
    facingY: 0,
    stamina: STAMINA_MAX,
    hasBall: false,
    tackleCooldown: 0,
    aiTimer: Math.random() * 0.3,
    radius: 13,
  }));
}

// Draw one player: shadow, kit circle with trim ring, number, direction tick.
// The controlled player gets a bright ring + stamina bar underneath.
export function drawPlayer(ctx, player, kit, trim, isControlled, isBallCarrier) {
  const { x, y, radius } = player;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x + 2, y + radius * 0.75, radius * 0.95, radius * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (isControlled) {
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, radius + 10, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body.
  ctx.fillStyle = kit;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = trim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, radius - 1, 0, Math.PI * 2);
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + player.facingX * (radius + 5), y + player.facingY * (radius + 5));
  ctx.stroke();
  // Shirt number.
  ctx.fillStyle = trim;
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.num), x, y + 0.5);
  // Stamina bar under the controlled player.
  if (isControlled) {
    const w = 44;
    const h = 5;
    const bx = x - w / 2;
    const by = y + radius + 9;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(bx - 1, by - 1, w + 2, h + 2);
    ctx.fillStyle = player.stamina > 30 ? '#7CFC9A' : '#FFB020';
    ctx.fillRect(bx, by, (w * player.stamina) / STAMINA_MAX, h);
  }
  // Ball-carrier marker.
  if (isBallCarrier) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(x, y - radius - 8, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}
