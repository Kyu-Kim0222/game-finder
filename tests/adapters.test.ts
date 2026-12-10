// 어댑터의 응답 해석 함수 테스트. 실제 API는 부르지 않고, 2026-12-10 실제 응답을 줄인 샘플을 쓴다.
import { describe, expect, it } from "vitest";
import { parseAppDetails, parseKorean, modesFromCategories } from "@/lib/adapters/steamStore";
import { parseReviewSummary } from "@/lib/adapters/steamReviews";
import { maxNumber, nameVariants, parseMultiplayer, steamAppIds } from "@/lib/adapters/pcgw";
import { parsePrices } from "@/lib/adapters/itad";
import { parseTagList, topTags } from "@/lib/adapters/steamspy";

const appdetails = {
  "548430": {
    success: true,
    data: {
      type: "game",
      name: "Deep Rock Galactic",
      is_free: false,
      header_image: "https://example.com/h.jpg",
      price_overview: { currency: "KRW", initial: 3200000, final: 960000, discount_percent: 70 },
      metacritic: { score: 85 },
      categories: [
        { id: 2, description: "싱글 플레이어" },
        { id: 1, description: "멀티플레이어" },
        { id: 9, description: "협동" },
        { id: 38, description: "온라인 협동" },
      ],
      genres: [{ id: "1", description: "액션" }],
      supported_languages: "영어<strong>*</strong>, 프랑스어, 한국어, 일본어",
    },
  },
};

describe("Steam 상점 appdetails", () => {
  it("원화 가격(원×100)을 원으로 바꾸고 분류·장르·Metacritic을 읽는다", () => {
    const d = parseAppDetails(548430, appdetails)!;
    expect(d.price).toEqual({ krw: 9600, initialKrw: 32000, discountPercent: 70, isFree: false });
    expect(d.metacritic).toBe(85);
    expect(d.genres).toEqual(["액션"]);
    expect(d.korean).toEqual({ supported: true, audio: false });
    expect(modesFromCategories(d.categoryIds)).toMatchObject({ onlineCoop: true, onlinePvp: false, local: false, anyMultiplayer: true });
  });

  it("온라인/로컬 구분이 없는 PvP·멀티 게임은 온라인으로 본다 (CS2, Dota 2)", () => {
    expect(modesFromCategories([1, 49])).toMatchObject({ onlinePvp: true, onlineCoop: false });
    expect(modesFromCategories([1])).toMatchObject({ onlinePvp: true, anyMultiplayer: true });
    expect(modesFromCategories([1, 24])).toMatchObject({ local: true, onlinePvp: false });
    expect(modesFromCategories([2])).toMatchObject({ anyMultiplayer: false, singleplayer: true });
    expect(modesFromCategories([1, 38])).toMatchObject({ singleplayer: false });
  });

  it("실패 응답은 null", () => {
    expect(parseAppDetails(1, { "1": { success: false } })).toBeNull();
  });

  it("한국어 음성(*) 표시를 구분한다", () => {
    expect(parseKorean("영어, 한국어<strong>*</strong>")).toEqual({ supported: true, audio: true });
    expect(parseKorean("영어<strong>*</strong>")).toEqual({ supported: false, audio: false });
  });
});

describe("Steam 리뷰 요약", () => {
  it("등급 문구와 긍정 비율을 계산한다", () => {
    const r = parseReviewSummary({
      response: { query_summary: { review_score: 9, review_score_desc: "압도적으로 긍정적", total_positive: 7136, total_negative: 216, total_reviews: 7352 } },
    });
    expect(r).toEqual({ score: 9, desc: "압도적으로 긍정적", positivePercent: 97, total: 7352 });
  });
});

