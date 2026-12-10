// 🔢 업다운 숫자 맞히기 (FR-17, ADR-0010). 순수 함수.
// 1~100 중 비밀 숫자 하나. 차례대로 하나씩 부르면 "업/다운"으로 범위가 좁아지고, 정확히 맞힌 사람이 이긴다.
import { mulberry32 } from "@/lib/roulette/sim";

export const UD_MIN = 1;
export const UD_MAX = 100;

export type UpDown = {
  players: { id: string; name: string }[];
  turn: number;
  low: number;
  high: number;
  secret: number;
  guesses: { id: string; name: string; n: number; hint: "up" | "down" | "hit" }[];
  winner: string | null;
};

export function createUpDown(players: { id: string; name: string }[], seed: number): UpDown {
  const rng = mulberry32(seed ^ 0x0dd0);
  return { players, turn: 0, low: UD_MIN, high: UD_MAX, secret: UD_MIN + Math.floor(rng() * (UD_MAX - UD_MIN + 1)), guesses: [], winner: null };
}

/** 지금 차례인 사람이 n을 부른다. 범위 밖이거나 차례가 아니면 그대로 */
export function guess(ud: UpDown, id: string, n: number): UpDown {
  if (ud.winner || ud.players[ud.turn]?.id !== id || !Number.isInteger(n) || n < ud.low || n > ud.high) return ud;
  const p = ud.players[ud.turn];
  const hint = n === ud.secret ? "hit" : n < ud.secret ? "up" : "down";
  return {
    ...ud,
    guesses: [...ud.guesses, { id, name: p.name, n, hint }],
    low: hint === "up" ? n + 1 : ud.low,
    high: hint === "down" ? n - 1 : ud.high,
    winner: hint === "hit" ? id : null,
    turn: hint === "hit" ? ud.turn : (ud.turn + 1) % ud.players.length,
  };
}

/** 대신 부를 때 (나간 사람 차례): 범위 가운데 */
export const middleOf = (ud: UpDown) => Math.floor((ud.low + ud.high) / 2);

/** 순위(players 번호): 맞힌 사람 먼저, 나머지는 참가 순서 */
export function upDownOrder(ud: UpDown): number[] {
  const w = ud.players.findIndex((p) => p.id === ud.winner);
  const rest = ud.players.map((_, i) => i).filter((i) => i !== w);
  return w >= 0 ? [w, ...rest] : rest;
}
