import { describe, expect, it } from "vitest";
import { FALSE_START, TIMEOUT, createReaction, reactionDone, reactionNoWinner, reactionOrder, recordReaction } from "@/lib/minigames/reaction";
import { createUpDown, guess, middleOf, upDownOrder } from "@/lib/minigames/upDown";

const people = [
  { id: "a", name: "가" },
  { id: "b", name: "나" },
  { id: "c", name: "다" },
];

describe("⚡ 반응속도 대결", () => {
  it("같은 시드면 같은 대기 시간 (1.8~5초)", () => {
    const r = createReaction(people, 5);
    expect(createReaction(people, 5).waitMs).toBe(r.waitMs);
    expect(r.waitMs).toBeGreaterThanOrEqual(1800);
    expect(r.waitMs).toBeLessThan(5000);
  });

  it("빠른 순, 부정 출발은 맨 뒤, 한 번만 기록", () => {
    let r = createReaction(people, 1);
    r = recordReaction(r, "a", 320);
    r = recordReaction(r, "b", FALSE_START);
    r = recordReaction(r, "c", 250);
    r = recordReaction(r, "c", 100); // 두 번째는 무시
    expect(reactionDone(r)).toBe(true);
    expect(reactionOrder(r)).toEqual([2, 0, 1]);
    expect(recordReaction(r, "x", 1)).toBe(r);
  });

  it("모두 부정 출발이나 시간 초과면 이긴 사람이 없다", () => {
    let r = createReaction(people.slice(0, 2), 1);
    r = recordReaction(recordReaction(r, "a", FALSE_START), "b", TIMEOUT + 100);
    expect(reactionNoWinner(r)).toBe(true);
  });
});

describe("🔢 업다운", () => {
  it("업/다운으로 범위가 좁아지고 맞힌 사람이 이긴다", () => {
    let ud = createUpDown(people, 3);
    for (let i = 0; i < 20 && !ud.winner; i++) ud = guess(ud, ud.players[ud.turn].id, middleOf(ud));
    expect(ud.winner).not.toBeNull();
    expect(ud.guesses.at(-1)?.n).toBe(ud.secret);
    expect(upDownOrder(ud)[0]).toBe(ud.players.findIndex((p) => p.id === ud.winner));
  });

  it("차례가 아니거나 범위 밖이면 무시", () => {
    const ud = createUpDown(people, 3);
    expect(guess(ud, "b", 50)).toBe(ud);
    expect(guess(ud, "a", 0)).toBe(ud);
    expect(guess(ud, "a", 101)).toBe(ud);
  });

  it("비밀 숫자는 1~100, 시드마다 다양", () => {
    const secrets = new Set(Array.from({ length: 50 }, (_, i) => createUpDown(people, i + 1).secret));
    for (const s of secrets) expect(s >= 1 && s <= 100).toBe(true);
    expect(secrets.size).toBeGreaterThan(25);
  });
});
