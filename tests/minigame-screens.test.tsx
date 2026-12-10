// 미니게임 화면이 상태별로 문제없이 그려지는지 (서버 렌더로 확인)
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ReactionGame } from "@/components/minigames/ReactionGame";
import { UpDownGame } from "@/components/minigames/UpDownGame";
import { OldMaidGame } from "@/components/minigames/OldMaidGame";
import { LadderGame } from "@/components/minigames/LadderGame";
import { createReaction, recordReaction, FALSE_START } from "@/lib/minigames/reaction";
import { createUpDown, guess } from "@/lib/minigames/upDown";
import { createOldMaid } from "@/lib/minigames/oldMaid";

const people = [
  { id: "a", name: "가" },
  { id: "b", name: "나" },
];
const balls = people.map((p, i) => ({ appid: i + 1, name: `게임${i + 1}`, headerImage: "", by: p.name }));
const noop = () => {};

describe("미니게임 화면", () => {
  it("반응속도: 참가자는 빨간불, 구경하는 사람과 결과", () => {
    const r = createReaction(people, 1);
    expect(renderToStaticMarkup(<ReactionGame reaction={r} myId="a" onReact={noop} />)).toContain("빨간불");
    expect(renderToStaticMarkup(<ReactionGame reaction={r} myId="zz" onReact={noop} />)).toContain("구경 중");
    const done = recordReaction(recordReaction(r, "a", 231), "b", FALSE_START);
    const html = renderToStaticMarkup(<ReactionGame reaction={done} myId="a" onReact={noop} />);
    expect(html).toContain("231ms");
    expect(html).toContain("부정 출발");
  });

  it("업다운: 내 차례면 입력칸, 아니면 기다림, 맞히면 정답", () => {
    let ud = createUpDown(people, 2);
    expect(renderToStaticMarkup(<UpDownGame ud={ud} myId="a" onGuess={noop} />)).toContain("내 차례");
    expect(renderToStaticMarkup(<UpDownGame ud={ud} myId="b" onGuess={noop} />)).toContain("고르는 중");
    ud = guess(ud, "a", ud.secret);
    expect(renderToStaticMarkup(<UpDownGame ud={ud} myId="b" onGuess={noop} />)).toContain("정답");
  });

  it("도둑잡기·사다리도 그려진다", () => {
    const om = createOldMaid(people, 3);
    expect(renderToStaticMarkup(<OldMaidGame om={om} balls={balls} myId={om.players[om.turn].id} onDraw={noop} />)).toContain("내 차례");
    expect(renderToStaticMarkup(<LadderGame balls={balls} seed={5} />)).toContain("<svg");
  });
});
