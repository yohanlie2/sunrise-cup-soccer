// Pitch rendering: dawn sky, stands + crowd, sponsor boards, marked pitch,
// goals with nets. Canvas 2D, no assets — every pixel is drawn here.

export const VIEW_W = 1280;
export const VIEW_H = 800;

export const PITCH = { left: 96, right: 1184, top: 128, bottom: 688, goalHalf: 85 };
export const GOAL_DEPTH = 26;

export const TEAM = {
  gold: { name: 'SURYA GOLD', short: 'SUR', kit: '#F5B81E', trim: '#1B2340', skin: '#8D5524' },
  teal: { name: 'SAMUDRA TEAL', short: 'SAM', kit: '#12A5A0', trim: '#FFFFFF', skin: '#C68642' },
};

export const CROWD_COLORS = [
  '#FF6B6B', '#FFD93D', '#6BCB77', '#4D96FF', '#FF9F45', '#B983FF',
  '#F9F871', '#FF5D8F', '#E8E8E8', '#FF8A3D', '#3EDBF0', '#FFB6B9',
];

export function makeCrowd(rng, count = 640) {
  const crowd = [];
  const bands = [
    { x0: 30, x1: 1250, y0: 66, y1: 116 }, // top stand
    { x0: 30, x1: 1250, y0: 700, y1: 748 }, // bottom stand
    { x0: 26, x1: 78, y0: 120, y1: 696 }, // left stand
    { x0: 1202, x1: 1254, y0: 120, y1: 696 }, // right stand
  ];
  for (let i = 0; i < count; i++) {
    const b = bands[i % bands.length];
    crowd.push({
      x: rng.range(b.x0, b.x1),
      y: rng.range(b.y0, b.y1),
      r: rng.range(2.2, 4.2),
      color: rng.pick(CROWD_COLORS),
      phase: rng.range(0, Math.PI * 2),
      speed: rng.range(1.5, 3.5),
    });
  }
  return crowd;
}

function drawDawnSky(ctx) {
  // Dark base first: the sky gradient only covers the top band, so the
  // margins around the stands stay deep navy instead of leaking gold.
  ctx.fillStyle = '#10142A';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const g = ctx.createLinearGradient(0, 0, 0, 130);
  g.addColorStop(0, '#1B2340');
  g.addColorStop(0.55, '#5A3A6E');
  g.addColorStop(0.85, '#E86A33');
  g.addColorStop(1, '#FFC53D');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, 130);
  // Sun rising over the far stand, clear of the scoreboard pill.
  const sun = ctx.createRadialGradient(1000, 34, 4, 1000, 34, 70);
  sun.addColorStop(0, 'rgba(255, 236, 160, 0.95)');
  sun.addColorStop(0.4, 'rgba(255, 190, 80, 0.55)');
  sun.addColorStop(1, 'rgba(255, 190, 80, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(930, 0, 140, 104);
  ctx.fillStyle = '#FFF3C4';
  ctx.beginPath();
  ctx.arc(1000, 34, 20, 0, Math.PI * 2);
  ctx.fill();
  // Floodlight glow in the corners.
  for (const [x, y] of [[40, 30], [1240, 30]]) {
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 70);
    glow.addColorStop(0, 'rgba(255, 255, 220, 0.35)');
    glow.addColorStop(1, 'rgba(255, 255, 220, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 70, y - 70, 140, 140);
  }
}

function drawStands(ctx) {
  ctx.fillStyle = '#232B45';
  ctx.fillRect(16, 58, 1248, 66);
  ctx.fillRect(16, 694, 1248, 62);
  ctx.fillRect(16, 124, 68, 570);
  ctx.fillRect(1196, 124, 68, 570);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let y = 66; y < 124; y += 12) ctx.fillRect(16, y, 1248, 2);
  for (let y = 702; y < 756; y += 12) ctx.fillRect(16, y, 1248, 2);
}

