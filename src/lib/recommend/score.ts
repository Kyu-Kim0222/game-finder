// 점수 계산 (Plan.md 6절). 모두 순수 함수.
import type { Game, OwnedGame } from "@/lib/types";
import { SIGNATURE_MARGIN, SIGNATURE_MAX, SIGNATURE_MIN_SHARE, WAIT_FOR_SALE_RATIO } from "./constants";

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

/** 취향과 상관없는 태그 (멀티 유형·가격 모델은 필터로 따로 고른다) */
const NOT_TASTE = new Set([
  "Multiplayer", "Co-op", "Online Co-Op", "Local Co-Op", "Local Multiplayer", "PvP", "Online PvP",
  "Massively Multiplayer", "Singleplayer", "Free to Play", "Early Access", "Great Soundtrack",
  "Controller", "Split Screen", "Cross-Platform Multiplayer", "4 Player Local",
  // 콘텐츠 표시·기술 태그는 취향 이유로 어색하다
  "Sexual Content", "Nudity", "Gore", "Violent", "Blood", "Mature", "Moddable", "VR", "Classic",
]);

/** 게임의 특징: 태그(영어) + 장르(한국어) */
export function featuresOf(g: Pick<Game, "genres" | "tags">): string[] {
  // 태그를 앞에 둬서 추천 이유에 더 구체적인 태그가 먼저 쓰이게 한다
  return [...new Set([...g.tags, ...g.genres])].filter((f) => !NOT_TASTE.has(f));
}

export type TasteVector = Map<string, number>;
/** 특징별 희귀도 가중치 (흔한 특징일수록 작다) */
export type Idf = Map<string, number>;

export function buildIdf(games: Game[]): Idf {
  const df = new Map<string, number>();
  for (const g of games) for (const f of featuresOf(g)) df.set(f, (df.get(f) ?? 0) + 1);
  const n = Math.max(1, games.length);
  return new Map([...df].map(([f, d]) => [f, Math.log((n + 1) / (d + 1)) + 0.1]));
}

/** 보유 게임 중 우리 데이터에 있는 게임의 장르·태그에 플레이 시간 가중치를 준다 */
export function buildTasteVector(owned: OwnedGame[], byAppid: Map<number, Game>, idf?: Idf): TasteVector {
  const v: TasteVector = new Map();
  for (const o of owned) {
    const g = byAppid.get(o.appid);
    if (!g || o.minutes <= 0) continue;
    const weight = Math.log1p(o.minutes / 60) + (o.minutes2w > 0 ? 1 : 0);
    for (const f of featuresOf(g)) v.set(f, (v.get(f) ?? 0) + weight * (idf?.get(f) ?? 1));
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

/**
 * 한 사람만 특히 많이 한 종류 (FR-18, ADR-0011).
 * 자기 취향에서 비중이 minShare 이상이고, 다른 사람들 평균보다 margin 이상 높으며 그 평균의 2배 이상인 종류를 n개까지.
 * (다 같이 많이 한 종류는 이미 공통 취향에 들어가므로 빼고, 다른 사람들은 덜 한 종류만 고른다)
 */
export function signatureFeatures(
  mine: TasteVector,
  others: TasteVector[],
  n = SIGNATURE_MAX,
  minShare = SIGNATURE_MIN_SHARE,
  margin = SIGNATURE_MARGIN,
): string[] {
  const live = others.filter((v) => v.size > 0);
  const othersAvg = (f: string) => (live.length ? live.reduce((s, v) => s + (v.get(f) ?? 0), 0) / live.length : 0);
  return [...mine.entries()]
    .map(([f, x]) => ({ f, x, avg: othersAvg(f), d: x - othersAvg(f) }))
    .filter((e) => e.x >= minShare && e.d >= margin && e.x >= 2 * e.avg)
    .sort((a, b) => b.d - a.d)
    .slice(0, n)
    .map((e) => e.f);
}
