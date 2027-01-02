// 같이 고르기 방 상태 (FR-14~16, 기능 명세 05, Plan.md 11절). 순수 함수.
// 방장 브라우저만 이 reducer로 상태를 바꾸고, 바뀐 상태 전체를 참여자에게 보낸다 (ADR-0007).
import { createOldMaid, drawCard, isOver, type OldMaid } from "@/lib/minigames/oldMaid";
import { createReaction, reactionDone, reactionNoWinner, reactionOrder, recordReaction, type Reaction } from "@/lib/minigames/reaction";
import { createUpDown, guess, upDownOrder, type UpDown } from "@/lib/minigames/upDown";

export const MAX_MEMBERS = 8;
export const MAX_CANDIDATES = 20;
/** 혼자일 때 고를 수 있는 최대 개수 */
export const MAX_SOLO_PICKS = 12;
const NAME_MAX = 12;

/** 후보 카드에 필요한 값만 (보내는 데이터를 작게) */
export type RoomGame = {
  appid: number;
  name: string;
  headerImage: string;
  priceKrw: number;
  discountPercent: number;
  reviewDesc: string;
  playersText: string;
  /** 취향 기준 추천 이유 (Steam 연결 시) */
  reason?: string | null;
  /** 이 게임을 가진 사람 (모두의 Steam 합치기 모드, FR-11) */
  owners?: string[];
};

/** 방에서 보이는 Steam 연결 요약. 보유 게임 목록 자체는 방장 브라우저에만 둔다 */
export type SteamSummary = { nickname: string; games: number };
export type Member = { id: string; name: string; host: boolean; online: boolean; steam?: SteamSummary | null };
/** 후보를 찾을 때 취향 기준 (FR-11) */
export type TasteBasis = "none" | "host" | "all";
export type Phase = "setup" | "picking" | "spinning" | "done";
export type SpinBall = { appid: number; name: string; headerImage: string; by: string };
/** 구슬 추첨 당첨 규칙 (ADR-0014): 먼저 들어온 구슬 / 마지막에 들어온 구슬 */
export type WinRule = "first" | "last";
/** 구슬 배수: 고른 게임마다 구슬을 이만큼 넣는다 */
export const MARBLE_MULTIPLIERS = [1, 2, 3, 4, 5, 10] as const;
/** 구슬이 너무 많으면 코스가 막히므로 전체 개수에 상한을 둔다 */
export const MAX_MARBLES = 60;
/** 미니게임 (FR-17): 구슬·룰렛·사다리는 게임을 뽑고, 도둑잡기는 이긴 사람의 게임을 한다 */
export type DrawKind = "marble" | "wheel" | "ladder" | "oldMaid" | "reaction" | "upDown";
/** 사람끼리 겨루는 미니게임 (이긴 사람이 고른 게임) */
export const DUEL_KINDS: DrawKind[] = ["oldMaid", "reaction", "upDown"];
export const isDuel = (k: DrawKind | undefined) => !!k && DUEL_KINDS.includes(k);
export const DRAW_KINDS: { kind: DrawKind; label: string; help: string }[] = [
  { kind: "marble", label: "🎱 구슬 추첨", help: "구슬이 굴러 먼저 들어온 게임" },
  { kind: "wheel", label: "🎡 룰렛", help: "돌림판이 멈춘 칸의 게임" },
  { kind: "ladder", label: "🪜 사다리", help: "사다리를 타고 당첨에 닿은 게임" },
  { kind: "oldMaid", label: "🃏 도둑잡기", help: "카드를 먼저 다 턴 사람이 고른 게임 (2명 이상)" },
  { kind: "reaction", label: "⚡ 반응속도", help: "화면이 초록으로 바뀌면 제일 빨리 누른 사람이 고른 게임 (2명 이상)" },
  { kind: "upDown", label: "🔢 업다운", help: "1~100 비밀 숫자를 차례대로 불러 맞힌 사람이 고른 게임 (2명 이상)" },
];

export type RoomState = {
  code: string;
  members: Member[];
  phase: Phase;
  /** 방장이 정한 검색 조건 (주소창 형식) */
  query: string;
  /** 후보를 찾은 취향 기준 */
  basis?: TasteBasis;
  /** 모두의 Steam 합치기일 때 사람마다 두드러진 취향 (FR-18) */
  signatures?: { name: string; features: string[] }[];
  candidates: RoomGame[];
  /** 참여자 ID → 고른 appid 목록 (여럿이면 1개, 혼자면 여러 개) */
  picks: Record<string, number[]>;
  /** 진행 중이거나 끝난 미니게임. balls는 고른 것마다 하나(도둑잡기는 사람마다 하나) */
  spin: { kind?: DrawKind; seed: number; balls: SpinBall[]; round: number; winRule?: WinRule; multiplier?: number } | null;
  /** 도둑잡기 진행 상태 (방장이 규칙대로 바꾼다) */
  oldMaid?: OldMaid | null;
  /** 반응속도 대결 진행 상태 */
  reaction?: Reaction | null;
  /** 업다운 진행 상태 */
  upDown?: UpDown | null;
};

