// 추천 결과 만들기 (FR-04, FR-10, 기능 명세 03). 순수 함수.
import type { Game, OwnedGame, SearchFilter } from "@/lib/types";
import { OWNED_SHELF_SIZE, PAGE_SIZE, WEIGHTS, labelOf } from "./constants";
import { matchesFilter, multiModesOf } from "./filter";
import { effectiveFilter } from "./query";
import {
  buildIdf,
  buildTasteVector,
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
