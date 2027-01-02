import { describe, expect, it } from "vitest";
import {
  MAX_MARBLES,
  MAX_MEMBERS,
  clampMultiplier,
  ballsFromPicks,
  initialRoom,
  isRoomCode,
  makeRoomCode,
  oldMaidOrder,
  duelOrder,
  pickersByGame,
  roomReducer,
  type RoomAction,
  type RoomGame,
  type RoomState,
} from "@/lib/room/state";

const game = (appid: number): RoomGame => ({
  appid,
  name: `게임${appid}`,
  headerImage: "",
  priceKrw: 10_000,
  discountPercent: 0,
  reviewDesc: "매우 긍정적",
  playersText: "온라인 최대 4명",
});
const run = (actions: RoomAction[], s: RoomState = initialRoom("ABCDEF")) => actions.reduce(roomReducer, s);
const threeFriends: RoomAction[] = [
  { type: "join", id: "host", name: "방장", host: true },
  { type: "join", id: "f1", name: "친구1" },
  { type: "join", id: "f2", name: "친구2" },
  { type: "setCandidates", query: "players=3", candidates: [game(1), game(2), game(3)] },
];

describe("같이 고르기 방 (FR-14, FR-15)", () => {
  it("방 코드는 헷갈리는 글자 없이 6자", () => {
    const code = makeRoomCode();
    expect(isRoomCode(code)).toBe(true);
    expect(isRoomCode("ABC0O1")).toBe(false);
  });

  it("셋이 하나씩 고르면 구슬 3개, 같은 게임을 고르면 그 게임 구슬이 늘어난다", () => {
    const s = run([
      ...threeFriends,
      { type: "pick", id: "host", appid: 1 },
      { type: "pick", id: "f1", appid: 2 },
      { type: "pick", id: "f2", appid: 2 },
    ]);
    expect(ballsFromPicks(s).map((b) => b.appid)).toEqual([1, 2, 2]);
    expect(pickersByGame(s).get(2)).toEqual(["친구1", "친구2"]);
  });

  it("여럿일 때는 하나만: 다른 게임을 누르면 바뀌고, 같은 걸 다시 누르면 취소", () => {
    let s = run([...threeFriends, { type: "pick", id: "f1", appid: 1 }, { type: "pick", id: "f1", appid: 3 }]);
    expect(s.picks.f1).toEqual([3]);
    s = roomReducer(s, { type: "pick", id: "f1", appid: 3 });
    expect(s.picks.f1).toEqual([]);
  });

  it("혼자일 때는 여러 개를 골라 추첨할 수 있다", () => {
    const s = run([
      { type: "join", id: "host", name: "나", host: true },
      { type: "setCandidates", query: "", candidates: [game(1), game(2), game(3)] },
      { type: "pick", id: "host", appid: 1 },
      { type: "pick", id: "host", appid: 3 },
    ]);
    expect(s.picks.host).toEqual([1, 3]);
  });

  it("후보를 다시 찾으면 선택이 지워진다", () => {
    const s = run([...threeFriends, { type: "pick", id: "f1", appid: 1 }, { type: "setCandidates", query: "x", candidates: [game(9)] }]);
    expect(s.picks).toEqual({});
    expect(s.phase).toBe("picking");
  });

  it("사람마다 두드러진 취향을 모두에게 같이 보여준다 (FR-18)", () => {
    const s = run([
      ...threeFriends,
      { type: "setCandidates", query: "x", candidates: [game(9)], basis: "all", signatures: [{ name: "친구1", features: ["로그라이크", "덱빌딩", "넘침"] }] },
    ]);
    expect(s.signatures).toEqual([{ name: "친구1", features: ["로그라이크", "덱빌딩"] }]);
    expect(run([...threeFriends]).signatures).toEqual([]);
  });

  it("후보에 없는 게임은 고를 수 없다", () => {
    const s = run([...threeFriends, { type: "pick", id: "f1", appid: 999 }]);
    expect(s.picks.f1).toBeUndefined();
  });

  it("나가도 선택은 남고 '나감'으로 표시, 다시 들어오면 같은 사람", () => {
    let s = run([...threeFriends, { type: "pick", id: "f1", appid: 2 }, { type: "leave", id: "f1" }]);
    expect(s.members.find((m) => m.id === "f1")?.online).toBe(false);
    expect(s.picks.f1).toEqual([2]);
    s = roomReducer(s, { type: "join", id: "f1", name: "친구1" });
    expect(s.members.filter((m) => m.id === "f1")).toHaveLength(1);
    expect(s.members.find((m) => m.id === "f1")?.online).toBe(true);
  });

  it(`최대 ${MAX_MEMBERS}명`, () => {
    const joins: RoomAction[] = Array.from({ length: MAX_MEMBERS + 2 }, (_, i) => ({ type: "join", id: `m${i}`, name: `m${i}` }));
    expect(run(joins).members).toHaveLength(MAX_MEMBERS);
  });

  it("이름은 다듬고, 비어 있으면 기본 이름", () => {
    const s = run([{ type: "join", id: "a", name: "   " }, { type: "join", id: "b", name: "아주아주아주아주긴이름입니다" }]);
    expect(s.members[0].name).toBe("친구1");
    expect(s.members[1].name.length).toBeLessThanOrEqual(12);
  });
});

