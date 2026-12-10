// 검색 조건 필터 (FR-03, 기능 명세 02). 순수 함수.
import type { Game, SearchFilter } from "@/lib/types";

/** 선택한 멀티 유형 기준 최대 인원. 모르면 null */
export function maxPlayersFor(g: Game, modes: SearchFilter["modes"]): number | null {
  const counts: number[] = [];
  if (modes.some((m) => m === "onlineCoop" || m === "onlinePvp") && g.multiplayer.onlineMaxPlayers) {
    counts.push(g.multiplayer.onlineMaxPlayers);
  }
  if (modes.includes("local") && g.multiplayer.localMaxPlayers) counts.push(g.multiplayer.localMaxPlayers);
  return counts.length ? Math.max(...counts) : null;
}

export function matchesFilter(g: Game, f: SearchFilter, owned: Set<number>): boolean {
  // 멀티 유형: 하나라도 맞으면
  if (!f.modes.some((m) => g.multiplayer[m])) return false;

  // 인원: 최대 인원 >= 입력값. 모르면 옵션에 따라 (2명은 멀티 게임이면 항상 가능)
  const max = maxPlayersFor(g, f.modes);
  if (max === null) {
    if (f.players > 2 && !f.includeUnknownPlayers) return false;
  } else if (max < f.players) return false;

  // 가격: 현재 Steam 가격 기준 (Q-17)
  if (g.price.krw < f.priceMin || g.price.krw > f.priceMax) return false;

  if (g.reviews.all.score < f.minReviewScore) return false;
  if (f.koreanOnly && !g.korean.supported) return false;
  if (f.genres.length > 0 && !f.genres.some((x) => g.genres.includes(x))) return false;
  if (f.onSaleOnly && g.price.discountPercent <= 0) return false;

  if (f.owned === "notOwned" && owned.has(g.appid)) return false;
  if (f.owned === "owned" && !owned.has(g.appid)) return false;
  return true;
}