export type RoomAction =
  | { type: "join"; id: string; name: string; host?: boolean }
  | { type: "leave"; id: string }
  | { type: "setCandidates"; query: string; candidates: RoomGame[]; basis?: TasteBasis; signatures?: { name: string; features: string[] }[] }
  | { type: "linkSteam"; id: string; steam: SteamSummary | null }
  | { type: "pick"; id: string; appid: number }
  | { type: "startSpin"; seed: number; kind?: DrawKind; multiplier?: number; winRule?: WinRule }
  | { type: "omDraw"; id: string; index: number }
  | { type: "react"; id: string; ms: number }
  | { type: "udGuess"; id: string; n: number }
  | { type: "finish" }
  | { type: "resetPicks" };

/** 방 코드: 헷갈리는 글자(0,O,1,I,L) 없이 6자 */
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function makeRoomCode(random: () => number = Math.random): string {
  return Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(random() * CODE_CHARS.length)]).join("");
}
export const isRoomCode = (s: string) => new RegExp(`^[${CODE_CHARS}]{6}$`).test(s);

export function cleanName(name: string, fallback: string): string {
  const n = name.replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
  return n || fallback;
}

export function initialRoom(code: string): RoomState {
  return { code, members: [], phase: "setup", query: "", candidates: [], picks: {}, spin: null };
}

const onlineCount = (s: RoomState) => s.members.filter((m) => m.online).length;
/** 지금 혼자인지 (혼자면 여러 개를 고를 수 있다) */
export const isSolo = (s: RoomState) => onlineCount(s) <= 1;

/** 고른 것으로 구슬 목록을 만든다: 참여자 순서대로, 한 번 고를 때마다 구슬 1개 */
/** 구슬 배수를 허용 범위로 맞춘다: 1 이상, 전체가 MAX_MARBLES를 넘지 않게 */
export function clampMultiplier(m: number | undefined, base: number): number {
  const n = Number.isFinite(m) ? Math.floor(m as number) : 1;
  const cap = base > 0 ? Math.max(1, Math.floor(MAX_MARBLES / base)) : 1;
  return Math.min(Math.max(1, n), cap);
}

export function ballsFromPicks(s: RoomState): SpinBall[] {
  const byId = new Map(s.candidates.map((g) => [g.appid, g]));
  const balls: SpinBall[] = [];
  for (const m of s.members) {
    for (const appid of s.picks[m.id] ?? []) {
      const g = byId.get(appid);
      if (g) balls.push({ appid, name: g.name, headerImage: g.headerImage, by: m.name });
    }
  }
  return balls;
}

/** 도둑잡기 참가자: 접속 중이고 게임을 고른 사람, 각자 첫 번째로 고른 게임 */
export function oldMaidEntries(s: RoomState): { member: Member; ball: SpinBall }[] {
  const byId = new Map(s.candidates.map((g) => [g.appid, g]));
  return s.members.flatMap((m) => {
    const g = m.online ? byId.get((s.picks[m.id] ?? [])[0]) : undefined;
    return g ? [{ member: m, ball: { appid: g.appid, name: g.name, headerImage: g.headerImage, by: m.name } }] : [];
  });
}

/** 겨루기 미니게임의 순위(구슬 번호). 아직 안 끝났거나 이긴 사람이 없으면 null */
export function duelOrder(s: RoomState): number[] | null {
  const kind = s.spin?.kind;
  if (kind === "oldMaid") return oldMaidOrder(s);
  if (kind === "reaction" && s.reaction) return reactionDone(s.reaction) && !reactionNoWinner(s.reaction) ? reactionOrder(s.reaction) : null;
  if (kind === "upDown" && s.upDown) return s.upDown.winner ? upDownOrder(s.upDown) : null;
  return null;
}

/** 도둑잡기 결과 순위(구슬 번호): 먼저 턴 순서, 조커 든 사람이 마지막 */
export function oldMaidOrder(s: RoomState): number[] | null {
  const om = s.oldMaid;
  if (!om || !s.spin || !isOver(om)) return null;
  const ids = [...om.finished, ...(om.loser ? [om.loser] : [])];
  return ids.map((id) => om.players.findIndex((p) => p.id === id)).filter((i) => i >= 0);
}

/** 누가 어떤 게임을 골랐는지: appid → 이름 목록 */
export function pickersByGame(s: RoomState): Map<number, string[]> {
  const out = new Map<number, string[]>();
  for (const m of s.members) for (const appid of s.picks[m.id] ?? []) out.set(appid, [...(out.get(appid) ?? []), m.name]);
  return out;
}

