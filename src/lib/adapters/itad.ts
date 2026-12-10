// IsThereAnyDeal 어댑터 (키 필요, 서버에서만 사용 — NFR-02). docs/research/itad-api.md
import { fetchJson } from "./http";

const API = "https://api.isthereanydeal.com";

type Money = { amount: number; amountInt: number; currency: string };
type RawDeal = {
  shop: { id: number; name: string };
  price: Money;
  regular: Money;
  cut: number;
  drm?: { id: number; name: string }[];
  url: string;
  expiry?: string | null;
};
type RawPrices = { id: string; historyLow?: { all?: Money | null } | null; deals: RawDeal[] }[];

export type Deal = {
  shopId: number;
  shop: string;
  priceKrw: number;
  regularKrw: number;
  cut: number;
  drm: string[];
  url: string;
  expiry: string | null;
};

export type GamePrices = { itadId: string; historyLowKrw: number | null; deals: Deal[] };

function key(): string {
  const k = process.env.ITAD_API_KEY;
  if (!k) throw new Error("ITAD_API_KEY가 설정되지 않았어요");
  return k;
}

export function hasItadKey() {
  return !!process.env.ITAD_API_KEY;
}

/** KRW가 아닌 응답(지원 안 되는 국가 → USD로 오는 경우)은 버린다 */
function krw(m: Money | null | undefined): number | null {
  return m && m.currency === "KRW" ? m.amountInt : null;
}

export function parsePrices(json: RawPrices): GamePrices[] {
  return json.map((g) => ({
    itadId: g.id,
    historyLowKrw: krw(g.historyLow?.all),
    deals: g.deals
      .filter((d) => d.price.currency === "KRW")
      .map((d) => ({
        shopId: d.shop.id,
        shop: d.shop.name,
        priceKrw: d.price.amountInt,
        regularKrw: d.regular.amountInt,
        cut: d.cut,
        drm: (d.drm ?? []).map((x) => x.name),
        url: d.url,
        expiry: d.expiry ?? null,
      }))
      .sort((a, b) => a.priceKrw - b.priceKrw),
  }));
}

/** Steam appid → ITAD 게임 ID */
export async function lookupItadId(appid: number): Promise<string | null> {
  const json = await fetchJson<{ found: boolean; game?: { id: string } }>(
    `${API}/games/lookup/v1?key=${key()}&appid=${appid}`,
  );
  return json.found && json.game ? json.game.id : null;
}

/** 여러 게임의 한국 가격과 역대 최저가 (한 번에 최대 200개) */
export async function getPrices(itadIds: string[]): Promise<GamePrices[]> {
  if (itadIds.length === 0) return [];
  const json = await fetchJson<RawPrices>(
    `${API}/games/prices/v3?key=${key()}&country=KR&deals=false&vouchers=true`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(itadIds) },
  );
  return parsePrices(json);
}
