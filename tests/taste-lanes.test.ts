// 사람마다 두드러진 취향 반영 (FR-18, ADR-0011)
import { describe, expect, it } from "vitest";
import { interleaveLanes, recommend, recommendGroup, type Recommendation } from "@/lib/recommend/recommend";
import { DEFAULT_FILTER } from "@/lib/recommend/query";
import { signatureFeatures } from "@/lib/recommend/score";
import { makeGame } from "./helpers";

const many = (from: number, n: number, tag: string, percent: number) =>
  Array.from({ length: n }, (_, i) =>
    makeGame({ appid: from + i, tags: [tag], genres: ["액션"], reviews: { all: { positivePercent: percent, total: 50_000 } } }),
  );

describe("두드러진 취향 고르기", () => {
  it("나만 많이 한 종류는 두드러진 취향, 다 같이 많이 한 종류는 아니다", () => {
    const a = new Map([["Roguelike", 0.8], ["Survival", 0.6]]);
    const b = new Map([["Survival", 0.9], ["Puzzle", 0.4]]);
    const c = new Map([["Survival", 0.95]]);
    expect(signatureFeatures(a, [b, c])).toEqual(["Roguelike"]);
    expect(signatureFeatures(b, [a, c])).toEqual(["Puzzle"]);
    expect(signatureFeatures(c, [a, b])).toEqual([]);
  });

  it("비중이 너무 작은 종류는 고르지 않는다", () => {
    expect(signatureFeatures(new Map([["Roguelike", 0.05]]), [new Map()])).toEqual([]);
  });
});

describe("취향 줄 섞기", () => {
  const rec = (appid: number, tag: string): Recommendation => ({
    game: makeGame({ appid, tags: [tag] }),
    score: 1 - appid / 100,
    reason: null,
    badges: [],
  });
  const ranked = [rec(1, "A"), rec(2, "A"), rec(3, "A"), rec(4, "A"), rec(5, "A"), rec(6, "B"), rec(7, "B"), rec(8, "B")];

  it("3칸마다 한 칸을 줄 게임으로 채우고, 줄마다 2개까지, 빠지거나 겹치는 게임이 없다", () => {
    const out = interleaveLanes(ranked, [{ features: ["B"], reason: () => "B 줄" }]);
    expect(out.map((r) => r.game.appid)).toEqual([1, 2, 6, 3, 4, 7, 5, 8]);
    expect(out[2].reason).toBe("B 줄");
    expect(out[7].reason).toBeNull();
    expect(new Set(out.map((r) => r.game.appid)).size).toBe(ranked.length);
  });

  it("줄이 없으면 순서를 바꾸지 않는다", () => {
    expect(interleaveLanes(ranked, [])).toBe(ranked);
  });
});

describe("혼자일 때 골고루 (FR-18)", () => {
  const survival = many(100, 30, "Survival", 97);
  const rogue = many(200, 3, "Roguelike", 85);
  const games = [...survival, ...rogue];
  const owned = [
    { appid: 100, minutes: 60_000, minutes2w: 600 },
    { appid: 200, minutes: 3_000, minutes2w: 0 },
  ];

  it("두 번째로 많이 한 종류도 첫 화면에 나온다", () => {
    const r = recommend(games, DEFAULT_FILTER, owned);
    const firstPage = r.items.map((i) => i.game.appid);
    expect(firstPage.some((id) => id >= 200)).toBe(true);
    const pulled = r.items.find((i) => i.game.appid >= 200)!;
    expect(pulled.reason).toContain("로그라이크");
  });

  it("추천순이 아니면 섞지 않는다", () => {
    const r = recommend(games, { ...DEFAULT_FILTER, sort: "rating" }, owned);
    expect(r.items.every((i) => i.game.appid < 200)).toBe(true);
  });
});

describe("여럿일 때 사람마다 두드러진 취향 (FR-18)", () => {
  const survival = many(300, 30, "Survival", 97);
  const rogue = many(400, 2, "Roguelike", 85);
  const games = [...survival, ...rogue];
  const kyu = { name: "규", owned: [{ appid: 400, minutes: 30_000, minutes2w: 300 }, { appid: 300, minutes: 600, minutes2w: 0 }] };
  const f1 = { name: "철수", owned: [{ appid: 301, minutes: 20_000, minutes2w: 0 }] };
  const f2 = { name: "영희", owned: [{ appid: 302, minutes: 20_000, minutes2w: 0 }] };

  it("한 명만 많이 한 로그라이크도 첫 화면에 들어가고, 누구 몫인지 알려준다", () => {
    const r = recommendGroup(games, DEFAULT_FILTER, [kyu, f1, f2], "nobodyOwns");
    const rogueItem = r.items.find((i) => i.game.appid === 401);
    expect(rogueItem).toBeDefined();
    expect(rogueItem!.reason).toContain("🎯 규님이 특히 많이 한 '로그라이크'");
    expect(r.signatures).toEqual([{ name: "규", features: ["로그라이크"] }]);
  });

  it("Steam을 연결한 사람이 한 명뿐이면 섞지 않는다", () => {
    const r = recommendGroup(games, DEFAULT_FILTER, [f1, { name: "민수", owned: [] }], "nobodyOwns");
    expect(r.items.every((i) => i.game.appid < 400)).toBe(true);
  });
});
