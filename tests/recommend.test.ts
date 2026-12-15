import { describe, expect, it } from "vitest";
import { combineTaste, recommend, recommendGroup } from "@/lib/recommend/recommend";
import { matchesFilter, maxPlayersFor } from "@/lib/recommend/filter";
import { DEFAULT_FILTER, PRICE_CAP, filterFromParams, filterToParams, effectiveFilter } from "@/lib/recommend/query";
import { buildIdf, buildTasteVector, isHistoricalLow, wilsonLowerBound, worthWaiting } from "@/lib/recommend/score";
import type { SearchFilter } from "@/lib/types";
import { makeGame } from "./helpers";

const f = (over: Partial<SearchFilter> = {}): SearchFilter => effectiveFilter({ ...DEFAULT_FILTER, ...over });
const none = new Set<number>();

describe("필터 (FR-03)", () => {
  it("수용 기준: 4인·2만원 이하·매우 긍정적 이상만 남는다", () => {
    const ok = makeGame({ multiplayer: { onlineMaxPlayers: 4 }, price: { krw: 20_000 }, reviews: { all: { score: 8 } } });
    const tooFew = makeGame({ multiplayer: { onlineMaxPlayers: 2 } });
    const tooPricey = makeGame({ price: { krw: 20_001 } });
    const lowRated = makeGame({ reviews: { all: { score: 7 } } });
    const filter = f({ players: 4, priceMax: 20_000, minReviewScore: 8 });
    expect([ok, tooFew, tooPricey, lowRated].filter((g) => matchesFilter(g, filter, none))).toEqual([ok]);
  });

  it("인원 정보가 없으면 옵션을 켰을 때만 (2명은 항상 가능)", () => {
    const unknown = makeGame({ multiplayer: { onlineMaxPlayers: null } });
    expect(matchesFilter(unknown, f({ players: 4 }), none)).toBe(false);
    expect(matchesFilter(unknown, f({ players: 4, includeUnknownPlayers: true }), none)).toBe(true);
    expect(matchesFilter(unknown, f({ players: 2 }), none)).toBe(true);
  });

  it("멀티 유형: 로컬만 선택하면 로컬 인원 기준", () => {
    const g = makeGame({ multiplayer: { onlineCoop: true, local: true, onlineMaxPlayers: 8, localMaxPlayers: 2 } });
    expect(maxPlayersFor(g, ["local"])).toBe(2);
    expect(matchesFilter(g, f({ modes: ["local"], players: 4 }), none)).toBe(false);
    expect(matchesFilter(g, f({ modes: ["onlineCoop"], players: 4 }), none)).toBe(true);
  });

  it("한국어·장르·할인·보유 여부", () => {
    const g = makeGame({ appid: 500, korean: { supported: false, audio: false }, genres: ["RPG"], price: { discountPercent: 0 } });
    expect(matchesFilter(g, f({ koreanOnly: true }), none)).toBe(false);
    expect(matchesFilter(g, f({ genres: ["액션"] }), none)).toBe(false);
    expect(matchesFilter(g, f({ onSaleOnly: true }), none)).toBe(false);
    expect(matchesFilter(g, f({ owned: "notOwned" }), new Set([500]))).toBe(false);
    expect(matchesFilter(g, f({ owned: "owned" }), new Set([500]))).toBe(true);
  });

  it("혼자 하기(싱글): 인원수와 상관없이 싱글 게임만 (FR-13)", () => {
    const soloOnly = makeGame({ singleplayer: true, multiplayer: { onlineCoop: false, onlineMaxPlayers: null } });
    const both = makeGame({ singleplayer: true, multiplayer: { onlineCoop: true, onlineMaxPlayers: 2 } });
    const multiOnly = makeGame({ singleplayer: false, multiplayer: { onlineCoop: true, onlineMaxPlayers: 8 } });
    const solo = f({ modes: ["single"], players: 8 });
    expect([soloOnly, both, multiOnly].filter((g) => matchesFilter(g, solo, none))).toEqual([soloOnly, both]);
  });

  it("싱글 + 멀티를 같이 고르면 둘 중 하나만 맞아도 포함, 멀티 쪽은 인원 기준 유지", () => {
    const soloOnly = makeGame({ singleplayer: true, multiplayer: { onlineCoop: false, onlineMaxPlayers: null } });
    const smallCoop = makeGame({ singleplayer: false, multiplayer: { onlineCoop: true, onlineMaxPlayers: 2 } });
    const bigCoop = makeGame({ singleplayer: false, multiplayer: { onlineCoop: true, onlineMaxPlayers: 4 } });
    const mixed = f({ modes: ["single", "onlineCoop"], players: 4 });
    expect([soloOnly, smallCoop, bigCoop].filter((g) => matchesFilter(g, mixed, none))).toEqual([soloOnly, bigCoop]);
  });

  it("기본 조건(멀티)에서는 싱글 전용 게임이 나오지 않는다", () => {
    const soloOnly = makeGame({ singleplayer: true, multiplayer: { onlineCoop: false, onlineMaxPlayers: null } });
    expect(matchesFilter(soloOnly, f(), none)).toBe(false);
  });

  it("가격 끝값은 상한 없음", () => {
    const g = makeGame({ price: { krw: 150_000 } });
    expect(matchesFilter(g, f({ priceMax: PRICE_CAP }), none)).toBe(true);
  });
});

