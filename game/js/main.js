// Sunrise Cup — boot, game loop, AI orchestration, staged screenshot scenes.
// Imports the pure-logic modules (ball, match, ai, players) and the render
// modules (pitch, ui) and wires them to input + audio.

import { createBall, stepBall, kickBall, ballSpeed, ballIsCatchable, drawBall } from './ball.js';
import { createMatchState, startMatch, startKickoff, recordGoal, tickMatchClock } from './match.js';
import { choosePassTarget, shouldShoot, goalkeeperHomeY, pickPresser, supportSpot } from './ai.js';
import { createTeam, drawPlayer, drainStamina, canSprint, nearestToBall, moveToward, clampToPitch } from './players.js';
import { PITCH, VIEW_W, VIEW_H, TEAM, makeCrowd, drawPitch } from './pitch.js';
import { createInput, moveAxes, endFrameInput } from './input.js';
import { createAudio } from './audio.js';
import { drawScoreboard, drawMenu, drawGoalBanner, drawFullTime, drawPaused, drawHintBar, drawKickoffFlash } from './ui.js';
import { makeRng } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const shotParam = params.get('shot');
const seed = Number(params.get('seed') ?? 7);
const rng = makeRng(seed);

const DIFF = {
  rookie: { aiSpeed: 165, aiReact: 0.45, tackle: 0.35, shootErr: 70 },
  pro: { aiSpeed: 210, aiReact: 0.28, tackle: 0.6, shootErr: 42 },
  legend: { aiSpeed: 250, aiReact: 0.18, tackle: 0.85, shootErr: 24 },
};

const game = {
  match: createMatchState('pro'),
  gold: createTeam('gold', 1, PITCH),
  teal: createTeam('teal', -1, PITCH),
  ball: createBall(640, 408),
  crowd: makeCrowd(rng),
  confetti: [],
  excitement: 0.15,
  time: 0,
  controlled: null,
  carrier: null,
  shotCharge: 0,
  shake: 0,
};

const input = createInput(canvas);
const sound = createAudio();
game.controlled = game.gold[4]; // forward starts with the ball at kickoff

// ---------- confetti ----------
function spawnConfetti(x, y, count = 140) {
  const colors = ['#F5B81E', '#FF5D8F', '#12A5A0', '#FFFFFF', '#FFD93D', '#FF8A3D'];
  for (let i = 0; i < count; i++) {
    game.confetti.push({
      x, y,
      vx: rng.range(-260, 260),
      vy: rng.range(-420, -60),
      color: rng.pick(colors),
      size: rng.range(4, 9),
      rot: rng.range(0, Math.PI * 2),
      spin: rng.range(-6, 6),
      life: rng.range(1.4, 2.6),
    });
  }
}

function updateConfetti(dt) {
  for (const c of game.confetti) {
    c.vy += 520 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += c.spin * dt;
    c.life -= dt;
  }
  game.confetti = game.confetti.filter((c) => c.life > 0 && c.y < 820);
}

