// Sunrise Cup — unit tests (TDD). Run: node --test tests/soccer.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { mulberry32 } from '../game/js/rng.js';
import { createBall, stepBall, kickBall, ballSpeed } from '../game/js/ball.js';
import { createMatchState, tickMatchClock, recordGoal, formatClock } from '../game/js/match.js';
import { choosePassTarget, shouldShoot, goalkeeperHomeY } from '../game/js/ai.js';
import { drainStamina, nearestToBall } from '../game/js/players.js';

// --- rng: seeded, deterministic ---
test('mulberry32: same seed gives same sequence', () => {
  const a = mulberry32(42);
  const b = mulberry32(42);
  assert.equal(a(), b());
  assert.equal(a(), b());
  assert.equal(a(), b());
});

test('mulberry32: different seeds diverge', () => {
  const a = mulberry32(1);
  const b = mulberry32(2);
  assert.notEqual(a(), b());
});

// --- ball physics ---
const PITCH = { left: 90, right: 1190, top: 110, bottom: 690, goalHalf: 90 };

test('ball rolls and friction slows it', () => {
  const ball = createBall(640, 400);
  kickBall(ball, 1, 0, 300);
  const s0 = ballSpeed(ball);
  stepBall(ball, 0.5, PITCH);
  assert.ok(ball.x > 640, 'ball moved right');
  assert.ok(ballSpeed(ball) < s0, 'friction slowed the ball');
  assert.ok(ballSpeed(ball) > 0, 'ball still rolling');
});

test('ball bounces off the top wall', () => {
  const ball = createBall(640, 120);
  kickBall(ball, 0, -1, 200);
  stepBall(ball, 0.2, PITCH);
  assert.ok(ball.vy > 0, 'vertical velocity reversed after bounce');
  assert.ok(ball.y >= PITCH.top, 'ball stays inside pitch');
});

test('ball crossing the goal line inside the mouth scores', () => {
  const ball = createBall(95, 400);
  kickBall(ball, -1, 0, 400);
  const result = stepBall(ball, 0.5, PITCH);
  assert.equal(result.goal, 'teal', 'teal scores attacking the left goal');
});

test('ball hitting the goal line outside the mouth bounces back', () => {
  const ball = createBall(95, 200);
  kickBall(ball, -1, 0, 400);
  const result = stepBall(ball, 0.5, PITCH);
  assert.equal(result.goal, null, 'no goal outside the mouth');
  assert.ok(ball.vx > 0, 'ball bounced back into play');
});

test('hard shot raises the ball (rise factor)', () => {
  const ball = createBall(640, 400);
  kickBall(ball, 1, 0, 900);
  assert.ok(ball.rise > 0.5, 'hard shot lifts the ball');
  const soft = createBall(640, 400);
  kickBall(soft, 1, 0, 150);
  assert.ok(soft.rise < ball.rise, 'softer kick rises less');
});

// --- match clock and score ---
test('match clock counts down and ends at zero', () => {
  const m = createMatchState('pro');
  m.phase = 'play'; // clock only runs during play
  assert.equal(m.durationSec, 120);
  assert.equal(m.phase, 'play');
  tickMatchClock(m, 119.5);
  assert.equal(m.phase, 'play');
  assert.ok(Math.abs(m.timeLeft - 0.5) < 0.01);
  const ended = tickMatchClock(m, 1);
  assert.equal(ended, true);
  assert.equal(m.phase, 'fulltime');
});

test('formatClock renders mm:ss', () => {
  assert.equal(formatClock(120), '2:00');
  assert.equal(formatClock(65), '1:05');
  assert.equal(formatClock(9.4), '0:10'); // ceil: shows 0:10 until the last second
});

test('recordGoal increments the right score and sets goal phase', () => {
  const m = createMatchState('rookie');
  recordGoal(m, 'gold');
  assert.equal(m.score.gold, 1);
  assert.equal(m.score.teal, 0);
  assert.equal(m.phase, 'goal');
  recordGoal(m, 'teal');
  assert.equal(m.score.teal, 1);
});

// --- passing ---
const teammates = (x, y) => [
  { id: 1, x: x + 100, y, team: 'gold' },
  { id: 2, x: x + 60, y: y + 120, team: 'gold' },
  { id: 3, x: x - 150, y, team: 'gold' },
  { id: 4, x: x + 400, y, team: 'gold' },
];

test('pass targets the nearest teammate in the facing direction', () => {
  const passer = { id: 0, x: 500, y: 400, team: 'gold' };
  const target = choosePassTarget(teammates(500, 400), passer, 1, 0);
  assert.equal(target.id, 1, 'straight-ahead teammate picked');
});

test('pass ignores teammates behind the passer', () => {
  const passer = { id: 0, x: 500, y: 400, team: 'gold' };
  const target = choosePassTarget(
    [{ id: 3, x: 350, y: 400, team: 'gold' }],
    passer, 1, 0,
  );
  assert.equal(target, null, 'no teammate ahead means no pass');
});

// --- shooting AI ---
test('AI shoots when close to the opponent goal', () => {
  const player = { x: 1050, y: 400, team: 'gold' };
  assert.equal(shouldShoot(player, 1050, 400, 1190, 400), true);
});

test('AI does not shoot from its own half', () => {
  const player = { x: 300, y: 400, team: 'gold' };
  assert.equal(shouldShoot(player, 300, 400, 1190, 400), false);
});

// --- goalkeeper ---
test('goalkeeper tracks the ball along the goal line', () => {
  const y = goalkeeperHomeY(400, 500, 110, 690);
  assert.ok(y > 400 && y <= 500, 'keeper shifts toward the ball');
  const y2 = goalkeeperHomeY(400, 200, 110, 690);
  assert.ok(y2 < 400 && y2 >= 200, 'keeper shifts the other way');
});

// --- stamina ---
test('sprinting drains stamina and resting regenerates it', () => {
  const p = { stamina: 100 };
  drainStamina(p, true, 1);
  assert.ok(p.stamina < 100, 'sprint drains stamina');
  drainStamina(p, false, 2);
  assert.ok(p.stamina > 50, 'rest regenerates stamina');
  drainStamina(p, true, 20);
  assert.ok(p.stamina >= 0, 'stamina never goes negative');
});

// --- auto-switch ---
test('control switches to the teammate nearest the ball', () => {
  const players = [
    { id: 1, x: 100, y: 100, team: 'gold' },
    { id: 2, x: 600, y: 400, team: 'gold' },
    { id: 3, x: 900, y: 700, team: 'gold' },
  ];
  const ball = { x: 620, y: 410 };
  assert.equal(nearestToBall(players, ball).id, 2);
});
