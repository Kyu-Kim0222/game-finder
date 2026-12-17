// 결과 표 한 줄과 인원 칸 문구 (ADR-0013)
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { GameRow } from "@/components/GameRow";
import { playersShort } from "@/lib/format";
import { makeGame } from "./helpers";

describe("인원 칸 짧은 문구", () => {
  it("온라인 최대 인원, 서버 규모, 로컬, 싱글, 모름", () => {
    expect(playersShort(makeGame({ multiplayer: { onlineMaxPlayers: 4 } }))).toBe("최대 4명");
    expect(playersShort(makeGame({ multiplayer: { onlineMaxPlayers: 200 } }))).toBe("서버 200명");
    expect(playersShort(makeGame({ multiplayer: { onlineCoop: false, local: true, onlineMaxPlayers: null, localMaxPlayers: 2 } }))).toBe("로컬 2명");
    expect(playersShort(makeGame({ singleplayer: true, multiplayer: { onlineCoop: false } }))).toBe("싱글");
    expect(playersShort(makeGame({ multiplayer: { onlineMaxPlayers: null } }))).toBe("정보 없음");
  });
});

describe("결과 표 한 줄", () => {
  it("할인 중이면 할인율·원래 가격·역대 최저를 보여준다", () => {
    const g = makeGame({
      name: "딥 락",
      price: { krw: 9_600, initialKrw: 32_000, discountPercent: 70 },
      reviews: { all: { desc: "압도적으로 긍정적", positivePercent: 97 } },
      itad: { historyLowKrw: 9_600 } as never,
    });
    const html = renderToStaticMarkup(<GameRow item={{ game: g, score: 1, reason: "많이 하신 '협동' 게임과 비슷해요", badges: ["historicalLow"] } as never} />);
    expect(html).toContain("딥 락");
    expect(html).toContain("-70%");
    expect(html).toContain("₩32,000</p>");
    expect(html).toContain("₩9,600");
    expect(html).toContain("역대 최저 ₩9,600");
    expect(html).toContain("width:97%");
    expect(html).toContain("역대 최저가");
    expect(html).toContain(`/game/${g.appid}`);
  });

  it("할인이 없으면 줄표, 무료면 무료", () => {
    const html = renderToStaticMarkup(<GameRow item={{ game: makeGame({ price: { krw: 0, initialKrw: 0, isFree: true } }), reason: null, badges: [] } as never} />);
    expect(html).toContain("—");
    expect(html).toContain("무료");
  });
});
