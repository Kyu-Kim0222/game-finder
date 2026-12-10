// ⚡ 반응속도 대결 (FR-17, ADR-0010). 순수 함수.
// 모두 빨간 화면을 보다가, 시드로 정한 시간 뒤 초록으로 바뀌면 누른다. 가장 빠른 사람이 이긴다.
// 반응 시간은 각자 브라우저에서 잰다(네트워크 지연과 상관없게). 초록 전에 누르면 부정 출발.
import { mulberry32 } from "@/lib/roulette/sim";

export const FALSE_START = -1;
/** 초록이 된 뒤 이 시간 안에 안 누르면 시간 초과 */
export const REACTION_TIMEOUT_MS = 5000;
export const TIMEOUT = REACTION_TIMEOUT_MS;

export type Reaction = {
  players: { id: string; name: string }[];
  /** 참가자 ID → 반응 시간(ms). 부정 출발은 -1, 시간 초과는 TIMEOUT */
  results: Record<string, number>;
  /** 빨간 화면에서 초록이 될 때까지 (ms) */
  waitMs: number;
};

export function createReaction(players: { id: string; name: string }[], seed: number): Reaction {
  const rng = mulberry32(seed ^ 0x7eac7);
  return { players, results: {}, waitMs: 1800 + Math.floor(rng() * 3200) };
}

export function recordReaction(r: Reaction, id: string, ms: number): Reaction {
  if (!r.players.some((p) => p.id === id) || id in r.results) return r;
  const v = ms === FALSE_START ? FALSE_START : Math.max(0, Math.min(TIMEOUT, Math.round(ms)));
  return { ...r, results: { ...r.results, [id]: v } };
}

export const reactionDone = (r: Reaction) => r.players.every((p) => p.id in r.results);

/** 순위(players 번호): 빠른 순, 시간 초과 다음, 부정 출발은 맨 뒤 */
export function reactionOrder(r: Reaction): number[] {
  const key = (ms: number | undefined) => (ms === undefined ? 1e9 : ms === FALSE_START ? 1e8 : ms);
  return r.players
    .map((p, i) => ({ i, k: key(r.results[p.id]) }))
    .sort((a, b) => a.k - b.k || a.i - b.i)
    .map((x) => x.i);
}

/** 이긴 사람이 없는 경우(모두 부정 출발·시간 초과) */
export const reactionNoWinner = (r: Reaction) =>
  reactionDone(r) && r.players.every((p) => r.results[p.id] === FALSE_START || r.results[p.id] >= TIMEOUT);
