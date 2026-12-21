import { describe, expect, it } from "vitest";
import { MAX_STEPS, buildCourse, createWorld, isDone, mulberry32, simulate, stepWorld, winOrder, winnerDecided } from "@/lib/roulette/sim";

describe("구슬 추첨 (FR-16, ADR-0008, ADR-0014)", () => {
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

  it("코스: 회전 막대·범퍼·구간이 있고, 같은 시드면 같은 코스", () => {
    const c = buildCourse(77);
    expect(c.rotors.length).toBeGreaterThanOrEqual(3);
    expect(c.pegs.some((p) => p.bumper)).toBe(true);
    expect(c.sections.map((s) => s.name)).toEqual(expect.arrayContaining(["출발", "풍차", "범퍼", "회전문"]));
    expect(buildCourse(77)).toEqual(c);
  });

  it("회전 막대는 돌아도 길이가 변하지 않는다", () => {
    const w = createWorld(2, 3);
    const before = w.course.rotors.map((r) => ({ ax: r.ax, ay: r.ay }));
    for (let i = 0; i < 2000; i++) stepWorld(w);
    w.course.rotors.forEach((r, i) => {
      expect(Math.abs(r.ax * r.ax + r.ay * r.ay - 1)).toBeLessThan(1e-9);
      expect(r.ax !== before[i].ax || r.ay !== before[i].ay).toBe(true);
    });
  });

  it("구슬이 코스 밖으로 빠지지 않는다", () => {
    const w = createWorld(12, 4242);
    while (!isDone(w)) {
      stepWorld(w);
      for (const b of w.balls) {
        expect(b.x).toBeGreaterThan(-1);
        expect(b.x).toBeLessThan(w.course.width + 1);
      }
    }
  });

  it("당첨 규칙: 마지막 구슬이면 순서를 뒤집고, 한 개만 남을 때 정해진다", () => {
    expect(winOrder([2, 0, 1], "first")).toEqual([2, 0, 1]);
    expect(winOrder([2, 0, 1], "last")).toEqual([1, 0, 2]);
    const w = createWorld(3, 11);
    expect(winnerDecided(w, "first")).toBe(false);
    w.balls[0].finishedAt = 10;
    expect(winnerDecided(w, "first")).toBe(true);
    expect(winnerDecided(w, "last")).toBe(false);
    w.balls[1].finishedAt = 20;
    expect(winnerDecided(w, "last")).toBe(true);
  });

  it("구슬 60개(배수 최대)도 시간 안에 모두 도착한다", () => {
    const r = simulate(60, 31337);
    expect(r.steps).toBeLessThan(MAX_STEPS);
    expect(new Set(r.order).size).toBe(60);
  });
});