export function roomReducer(s: RoomState, a: RoomAction): RoomState {
  switch (a.type) {
    case "join": {
      const existing = s.members.find((m) => m.id === a.id);
      const name = cleanName(a.name, `친구${s.members.length + 1}`);
      if (existing) return { ...s, members: s.members.map((m) => (m.id === a.id ? { ...m, name, online: true } : m)) };
      if (onlineCount(s) >= MAX_MEMBERS) return s;
      return { ...s, members: [...s.members, { id: a.id, name, host: !!a.host, online: true }] };
    }
    case "linkSteam": {
      const steam = a.steam ? { nickname: cleanName(a.steam.nickname, "Steam"), games: Math.max(0, Math.floor(a.steam.games)) } : null;
      return { ...s, members: s.members.map((m) => (m.id === a.id ? { ...m, steam } : m)) };
    }
    case "leave":
      return { ...s, members: s.members.map((m) => (m.id === a.id ? { ...m, online: false } : m)) };
    case "setCandidates":
      return {
        ...s,
        query: a.query,
        basis: a.basis ?? "none",
        signatures: (a.signatures ?? []).slice(0, 8).map((x) => ({ name: String(x.name).slice(0, 12), features: x.features.slice(0, 2).map((f) => String(f).slice(0, 30)) })),
        candidates: a.candidates.slice(0, MAX_CANDIDATES),
        picks: {},
        spin: null,
        oldMaid: null,
        reaction: null,
        upDown: null,
        phase: a.candidates.length > 0 ? "picking" : "setup",
      };
    case "pick": {
      if (s.phase !== "picking" || !s.candidates.some((g) => g.appid === a.appid)) return s;
      if (!s.members.some((m) => m.id === a.id)) return s;
      const mine = s.picks[a.id] ?? [];
      let next: number[];
      if (mine.includes(a.appid)) next = mine.filter((x) => x !== a.appid);
      else if (isSolo(s)) next = mine.length >= MAX_SOLO_PICKS ? mine : [...mine, a.appid];
      else next = [a.appid];
      return { ...s, picks: { ...s.picks, [a.id]: next } };
    }
    case "startSpin": {
      if (s.phase !== "picking" && s.phase !== "done") return s;
      const kind = a.kind ?? "marble";
      const round = (s.spin?.round ?? 0) + 1;
      const seed = a.seed >>> 0;
      const cleared = { oldMaid: null, reaction: null, upDown: null };
      if (isDuel(kind)) {
        const entries = oldMaidEntries(s);
        if (entries.length < 2) return s;
        const people = entries.map((e) => ({ id: e.member.id, name: e.member.name }));
        const next: RoomState = { ...s, ...cleared, phase: "spinning", spin: { kind, seed, balls: entries.map((e) => e.ball), round } };
        if (kind === "reaction") return { ...next, reaction: createReaction(people, seed) };
        if (kind === "upDown") return { ...next, upDown: createUpDown(people, seed) };
        const oldMaid = createOldMaid(people, seed);
        return { ...next, oldMaid, phase: isOver(oldMaid) ? "done" : "spinning" };
      }
      const picked = ballsFromPicks(s);
      if (picked.length === 0) return s;
      if (kind !== "marble") return { ...s, ...cleared, phase: "spinning", spin: { kind, seed, balls: picked, round } };
      // 구슬 추첨: 고른 게임마다 배수만큼 구슬을 넣고, 당첨 규칙을 함께 보낸다 (ADR-0014)
      const multiplier = clampMultiplier(a.multiplier, picked.length);
      const balls = picked.flatMap((b) => Array.from({ length: multiplier }, () => b));
      const winRule: WinRule = a.winRule === "last" ? "last" : "first";
      return { ...s, ...cleared, phase: "spinning", spin: { kind, seed, balls, round, winRule, multiplier } };
    }
    case "omDraw": {
      if (s.phase !== "spinning" || !s.oldMaid) return s;
      const oldMaid = drawCard(s.oldMaid, a.id, a.index);
      if (oldMaid === s.oldMaid) return s;
      return { ...s, oldMaid, phase: isOver(oldMaid) ? "done" : "spinning" };
    }
    case "react": {
      if (s.phase !== "spinning" || !s.reaction) return s;
      const reaction = recordReaction(s.reaction, a.id, a.ms);
      if (reaction === s.reaction) return s;
      return { ...s, reaction, phase: reactionDone(reaction) ? "done" : "spinning" };
    }
    case "udGuess": {
      if (s.phase !== "spinning" || !s.upDown) return s;
      const upDown = guess(s.upDown, a.id, a.n);
      if (upDown === s.upDown) return s;
      return { ...s, upDown, phase: upDown.winner ? "done" : "spinning" };
    }
    case "finish":
      return s.phase === "spinning" ? { ...s, phase: "done" } : s;
    case "resetPicks":
      return s.candidates.length ? { ...s, picks: {}, spin: null, oldMaid: null, reaction: null, upDown: null, phase: "picking" } : s;
  }
}
