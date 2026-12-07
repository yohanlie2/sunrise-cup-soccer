// Match state machine: menu / kickoff / play / goal / fulltime, clock, score.
// Pure logic — the renderer in ui.js draws whatever phase this reports.

export const MATCH_SECONDS = 120;

export function createMatchState(difficulty = 'pro') {
  return {
    difficulty, // 'rookie' | 'pro' | 'legend'
    phase: 'menu', // menu | kickoff | play | goal | paused | fulltime
    prevPhase: 'play',
    timeLeft: MATCH_SECONDS,
    durationSec: MATCH_SECONDS,
    score: { gold: 0, teal: 0 },
    goalTimer: 0,
    kickoffTimer: 0,
    lastScorer: null,
    winner: null,
    shotPower: 0, // live charge while Space is held
  };
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

// Advance the clock. Returns true the moment the match ends.
export function tickMatchClock(state, dt) {
  if (state.phase !== 'play') return false;
  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.phase = 'fulltime';
    state.winner =
      state.score.gold > state.score.teal
        ? 'gold'
        : state.score.teal > state.score.gold
          ? 'teal'
          : 'draw';
    return true;
  }
  return false;
}

export function recordGoal(state, team) {
  state.score[team] += 1;
  state.lastScorer = team;
  state.phase = 'goal';
  state.goalTimer = 2.6; // seconds of celebration before kickoff
}

export function startKickoff(state) {
  state.phase = 'kickoff';
  state.kickoffTimer = 1.1;
}

export function startMatch(state) {
  state.score = { gold: 0, teal: 0 };
  state.timeLeft = MATCH_SECONDS;
  state.lastScorer = null;
  state.winner = null;
  startKickoff(state);
}
