// 구슬 추첨 물리 (FR-16, ADR-0008, ADR-0014). 순수 계산만 한다 — 그리기는 컴포넌트에서.
// 모든 브라우저에서 같은 결과가 나오도록 덧셈·곱셈·나눗셈·제곱근만 쓴다 (삼각함수, Math.random 금지).
// 회전 막대도 삼각함수 없이, 미리 정한 작은 회전(유리수 cos/sin)을 매 스텝 곱해서 돌린다.

export type Peg = { x: number; y: number; r: number; /** 범퍼: 닿으면 세게 튕겨 낸다 */ bumper?: boolean };
export type Wall = { x1: number; y1: number; x2: number; y2: number };
/** 가운데를 축으로 도는 막대. (ax, ay)는 막대 방향 단위 벡터 */
export type Rotor = { cx: number; cy: number; half: number; ax: number; ay: number; cos: number; sin: number };
export type Section = { name: string; y: number };
export type Course = {
  width: number;
  height: number;
  finishY: number;
  pegs: Peg[];
  walls: Wall[];
  rotors: Rotor[];
  /** 구간 이름과 시작 높이 (화면 표시용) */
  sections: Section[];
};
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
export const BALL_R = 13;
export const ROTOR_THICK = 5;
const GRAVITY = 900;
const RESTITUTION = 0.5;
const BUMPER_KICK = 520;
const FRICTION = 0.996;
const MAX_SPEED = 1000;
/** 끝까지 못 가도 이 스텝에서 멈춘다 (약 100초) */
export const MAX_STEPS = 120 * 100;
export const COURSE_W = 480;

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

/** 한 스텝에 도는 각을 유리수로: n이 클수록 느리다. dir=-1이면 반대로 */
function spin(n: number, dir: 1 | -1) {
  const d = n * n + 1;
  return { cos: (n * n - 1) / d, sin: (dir * 2 * n) / d };
}

function rotor(cx: number, cy: number, half: number, n: number, dir: 1 | -1, start: "h" | "v" | "d" = "h"): Rotor {
  const s = spin(n, dir);
  const [ax, ay] = start === "h" ? [1, 0] : start === "v" ? [0, 1] : [Math.SQRT1_2, Math.SQRT1_2];
  return { cx, cy, half, ax, ay, ...s };
}

const dist2 = (a: Peg, b: Peg) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);

type Builder = { pegs: Peg[]; walls: Wall[]; rotors: Rotor[]; rng: () => number };
const W = COURSE_W;

// ── 구간들: 각자 시작 높이 y를 받아 끝 높이를 돌려준다 ──

/** 엇갈린 핀 밭 */
function pegField(b: Builder, y: number, rows: number): number {
  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 0 ? 36 : 68;
    for (let x = offset; x < W - 30; x += 64) b.pegs.push({ x, y, r: 5 });
    y += 50;
  }
  return y + 30;
}

/** 회전 막대 줄: 막대들이 서로 반대로 돈다 */
function windmills(b: Builder, y: number): number {
  const count = b.rng() < 0.5 ? 2 : 3;
  const gap = W / count;
  for (let i = 0; i < count; i++) {
    const half = gap / 2 - 22;
    b.rotors.push(rotor(gap * i + gap / 2, y + 70, half, 34 + Math.floor(b.rng() * 20), i % 2 === 0 ? 1 : -1, i % 2 === 0 ? "h" : "v"));
  }
  // 막대 사이 작은 핀으로 그냥 빠지는 길을 줄인다
  for (let i = 1; i < count; i++) b.pegs.push({ x: gap * i, y: y + 70, r: 6 });
  return y + 180;
}

/** 지그재그 경사로 (끝에 떨어질 틈) */
function zigzag(b: Builder, y: number): number {
  for (let i = 0; i < 4; i++) {
    const drop = 60 + Math.floor(b.rng() * 40);
    if (i % 2 === 0) b.walls.push({ x1: 0, y1: y, x2: W - 84, y2: y + drop });
    else b.walls.push({ x1: W, y1: y, x2: 84, y2: y + drop });
    y += drop + 105;
  }
  return y;
}

