// 점수 계산 (Plan.md 6절). 모두 순수 함수.
import type { Game, OwnedGame } from "@/lib/types";
import { WAIT_FOR_SALE_RATIO } from "./constants";

/** 긍정 비율의 윌슨 하한값(95%). 리뷰가 적은 게임이 과대평가되지 않게 한다 */
export function wilsonLowerBound(positive: number, total: number, z = 1.96): number {
  if (total <= 0) return 0;
  const p = positive / total;
  const z2 = z * z;
  return (p + z2 / (2 * total) - z * Math.sqrt((p * (1 - p) + z2 / (4 * total)) / total)) / (1 + z2 / total);
}

export function ratingScore(g: Game): number {
  const { positivePercent, total } = g.reviews.all;
  return wilsonLowerBound((positivePercent / 100) * total, total);
}

export function isHistoricalLow(g: Game): boolean {
  const low = g.itad?.historyLowKrw;
  return low != null && !g.price.isFree && g.price.krw > 0 && g.price.krw <= low;
}

export function worthWaiting(g: Game): boolean {
  const low = g.itad?.historyLowKrw;
  return low != null && !g.price.isFree && low <= g.price.krw * WAIT_FOR_SALE_RATIO;
}

export function dealScore(g: Game): number {
  const base = g.price.discountPercent / 100;
  return Math.min(1, base + (isHistoricalLow(g) ? 0.3 : 0));
}

/** 게임의 특징: 태그(영어) + 장르(한국어) */
export function featuresOf(g: Pick<Game, "genres" | "tags">): string[] {
  // 태그를 앞에 둬서 추천 이유에 더 구체적인 태그가 먼저 쓰이게 한다
  return [...new Set([...g.tags, ...g.genres])];
}

export type TasteVector = Map<string, number>;

/** 보유 게임 중 우리 데이터에 있는 게임의 장르·태그에 플레이 시간 가중치를 준다 */
export function buildTasteVector(owned: OwnedGame[], byAppid: Map<number, Game>): TasteVector {
  const v: TasteVector = new Map();
  for (const o of owned) {
    const g = byAppid.get(o.appid);
    if (!g || o.minutes <= 0) continue;
    const weight = Math.log1p(o.minutes / 60) + (o.minutes2w > 0 ? 1 : 0);
    for (const f of featuresOf(g)) v.set(f, (v.get(f) ?? 0) + weight);
  }
  const norm = Math.sqrt([...v.values()].reduce((s, x) => s + x * x, 0));
  if (norm > 0) for (const [k, x] of v) v.set(k, x / norm);
  return v;
}

/** 코사인 유사도 (게임 특징은 모두 가중치 1) */
export function tasteScore(taste: TasteVector, g: Game): { score: number; top: string | null } {
  const feats = featuresOf(g);
  if (taste.size === 0 || feats.length === 0) return { score: 0, top: null };
  let dot = 0;
  let top: string | null = null;
  let topVal = 0;
  for (const f of feats) {
    const x = taste.get(f) ?? 0;
    dot += x;
    if (x > topVal) {
      topVal = x;
      top = f;
    }
  }
  return { score: dot / Math.sqrt(feats.length), top };
}

/** 취향 벡터에서 가장 큰 특징 n개 */
export function topFeatures(taste: TasteVector, n = 3): string[] {
  return [...taste.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
}
