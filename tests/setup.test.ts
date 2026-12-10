// 테스트 환경이 동작하는지 확인하는 기본 테스트. 기능 테스트는 각 Task에서 추가한다.
import { describe, expect, it } from "vitest";
import type { SearchFilter } from "@/lib/types";

describe("테스트 환경", () => {
  it("@/ 경로 별칭으로 타입을 불러올 수 있다", () => {
    const filter: Pick<SearchFilter, "players"> = { players: 4 };
    expect(filter.players).toBe(4);
  });
});
