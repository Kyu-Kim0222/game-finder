"use client";
// 같이 고르기 방 화면 (기능 명세 05): 참여자 목록 → (방장) 후보 찾기 → 각자 고르기 → 구슬 추첨
// sessionStorage·localStorage를 쓰므로 브라우저에서만 그린다 (RoomLoader가 ssr: false로 불러온다)
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { GroupOwnership, RecommendResult } from "@/lib/recommend/recommend";
import type { SearchFilter, UserProfile } from "@/lib/types";
import { DEFAULT_FILTER, filterFromParams, filterToParams } from "@/lib/recommend/query";
import { playersText, won } from "@/lib/format";
import {
  DRAW_KINDS,
  MARBLE_MULTIPLIERS,
  MAX_SOLO_PICKS,
  clampMultiplier,
  isSolo,
  oldMaidEntries,
  duelOrder,
  isDuel,
  pickersByGame,
  type DrawKind,
  type RoomGame,
  type RoomState,
  type SpinBall,
  type TasteBasis,
  type WinRule,
} from "@/lib/room/state";

type MarbleOptions = { multiplier: number; winRule: WinRule };
import { isOver, targetOf } from "@/lib/minigames/oldMaid";
import { isHostTab, savedHostQuery, useRoom, type RoomSteam, type RoomStatus } from "@/lib/room/useRoom";
import { loadProfile, saveProfile } from "@/lib/profileStore";
import { FilterForm } from "./FilterForm";
import { SteamLink } from "./SteamLink";
import { MarbleRace } from "./MarbleRace";
import { WheelSpin } from "./minigames/WheelSpin";
import { LadderGame } from "./minigames/LadderGame";
import { OldMaidGame } from "./minigames/OldMaidGame";
import { ReactionGame } from "./minigames/ReactionGame";
import { UpDownGame } from "./minigames/UpDownGame";
import { TIMEOUT } from "@/lib/minigames/reaction";
import { middleOf } from "@/lib/minigames/upDown";

const NAME_KEY = "gf.roomName";

export default function Room({ code, genres }: { code: string; genres: string[] }) {
  const [host] = useState(() => isHostTab(code));
  const [name, setName] = useState<string | null>(null);
  if (!name) return <NameForm host={host} onDone={setName} />;
  return <RoomView code={code} genres={genres} host={host} name={name} />;
}

function NameForm({ host, onDone }: { host: boolean; onDone: (n: string) => void }) {
  const [value, setValue] = useState(() => localStorage.getItem(NAME_KEY) ?? "");
  return (
    <form
      className="mx-auto flex w-full max-w-sm flex-col gap-3 panel p-5"
      onSubmit={(e) => {
        e.preventDefault();
        const n = value.trim().slice(0, 12);
        if (!n) return;
        localStorage.setItem(NAME_KEY, n);
        onDone(n);
      }}
    >
      <h2 className="text-lg font-bold">{host ? "방을 만들었어요" : "같이 고르기 방에 들어가요"}</h2>
      <label className="flex flex-col gap-1 text-sm">
        닉네임 (친구들에게 보여요)
        <input
          autoFocus
          maxLength={12}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="field px-3 py-2"
          placeholder="예: 토끼"
        />
      </label>
      <button disabled={!value.trim()} className="btn-primary py-2.5 font-bold text-white disabled:opacity-40">
        {host ? "시작하기" : "들어가기"}
      </button>
    </form>
  );
}

function toRoomGame(r: RecommendResult["items"][number]): RoomGame {
  const g = r.game;
  return {
    reason: r.reason,
    owners: r.owners,
    appid: g.appid,
    name: g.name,
    headerImage: g.headerImage,
    priceKrw: g.price.krw,
    discountPercent: g.price.discountPercent,
    reviewDesc: g.reviews.all.desc,
    playersText: playersText(g),
  };
}

const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];

