// 🎡 룰렛 (FR-17, ADR-0010). 당첨 칸은 시드 난수로만 정한다 → 모든 브라우저가 같은 결과.
// 화면의 회전 각도는 당첨 칸에서 거꾸로 계산하므로, 그리기에 쓰는 삼각함수가 결과를 바꾸지 않는다.
import { mulberry32 } from "@/lib/roulette/sim";

export const WHEEL_SECONDS = 6;

export type WheelPlan = {
  /** 당첨 칸 번호 (구슬 번호와 같다) */
  winner: number;
  /** 멈출 때 바늘(위쪽)이 가리키는 위치: 칸 시작에서 칸 너비의 몇 % 지점인지 (0.15~0.85) */
  offset: number;
  /** 다 돌기 전 추가로 도는 바퀴 수 */
  turns: number;
};

export function planWheel(count: number, seed: number): WheelPlan {
  const rng = mulberry32(seed ^ 0x51ed270b);
  const winner = Math.floor(rng() * count);
  return { winner, offset: 0.15 + rng() * 0.7, turns: 5 + Math.floor(rng() * 3) };
}

/** 최종 회전량(바퀴 단위). 칸 i는 [i/n, (i+1)/n) 바퀴 구간, 바늘은 0 위치 */
export function finalRotation(count: number, plan: WheelPlan): number {
  const at = (plan.winner + plan.offset) / count;
  return plan.turns + (1 - at);
}

/** 시간 t(0~1)에 따른 회전량: 빠르게 시작해 천천히 멈춘다 */
export function easeOut(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return 1 - (1 - x) * (1 - x) * (1 - x) * (1 - x);
}

/** 회전량 r(바퀴)일 때 바늘이 가리키는 칸 */
export function segmentAt(count: number, rotation: number): number {
  const frac = (((1 - (rotation % 1)) % 1) + 1) % 1;
  return Math.min(count - 1, Math.floor(frac * count));
}