describe("주소창 변환", () => {
  it("혼자 하기도 주소창에 담긴다", () => {
    const p = filterToParams({ ...DEFAULT_FILTER, modes: ["single", "local"] });
    expect(filterFromParams(p).modes).toEqual(["single", "local"]);
  });

  it("왕복하면 같은 조건", () => {
    const filter: SearchFilter = { ...DEFAULT_FILTER, players: 6, genres: ["RPG", "액션"], koreanOnly: true, modes: ["local"], sort: "price" };
    expect(filterFromParams(filterToParams(filter))).toEqual(filter);
  });
  it("잘못된 값은 기본값/범위로", () => {
    const p = new URLSearchParams({ players: "99", modes: "xyz", sort: "bad" });
    const r = filterFromParams(p);
    expect(r.players).toBe(16);
    expect(r.modes).toEqual(DEFAULT_FILTER.modes);
    expect(r.sort).toBe("recommended");
  });
});

describe("점수", () => {
  it("리뷰가 적으면 같은 비율이어도 점수가 낮다", () => {
    expect(wilsonLowerBound(9, 10)).toBeLessThan(wilsonLowerBound(900, 1000));
  });
  it("역대 최저가 / 할인 기다려볼 만함 배지", () => {
    expect(isHistoricalLow(makeGame({ price: { krw: 8800 }, itad: { id: "a", historyLowKrw: 8800 } }))).toBe(true);
    expect(worthWaiting(makeGame({ price: { krw: 44_000 }, itad: { id: "a", historyLowKrw: 8800 } }))).toBe(true);
    expect(worthWaiting(makeGame({ price: { krw: 10_000 }, itad: { id: "a", historyLowKrw: 9000 } }))).toBe(false);
  });
  it("플레이 시간이 긴 게임의 특징이 취향에서 크다", () => {
    const a = makeGame({ appid: 1, genres: ["액션"], tags: ["Survival"] });
    const b = makeGame({ appid: 2, genres: ["RPG"], tags: ["Card Game"] });
    const v = buildTasteVector(
      [{ appid: 1, minutes: 6000, minutes2w: 0 }, { appid: 2, minutes: 60, minutes2w: 0 }],
      new Map([[1, a], [2, b]]),
    );
    expect(v.get("Survival")!).toBeGreaterThan(v.get("Card Game")!);
  });
});

describe("취향 태그", () => {
  it("멀티플레이어 같은 일반 태그는 취향에서 빠지고, 흔한 특징은 가중치가 작다", () => {
    const a = makeGame({ appid: 1, genres: ["액션"], tags: ["Multiplayer", "Survival"] });
    const others = Array.from({ length: 9 }, () => makeGame({ genres: ["액션"], tags: ["Puzzle"] }));
    const all = [a, ...others];
    const v = buildTasteVector([{ appid: 1, minutes: 600, minutes2w: 0 }], new Map(all.map((g) => [g.appid, g])), buildIdf(all));
    expect(v.has("Multiplayer")).toBe(false);
    expect(v.get("Survival")!).toBeGreaterThan(v.get("액션")!);
  });
});

