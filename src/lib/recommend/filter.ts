// 검색 조건 필터 (FR-03, 기능 명세 02). 순수 함수.
import type { Game, MultiplayerMode, SearchFilter } from "@/lib/types";

/** 선택한 멀티 유형 기준 최대 인원. 모르면 null */
export function maxPlayersFor(g: Game, modes: SearchFilter["modes"]): number | null {
  const counts: number[] = [];
  if (modes.some((m) => m === "onlineCoop" || m === "onlinePvp") && g.multiplayer.onlineMaxPlayers) {
    counts.push(g.multiplayer.onlineMaxPlayers);
  }
  if (modes.includes("local") && g.multiplayer.localMaxPlayers) counts.push(g.multiplayer.localMaxPlayers);
  return counts.length ? Math.max(...counts) : null;
}

/** 선택한 플레이 방식 중 멀티 유형만 */
export const multiModesOf = (modes: SearchFilter["modes"]) =>
  modes.filter((m): m is MultiplayerMode => m !== "single");

/** 멀티로 조건에 맞는지: 유형 하나라도 + 인원 (2명은 멀티 게임이면 항상 가능) */
function matchesMultiplayer(g: Game, f: SearchFilter): boolean {
  const modes = multiModesOf(f.modes);
  if (!modes.some((m) => g.multiplayer[m])) return false;
  const max = maxPlayersFor(g, modes);
  if (max === null) return f.players <= 2 || f.includeUnknownPlayers;
  return max >= f.players;
}

export function matchesFilter(g: Game, f: SearchFilter, owned: Set<number>): boolean {
  // 플레이 방식: 혼자 하기(싱글)가 맞거나, 멀티 유형·인원이 맞으면 (FR-13, ADR-0006)
  const singleOk = f.modes.includes("single") && g.singleplayer;
  if (!singleOk && !matchesMultiplayer(g, f)) return false;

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