function drawConfetti() {
  for (const c of game.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
}

// ---------- setup / reset ----------
function resetPositions(concededTeam) {
  game.gold = createTeam('gold', 1, PITCH);
  game.teal = createTeam('teal', -1, PITCH);
  game.ball = createBall(640, 408);
  game.carrier = null;
  game.shotCharge = 0;
  game.match.shotPower = 0;
  // The team that conceded kicks off: their forward takes the ball.
  const kickoffTeam = concededTeam === 'gold' ? game.teal : game.gold;
  const fw = kickoffTeam.find((p) => p.role === 'FW');
  fw.x = 640 - (kickoffTeam === game.gold ? 14 : -14);
  fw.y = 408;
  game.ball.x = 640;
  game.ball.y = 408;
  game.controlled = game.gold.find((p) => p.role === 'FW');
}

function beginMatch() {
  startMatch(game.match);
  resetPositions('teal');
  game.match.phase = 'kickoff';
  game.match.kickoffTimer = 1.1;
  sound.unlock();
  sound.whistle(1);
}

function onGoal(scoringTeam) {
  recordGoal(game.match, scoringTeam);
  game.excitement = 1;
  game.shake = 14;
  const goalX = scoringTeam === 'gold' ? PITCH.right : PITCH.left;
  spawnConfetti(goalX, 408, 160);
  sound.cheer();
  sound.whistle(1);
  game.carrier = null;
}

// ---------- possession ----------
function findCarrier() {
  if (game.carrier) return game.carrier;
  const all = [...game.gold, ...game.teal];
  for (const p of all) {
    if (ballIsCatchable(game.ball, p)) {
      game.carrier = p;
      return p;
    }
  }
  return null;
}

function dribbleBallWith(carrier, prevX, prevY) {
  const dx = carrier.x - prevX;
  const dy = carrier.y - prevY;
  game.ball.x = carrier.x + carrier.facingX * 19;
  game.ball.y = carrier.y + carrier.facingY * 19;
  game.ball.vx = dx * 60;
  game.ball.vy = dy * 60;
  game.ball.rise = 0;
}

// ---------- shooting & passing ----------
function shootBall(shooter, charge) {
  const goalX = shooter.team === 'gold' ? PITCH.right : PITCH.left;
  const goalY = 408;
  let dx = shooter.facingX;
  let dy = shooter.facingY;
  // Aim assist near goal: bend the shot toward the far corner.
  const dist = Math.hypot(goalX - game.ball.x, goalY - game.ball.y);
  if (dist < 380) {
    const cornerY = goalY + (shooter.y < goalY ? 55 : -55);
    const gx = goalX - shooter.x;
    const gy = cornerY - shooter.y;
    const gl = Math.hypot(gx, gy) || 1;
    dx = dx * 0.55 + (gx / gl) * 0.45;
    dy = dy * 0.55 + (gy / gl) * 0.45;
  }
  const power = 380 + 640 * charge;
  kickBall(game.ball, dx, dy, power);
  game.carrier = null;
  game.shotCharge = 0;
  game.match.shotPower = 0;
  sound.kick(charge);
}

function passBall(passer, dirX, dirY) {
  const mates = (passer.team === 'gold' ? game.gold : game.teal).filter((p) => p !== passer);
  const target = choosePassTarget(mates, passer, dirX, dirY);
  if (!target) {
    // No one ahead: nudge the ball forward.
    kickBall(game.ball, dirX, dirY, 260);
    game.carrier = null;
    sound.pass();
    return;
  }
  // Through pass: lead the receiver along their run.
  const leadX = target.x + (target.facingX || 0) * 46;
  const leadY = target.y + (target.facingY || 0) * 46;
  const dx = leadX - game.ball.x;
  const dy = leadY - game.ball.y;
  kickBall(game.ball, dx, dy, 560);
  game.carrier = null;
  sound.pass();
}

// ---------- AI ----------
function updateTealAI(dt) {
  const d = DIFF[game.match.difficulty];
  const carrier = game.carrier;
  const ball = game.ball;
  const goldGoalX = PITCH.right;
  for (const p of game.teal) {
    p.aiTimer -= dt;
    if (p.role === 'GK') {
      updateGoalkeeper(p, 'left', dt);
      continue;
    }
    if (carrier && carrier.team === 'teal' && carrier === p) {
      // Teal ball carrier: drive at goal, pass under pressure, shoot close.
      const presser = pickPresser(game.gold, ball.x, ball.y);
      const pressDist = presser ? Math.hypot(presser.x - ball.x, presser.y - ball.y) : 999;
      if (p.aiTimer <= 0) {
        p.aiTimer = d.aiReact;
        if (shouldShoot(p, ball.x, ball.y, goldGoalX, 408)) {
          const err = (rng.next() - 0.5) * d.shootErr;
          p.facingX = 1;
          p.facingY = err / 200;
          shootBall(p, 0.55 + rng.next() * 0.35);
          continue;
        }
        if (pressDist < 46) {
          passBall(p, 1, (rng.next() - 0.5) * 1.4);
          continue;
        }
      }
      const tx = goldGoalX - 60;
      const ty = 408 + (p.lane || 0) * 90;
      moveToward(p, tx, ty, d.aiSpeed, dt);
    } else if (carrier && carrier.team === 'gold') {
      // Defending: nearest presses, others fall back between ball and goal.
      const presser = pickPresser(game.teal.filter((q) => q.role !== 'GK'), ball.x, ball.y);
      if (presser === p) {
        moveToward(p, ball.x, ball.y, d.aiSpeed * 1.05, dt);
        tryTackle(p, dt);
      } else {
        const spot = supportSpot(p, ball.x, ball.y, -1, PITCH);
        moveToward(p, spot.x - 120, spot.y, d.aiSpeed * 0.8, dt);
      }
    } else {
      // Loose ball: nearest chases, others hold shape.
      const chaser = nearestToBall(game.teal.filter((q) => q.role !== 'GK'), ball);
      if (chaser === p) moveToward(p, ball.x, ball.y, d.aiSpeed, dt);
      else moveToward(p, p.homeX, p.homeY, d.aiSpeed * 0.7, dt);
    }
    clampToPitch(p, PITCH);
  }
}

function updateGoldSupportAI(dt) {
  const d = DIFF[game.match.difficulty];
  const carrier = game.carrier;
  for (const p of game.gold) {
    if (p === game.controlled || p.role === 'GK') continue;
    if (carrier && carrier.team === 'gold') {
      const spot = supportSpot(p, game.ball.x, game.ball.y, 1, PITCH);
      moveToward(p, spot.x, spot.y, 195, dt);
    } else if (!carrier) {
      const chaser = nearestToBall(game.gold.filter((q) => q.role !== 'GK' && q !== game.controlled), game.ball);
      if (chaser === p) moveToward(p, game.ball.x, game.ball.y, 225, dt);
      else moveToward(p, p.homeX, p.homeY, 150, dt);
    } else {
      // Teal has the ball: fall back toward our goal.
      moveToward(p, p.homeX - 40, p.homeY, 170, dt);
    }
    clampToPitch(p, PITCH);
  }
  // Gold goalkeeper.
  const gk = game.gold.find((p) => p.role === 'GK');
  updateGoalkeeper(gk, 'right', dt);
}

function updateGoalkeeper(gk, side, dt) {
  const goalX = side === 'left' ? PITCH.left + 14 : PITCH.right - 14;
  const ball = game.ball;
  const attacking = side === 'left' ? ball.vx < -260 : ball.vx > 260;
  const nearGoal = side === 'left' ? ball.x < 340 : ball.x > 940;
  if (attacking && nearGoal && ballSpeed(ball) > 240) {
    // Dive at the ball.
    moveToward(gk, ball.x, ball.y, 300, dt);
  } else {
    const homeY = goalkeeperHomeY(408, ball.y, PITCH.top, PITCH.bottom);
    moveToward(gk, goalX, homeY, 190, dt);
  }
  clampToPitch(gk, PITCH);
}

function tryTackle(defender, dt) {
  const carrier = game.carrier;
  if (!carrier || carrier.team === defender.team) return;
  defender.tackleCooldown -= dt;
  if (defender.tackleCooldown > 0) return;
  const dist = Math.hypot(defender.x - game.ball.x, defender.y - game.ball.y);
  if (dist < 26) {
    const d = DIFF[game.match.difficulty];
    if (rng.next() < d.tackle) {
      game.carrier = null;
      kickBall(game.ball, (rng.next() - 0.5) * 2, (rng.next() - 0.5) * 2, 180);
      defender.tackleCooldown = 0.9;
      sound.kick(0.25);
    } else {
      defender.tackleCooldown = 0.5;
    }
  }
}

// ---------- player control ----------
function updateControlledPlayer(dt) {
  const p = game.controlled;
  if (!p) return;
  const axes = moveAxes(input);
  const sprinting = (input.keys.has('ShiftLeft') || input.keys.has('ShiftRight')) && canSprint(p) && axes.active;
  const speed = sprinting ? 320 : 235;
  drainStamina(p, sprinting, dt);
  const prevX = p.x;
  const prevY = p.y;
  if (axes.active) {
    p.x += axes.x * speed * dt;
    p.y += axes.y * speed * dt;
    p.facingX = axes.x;
    p.facingY = axes.y;
  }
  clampToPitch(p, PITCH);
  // Dribble: the ball rides with its carrier.
  if (game.carrier === p) dribbleBallWith(p, prevX, prevY);
  // Charge a shot while Space is held and we have the ball.
  if (input.shootHeld && game.carrier === p) {
    game.shotCharge = Math.min(1, game.shotCharge + dt / 0.9);
    game.match.shotPower = game.shotCharge;
  } else if (input.shootReleased && game.carrier === p) {
    shootBall(p, Math.max(0.25, game.shotCharge));
  } else if (input.shootReleased) {
    game.shotCharge = 0;
    game.match.shotPower = 0;
  }
  // Pass: X or click toward the cursor.
  if (input.passPressed && game.carrier === p) {
    if (input.mouseClicked) {
      const dx = input.mouseX - p.x;
      const dy = input.mouseY - p.y;
      passBall(p, dx, dy);
    } else {
      passBall(p, p.facingX, p.facingY);
    }
  }
  // Auto-switch: when we lose the ball, control the gold player nearest it.
  if (!game.carrier || game.carrier.team === 'teal') {
    const next = nearestToBall(game.gold.filter((q) => q.role !== 'GK'), game.ball);
    if (next && next !== game.controlled) game.controlled = next;
  } else if (game.carrier.team === 'gold' && game.carrier !== game.controlled) {
    game.controlled = game.carrier;
  }
}

// ---------- staged screenshot scenes ----------
function applyShotScene(shot) {
  const m = game.match;
  if (shot === 'start') {
    m.phase = 'kickoff';
    m.kickoffTimer = 99; // hold the formation for the screenshot
    m.score = { gold: 0, teal: 0 };
    m.timeLeft = 120;
  } else if (shot === 'play') {
    m.phase = 'play';
    m.score = { gold: 1, teal: 0 };
    m.timeLeft = 72;
    m.shotPower = 0.85;
    // Charged shot screaming toward the teal goal.
    game.ball.x = 880;
    game.ball.y = 380;
    game.ball.vx = 780;
    game.ball.vy = -60;
    game.ball.rise = 0.85;
    game.ball.trail = [
      { x: 700, y: 400 }, { x: 740, y: 396 }, { x: 780, y: 392 },
      { x: 820, y: 388 }, { x: 860, y: 384 },
    ];
    const fw = game.gold.find((p) => p.role === 'FW');
    fw.x = 820; fw.y = 400; fw.facingX = 1; fw.facingY = -0.2;
    game.controlled = fw;
    game.carrier = null;
    const gk = game.teal.find((p) => p.role === 'GK');
    gk.x = 150; gk.y = 380;
    const df = game.teal.find((p) => p.role === 'DF');
    df.x = 980; df.y = 320;
    const mf = game.gold.find((p) => p.role === 'MF');
    mf.x = 700; mf.y = 520;
  } else if (shot === 'goal') {
    m.phase = 'goal';
    m.goalTimer = 99; // hold the celebration
    m.score = { gold: 2, teal: 1 };
    m.lastScorer = 'gold';
    m.timeLeft = 48;
    game.excitement = 1;
    game.ball.x = 1160;
    game.ball.y = 408;
    spawnConfetti(PITCH.right, 408, 180);
    spawnConfetti(640, 300, 60);
  } else if (shot === 'end') {
    m.phase = 'fulltime';
    m.score = { gold: 3, teal: 2 };
    m.winner = 'gold';
    m.timeLeft = 0;
  }
}

// ---------- update ----------
function update(dt) {
  const m = game.match;
  game.time += dt;
  game.excitement = Math.max(0.15, game.excitement - dt * 0.25);
  game.shake = Math.max(0, game.shake - dt * 30);
  updateConfetti(dt);

  // Global keys.
  if (input.mutePressed) sound.toggleMute();
  if (input.difficultyPressed && m.phase === 'menu') {
    m.difficulty = input.difficultyPressed;
    sound.click();
  }
  if (input.restartPressed && (m.phase === 'play' || m.phase === 'fulltime' || m.phase === 'paused' || m.phase === 'goal')) {
    beginMatch();
    return;
  }

  if (m.phase === 'menu') {
    if (input.enterPressed) {
      beginMatch();
      return;
    }
    if (input.mouseClicked) {
      // Difficulty buttons.
      const bw = 240, bh = 74, gap = 26;
      const total = 3 * bw + 2 * gap;
      let x = (VIEW_W - total) / 2;
      const ids = ['rookie', 'pro', 'legend'];
      for (let i = 0; i < 3; i++) {
        if (input.mouseX >= x && input.mouseX <= x + bw && input.mouseY >= 330 && input.mouseY <= 330 + bh) {
          m.difficulty = ids[i];
          sound.click();
        }
        x += bw + gap;
      }
      // Start button.
      if (input.mouseX >= 490 && input.mouseX <= 790 && input.mouseY >= 452 && input.mouseY <= 514) {
        beginMatch();
        return;
      }
    }
    return;
  }

  if (m.phase === 'paused') {
    if (input.pausePressed || input.enterPressed) m.phase = m.prevPhase;
    return;
  }

  if (m.phase === 'kickoff') {
    m.kickoffTimer -= dt;
    if (m.kickoffTimer <= 0) {
      m.phase = 'play';
      sound.whistle(1);
    }
    return;
  }

  if (m.phase === 'goal') {
    m.goalTimer -= dt;
    if (m.goalTimer <= 0) {
      resetPositions(m.lastScorer);
      startKickoff(m);
    }
    return;
  }

  if (m.phase === 'fulltime') {
    if (input.enterPressed || input.mouseClicked) beginMatch();
    return;
  }

  // --- play ---
  if (input.pausePressed) {
    m.prevPhase = 'play';
    m.phase = 'paused';
    return;
  }
  if (tickMatchClock(m, dt)) {
    sound.fullTime();
    game.excitement = 0.6;
    return;
  }

  updateControlledPlayer(dt);
  updateTealAI(dt);
  updateGoldSupportAI(dt);

  // Ball physics when nobody carries it.
  if (!game.carrier) {
    const result = stepBall(game.ball, dt, PITCH);
    if (result.goal) {
      onGoal(result.goal);
      return;
    }
    findCarrier();
  } else {
    // A carrier may be tackled by the nearest opponent.
    const opponents = game.carrier.team === 'gold' ? game.teal : game.gold;
    const presser = pickPresser(opponents.filter((q) => q.role !== 'GK'), game.ball.x, game.ball.y);
    if (presser) tryTackle(presser, dt);
  }
}

// ---------- render ----------
function render() {
  const m = game.match;
  ctx.save();
  if (game.shake > 0) {
    ctx.translate((rng.next() - 0.5) * game.shake, (rng.next() - 0.5) * game.shake);
  }
  drawPitch(ctx, game.crowd, game.excitement, game.time);
  // Players sorted by y so nearer players draw over farther ones. The ball
  // is always drawn last so it reads at speed and is never hidden under a
  // player while being dribbled.
  const all = [...game.gold, ...game.teal].sort((a, b) => a.y - b.y);
  for (const p of all) {
    const team = TEAM[p.team];
    drawPlayer(ctx, p, team.kit, team.trim, p === game.controlled && m.phase === 'play', p === game.carrier);
  }
  drawBall(ctx, game.ball);
  drawConfetti();
  ctx.restore();

  drawScoreboard(ctx, m);
  if (m.phase === 'menu') drawMenu(ctx, m, game.time);
  else if (m.phase === 'kickoff') drawKickoffFlash(ctx, 'KICK OFF!');
  else if (m.phase === 'goal') drawGoalBanner(ctx, m);
  else if (m.phase === 'fulltime') drawFullTime(ctx, m);
  else if (m.phase === 'paused') drawPaused(ctx);
  else drawHintBar(ctx);
}

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  // Staged scenes freeze their timers so screenshots are reproducible.
  if (!shotParam) update(dt);
  else {
    game.time += dt;
    updateConfetti(dt);
    if (shotParam === 'play') {
      // Let the staged shot fly for a beat, then hold it near the goal.
      stepBall(game.ball, dt, PITCH);
    }
  }
  render();
  endFrameInput(input);
  requestAnimationFrame(frame);
}

if (shotParam) {
  applyShotScene(shotParam);
  // Freeze the goal celebration's confetti clock for the screenshot.
  if (shotParam === 'goal') game.match.goalTimer = 99;
} else {
  resetPositions('teal');
}
requestAnimationFrame(frame);

// Test / automation hooks (read-only state for the playtest script).
window.__sunrise = {
  game,
  beginMatch,
  get phase() {
    return game.match.phase;
  },
  get score() {
    return { ...game.match.score };
  },
  get timeLeft() {
    return game.match.timeLeft;
  },
};