function RoomView({ code, genres, host, name }: { code: string; genres: string[]; host: boolean; name: string }) {
  const { state, status, myId, apply, pick, omDraw, react, udGuess, linkSteam, steamLists, reconnect } = useRoom(code, host, name);
  const [kind, setKind] = useState<DrawKind>("marble");
  // 구슬 추첨 옵션 (ADR-0014): 배수와 당첨 규칙
  const [marble, setMarble] = useState<MarbleOptions>({ multiplier: 1, winRule: "first" });
  const spinRef = useRef<HTMLElement>(null);
  const [basisChoice, setBasisChoice] = useState<TasteBasis | null>(null);
  const [ownership, setOwnership] = useState<GroupOwnership>("any");
  // 방장이 새로고침하면 저장된 조건을 다시 보여준다
  const [filter, setFilter] = useState<SearchFilter>(() => {
    const q = host ? savedHostQuery(code) : "";
    return q ? filterFromParams(new URLSearchParams(q)) : DEFAULT_FILTER;
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [finished, setFinished] = useState<{ round: number; order: number[] } | null>(null);
  const [copied, setCopied] = useState(false);

  const round = state?.spin?.round ?? 0;
  const spinKind = state?.spin?.kind ?? "marble";
  const order = state && isDuel(spinKind) ? duelOrder(state) : finished?.round === round ? finished.order : null;
  const noWinner = state?.phase === "done" && spinKind === "reaction" && !order;

  // 추첨이 시작되면 (방장·친구 모두) 추첨 화면으로 바로 내려간다
  const spinning = state?.phase === "spinning";
  useEffect(() => {
    if (!spinning || round === 0) return;
    const t = setTimeout(() => spinRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    return () => clearTimeout(t);
  }, [spinning, round]);

  // 반응속도: 나간 사람은 시간 초과로, 업다운: 나간 사람 차례는 가운데 숫자로 방장이 대신한다
  const offline = (id: string) => state?.members.find((m) => m.id === id)?.online === false;
  const reaction = state?.phase === "spinning" ? state.reaction : null;
  const missingOffline = reaction?.players.find((p) => !(p.id in reaction.results) && offline(p.id))?.id ?? null;
  useEffect(() => {
    if (!host || !missingOffline) return;
    const t = setTimeout(() => apply({ type: "react", id: missingOffline, ms: TIMEOUT }), 1500);
    return () => clearTimeout(t);
  }, [host, missingOffline, apply]);
  const ud = state?.phase === "spinning" ? state.upDown : null;
  const udTurn = ud && !ud.winner ? ud.players[ud.turn] : null;
  const udTurnOffline = !!udTurn && offline(udTurn.id);
  useEffect(() => {
    if (!host || !ud || !udTurn || !udTurnOffline) return;
    const t = setTimeout(() => apply({ type: "udGuess", id: udTurn.id, n: middleOf(ud) }), 1500);
    return () => clearTimeout(t);
  }, [host, ud, udTurn, udTurnOffline, apply]);

  // 도둑잡기: 차례인 사람이 나갔으면 방장이 대신 아무 카드나 뽑아 준다 (멈추지 않게)
  const om = state?.oldMaid;
  const turnPlayer = om && !isOver(om) ? om.players[om.turn] : null;
  const turnOffline = !!turnPlayer && state?.members.find((m) => m.id === turnPlayer.id)?.online === false;
  useEffect(() => {
    if (!host || !om || !turnPlayer || !turnOffline) return;
    const t = setTimeout(() => {
      const hand = om.players[targetOf(om)].hand.length;
      apply({ type: "omDraw", id: turnPlayer.id, index: Math.floor(Math.random() * hand) });
    }, 1500);
    return () => clearTimeout(t);
  }, [host, om, turnPlayer, turnOffline, apply]);

  // 취향 기준: 고른 게 없으면 연결한 사람 수로 정한다 (2명 이상 → 모두 합치기)
  const linkedCount = state?.members.filter((m) => m.online && m.steam).length ?? 0;
  const hostLinked = !!state?.members.find((m) => m.id === myId)?.steam;
  const autoBasis: TasteBasis = linkedCount >= 2 ? "all" : hostLinked ? "host" : "none";
  const basis: TasteBasis =
    basisChoice === "all" && linkedCount === 0 ? autoBasis : basisChoice === "host" && !hostLinked ? autoBasis : (basisChoice ?? autoBasis);

  const search = async () => {
    const query = filterToParams(filter).toString();
    setBusy(true);
    setError(null);
    try {
      const lists = steamLists();
      const extra =
        basis === "all"
          ? { group: lists.map((l) => ({ name: l.name, owned: l.owned })), groupOwnership: ownership }
          : basis === "host"
            ? { owned: lists.find((l) => l.id === myId)?.owned ?? [] }
            : {};
      const res = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, ...extra }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      const items = (body as RecommendResult).items.map(toRoomGame);
      if (items.length === 0) setError((body as RecommendResult).hint ?? "조건에 맞는 게임이 없어요");
      apply({ type: "setCandidates", query, candidates: items, basis, signatures: (body as RecommendResult).signatures ?? [] });
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "검색에 실패했어요");
    } finally {
      setBusy(false);
    }
  };

  const onFinish = useCallback(
    (o: number[]) => {
      setFinished({ round, order: o });
      if (host) apply({ type: "finish" });
    },
    [host, apply, round],
  );

  const invite = `${window.location.origin}/room/${code}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(invite);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      window.prompt("이 주소를 친구에게 보내 주세요", invite);
    }
  };

  if (status === "notFound") return <Notice title="방을 찾을 수 없어요" body="방장이 창을 닫았거나 코드가 틀렸어요. 방장에게 링크를 다시 받아 주세요." />;
  if (status === "taken") return <Notice title="이 방은 다른 창에서 열려 있어요" body="방장 창은 하나만 열 수 있어요. 다른 창을 닫고 새로고침해 주세요." />;

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3 panel p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold">같이 고르기 방</h1>
            <p className="text-sm text-zinc-500">
              방 코드 <b className="font-mono text-zinc-900 dark:text-zinc-100">{code}</b>
              {host && " · 내가 방장이에요. 이 창을 닫으면 방이 끝나요"}
            </p>
          </div>
          <button onClick={copy} className="btn-primary px-4 py-2 text-sm font-bold text-white">
            {copied ? "복사했어요!" : "🔗 초대 링크 복사"}
          </button>
        </div>
        <StatusLine status={status} onRetry={reconnect} />
        {state && <Members state={state} myId={myId} />}
        {state && <RoomSteamPanel state={state} myId={myId} ready={status === "open"} onLink={linkSteam} />}
      </section>

      {host && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-bold">1. 조건 정하고 후보 찾기 <span className="text-sm font-normal text-zinc-500">(방장)</span></h2>
          <BasisPicker
            basis={basis}
            hostLinked={hostLinked}
            linkedCount={linkedCount}
            ownership={ownership}
            onBasis={setBasisChoice}
            onOwnership={setOwnership}
          />
          <FilterForm filter={filter} genres={genres} linked={basis === "host"} busy={busy} onChange={setFilter} onSearch={search} />
          {error && <p className="text-rose-400">{error}</p>}
        </section>
      )}

      {state && <Candidates state={state} myId={myId} host={host} onPick={pick} />}

      {host && state && (state.phase === "picking" || state.phase === "done") && state.candidates.length > 0 && (
        <SpinButton state={state} kind={kind} onKind={setKind} marble={marble} onMarble={setMarble} onStart={() => apply({ type: "startSpin", seed: randomSeed(), kind, ...marble })} />
      )}

      {state?.spin && (state.phase === "spinning" || state.phase === "done") && (
        <section ref={spinRef} className="flex scroll-mt-20 flex-col gap-3">
          <h2 className="text-lg font-bold">
            3. {DRAW_KINDS.find((d) => d.kind === spinKind)?.label}{" "}
            {state.spin.round > 1 && <span className="text-sm font-normal text-zinc-500">({state.spin.round}번째)</span>}
          </h2>
          {spinKind === "marble" && <MarbleRace key={state.spin.round} balls={state.spin.balls} seed={state.spin.seed} winRule={state.spin.winRule} onFinish={onFinish} />}
          {spinKind === "wheel" && <WheelSpin key={state.spin.round} balls={state.spin.balls} seed={state.spin.seed} onFinish={onFinish} />}
          {spinKind === "ladder" && <LadderGame key={state.spin.round} balls={state.spin.balls} seed={state.spin.seed} onFinish={onFinish} />}
          {spinKind === "oldMaid" && state.oldMaid && <OldMaidGame om={state.oldMaid} balls={state.spin.balls} myId={myId} onDraw={omDraw} />}
          {spinKind === "reaction" && state.reaction && <ReactionGame key={state.spin.round} reaction={state.reaction} myId={myId} onReact={react} />}
          {spinKind === "upDown" && state.upDown && <UpDownGame ud={state.upDown} myId={myId} onGuess={udGuess} />}
          {noWinner && (
            <p className="rounded-lg bg-amber-50 p-3 text-center text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">
              모두 부정 출발이거나 시간 초과예요 😅 {host ? "아래 버튼으로 다시 해요!" : "방장이 다시 시작할 거예요."}
            </p>
          )}
          {order && <Result state={state} order={order} host={host} apply={apply} />}
        </section>
      )}
    </div>
  );
}

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-3 rounded-xl border p-6 text-center">
      <h1 className="text-xl font-bold">{title}</h1>
      <p className="text-zinc-600 dark:text-zinc-400">{body}</p>
      <Link href="/room" className="btn-primary py-2 font-bold text-white">
        새 방 만들기
      </Link>
    </div>
  );
}

function StatusLine({ status, onRetry }: { status: RoomStatus; onRetry: () => void }) {
  if (status === "open") return null;
  const text: Record<RoomStatus, string> = {
    connecting: "연결하는 중…",
    open: "",
    notFound: "",
    taken: "",
    hostLeft: "방장과 연결이 끊겼어요.",
    blocked:
      "방장과 직접 연결이 안 돼요. 회사·학교·공용 와이파이나 일부 보안 프로그램은 브라우저끼리 연결을 막아요. 다른 네트워크(예: 휴대폰 데이터)로 바꾸거나 다시 연결해 보세요.",
    error: "연결에 문제가 생겼어요. 회사·학교 네트워크에서는 브라우저끼리 직접 연결이 막힐 수 있어요.",
  };
  return (
    <p className="flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">
      {text[status]}
      {(status === "hostLeft" || status === "error" || status === "blocked") && (
        <button onClick={onRetry} className="rounded border border-current px-2 py-0.5">
          다시 연결
        </button>
      )}
    </p>
  );
}

function Members({ state, myId }: { state: RoomState; myId: string }) {
  return (
    <ul className="flex flex-wrap gap-2" aria-label="참여자">
      {state.members.map((m) => {
        const picked = (state.picks[m.id] ?? []).length > 0;
        return (
          <li
            key={m.id}
            className={`flex items-center gap-1 rounded-full border px-3 py-1 text-sm ${m.online ? "border-zinc-300 dark:border-zinc-700" : "border-dashed text-zinc-400"}`}
          >
            {m.host && <span title="방장">👑</span>}
            <span className={m.id === myId ? "font-bold" : ""}>{m.name}</span>
            {m.steam && (
              <span title={`Steam 연결됨: ${m.steam.nickname} · 게임 ${m.steam.games}개`} className="text-xs">
                🎮
              </span>
            )}
            {m.id === myId && <span className="text-xs text-zinc-500">(나)</span>}
            {!m.online && <span className="text-xs">나감</span>}
            {state.phase === "picking" && m.online && (
              <span className={`text-xs ${picked ? "text-emerald-600" : "text-zinc-500"}`}>{picked ? "✓ 골랐어요" : "고르는 중"}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Candidates({ state, myId, host, onPick }: { state: RoomState; myId: string; host: boolean; onPick: (appid: number) => void }) {
  const pickers = useMemo(() => pickersByGame(state), [state]);
  if (state.candidates.length === 0) {
    return host ? null : (
      <p className="rounded-lg border border-dashed p-6 text-center text-zinc-600 dark:text-zinc-400">방장이 조건을 정하고 후보를 찾는 중이에요…</p>
    );
  }
  const mine = state.picks[myId] ?? [];
  const canPick = state.phase === "picking";
  const solo = isSolo(state);
  return (
    <section className="flex flex-col gap-2">
      {state.basis && state.basis !== "none" && (
        <p className="text-sm text-zinc-500">{state.basis === "all" ? "🎮 모두의 Steam 취향을 합쳐서 찾은 후보예요" : "🎮 방장 Steam 취향으로 찾은 후보예요"}</p>
      )}
      {state.basis === "all" && (state.signatures?.length ?? 0) > 0 && (
        <p className="text-sm text-zinc-500">
          🎯 각자 특히 많이 한 종류도 섞었어요:{" "}
          {state.signatures!.map((x) => `${x.name} — ${x.features.join("·")}`).join(" / ")}
        </p>
      )}
      <h2 className="text-lg font-bold">
        2. 하고 싶은 게임 고르기{" "}
        <span className="text-sm font-normal text-zinc-500">
          {solo ? `(혼자일 땐 최대 ${MAX_SOLO_PICKS}개까지 골라서 추첨할 수 있어요)` : "(한 명당 하나, 다시 누르면 바꿔요)"}
        </span>
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {state.candidates.map((g) => {
          const picked = mine.includes(g.appid);
          const who = pickers.get(g.appid) ?? [];
          return (
            <div
              key={g.appid}
              className={`flex flex-col overflow-hidden rounded-xl border bg-white dark:bg-zinc-900 ${picked ? "border-violet-500 ring-2 ring-violet-500" : "border-zinc-200 dark:border-zinc-800"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- Steam 이미지 */}
              {g.headerImage && <img src={g.headerImage} alt="" className="aspect-[460/215] w-full object-cover" loading="lazy" />}
              <div className="flex flex-1 flex-col gap-1 p-3 text-sm">
                <Link href={`/game/${g.appid}`} target="_blank" className="font-semibold hover:underline">
                  {g.name}
                </Link>
                <p className="text-zinc-600 dark:text-zinc-400">👥 {g.playersText}</p>
                <p>
                  {g.reviewDesc} ·{" "}
                  {g.discountPercent > 0 && <span className="font-bold text-lime-600">-{g.discountPercent}% </span>}
                  <b>{won(g.priceKrw)}</b>
                </p>
                {g.owners && g.owners.length > 0 && <p className="text-xs text-emerald-700 dark:text-emerald-300">✔ 가진 사람: {g.owners.join(", ")}</p>}
                {g.reason && <p className="text-xs text-violet-700 dark:text-violet-300">💡 {g.reason}</p>}
                {who.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {who.map((n, i) => (
                      <span key={`${n}${i}`} className="rounded-full bg-violet-100 px-2 py-0.5 text-xs text-violet-900 dark:bg-violet-900/40 dark:text-violet-100">
                        {n}
                      </span>
                    ))}
                  </div>
                )}
                <button
                  disabled={!canPick}
                  onClick={() => onPick(g.appid)}
                  className={`mt-auto rounded-lg py-2 font-bold disabled:opacity-40 ${picked ? "bg-violet-600 text-white" : "border border-violet-600 text-violet-700 hover:bg-violet-50 dark:text-violet-300 dark:hover:bg-violet-950"}`}
                >
                  {picked ? "✓ 골랐어요" : "이거 할래요"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      {!host && canPick && <p className="text-sm text-zinc-500">다 고르면 방장이 추첨을 시작해요.</p>}
    </section>
  );
}

