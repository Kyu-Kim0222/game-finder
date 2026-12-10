// 추천 결과 만들기 (FR-04, FR-10, 기능 명세 03). 순수 함수.
import type { Game, OwnedGame, SearchFilter } from "@/lib/types";
import { OWNED_SHELF_SIZE, PAGE_SIZE, WEIGHTS, labelOf } from "./constants";
import { matchesFilter, multiModesOf } from "./filter";
import { effectiveFilter } from "./query";
import {
  buildIdf,
  buildTasteVector,
  type TasteVector,
  dealScore,
  isHistoricalLow,
  ratingScore,
  tasteScore,
  topFeatures,
  worthWaiting,
} from "./score";

export type Badge = "historicalLow" | "worthWaiting";

export type Recommendation = {
  game: Game;
  score: number;
  reason: string | null;
  badges: Badge[];
  /** 여럿이 함께 찾을 때: 이 게임을 가진 사람 이름 (FR-11) */
  owners?: string[];
};

export type RecommendResult = {
  total: number;
  items: Recommendation[];
  ownedShelf: Recommendation[];
  tasteSummary: string[];
  hint: string | null;
};

function badgesOf(g: Game): Badge[] {
  const b: Badge[] = [];
  if (isHistoricalLow(g)) b.push("historicalLow");
  else if (worthWaiting(g)) b.push("worthWaiting");
  return b;
}

function sortItems(items: Recommendation[], sort: SearchFilter["sort"]) {
  const by: Record<SearchFilter["sort"], (a: Recommendation, b: Recommendation) => number> = {
    recommended: (a, b) => b.score - a.score,
    rating: (a, b) => ratingScore(b.game) - ratingScore(a.game),
    price: (a, b) => a.game.price.krw - b.game.price.krw,
    discount: (a, b) => b.game.price.discountPercent - a.game.price.discountPercent,
  };
  return items.sort((a, b) => by[sort](a, b) || b.game.reviews.all.total - a.game.reviews.all.total);
}

/** 결과가 없을 때 가격 상한을 올리면 몇 개가 나오는지 알려준다 (기능 명세 02 6절) */
function relaxHint(games: Game[], f: SearchFilter, owned: Set<number>): string | null {
  for (const extra of [10_000, 20_000, 50_000]) {
    const relaxed = { ...f, priceMax: f.priceMax + extra };
    const n = games.filter((g) => matchesFilter(g, relaxed, owned)).length;
    if (n > 0) return `가격 상한을 ${(relaxed.priceMax).toLocaleString("ko-KR")}원까지 올리면 ${n}개가 있어요`;
  }
  if (f.players > 2 && multiModesOf(f.modes).length > 0) {
    const n = games.filter((g) => matchesFilter(g, { ...f, includeUnknownPlayers: true }, owned)).length;
    if (n > 0) return `"인원 정보 없는 게임도 보기"를 켜면 ${n}개가 있어요`;
  }
  return null;
}

export function recommend(
  games: Game[],
  rawFilter: SearchFilter,
  ownedGames: OwnedGame[] = [],
  offset = 0,
): RecommendResult {
  const f = effectiveFilter(rawFilter);
  const byAppid = new Map(games.map((g) => [g.appid, g]));
  const owned = new Set(ownedGames.map((o) => o.appid));
  const taste = buildTasteVector(ownedGames, byAppid, buildIdf(games));
  const w = taste.size > 0 ? WEIGHTS.withTaste : WEIGHTS.noTaste;

  const score = (g: Game): Recommendation => {
    const t = tasteScore(taste, g);
    return {
      game: g,
      score: w.taste * t.score + w.rating * ratingScore(g) + w.deal * dealScore(g),
      reason: t.top ? `많이 하신 '${labelOf(t.top)}' 게임과 비슷해요` : null,
      badges: badgesOf(g),
    };
  };

  const matched = sortItems(games.filter((g) => matchesFilter(g, f, owned)).map(score), f.sort);

  const ownedShelf =
    f.owned === "notOwned" && owned.size > 0
      ? sortItems(
          games.filter((g) => owned.has(g.appid) && matchesFilter(g, { ...f, owned: "owned" }, owned)).map(score),
          "rating",
        ).slice(0, OWNED_SHELF_SIZE)
      : [];

  return {
    total: matched.length,
    items: matched.slice(offset, offset + PAGE_SIZE),
    ownedShelf: offset === 0 ? ownedShelf : [],
    tasteSummary: topFeatures(taste).map(labelOf),
    hint: matched.length === 0 ? relaxHint(games, f, owned) : null,
  };
}

