// Ball physics: rolling friction, wall bounces, goal detection, shot rise.
// Pure functions over plain objects — no DOM, so Node tests import this file.

export function createBall(x, y) {
  return {
    x, y, vx: 0, vy: 0,
    radius: 11,
    rise: 0, // 0 = on the grass, 1 = high in the air (drawn bigger + offset shadow)
    spin: 0,
    trail: [], // recent {x, y} points for the motion trail
  };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export function kickBall(ball, dx, dy, power) {
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * power;
  ball.vy = (dy / len) * power;
  // Hard kicks lift the ball off the grass; soft passes stay low.
  ball.rise = Math.min(1, power / 900);
  ball.spin = (Math.random() - 0.5) * 8;
}

// One physics step. `pitch` is {left, right, top, bottom, goalHalf}.
// Returns {goal: 'gold' | 'teal' | null} — gold attacks the right goal,
// teal attacks the left goal.
export function stepBall(ball, dt, pitch) {
  const FRICTION = 1.35; // exponential damping per second while rolling
  const RESTITUTION = 0.55;

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.exp(-FRICTION * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (ballSpeed(ball) < 4) {
    ball.vx = 0;
    ball.vy = 0;
  }
  ball.rise = Math.max(0, ball.rise - dt * 1.4);
  ball.spin += ball.vx * dt * 0.02;

  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 14) ball.trail.shift();

  const cy = (pitch.top + pitch.bottom) / 2;
  const inMouth = Math.abs(ball.y - cy) < pitch.goalHalf;

  // Goal lines (left = teal's goal, right = gold's goal).
  if (ball.x - ball.radius < pitch.left) {
    if (inMouth && ball.vx < 0) return { goal: 'teal' };
    ball.x = pitch.left + ball.radius;
    ball.vx = Math.abs(ball.vx) * RESTITUTION;
  }
  if (ball.x + ball.radius > pitch.right) {
    if (inMouth && ball.vx > 0) return { goal: 'gold' };
    ball.x = pitch.right - ball.radius;
    ball.vx = -Math.abs(ball.vx) * RESTITUTION;
  }
  if (ball.y - ball.radius < pitch.top) {
    ball.y = pitch.top + ball.radius;
    ball.vy = Math.abs(ball.vy) * RESTITUTION;
  }
  if (ball.y + ball.radius > pitch.bottom) {
    ball.y = pitch.bottom - ball.radius;
    ball.vy = -Math.abs(ball.vy) * RESTITUTION;
  }
  return { goal: null };
}

// Soft capture: a player close to a slow ball takes control of it.
export function ballIsCatchable(ball, player, maxSpeed = 260) {
  const d = Math.hypot(ball.x - player.x, ball.y - player.y);
  return d < 26 && ballSpeed(ball) < maxSpeed;
}

// Draw the ball: fading motion trail, shadow on the grass, white ball with
// black patches that reads at speed, scaled up slightly when it rises.
export function drawBall(ctx, ball) {
  const trail = ball.trail;
  for (let i = 0; i < trail.length; i++) {
    const t = trail[i];
    const alpha = (i / trail.length) * 0.28;
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y, ball.radius * (0.4 + (i / trail.length) * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  const lift = ball.rise * 26;
  const scale = 1 + ball.rise * 0.35;
  const r = ball.radius * scale;
  // Shadow stays on the grass while the ball rises.
  ctx.fillStyle = `rgba(0,0,0,${(0.3 * (1 - ball.rise * 0.5)).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + r * 0.8, r * 0.95, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - lift;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(ball.x, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1B2340';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, by, r - 0.5, 0, Math.PI * 2);
  ctx.stroke();
  // Pentagon + patches, rotated by spin so motion is visible.
  ctx.save();
  ctx.translate(ball.x, by);
  ctx.rotate(ball.spin);
  ctx.fillStyle = '#1B2340';
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * r * 0.42;
    const py = Math.sin(a) * r * 0.42;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
