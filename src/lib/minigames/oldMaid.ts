// 🃏 도둑잡기 (FR-17, ADR-0010). 순수 함수 — 방장 브라우저가 이 규칙으로 상태를 바꾼다.
// 규칙: 같은 숫자 두 장은 버린다. 차례가 오면 다음 사람 손패에서 한 장을 뽑는다.
// 먼저 손패를 다 턴 사람이 이기고(그 사람이 고른 게임을 한다), 조커를 끝까지 든 사람이 진다.
import { mulberry32 } from "@/lib/roulette/sim";

export const JOKER = 0;
export type Card = { id: number; rank: number };
export type OMPlayer = { id: string; name: string; hand: Card[] };
export type OldMaid = {
  players: OMPlayer[];
  /** 지금 뽑을 사람 (players 번호) */
  turn: number;
  /** 손패를 다 턴 순서 (참여자 ID) */
  finished: string[];
  /** 조커를 든 마지막 사람, 끝나기 전엔 null */
  loser: string | null;
  /** 최근 일어난 일 (화면 표시용) */
  log: string[];
  /** 뽑은 횟수 (손패 섞기 시드에 쓴다) */
  moves: number;
  seed: number;
};

export const rankLabel = (rank: number) =>
  rank === JOKER ? "🃏" : (["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"][rank] ?? String(rank));

function shuffle<T>(list: T[], rng: () => number): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 같은 숫자 두 장씩 버린다 (조커는 짝이 없다) */
export function discardPairs(hand: Card[]): { hand: Card[]; pairs: number } {
  const count = new Map<number, number>();
  for (const c of hand) count.set(c.rank, (count.get(c.rank) ?? 0) + 1);
  let pairs = 0;
  const keepLeft = new Map<number, number>();
  for (const [rank, n] of count) {
    if (rank === JOKER) keepLeft.set(rank, n);
    else {
      pairs += Math.floor(n / 2);
      keepLeft.set(rank, n % 2);
    }
  }
  const keep: Card[] = [];
  for (const c of hand) {
    const left = keepLeft.get(c.rank) ?? 0;
    if (left > 0) {
      keep.push(c);
      keepLeft.set(c.rank, left - 1);
    }
  }
  return { hand: keep, pairs };
}

const active = (om: OldMaid) => om.players.filter((p) => !om.finished.includes(p.id));

/** 숫자 종류: 사람 수에 맞춰 한 사람당 4~6장 정도가 되게 */
export function rankCount(players: number) {
  return Math.min(13, Math.max(5, players * 3));
}

export function createOldMaid(people: { id: string; name: string }[], seed: number): OldMaid {
  const rng = mulberry32(seed ^ 0x0d1d0a1d);
  const ranks = rankCount(people.length);
  let id = 0;
  const deck: Card[] = [{ id: id++, rank: JOKER }];
  for (let r = 1; r <= ranks; r++) deck.push({ id: id++, rank: r }, { id: id++, rank: r });
  const shuffled = shuffle(deck, rng);
  const hands: Card[][] = people.map(() => []);
  shuffled.forEach((c, i) => hands[i % people.length].push(c));
  const players = people.map((p, i) => ({ id: p.id, name: p.name, hand: shuffle(discardPairs(hands[i]).hand, rng) }));
  const om: OldMaid = { players, turn: 0, finished: [], loser: null, log: ["카드를 나눠 주고 같은 숫자 두 장은 버렸어요"], moves: 0, seed };
  return settle(om);
}

/** 손패가 빈 사람을 끝낸 순서에 넣고, 한 명만 남으면 게임 끝. 차례는 남은 사람으로 */
function settle(om: OldMaid): OldMaid {
  const finished = [...om.finished];
  const log = [...om.log];
  for (const p of om.players) {
    if (p.hand.length === 0 && !finished.includes(p.id)) {
      finished.push(p.id);
      log.push(`${p.name}님이 다 털었어요! (${finished.length}등)`);
    }
  }
  const left = om.players.filter((p) => !finished.includes(p.id));
  if (left.length <= 1) {
    const loser = left[0]?.id ?? null;
    if (left[0]) log.push(`${left[0].name}님이 조커를 들고 남았어요 🃏`);
    return { ...om, finished, loser, log: log.slice(-6) };
  }
  let turn = om.turn;
  for (let i = 0; i < om.players.length && finished.includes(om.players[turn].id); i++) turn = (turn + 1) % om.players.length;
  return { ...om, finished, turn, log: log.slice(-6) };
}

export const isOver = (om: OldMaid) => om.loser !== null || active(om).length <= 1;

/** 지금 차례인 사람이 뽑을 상대 (다음으로 남아 있는 사람) */
export function targetOf(om: OldMaid): number {
  for (let i = 1; i <= om.players.length; i++) {
    const j = (om.turn + i) % om.players.length;
    if (!om.finished.includes(om.players[j].id) && j !== om.turn) return j;
  }
  return om.turn;
}

/** playerId가 상대 손패의 index번째 카드를 뽑는다. 차례가 아니거나 잘못된 번호면 그대로 */
export function drawCard(om: OldMaid, playerId: string, index: number): OldMaid {
  if (isOver(om)) return om;
  const me = om.players[om.turn];
  if (me.id !== playerId) return om;
  const t = targetOf(om);
  const target = om.players[t];
  if (!Number.isInteger(index) || index < 0 || index >= target.hand.length) return om;

  const card = target.hand[index];
  const rng = mulberry32((om.seed ^ 0x5eed) + om.moves * 7919);
  const targetHand = shuffle(target.hand.filter((_, i) => i !== index), rng);
  const match = card.rank !== JOKER ? me.hand.find((c) => c.rank === card.rank) : undefined;
  const myHand = match ? me.hand.filter((c) => c !== match) : shuffle([...me.hand, card], rng);
  const players = om.players.map((p, i) => (i === om.turn ? { ...p, hand: myHand } : i === t ? { ...p, hand: targetHand } : p));
  const what = match ? `${rankLabel(card.rank)} 짝을 맞춰 버렸어요` : "짝이 없어요";
  const next = { ...om, players, moves: om.moves + 1, log: [...om.log, `${me.name}님이 ${target.name}님에게서 한 장 → ${what}`] };
  return settle({ ...next, turn: (om.turn + 1) % om.players.length });
}

/** 이긴 사람: 가장 먼저 다 턴 사람 */
export const winnerOf = (om: OldMaid) => (isOver(om) ? (om.finished[0] ?? null) : null);