describe("방에서 Steam 연결 (FR-11)", () => {
  it("연결 요약만 상태에 남고, 해제하면 지워진다. 후보를 찾은 기준도 남는다", () => {
    let s = run([...threeFriends, { type: "linkSteam", id: "f1", steam: { nickname: "토끼하이", games: 113 } }]);
    expect(s.members.find((m) => m.id === "f1")?.steam).toEqual({ nickname: "토끼하이", games: 113 });
    s = roomReducer(s, { type: "linkSteam", id: "f1", steam: null });
    expect(s.members.find((m) => m.id === "f1")?.steam).toBeNull();
    s = roomReducer(s, { type: "setCandidates", query: "", candidates: [game(1)], basis: "all" });
    expect(s.basis).toBe("all");
  });
});

describe("추첨 흐름 (FR-16)", () => {
  it("아무도 안 고르면 시작 안 됨, 고르면 시작 → 끝 → 다시 추첨하면 회차 증가", () => {
    let s = run(threeFriends);
    expect(roomReducer(s, { type: "startSpin", seed: 1 }).phase).toBe("picking");
    s = run([{ type: "pick", id: "f2", appid: 3 }, { type: "startSpin", seed: 7 }], s);
    expect(s.phase).toBe("spinning");
    expect(s.spin).toMatchObject({ seed: 7, round: 1 });
    s = run([{ type: "finish" }, { type: "startSpin", seed: 8 }], s);
    expect(s.spin?.round).toBe(2);
  });

  it("추첨 중에는 고를 수 없고, 다시 고르기를 하면 선택이 지워진다", () => {
    let s = run([...threeFriends, { type: "pick", id: "f1", appid: 1 }, { type: "startSpin", seed: 1 }]);
    expect(roomReducer(s, { type: "pick", id: "f2", appid: 2 }).picks.f2).toBeUndefined();
    s = run([{ type: "finish" }, { type: "resetPicks" }], s);
    expect(s).toMatchObject({ phase: "picking", picks: {}, spin: null });
  });
});

describe("구슬 배수와 당첨 규칙 (FR-16, ADR-0014)", () => {
  const two = [...threeFriends, { type: "pick", id: "host", appid: 1 }, { type: "pick", id: "f1", appid: 2 }] as RoomAction[];

  it("배수 4면 게임마다 구슬 4개씩, 규칙도 함께 보낸다", () => {
    const s = run([...two, { type: "startSpin", seed: 5, multiplier: 4, winRule: "last" }]);
    expect(s.spin?.balls).toHaveLength(8);
    expect(s.spin?.balls.filter((b) => b.appid === 1)).toHaveLength(4);
    expect(s.spin).toMatchObject({ multiplier: 4, winRule: "last" });
  });

  it("기본은 ×1, 먼저 들어온 구슬", () => {
    const s = run([...two, { type: "startSpin", seed: 5 }]);
    expect(s.spin).toMatchObject({ multiplier: 1, winRule: "first" });
    expect(s.spin?.balls).toHaveLength(2);
  });

  it("배수는 1 이상, 전체 구슬이 상한을 넘지 않게 줄인다", () => {
    expect(clampMultiplier(0, 3)).toBe(1);
    expect(clampMultiplier(10, 3)).toBe(10);
    expect(clampMultiplier(10, 8)).toBe(Math.floor(MAX_MARBLES / 8));
    expect(clampMultiplier(Number.NaN, 2)).toBe(1);
  });

  it("다른 미니게임에는 배수가 붙지 않는다", () => {
    const s = run([...two, { type: "startSpin", seed: 5, kind: "wheel", multiplier: 4 }]);
    expect(s.spin?.balls).toHaveLength(2);
  });
});

