import type { Game } from "@/lib/types";

let next = 1;
/** 테스트용 게임. 필요한 값만 덮어쓴다 */
export function makeGame(over: Partial<Omit<Game, "multiplayer" | "price" | "reviews">> & {
  multiplayer?: Partial<Game["multiplayer"]>;
  price?: Partial<Game["price"]>;
  reviews?: { all?: Partial<Game["reviews"]["all"]>; korean?: Game["reviews"]["korean"] };
} = {}): Game {
  const appid = over.appid ?? next++;
  return {
    appid,
    name: `게임${appid}`,
    englishName: `Game ${appid}`,
    headerImage: "",
    genres: ["액션"],
    tags: [],
    singleplayer: false,
    korean: { supported: true, audio: false },
    metacritic: null,
    itad: null,
    pcgwTitle: null,
    detailsUpdatedAt: "2026-12-10T00:00:00Z",
    priceUpdatedAt: "2026-12-10T00:00:00Z",
    ...over,
    multiplayer: { onlineCoop: true, onlinePvp: false, local: false, onlineMaxPlayers: 4, localMaxPlayers: null, ...over.multiplayer },
    price: { krw: 10_000, initialKrw: 10_000, discountPercent: 0, isFree: false, ...over.price },
    reviews: {
      all: { score: 8, desc: "매우 긍정적", positivePercent: 90, total: 1000, ...over.reviews?.all },
      korean: over.reviews?.korean ?? null,
    },
  };
}