type SpinButtonProps = {
  state: RoomState;
  kind: DrawKind;
  onKind: (k: DrawKind) => void;
  marble: MarbleOptions;
  onMarble: (m: MarbleOptions) => void;
  onStart: () => void;
};

function SpinButton({ state, kind, onKind, marble, onMarble, onStart }: SpinButtonProps) {
  const picked = Object.values(state.picks).reduce((n, p) => n + p.length, 0);
  const multiplier = clampMultiplier(marble.multiplier, picked);
  const balls = kind === "marble" ? picked * multiplier : picked;
  const seg = (on: boolean) =>
    `rounded-md px-2.5 py-1 text-xs font-medium transition ${on ? "bg-zinc-700 text-white" : "text-zinc-300 hover:text-white"}`;
  const waiting = state.members.filter((m) => m.online && !(state.picks[m.id] ?? []).length).map((m) => m.name);
  const players = oldMaidEntries(state).length;
  const disabled = isDuel(kind) ? players < 2 : balls === 0;
  const label = DRAW_KINDS.find((d) => d.kind === kind)!;
  return (
    <div className="sticky bottom-3 z-10 flex flex-col items-center gap-2 rounded-xl bg-white/90 p-3 shadow-lg backdrop-blur dark:bg-zinc-900/90">
      <div className="flex flex-wrap justify-center gap-1.5" role="radiogroup" aria-label="미니게임">
        {DRAW_KINDS.map((d) => (
          <button
            key={d.kind}
            role="radio"
            aria-checked={kind === d.kind}
            onClick={() => onKind(d.kind)}
            title={d.help}
            className={`rounded-full border px-3 py-1 text-sm ${kind === d.kind ? "border-violet-600 bg-violet-600 text-white" : "border-zinc-300 dark:border-zinc-700"}`}
          >
            {d.label}
          </button>
        ))}
      </div>
      {kind === "marble" && (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-zinc-400">
          <div className="flex items-center gap-2">
            구슬 배수
            <div className="flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5" role="radiogroup" aria-label="구슬 배수">
              {MARBLE_MULTIPLIERS.map((m) => {
                const off = picked > 0 && clampMultiplier(m, picked) < m;
                return (
                  <button
                    key={m}
                    role="radio"
                    aria-checked={multiplier === m}
                    disabled={off}
                    onClick={() => onMarble({ ...marble, multiplier: m })}
                    className={`${seg(multiplier === m)} disabled:opacity-30`}
                  >
                    ×{m}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex items-center gap-2">
            당첨
            <div className="flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5" role="radiogroup" aria-label="당첨 규칙">
              <button role="radio" aria-checked={marble.winRule === "first"} onClick={() => onMarble({ ...marble, winRule: "first" })} className={seg(marble.winRule === "first")}>
                먼저 들어온 구슬
              </button>
              <button role="radio" aria-checked={marble.winRule === "last"} onClick={() => onMarble({ ...marble, winRule: "last" })} className={seg(marble.winRule === "last")}>
                마지막 구슬
              </button>
            </div>
          </div>
        </div>
      )}
      <p className="text-xs text-zinc-500">
        {kind === "marble" ? (marble.winRule === "last" ? "구슬이 굴러 마지막에 들어온 게임" : label.help) : label.help}
        {isDuel(kind) && players < 2 && " — 게임을 고른 사람이 2명 이상이어야 해요"}
      </p>
      {waiting.length > 0 && <p className="text-sm text-zinc-500">아직 안 고른 사람: {waiting.join(", ")}</p>}
      <button
        disabled={disabled}
        onClick={() => {
          if (waiting.length > 0 && !window.confirm(`${waiting.join(", ")}님이 아직 안 골랐어요. 그래도 시작할까요?`)) return;
          onStart();
        }}
        className="w-full max-w-sm btn-primary py-3 text-base"
      >
        {isDuel(kind)
          ? `${state.phase === "done" ? "다시 " : ""}${label.label} 시작 (${players}명)`
          : `${state.phase === "done" ? "같은 선택으로 다시 " : ""}${label.label} 시작 (${balls}개)`}
      </button>
    </div>
  );
}

/** 배수로 같은 게임 구슬이 여러 개면 순위표에는 가장 좋은 자리 하나만 남긴다 */
function uniqueBalls(order: number[], balls: SpinBall[]): number[] {
  const seen = new Set<string>();
  return order.filter((i) => {
    const key = `${balls[i]?.appid}:${balls[i]?.by}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function Result({ state, order, host, apply }: { state: RoomState; order: number[]; host: boolean; apply: ReturnType<typeof useRoom>["apply"] }) {
  const balls = state.spin?.balls ?? [];
  const win = balls[order[0]];
  if (!win) return null;
  const game = state.candidates.find((g) => g.appid === win.appid);
  return (
    <div className="flex flex-col gap-3 panel border-violet-400/60 p-4 shadow-violet-900/40">
      <p className="text-sm font-bold text-violet-700 dark:text-violet-300">
        {isDuel(state.spin?.kind) ? `🏆 ${win.by}님이 이겼어요! 오늘 같이 할 게임` : "🎉 오늘 같이 할 게임"}
      </p>
      <div className="flex flex-wrap items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- Steam 이미지 */}
        {win.headerImage && <img src={win.headerImage} alt="" className="w-56 rounded-lg" />}
        <div className="flex flex-col gap-1">
          <p className="text-2xl font-bold">{win.name}</p>
          <p className="text-sm text-zinc-500">{win.by}님이 고른 게임</p>
          {game && (
            <p className="text-sm">
              {game.playersText} · {won(game.priceKrw)}
            </p>
          )}
          <Link href={`/game/${win.appid}`} target="_blank" className="mt-1 self-start btn-primary px-4 py-2 text-sm font-bold text-white">
            최저가 보러 가기 ↗
          </Link>
        </div>
      </div>
      <ol className="list-decimal pl-5 text-sm text-zinc-600 dark:text-zinc-400">
        {uniqueBalls(order, balls).map((i) => (
          <li key={i}>
            {balls[i].name} <span className="text-zinc-400">({balls[i].by})</span>
          </li>
        ))}
      </ol>
      {host && (
        <div className="flex flex-wrap gap-2">
          <button onClick={() => apply({ type: "resetPicks" })} className="rounded-lg border px-4 py-2 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">
            다시 고르기
          </button>
        </div>
      )}
    </div>
  );
}

const BASIS_LABEL: Record<TasteBasis, string> = { none: "취향 없이", host: "방장 Steam만", all: "모두의 Steam 합치기" };

function BasisPicker(props: {
  basis: TasteBasis;
  hostLinked: boolean;
  linkedCount: number;
  ownership: GroupOwnership;
  onBasis: (b: TasteBasis) => void;
  onOwnership: (o: GroupOwnership) => void;
}) {
  const { basis, hostLinked, linkedCount, ownership, onBasis, onOwnership } = props;
  const disabled: Record<TasteBasis, boolean> = { none: false, host: !hostLinked, all: linkedCount === 0 };
  return (
    <fieldset className="flex flex-col gap-2 panel p-3 text-sm">
      <legend className="px-1 font-semibold">취향 기준 (Steam)</legend>
      <div className="flex flex-wrap gap-2">
        {(["none", "host", "all"] as TasteBasis[]).map((b) => (
          <label key={b} className={`flex items-center gap-1.5 rounded-full border px-3 py-1 ${disabled[b] ? "opacity-40" : ""} ${basis === b ? "border-violet-600 bg-violet-50 dark:bg-violet-950" : "border-zinc-300 dark:border-zinc-700"}`}>
            <input type="radio" name="basis" checked={basis === b} disabled={disabled[b]} onChange={() => onBasis(b)} />
            {BASIS_LABEL[b]}
            {b === "all" && <span className="text-zinc-500">({linkedCount}명 연결)</span>}
          </label>
        ))}
      </div>
      {basis === "all" && (
        <label className="flex flex-wrap items-center gap-2">
          보유 게임
          <select
            value={ownership}
            onChange={(e) => onOwnership(e.target.value as GroupOwnership)}
            className="rounded border border-zinc-300 bg-transparent px-1 py-0.5 dark:border-zinc-700"
          >
            <option value="any">상관없음 (가진 사람 표시)</option>
            <option value="nobodyOwns">아무도 안 가진 게임만</option>
            <option value="everyoneOwns">모두 가진 게임만 (바로 할 수 있어요)</option>
          </select>
        </label>
      )}
      <p className="text-xs text-zinc-500">
        {linkedCount === 0
          ? "아래 'Steam 연결'로 각자 Steam을 넣으면 모두의 취향을 합쳐서 찾을 수 있어요."
          : basis === "all"
            ? "연결한 사람마다 같은 무게로 취향을 합쳐요. 플레이 시간이 많은 한 명이 다 정하지 않아요."
            : basis === "host"
              ? "방장 Steam 취향과 보유 게임만 봐요."
              : "평가와 할인만 보고 찾아요."}
      </p>
    </fieldset>
  );
}

/** 각자 Steam 연결 (선택). 보유 게임 목록은 방장 브라우저에만 가고, 다른 친구에게는 닉네임과 게임 수만 보여요 */
function RoomSteamPanel({ state, myId, ready, onLink }: { state: RoomState; myId: string; ready: boolean; onLink: (s: RoomSteam | null) => void }) {
  const me = state.members.find((m) => m.id === myId);
  const [saved] = useState<UserProfile | null>(() => loadProfile());
  if (!me) return null;
  if (me.steam) {
    return (
      <p className="flex flex-wrap items-center gap-2 text-sm">
        🎮 내 Steam 연결됨: <b>{me.steam.nickname}</b> · 게임 {me.steam.games}개
        <button onClick={() => onLink(null)} className="rounded border px-2 py-0.5 text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800">
          연결 해제
        </button>
      </p>
    );
  }
  const link = (p: UserProfile) => {
    saveProfile(p);
    onLink({ nickname: p.nickname, owned: p.owned });
  };
  return (
    <details className="text-sm" open={!!saved}>
      <summary className="cursor-pointer font-semibold">🎮 내 Steam 연결하기 (선택 — 모두의 취향을 합쳐서 찾을 수 있어요)</summary>
      <div className="mt-2 flex flex-col gap-2">
        {saved && (
          <button
            disabled={!ready}
            onClick={() => link(saved)}
            className="self-start rounded-lg bg-zinc-900 px-3 py-1.5 text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900"
          >
            저장된 Steam({saved.nickname})으로 연결
          </button>
        )}
        <SteamLink profile={null} tasteSummary={[]} onLinked={link} onUnlink={() => onLink(null)} />
        <p className="text-xs text-zinc-500">보유 게임 목록은 방장 브라우저로만 가고, 친구들에게는 닉네임과 게임 수만 보여요.</p>
      </div>
    </details>
  );
}
