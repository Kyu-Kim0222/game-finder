import { describe, expect, it } from "vitest";
import { finalRotation, planWheel, segmentAt } from "@/lib/minigames/wheel";
import { buildLadder, ladderWinner, trace } from "@/lib/minigames/ladder";
import { JOKER, createOldMaid, discardPairs, drawCard, isOver, targetOf, winnerOf, type OldMaid } from "@/lib/minigames/oldMaid";
import { mulberry32 } from "@/lib/roulette/sim";

describe("🎡 룰렛 (FR-17)", () => {
  it("같은 시드면 같은 결과, 멈춘 각도는 당첨 칸을 가리킨다", () => {
    for (let seed = 1; seed < 200; seed++) {
      const n = 2 + (seed % 7);
      const plan = planWheel(n, seed);
      expect(planWheel(n, seed)).toEqual(plan);
      expect(segmentAt(n, finalRotation(n, plan))).toBe(plan.winner);
    }
  });

  it("칸마다 고르게 당첨된다", () => {
    const wins = [0, 0, 0, 0];
    for (let seed = 1; seed <= 400; seed++) wins[planWheel(4, seed).winner]++;
    for (const w of wins) expect(w).toBeGreaterThan(70);
  });
});

describe("🪜 사다리 (FR-17)", () => {
  it("위 칸과 아래 칸이 하나씩 짝지어지고, 당첨은 정확히 한 명", () => {
    for (let seed = 1; seed < 100; seed++) {
      const cols = 2 + (seed % 7);
      const l = buildLadder(cols, seed);
      const ends = Array.from({ length: cols }, (_, c) => trace(l, c).end);
      expect(new Set(ends).size).toBe(cols);
      expect(ends.filter((e) => e === l.prizeCol)).toHaveLength(1);
      expect(trace(l, ladderWinner(l)).end).toBe(l.prizeCol);
    }
  });

  it("옆 다리끼리 붙어 있지 않다", () => {
    const l = buildLadder(6, 42);
    for (const row of l.rungs) for (const c of row) expect(row.includes(c + 1)).toBe(false);
  });
});

describe("🃏 도둑잡기 (FR-17)", () => {
  const people = [
    { id: "a", name: "가" },
    { id: "b", name: "나" },
    { id: "c", name: "다" },
  ];

  it("짝 버리기: 같은 숫자 두 장씩 버리고 조커는 남긴다", () => {
    const r = discardPairs([
      { id: 1, rank: 3 },
      { id: 2, rank: 3 },
      { id: 3, rank: 3 },
      { id: 4, rank: JOKER },
      { id: 5, rank: 5 },
    ]);
    expect(r.hand.map((c) => c.rank).sort()).toEqual([JOKER, 3, 5]);
    expect(r.pairs).toBe(1);
  });

  it("나눠 줄 때 짝은 이미 버려져 있고, 조커는 딱 한 장", () => {
    const om = createOldMaid(people, 7);
    const all = om.players.flatMap((p) => p.hand);
    expect(all.filter((c) => c.rank === JOKER)).toHaveLength(1);
    for (const p of om.players) {
      const ranks = p.hand.map((c) => c.rank);
      expect(new Set(ranks).size).toBe(ranks.length);
    }
  });

  it("차례가 아니면 못 뽑는다", () => {
    const om = createOldMaid(people, 7);
    const other = om.players.find((_, i) => i !== om.turn)!;
    expect(drawCard(om, other.id, 0)).toBe(om);
  });

  it("끝까지 두면 항상 끝나고, 조커 든 사람이 지고, 이긴 사람이 정해진다", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const group = people.concat(seed % 2 ? [{ id: "d", name: "라" }] : []);
      let om: OldMaid = createOldMaid(group, seed);
      const rng = mulberry32(seed);
      for (let i = 0; i < 500 && !isOver(om); i++) {
        const t = om.players[targetOf(om)];
        om = drawCard(om, om.players[om.turn].id, Math.floor(rng() * t.hand.length));
      }
      expect(isOver(om)).toBe(true);
      const loser = om.players.find((p) => p.id === om.loser)!;
      expect(loser.hand.map((c) => c.rank)).toEqual([JOKER]);
      expect(winnerOf(om)).not.toBeNull();
      expect(winnerOf(om)).not.toBe(om.loser);
    }
  });
});
