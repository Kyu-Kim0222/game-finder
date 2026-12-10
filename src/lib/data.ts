// 수집된 게임 데이터 (ADR-0002). 서버에서만 읽는다.
import type { Game } from "@/lib/types";
import raw from "../../data/games.json";

// 싱글 정보(ADR-0006)가 생기기 전에 모은 게임은 다음 수집 전까지 멀티 게임으로만 다룬다
export const games = (raw as unknown as Game[]).map((g) => ({ ...g, singleplayer: g.singleplayer ?? false }));

export const gamesByAppid = new Map(games.map((g) => [g.appid, g]));

/** 데이터 기준 시각 (가장 최근 가격 수집 시각) */
export const dataUpdatedAt = games.reduce<string | null>(
  (max, g) => (max === null || g.priceUpdatedAt > max ? g.priceUpdatedAt : max),
  null,
);

/** 장르 목록 (게임 수 많은 순) */
export const allGenres = (() => {
  const count = new Map<string, number>();
  for (const g of games) for (const x of g.genres) count.set(x, (count.get(x) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([x]) => x);
})();