describe("PCGamingWiki", () => {
  const wikitext = `{{Infobox game
|steam appid  = 728880
|steam appid side = 1000000, 1000001
}}
{{Network/Multiplayer
|local play           = true
|local play players   = 2-4
|local play modes     = Co-op, Versus
|online play          = true
|online play players  = 2-4
|online play modes    = Co-op, Versus
}}`;

  it("범위 표기는 최댓값을 쓴다", () => {
    expect(parseMultiplayer("Overcooked! 2", wikitext)).toEqual({
      title: "Overcooked! 2",
      onlineMaxPlayers: 4,
      localMaxPlayers: 4,
      onlineCoop: true,
      onlinePvp: true,
      local: true,
    });
  });

  it("hackable 로컬과 빈 인원은 지원 안 함/모름으로 본다", () => {
    const t = "|local play = hackable\n|local play players = 4\n|online play = true\n|online play players = \n";
    expect(parseMultiplayer("X", t)).toMatchObject({ local: false, localMaxPlayers: null, onlineMaxPlayers: null });
  });

  it("steam appid와 보조 appid를 모두 읽는다", () => {
    expect(steamAppIds(wikitext)).toEqual(["728880", "1000000", "1000001"]);
  });

  it("숫자 추출과 이름 정리", () => {
    expect(maxNumber("up to 16")).toBe(16);
    expect(maxNumber("")).toBeNull();
    expect(nameVariants("HELLDIVERS™ 2")).toContain("HELLDIVERS 2");
    expect(nameVariants("Sea of Thieves: 2026 Edition")).toContain("Sea of Thieves");
  });
});

describe("ITAD 가격", () => {
  it("원화 판매처만 남기고 싼 순으로 정렬, 역대 최저가를 읽는다", () => {
    const money = (n: number, c = "KRW") => ({ amount: n, amountInt: n, currency: c });
    const [g] = parsePrices([
      {
        id: "abc",
        historyLow: { all: money(8800) },
        deals: [
          { shop: { id: 61, name: "Steam" }, price: money(44000), regular: money(44000), cut: 0, drm: [], url: "https://s" },
          { shop: { id: 16, name: "Epic Game Store" }, price: money(30000), regular: money(44000), cut: 32, drm: [{ id: 1, name: "Epic" }], url: "https://e" },
          { shop: { id: 99, name: "USD Shop" }, price: money(10, "USD"), regular: money(40, "USD"), cut: 75, url: "https://u" },
        ],
      },
    ]);
    expect(g.historyLowKrw).toBe(8800);
    expect(g.deals.map((d) => d.shop)).toEqual(["Epic Game Store", "Steam"]);
    expect(g.deals[0].drm).toEqual(["Epic"]);
  });

  it("원화가 아니면 역대 최저가는 null", () => {
    const [g] = parsePrices([{ id: "x", historyLow: { all: { amount: 7.99, amountInt: 799, currency: "USD" } }, deals: [] }]);
    expect(g.historyLowKrw).toBeNull();
  });
});

describe("SteamSpy", () => {
  it("숨김 데이터(999999)를 빼고 리뷰 수를 합한다", () => {
    expect(
      parseTagList({
        "1": { appid: 1, name: "A", positive: 10, negative: 5 },
        "2": { appid: 999999, name: "hidden", positive: 1, negative: 1 },
      }),
    ).toEqual([{ appid: 1, name: "A", totalReviews: 15 }]);
  });
  it("태그는 표 수가 많은 순", () => {
    expect(topTags({ Indie: 5, "Co-op": 50, Action: 20 }, 2)).toEqual(["Co-op", "Action"]);
    expect(topTags([], 2)).toEqual([]);
  });
});

import { parseSteamInput } from "@/lib/steam/parseInput";
import { parseOwnedGames } from "@/lib/adapters/steamUser";

describe("Steam 입력 해석 (기능 명세 01 3.1)", () => {
  it.each([
    ["76561198000000000", { kind: "steamid", steamId: "76561198000000000" }],
    ["https://steamcommunity.com/profiles/76561198000000000/", { kind: "steamid", steamId: "76561198000000000" }],
    ["https://steamcommunity.com/id/myname/", { kind: "vanity", vanity: "myname" }],
    ["myname", { kind: "vanity", vanity: "myname" }],
    ["https://example.com/x y", { kind: "invalid" }],
    ["  ", { kind: "invalid" }],
  ])("%s", (input, expected) => {
    expect(parseSteamInput(input)).toEqual(expected);
  });
});

describe("보유 게임", () => {
  it("비공개 프로필(빈 response)은 null", () => {
    expect(parseOwnedGames({ response: {} })).toBeNull();
  });
  it("플레이 시간(분)을 읽는다", () => {
    expect(parseOwnedGames({ response: { games: [{ appid: 550, playtime_forever: 7140, playtime_2weeks: 30 }] } })).toEqual([
      { appid: 550, minutes: 7140, minutes2w: 30 },
    ]);
  });
});
