// AI decisions: passing, shooting, goalkeeping.
// Pure functions over plain objects — tested by tests/soccer.test.mjs.

// Pick the nearest teammate in the given facing direction (dx, dy).
// Returns the player object or null when nobody is ahead.
export function choosePassTarget(teammates, passer, dx, dy) {
  const len = Math.hypot(dx, dy) || 1;
  const fx = dx / len;
  const fy = dy / len;
  let best = null;
  let bestScore = Infinity;
  for (const mate of teammates) {
    if (mate === passer) continue;
    const rx = mate.x - passer.x;
    const ry = mate.y - passer.y;
    const dist = Math.hypot(rx, ry);
    if (dist < 1) continue;
    const along = (rx * fx + ry * fy) / dist; // 1 = dead ahead, -1 = behind
    if (along < 0.35) continue; // must be roughly in front
    // Prefer close teammates that are well aligned with the pass direction.
    const score = dist * (1.6 - along);
    if (score < bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// Should this attacker shoot? True when close to the opponent goal
// with a reasonable angle — the core of the pressing/shooting depth.
export function shouldShoot(player, ballX, ballY, goalX, goalY) {
  const distToGoal = Math.hypot(goalX - ballX, goalY - ballY);
  const angle = Math.abs(Math.atan2(goalY - ballY, goalX - ballX));
  return distToGoal < 320 && angle < 1.1;
}

// Where the goalkeeper stands on the goal line: tracks the ball's y,
// clamped inside the goal mouth plus a margin.
export function goalkeeperHomeY(goalCenterY, ballY, pitchTop, pitchBottom) {
  const span = (pitchBottom - pitchTop) * 0.5;
  const t = (ballY - pitchTop) / (pitchBottom - pitchTop); // 0..1 down the pitch
  const clamped = Math.max(0.12, Math.min(0.88, t));
  return goalCenterY + (clamped - 0.5) * span * 0.9;
}

// Pick the defender who should press the ball carrier.
export function pickPresser(defenders, ballX, ballY) {
  let best = null;
  let bestDist = Infinity;
  for (const d of defenders) {
    const dist = Math.hypot(d.x - ballX, d.y - ballY);
    if (dist < bestDist) {
      bestDist = dist;
      best = d;
    }
  }
  return best;
}

// A teammate's attacking support spot: spread wide, ahead of the ball.
export function supportSpot(player, ballX, ballY, attackDir, pitch) {
  const lane = player.lane ?? 0; // -1 left wing, 0 centre, 1 right wing
  const ahead = ballX + attackDir * 130;
  const spreadY =
    (pitch.top + pitch.bottom) / 2 + lane * ((pitch.bottom - pitch.top) * 0.28);
  return {
    x: Math.max(pitch.left + 40, Math.min(pitch.right - 40, ahead)),
    y: Math.max(pitch.top + 30, Math.min(pitch.bottom - 30, spreadY)),
  };
}
