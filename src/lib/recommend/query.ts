// 검색 조건 ↔ 주소창(URL) 변환 (기능 명세 02 4절: 주소를 친구에게 보내면 같은 결과)
import type { MultiplayerMode, SearchFilter, SortOrder } from "@/lib/types";

/** 가격 슬라이더 끝값. 이 값이면 "상한 없음" */
export const PRICE_CAP = 100_000;

export const DEFAULT_FILTER: SearchFilter = {
  players: 4,
  priceMin: 0,
  priceMax: 30_000,
  minReviewScore: 8,
  modes: ["onlineCoop", "onlinePvp"],
  koreanOnly: false,
  genres: [],
  owned: "notOwned",
  onSaleOnly: false,
  includeUnknownPlayers: false,
  sort: "recommended",
};

const MODES: MultiplayerMode[] = ["onlineCoop", "onlinePvp", "local"];
const SORTS: SortOrder[] = ["recommended", "rating", "price", "discount"];
const OWNED = ["notOwned", "owned", "all"] as const;

type Params = { get(name: string): string | null };

function int(v: string | null, fallback: number, min: number, max: number) {
  const n = v === null ? NaN : Number.parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

export function filterFromParams(p: Params): SearchFilter {
  const d = DEFAULT_FILTER;
  const modes = (p.get("modes") ?? "").split(",").filter((m): m is MultiplayerMode => MODES.includes(m as MultiplayerMode));
  const sort = p.get("sort") as SortOrder;
  const owned = p.get("owned") as (typeof OWNED)[number];
  return {
    players: int(p.get("players"), d.players, 2, 16),
    priceMin: int(p.get("min"), d.priceMin, 0, PRICE_CAP),
    priceMax: int(p.get("max"), d.priceMax, 0, PRICE_CAP),
    minReviewScore: int(p.get("review"), d.minReviewScore, 0, 9),
    modes: modes.length ? modes : d.modes,
    koreanOnly: p.get("ko") === "1",
    genres: (p.get("genres") ?? "").split(",").filter(Boolean),
    owned: OWNED.includes(owned) ? owned : d.owned,
    onSaleOnly: p.get("sale") === "1",
    includeUnknownPlayers: p.get("unknown") === "1",
    sort: SORTS.includes(sort) ? sort : d.sort,
  };
}

export function filterToParams(f: SearchFilter): URLSearchParams {
  const p = new URLSearchParams({
    players: String(f.players),
    min: String(f.priceMin),
    max: String(f.priceMax),
    review: String(f.minReviewScore),
    modes: f.modes.join(","),
    sort: f.sort,
    owned: f.owned,
  });
  if (f.koreanOnly) p.set("ko", "1");
  if (f.genres.length) p.set("genres", f.genres.join(","));
  if (f.onSaleOnly) p.set("sale", "1");
  if (f.includeUnknownPlayers) p.set("unknown", "1");
  return p;
}

/** 실제 비교에 쓸 가격 상한 (끝값이면 무제한) */
export function effectiveFilter(f: SearchFilter): SearchFilter {
  return { ...f, priceMax: f.priceMax >= PRICE_CAP ? Number.POSITIVE_INFINITY : f.priceMax };
}

export function isValidFilter(f: SearchFilter): boolean {
  return f.priceMin <= f.priceMax && f.modes.length > 0;
}
