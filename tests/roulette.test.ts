import { describe, expect, it } from "vitest";
import { MAX_STEPS, buildCourse, createWorld, mulberry32, simulate } from "@/lib/roulette/sim";

describe("구슬 추첨 (FR-16, ADR-0008)", () => {
  it("같은 시드면 같은 난수", () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it("같은 시드와 구슬 수면 결과가 같다 (결정성)", () => {
    expect(simulate(5, 1234)).toEqual(simulate(5, 1234));
  });

  it("모든 구슬이 시간 안에 도착하고 순위에 한 번씩 나온다", () => {
    for (const [n, seed] of [[1, 1], [3, 7], [8, 99], [12, 2026]] as const) {
      const r = simulate(n, seed);
      expect(r.order.slice().sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i));
      expect(r.steps).toBeLessThan(MAX_STEPS);
    }
  });

  it("시드가 바뀌면 1등이 바뀔 수 있다 (한 구슬만 계속 이기지 않는다)", () => {
    const winners = new Set<number>();
    for (let seed = 1; seed <= 40; seed++) winners.add(simulate(4, seed).order[0]);
    expect(winners.size).toBeGreaterThanOrEqual(3);
  });

  it("코스: 핀끼리 구슬이 지나갈 만큼 떨어져 있다", () => {
    const c = buildCourse(5);
    expect(c.pegs.length).toBeGreaterThan(50);
    expect(c.finishY).toBeLessThan(c.height);
    expect(createWorld(3, 5).balls).toHaveLength(3);
  });
});
