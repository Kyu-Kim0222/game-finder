// 구슬 추첨 물리 (FR-16, ADR-0008). 순수 계산만 한다 — 그리기는 컴포넌트에서.
// 모든 브라우저에서 같은 결과가 나오도록 덧셈·곱셈·나눗셈·제곱근만 쓴다 (삼각함수, Math.random 금지).

export type Peg = { x: number; y: number; r: number };
export type Wall = { x1: number; y1: number; x2: number; y2: number };
export type Course = { width: number; height: number; finishY: number; pegs: Peg[]; walls: Wall[] };
export type Ball = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  /** 결승선을 지난 스텝 번호, 아직이면 null */
  finishedAt: number | null;
  /** 거의 멈춰 있던 스텝 수 (끼임 방지용) */
  still: number;
};
export type World = { course: Course; balls: Ball[]; step: number; rng: () => number };

export const DT = 1 / 120;
export const BALL_R = 15;
const GRAVITY = 900;
const RESTITUTION = 0.45;
const FRICTION = 0.995;
const MAX_SPEED = 1100;
/** 끝까지 못 가도 이 스텝에서 멈춘다 (약 90초) */
export const MAX_STEPS = 120 * 90;

/** 시드 난수 (mulberry32). 같은 시드면 어느 브라우저에서나 같은 수열 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 코스: 시작 → 핀 밭 → 지그재그 경사로 → 무작위 핀 밭 → 깔때기 → 결승선 */
export function buildCourse(seed: number): Course {
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const W = 480;
  const pegs: Peg[] = [];
  const walls: Wall[] = [];
  let y = 0;

  // 양옆 벽
  const H = 2700;
  walls.push({ x1: 0, y1: -400, x2: 0, y2: H }, { x1: W, y1: -400, x2: W, y2: H });

  // 1) 핀 밭 (엇갈린 줄)
  y = 260;
  for (let row = 0; row < 11; row++) {
    const offset = row % 2 === 0 ? 40 : 72;
    for (let x = offset; x < W - 40; x += 64) pegs.push({ x, y, r: 6 });
    y += 54;
  }

  // 2) 지그재그 경사로 (끝에 떨어질 틈)
  y += 60;
  for (let i = 0; i < 4; i++) {
    const drop = 70 + Math.floor(rng() * 40);
    if (i % 2 === 0) walls.push({ x1: 0, y1: y, x2: W - 92, y2: y + drop });
    else walls.push({ x1: W, y1: y, x2: 92, y2: y + drop });
    y += drop + 120;
  }

  // 3) 무작위 핀 밭 (서로 충분히 떨어지게)
  const start = y + 20;
  const end = start + 520;
  const random: Peg[] = [];
  let tries = 0;
  while (random.length < 34 && tries < 2000) {
    tries++;
    const p = { x: 44 + rng() * (W - 88), y: start + rng() * (end - start), r: 7 };
    const ok = random.every((q) => {
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      return dx * dx + dy * dy > 62 * 62;
    });
    if (ok) random.push(p);
  }
  pegs.push(...random);
  y = end + 80;

  // 4) 깔때기
  const gap = 84;
  walls.push({ x1: 0, y1: y, x2: W / 2 - gap / 2, y2: y + 170 });
  walls.push({ x1: W, y1: y, x2: W / 2 + gap / 2, y2: y + 170 });
  y += 170;

  return { width: W, height: H, finishY: y + 60, pegs, walls };
}

/** 구슬을 시작 영역에 배치. 순서·간격은 시드로 섞는다 */
export function createWorld(ballCount: number, seed: number): World {
  const course = buildCourse(seed);
  const rng = mulberry32(seed);
  const perRow = 6;
  const slots = Array.from({ length: ballCount }, (_, i) => i);
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  const balls: Ball[] = slots.map((slot) => {
    const row = Math.floor(slot / perRow);
    const col = slot % perRow;
    return {
      x: 50 + col * 76 + (rng() - 0.5) * 14,
      y: 60 - row * 40 + (rng() - 0.5) * 10,
      vx: (rng() - 0.5) * 60,
      vy: 0,
      r: BALL_R,
      finishedAt: null,
      still: 0,
    };
  });
  return { course, balls, step: 0, rng };
}