describe("추천 (FR-04, FR-10)", () => {
  const survivalOwned = makeGame({ appid: 10, tags: ["Survival"], genres: ["어드벤처"] });
  const survivalNew = makeGame({ appid: 11, tags: ["Survival"], genres: ["어드벤처"], reviews: { all: { positivePercent: 85 } } });
  const puzzleNew = makeGame({ appid: 12, tags: ["Puzzle"], genres: ["캐주얼"], reviews: { all: { positivePercent: 95 } } });
  const games = [survivalOwned, survivalNew, puzzleNew];

  it("연동 안 하면 평가순에 가깝다", () => {
    const r = recommend(games, DEFAULT_FILTER);
    expect(r.items[0].game.appid).toBe(12);
    expect(r.tasteSummary).toEqual([]);
  });

  it("연동하면 많이 한 장르가 위로, 가진 게임은 따로", () => {
    const r = recommend(games, DEFAULT_FILTER, [{ appid: 10, minutes: 12_000, minutes2w: 60 }]);
    expect(r.items.map((i) => i.game.appid)).toEqual([11, 12]);
    expect(r.items[0].reason).toContain("생존");
    expect(r.ownedShelf.map((i) => i.game.appid)).toEqual([10]);
  });

  it("20개씩 나눠서 준다", () => {
    const many = Array.from({ length: 30 }, () => makeGame());
    const first = recommend(many, DEFAULT_FILTER);
    const second = recommend(many, DEFAULT_FILTER, [], 20);
    expect(first.total).toBe(30);
    expect(first.items).toHaveLength(20);
    expect(second.items).toHaveLength(10);
  });

  it("결과가 없으면 완화 힌트", () => {
    const r = recommend([makeGame({ price: { krw: 35_000 } })], { ...DEFAULT_FILTER, priceMax: 30_000 });
    expect(r.total).toBe(0);
    expect(r.hint).toContain("40,000원");
  });
});

describe("여럿이 함께 (FR-11)", () => {
  const survival = makeGame({ appid: 21, tags: ["Survival"], genres: ["어드벤처"] });
  const puzzle = makeGame({ appid: 22, tags: ["Puzzle"], genres: ["캐주얼"] });
  const horror = makeGame({ appid: 23, tags: ["Horror"], genres: ["액션"] });
  const newSurvival = makeGame({ appid: 24, tags: ["Survival"], genres: ["어드벤처"] });
  const newPuzzle = makeGame({ appid: 25, tags: ["Puzzle"], genres: ["캐주얼"] });
  const games = [survival, puzzle, horror, newSurvival, newPuzzle];
  const a = { name: "가", owned: [{ appid: 21, minutes: 6000, minutes2w: 0 }, { appid: 23, minutes: 60, minutes2w: 0 }] };
  const b = { name: "나", owned: [{ appid: 22, minutes: 6000, minutes2w: 0 }, { appid: 23, minutes: 60, minutes2w: 0 }] };

  it("각자의 취향을 같은 무게로 합친다", () => {
    const v = combineTaste([new Map([["Survival", 1]]), new Map([["Puzzle", 1]]), new Map()]);
    expect(v.get("Survival")).toBeCloseTo(v.get("Puzzle")!);
  });

  it("가진 사람을 알려주고, 추천 이유에 누구 취향인지 쓴다", () => {
    const r = recommendGroup(games, DEFAULT_FILTER, [a, b]);
    const s = r.items.find((i) => i.game.appid === 24)!;
    expect(s.reason).toMatch(/가님이 (특히 )?많이 한 '생존'/);
    expect(r.items.find((i) => i.game.appid === 23)?.owners).toEqual(["가", "나"]);
  });

  it("보유 조건: 아무도 안 가진 게임 / 모두 가진 게임", () => {
    const nobody = recommendGroup(games, DEFAULT_FILTER, [a, b], "nobodyOwns");
    expect(nobody.items.map((i) => i.game.appid).sort()).toEqual([24, 25]);
    const every = recommendGroup(games, DEFAULT_FILTER, [a, b], "everyoneOwns");
    expect(every.items.map((i) => i.game.appid)).toEqual([23]);
  });

  it("모두 가진 게임은 따로 보여준다", () => {
    expect(recommendGroup(games, DEFAULT_FILTER, [a, b]).ownedShelf.map((i) => i.game.appid)).toEqual([23]);
  });
});