describe("미니게임 고르기 (FR-17)", () => {
  const picked = [...threeFriends, { type: "pick", id: "host", appid: 1 }, { type: "pick", id: "f1", appid: 2 }, { type: "pick", id: "f2", appid: 2 }] as RoomAction[];

  it("룰렛·사다리는 구슬과 같은 방식으로 고른 것마다 한 칸", () => {
    const s = run([...picked, { type: "startSpin", seed: 3, kind: "wheel" }]);
    expect(s.spin).toMatchObject({ kind: "wheel", seed: 3 });
    expect(s.spin?.balls).toHaveLength(3);
  });

  it("도둑잡기: 고른 사람마다 한 명씩, 차례대로 뽑다 보면 끝나고 순위가 나온다", () => {
    let s = run([...picked, { type: "startSpin", seed: 9, kind: "oldMaid" }]);
    expect(s.spin?.balls.map((b) => b.by)).toEqual(["방장", "친구1", "친구2"]);
    for (let i = 0; i < 300 && s.phase === "spinning"; i++) {
      const om = s.oldMaid!;
      s = roomReducer(s, { type: "omDraw", id: om.players[om.turn].id, index: 0 });
    }
    expect(s.phase).toBe("done");
    expect(oldMaidOrder(s)).toHaveLength(3);
  });

  it("도둑잡기는 2명 이상 골라야 시작", () => {
    const s = run([...threeFriends, { type: "pick", id: "f1", appid: 1 }, { type: "startSpin", seed: 1, kind: "oldMaid" }]);
    expect(s.phase).toBe("picking");
  });

  it("차례가 아닌 사람이 뽑으면 무시", () => {
    const s = run([...picked, { type: "startSpin", seed: 9, kind: "oldMaid" }]);
    const notTurn = s.oldMaid!.players.find((_, i) => i !== s.oldMaid!.turn)!.id;
    expect(roomReducer(s, { type: "omDraw", id: notTurn, index: 0 })).toBe(s);
  });
});

describe("겨루기 미니게임: 반응속도·업다운 (FR-17)", () => {
  const picked = [...threeFriends, { type: "pick", id: "host", appid: 1 }, { type: "pick", id: "f1", appid: 2 }, { type: "pick", id: "f2", appid: 3 }] as RoomAction[];

  it("반응속도: 모두 누르면 끝나고 가장 빠른 사람이 1등", () => {
    const s = run([
      ...picked,
      { type: "startSpin", seed: 4, kind: "reaction" },
      { type: "react", id: "host", ms: 400 },
      { type: "react", id: "f1", ms: 210 },
      { type: "react", id: "f2", ms: -1 },
    ]);
    expect(s.phase).toBe("done");
    expect(duelOrder(s)?.[0]).toBe(1);
  });

  it("업다운: 맞힌 사람이 이긴다", () => {
    let s = run([...picked, { type: "startSpin", seed: 4, kind: "upDown" }]);
    for (let i = 0; i < 30 && s.phase === "spinning"; i++) {
      const ud = s.upDown!;
      s = roomReducer(s, { type: "udGuess", id: ud.players[ud.turn].id, n: Math.floor((ud.low + ud.high) / 2) });
    }
    expect(s.phase).toBe("done");
    const order = duelOrder(s)!;
    expect(s.spin!.balls[order[0]].by).toBe(s.upDown!.players.find((p) => p.id === s.upDown!.winner)!.name);
  });
});