// ---- 여럿이 함께 (FR-11, 기능 명세 05 3.5) ----

/** 같이 찾는 사람 한 명: 이름과 보유 게임 */
export type GroupMember = { name: string; owned: OwnedGame[] };
/** 보유 조건: 상관없음 / 아무도 안 가진 게임 / 모두 가진 게임 */
export type GroupOwnership = "any" | "nobodyOwns" | "everyoneOwns";

/** 각자의 취향 벡터를 같은 무게로 평균 낸다 (플레이 시간이 많은 한 명이 다 정하지 않게) */
export function combineTaste(vectors: TasteVector[]): TasteVector {
  const out: TasteVector = new Map();
  const live = vectors.filter((v) => v.size > 0);
  for (const v of live) for (const [k, x] of v) out.set(k, (out.get(k) ?? 0) + x / live.length);
  const norm = Math.sqrt([...out.values()].reduce((a, x) => a + x * x, 0));
  if (norm > 0) for (const [k, x] of out) out.set(k, x / norm);
  return out;
}

export function recommendGroup(
  games: Game[],
  rawFilter: SearchFilter,
  members: GroupMember[],
  ownership: GroupOwnership = "any",
  offset = 0,
): RecommendResult {
  const f = effectiveFilter({ ...rawFilter, owned: "all" });
  const byAppid = new Map(games.map((g) => [g.appid, g]));
  const idf = buildIdf(games);
  const people = members.map((m) => ({
    name: m.name,
    owned: new Set(m.owned.map((o) => o.appid)),
    taste: buildTasteVector(m.owned, byAppid, idf),
  }));
  const favorites = people.map((p) => new Set(topFeatures(p.taste, 5)));
  const taste = combineTaste(people.map((p) => p.taste));
  const w = taste.size > 0 ? WEIGHTS.withTaste : WEIGHTS.noTaste;
  const none = new Set<number>();
  const ownersOf = (g: Game) => people.filter((p) => p.owned.has(g.appid)).map((p) => p.name);

  const score = (g: Game): Recommendation => {
    const t = tasteScore(taste, g);
    const fans = t.top ? people.filter((_, i) => favorites[i].has(t.top!)).map((p) => p.name) : [];
    const label = t.top ? labelOf(t.top) : null;
    return {
      game: g,
      score: w.taste * t.score + w.rating * ratingScore(g) + w.deal * dealScore(g),
      reason: label ? (fans.length ? `${fans.join("·")}님이 많이 한 '${label}' 게임과 비슷해요` : `모두의 취향('${label}')에 맞아요`) : null,
      badges: badgesOf(g),
      owners: ownersOf(g),
    };
  };

  const ownershipOk = (g: Game) => {
    const n = ownersOf(g).length;
    if (ownership === "nobodyOwns") return n === 0;
    if (ownership === "everyoneOwns") return people.length > 0 && n === people.length;
    return true;
  };
  const matched = sortItems(games.filter((g) => matchesFilter(g, f, none) && ownershipOk(g)).map(score), f.sort);

  // 모두 가진 게임은 바로 같이 할 수 있으니 따로 보여준다
  const ownedShelf =
    ownership !== "everyoneOwns" && people.length >= 2
      ? sortItems(
          games.filter((g) => matchesFilter(g, f, none) && ownersOf(g).length === people.length).map(score),
          "rating",
        ).slice(0, OWNED_SHELF_SIZE)
      : [];

  return {
    total: matched.length,
    items: matched.slice(offset, offset + PAGE_SIZE),
    ownedShelf: offset === 0 ? ownedShelf : [],
    tasteSummary: topFeatures(taste).map(labelOf),
    hint: matched.length === 0 ? relaxHint(games, f, none) : null,
  };
}