/** 범퍼 밭: 큰 범퍼가 구슬을 세게 튕겨 낸다 */
function bumpers(b: Builder, y: number): number {
  const start = y + 30;
  const placed: Peg[] = [];
  let tries = 0;
  while (placed.length < 7 && tries < 800) {
    tries++;
    const p = { x: 70 + b.rng() * (W - 140), y: start + b.rng() * 360, r: 20, bumper: true };
    if (placed.every((q) => dist2(q, p) > 105 * 105)) placed.push(p);
  }
  b.pegs.push(...placed);
  return start + 420;
}

/** 깔때기 + 가운데 도는 문: 문이 열린 쪽으로만 빠져나간다 */
function gate(b: Builder, y: number): number {
  const gap = 150;
  b.walls.push({ x1: 0, y1: y, x2: W / 2 - gap / 2, y2: y + 150 });
  b.walls.push({ x1: W, y1: y, x2: W / 2 + gap / 2, y2: y + 150 });
  b.rotors.push(rotor(W / 2, y + 160, 62, 28 + Math.floor(b.rng() * 10), b.rng() < 0.5 ? 1 : -1, "d"));
  return y + 260;
}

/** 무작위 핀 숲 */
function randomPegs(b: Builder, y: number): number {
  const start = y + 10;
  const end = start + 480;
  const placed: Peg[] = [];
  let tries = 0;
  while (placed.length < 32 && tries < 2000) {
    tries++;
    const p = { x: 36 + b.rng() * (W - 72), y: start + b.rng() * (end - start), r: 6 };
    if (placed.every((q) => dist2(q, p) > 60 * 60)) placed.push(p);
  }
  b.pegs.push(...placed);
  return end + 50;
}

/** 계단식 선반: 짧은 선반들이 좌우로 엇갈린다 */
function shelves(b: Builder, y: number): number {
  for (let i = 0; i < 6; i++) {
    const left = i % 2 === 0;
    const x = 40 + b.rng() * 120;
    if (left) b.walls.push({ x1: x, y1: y, x2: x + 150, y2: y + 26 });
    else b.walls.push({ x1: W - x, y1: y, x2: W - x - 150, y2: y + 26 });
    y += 85;
  }
  return y + 30;
}

const MIDDLE: { name: string; build: (b: Builder, y: number) => number }[] = [
  { name: "풍차", build: windmills },
  { name: "지그재그", build: zigzag },
  { name: "범퍼", build: bumpers },
  { name: "핀 숲", build: randomPegs },
  { name: "선반", build: shelves },
  { name: "풍차", build: windmills },
];

/** 코스: 핀 밭 → (구간 6개를 시드로 섞어서) → 회전문 → 결승선 */
export function buildCourse(seed: number): Course {
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const b: Builder = { pegs: [], walls: [], rotors: [], rng };
  const sections: Section[] = [];
  const order = MIDDLE.slice();
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  let y = 200;
  sections.push({ name: "출발", y: 0 });
  y = pegField(b, y, 6);
  for (const s of order) {
    sections.push({ name: s.name, y });
    y = s.build(b, y);
  }
  sections.push({ name: "회전문", y });
  y = gate(b, y);
  const finishY = y + 40;
  const height = finishY + 200;
  b.walls.push({ x1: 0, y1: -600, x2: 0, y2: height }, { x1: W, y1: -600, x2: W, y2: height });
  return { width: W, height, finishY, pegs: b.pegs, walls: b.walls, rotors: b.rotors, sections };
}

/** 구슬을 시작 영역에 배치. 순서·간격은 시드로 섞는다 */
export function createWorld(ballCount: number, seed: number): World {
  const course = buildCourse(seed);
  const rng = mulberry32(seed);
  const perRow = 7;
  const slots = Array.from({ length: ballCount }, (_, i) => i);
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  const balls: Ball[] = slots.map((slot) => {
    const row = Math.floor(slot / perRow);
    const col = slot % perRow;
    return {
      x: 46 + col * 65 + (rng() - 0.5) * 12,
      y: 90 - row * 36 + (rng() - 0.5) * 8,
      vx: (rng() - 0.5) * 60,
      vy: 0,
      r: BALL_R,
      finishedAt: null,
      still: 0,
    };
  });
  return { course, balls, step: 0, rng };
}