export function drawCrowd(ctx, crowd, excitement, time) {
  for (const fan of crowd) {
    const wave = Math.sin(time * fan.speed + fan.phase) * excitement * 6;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - Math.max(0, wave), fan.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSponsorBoards(ctx) {
  const boards = [
    { text: 'SUNRISE CUP', bg: '#F5B81E', fg: '#1B2340' },
    { text: 'SURYA ENERGY', bg: '#141B2E', fg: '#FFD93D' },
    { text: 'SAMUDRA AIR', bg: '#0E7C7B', fg: '#FFFFFF' },
    { text: 'DAWN SPORTS', bg: '#E86A33', fg: '#FFFFFF' },
    { text: 'MAKE.FUN', bg: '#FFFFFF', fg: '#141B2E' },
  ];
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = 200;
  const gap = 14;
  const total = boards.length * w + (boards.length - 1) * gap;
  let x = (VIEW_W - total) / 2;
  for (const b of boards) {
    ctx.fillStyle = b.bg;
    ctx.fillRect(x, 700, w, 22);
    ctx.fillStyle = b.fg;
    ctx.fillText(b.text, x + w / 2, 711);
    x += w + gap;
  }
}

function drawPitchGrass(ctx) {
  // Mow stripes.
  const stripes = 10;
  const sw = (PITCH.right - PITCH.left) / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2E9E4F' : '#279146';
    ctx.fillRect(PITCH.left + i * sw, PITCH.top, sw + 1, PITCH.bottom - PITCH.top);
  }
  // Subtle vignette so the ball and kits pop.
  const v = ctx.createRadialGradient(640, 408, 200, 640, 408, 750);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = v;
  ctx.fillRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
}

function drawPitchLines(ctx) {
  const { left, right, top, bottom, goalHalf } = PITCH;
  const cy = (top + bottom) / 2;
  const cx = (left + right) / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  // Boundary.
  ctx.strokeRect(left, top, right - left, bottom - top);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(cx, bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes.
  for (const side of [1, -1]) {
    const x0 = side === 1 ? left : right;
    const dir = side === 1 ? 1 : -1;
    ctx.strokeRect(x0, cy - 130, dir * 150, 260);
    ctx.strokeRect(x0, cy - goalHalf, dir * 62, goalHalf * 2);
    // Penalty spot + arc.
    const px = x0 + dir * 108;
    ctx.beginPath();
    ctx.arc(px, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, cy, 62, side === 1 ? -0.9 : Math.PI - 0.9, side === 1 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [x, y, a0, a1] of [
    [left, top, 0, Math.PI / 2],
    [right, top, Math.PI / 2, Math.PI],
    [right, bottom, Math.PI, Math.PI * 1.5],
    [left, bottom, Math.PI * 1.5, Math.PI * 2],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, 16, a0, a1);
    ctx.stroke();
  }
}

function drawGoal(ctx, side) {
  const { left, right, top, bottom, goalHalf } = PITCH;
  const cy = (top + bottom) / 2;
  const x0 = side === 'left' ? left : right;
  const dir = side === 'left' ? -1 : 1;
  // Net box behind the line.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(
    Math.min(x0, x0 + dir * GOAL_DEPTH),
    cy - goalHalf,
    GOAL_DEPTH,
    goalHalf * 2,
  );
  // Net mesh.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const gx = x0 + (dir * GOAL_DEPTH * i) / 4;
    ctx.beginPath();
    ctx.moveTo(gx, cy - goalHalf);
    ctx.lineTo(gx, cy + goalHalf);
    ctx.stroke();
  }
  for (let i = 0; i <= 6; i++) {
    const gy = cy - goalHalf + (goalHalf * 2 * i) / 6;
    ctx.beginPath();
    ctx.moveTo(x0, gy);
    ctx.lineTo(x0 + dir * GOAL_DEPTH, gy);
    ctx.stroke();
  }
  // Posts + crossbar.
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, cy - goalHalf);
  ctx.lineTo(x0 + dir * GOAL_DEPTH, cy - goalHalf);
  ctx.moveTo(x0, cy + goalHalf);
  ctx.lineTo(x0 + dir * GOAL_DEPTH, cy + goalHalf);
  ctx.moveTo(x0, cy - goalHalf);
  ctx.lineTo(x0, cy + goalHalf);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

export function drawPitch(ctx, crowd, excitement, time) {
  drawDawnSky(ctx);
  drawStands(ctx);
  drawCrowd(ctx, crowd, excitement, time);
  drawPitchGrass(ctx);
  drawPitchLines(ctx);
  drawGoal(ctx, 'left');
  drawGoal(ctx, 'right');
  drawSponsorBoards(ctx);
}
