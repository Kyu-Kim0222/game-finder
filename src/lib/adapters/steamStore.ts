// Steam 상점 appdetails 어댑터 (키 불필요, 비공식 — docs/research/steam-api.md)
import { fetchJson } from "./http";

const BASE = "https://store.steampowered.com/api/appdetails";

/** 멀티 관련 Steam 분류 ID (docs/research/steam-api.md 3절) */
export const CATEGORY = {
  singleplayer: 2,
  multiplayer: 1,
  coop: 9,
  onlineCoop: 38,
  lanCoop: 48,
  onlinePvp: 36,
  pvp: 49,
  lanPvp: 47,
  sharedScreen: 24,
  sharedScreenCoop: 39,
  sharedScreenPvp: 37,
  remotePlayTogether: 44,
  crossPlatform: 27,
} as const;

type RawPrice = { currency: string; initial: number; final: number; discount_percent: number };
type RawDetails = {
  type?: string;
  name?: string;
  is_free?: boolean;
  header_image?: string;
  price_overview?: RawPrice;
  metacritic?: { score: number };
  categories?: { id: number; description: string }[];
  genres?: { id: string; description: string }[];
  supported_languages?: string;
};
type RawResponse = Record<string, { success: boolean; data?: RawDetails | [] }>;

export type StoreDetails = {
  type: string;
  name: string;
  headerImage: string;
  genres: string[];
  categoryIds: number[];
  korean: { supported: boolean; audio: boolean };
  metacritic: number | null;
  price: { krw: number; initialKrw: number; discountPercent: number; isFree: boolean } | null;
};

/** 원 × 100 단위를 원으로 */
export function parsePrice(p: RawPrice | undefined, isFree: boolean) {
  if (isFree) return { krw: 0, initialKrw: 0, discountPercent: 0, isFree: true };
  if (!p || p.currency !== "KRW") return null;
  return {
    krw: Math.round(p.final / 100),
    initialKrw: Math.round(p.initial / 100),
    discountPercent: p.discount_percent,
    isFree: false,
  };
}

/** "영어<strong>*</strong>, 한국어<strong>*</strong>, ..." 에서 한국어 지원·음성 여부 */
export function parseKorean(languages: string | undefined) {
  const text = languages ?? "";
  const m = text.match(/(한국어|Korean)(<strong>\*<\/strong>|\*)?/);
  return { supported: !!m, audio: !!m?.[2] };
}

export function parseAppDetails(appid: number, json: RawResponse): StoreDetails | null {
  const entry = json[String(appid)];
  if (!entry?.success || !entry.data || Array.isArray(entry.data)) return null;
  const d = entry.data;
  return {
    type: d.type ?? "",
    name: d.name ?? "",
    headerImage: d.header_image ?? "",
    genres: (d.genres ?? []).map((g) => g.description),
    categoryIds: (d.categories ?? []).map((c) => c.id),
    korean: parseKorean(d.supported_languages),
    metacritic: d.metacritic?.score ?? null,
    price: parsePrice(d.price_overview, !!d.is_free),
  };
}

/** 한국 상점·한국어로 상세 정보 1개 */
export async function getAppDetails(appid: number): Promise<StoreDetails | null> {
  const json = await fetchJson<RawResponse>(`${BASE}?appids=${appid}&cc=kr&l=koreana`);
  return parseAppDetails(appid, json);
}

/** 가격만 여러 개 한 번에 (filters=price_overview는 여러 appid를 받는다) */
export async function getPrices(appids: number[]) {
  const json = await fetchJson<RawResponse>(
    `${BASE}?appids=${appids.join(",")}&cc=kr&filters=price_overview`,
  );
  const out = new Map<number, ReturnType<typeof parsePrice>>();
  for (const id of appids) {
    const e = json[String(id)];
    if (!e?.success) continue;
    const data = Array.isArray(e.data) ? undefined : e.data;
    // 무료 게임은 price_overview가 빈 배열로 온다
    out.set(id, data?.price_overview ? parsePrice(data.price_overview, false) : null);
  }
  return out;
}

/** 분류 ID로 멀티 유형 판단.
 * "PvP"(49)나 "협동"(9)만 있고 온라인/로컬 구분이 없으면 온라인으로 본다 (예: Counter-Strike 2, Dota 2).
 * "멀티플레이어"(1)만 있으면 온라인 대전으로 본다. */
export function modesFromCategories(ids: number[]) {
  const has = (...xs: number[]) => xs.some((x) => ids.includes(x));
  const local = has(CATEGORY.sharedScreen, CATEGORY.sharedScreenCoop, CATEGORY.sharedScreenPvp);
  let onlineCoop = has(CATEGORY.onlineCoop, CATEGORY.lanCoop);
  let onlinePvp = has(CATEGORY.onlinePvp, CATEGORY.lanPvp);
  const anyMultiplayer = has(CATEGORY.multiplayer, CATEGORY.coop, CATEGORY.onlineCoop, CATEGORY.onlinePvp, CATEGORY.pvp, CATEGORY.sharedScreen);
  if (!onlineCoop && !onlinePvp && !local) {
    if (has(CATEGORY.coop)) onlineCoop = true;
    if (has(CATEGORY.pvp)) onlinePvp = true;
    if (!onlineCoop && !onlinePvp && has(CATEGORY.multiplayer)) onlinePvp = true;
  }
  const singleplayer = has(CATEGORY.singleplayer);
  return { onlineCoop, onlinePvp, local, anyMultiplayer, singleplayer };
}