/** 원과 점(가장 가까운 점) 충돌. (svx, svy)는 그 점이 움직이는 속도 (회전 막대) */
function collidePoint(b: Ball, px: number, py: number, minDist: number, svx = 0, svy = 0, kick = 0): boolean {
  const dx = b.x - px;
  const dy = b.y - py;
  const d2 = dx * dx + dy * dy;
  if (d2 >= minDist * minDist || d2 === 0) return false;
  const d = Math.sqrt(d2);
  const nx = dx / d;
  const ny = dy / d;
  b.x = px + nx * minDist;
  b.y = py + ny * minDist;
  const rvx = b.vx - svx;
  const rvy = b.vy - svy;
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    let nvx = rvx - (1 + RESTITUTION) * vn * nx;
    let nvy = rvy - (1 + RESTITUTION) * vn * ny;
    if (kick > 0) {
      // 범퍼: 바깥으로 최소 kick 만큼 튕긴다
      const out = nvx * nx + nvy * ny;
      if (out < kick) {
        nvx += (kick - out) * nx;
        nvy += (kick - out) * ny;
      }
    }
    b.vx = nvx * FRICTION + svx;
    b.vy = nvy * FRICTION + svy;
  }
  return true;
}

function collideSegment(b: Ball, x1: number, y1: number, x2: number, y2: number, extra: number) {
  const ex = x2 - x1;
  const ey = y2 - y1;
  const len2 = ex * ex + ey * ey;
  let t = ((b.x - x1) * ex + (b.y - y1) * ey) / len2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  collidePoint(b, x1 + ex * t, y1 + ey * t, b.r + extra);
}

function collideRotor(b: Ball, r: Rotor) {
  const x1 = r.cx - r.ax * r.half;
  const y1 = r.cy - r.ay * r.half;
  const ex = r.ax * r.half * 2;
  const ey = r.ay * r.half * 2;
  let t = ((b.x - x1) * ex + (b.y - y1) * ey) / (ex * ex + ey * ey);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const px = x1 + ex * t;
  const py = y1 + ey * t;
  // 막대 위 점의 속도 = 각속도 × 반지름 (각속도 ≈ sin / DT)
  const w = r.sin / DT;
  collidePoint(b, px, py, b.r + ROTOR_THICK, -w * (py - r.cy), w * (px - r.cx));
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

/** 회전 막대를 한 스텝 돌린다 (길이가 변하지 않게 다시 맞춘다) */
function turn(r: Rotor) {
  const ax = r.ax * r.cos - r.ay * r.sin;
  const ay = r.ax * r.sin + r.ay * r.cos;
  const k = 1 / Math.sqrt(ax * ax + ay * ay);
  r.ax = ax * k;
  r.ay = ay * k;
}

/** 한 스텝 진행 */
export function stepWorld(w: World) {
  w.step++;
  for (const r of w.course.rotors) turn(r);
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
    for (const p of w.course.pegs) {
      if (p.y - b.y > 60 || b.y - p.y > 60) continue;
      collidePoint(b, p.x, p.y, b.r + p.r, 0, 0, p.bumper ? BUMPER_KICK : 0);
    }
    for (const r of w.course.rotors) {
      if (r.cy - b.y > r.half + 30 || b.y - r.cy > r.half + 30) continue;
      collideRotor(b, r);
    }
    for (const wall of w.course.walls) collideSegment(b, wall.x1, wall.y1, wall.x2, wall.y2, 0);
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
  while (!isDone(w)) stepWorld(w);
  return { order: ranking(w), steps: w.step };
}

/** 당첨 순서: "first"는 먼저 도착한 순, "last"는 늦게 도착한 순 (맨 앞이 당첨) */
export function winOrder(order: number[], rule: "first" | "last" = "first"): number[] {
  return rule === "last" ? order.slice().reverse() : order;
}

/** 당첨이 정해졌는지: "first"는 한 개가 도착하면, "last"는 한 개만 남으면 */
export function winnerDecided(w: World, rule: "first" | "last" = "first"): boolean {
  const arrived = w.balls.filter((b) => b.finishedAt !== null).length;
  return rule === "last" ? arrived >= w.balls.length - 1 : arrived >= 1;
}