/** 원과 점(가장 가까운 점) 충돌 처리. 겹쳤으면 밀어내고 튕긴다 */
function collidePoint(b: Ball, px: number, py: number, minDist: number) {
  const dx = b.x - px;
  const dy = b.y - py;
  const d2 = dx * dx + dy * dy;
  if (d2 >= minDist * minDist || d2 === 0) return;
  const d = Math.sqrt(d2);
  const nx = dx / d;
  const ny = dy / d;
  b.x = px + nx * minDist;
  b.y = py + ny * minDist;
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) {
    b.vx -= (1 + RESTITUTION) * vn * nx;
    b.vy -= (1 + RESTITUTION) * vn * ny;
    b.vx *= FRICTION;
    b.vy *= FRICTION;
  }
}

function collideWall(b: Ball, w: Wall) {
  const ex = w.x2 - w.x1;
  const ey = w.y2 - w.y1;
  const len2 = ex * ex + ey * ey;
  let t = ((b.x - w.x1) * ex + (b.y - w.y1) * ey) / len2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  collidePoint(b, w.x1 + ex * t, w.y1 + ey * t, b.r);
}

function collideBalls(a: Ball, b: Ball) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const min = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= min * min || d2 === 0) return;
  const d = Math.sqrt(d2);
  const nx = dx / d;
  const ny = dy / d;
  const push = (min - d) / 2;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel < 0) {
    const j = ((1 + RESTITUTION) * rel) / 2;
    a.vx += j * nx;
    a.vy += j * ny;
    b.vx -= j * nx;
    b.vy -= j * ny;
  }
}

/** 한 스텝 진행 */
export function stepWorld(w: World) {
  w.step++;
  const active = w.balls.filter((b) => b.finishedAt === null);
  for (const b of active) {
    b.vy += GRAVITY * DT;
    const sp2 = b.vx * b.vx + b.vy * b.vy;
    if (sp2 > MAX_SPEED * MAX_SPEED) {
      const k = MAX_SPEED / Math.sqrt(sp2);
      b.vx *= k;
      b.vy *= k;
    }
    b.x += b.vx * DT;
    b.y += b.vy * DT;
  }
  for (let i = 0; i < active.length; i++) for (let j = i + 1; j < active.length; j++) collideBalls(active[i], active[j]);
  for (const b of active) {
    for (const p of w.course.pegs) collidePoint(b, p.x, p.y, b.r + p.r);
    for (const wall of w.course.walls) collideWall(b, wall);
    // 끼임 방지: 오래 거의 멈춰 있으면 시드 난수로 살짝 민다 (모든 브라우저에서 같다)
    if (b.vx * b.vx + b.vy * b.vy < 25) {
      b.still++;
      if (b.still > 90) {
        b.vx += (w.rng() - 0.5) * 240;
        b.vy -= 120;
        b.still = 0;
      }
    } else b.still = 0;
    if (b.y - b.r > w.course.finishY) b.finishedAt = w.step;
  }
}

export const isDone = (w: World) => w.step >= MAX_STEPS || w.balls.every((b) => b.finishedAt !== null);

/** 순위: 먼저 도착한 순, 못 도착했으면 더 아래 있는 순. 값은 구슬 번호 */
export function ranking(w: World): number[] {
  return w.balls
    .map((b, i) => ({ i, at: b.finishedAt ?? Number.POSITIVE_INFINITY, y: b.y }))
    .sort((a, b) => a.at - b.at || b.y - a.y || a.i - b.i)
    .map((x) => x.i);
}

/** 끝까지 계산해서 순위를 돌려준다 (테스트·결과 확인용) */
export function simulate(ballCount: number, seed: number): { order: number[]; steps: number } {
  const w = createWorld(ballCount, seed);
  // 1등만 정해지면 충분하지만, 순위 표시를 위해 모두 도착(또는 시간 끝)까지
  while (!isDone(w)) stepWorld(w);
  return { order: ranking(w), steps: w.step };
}
