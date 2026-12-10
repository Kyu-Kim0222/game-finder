"use client";
// ⚡ 반응속도 대결 화면 (FR-17). 각자 브라우저에서 빨강 → 초록까지 기다렸다가 누른 시간을 잰다.
import { useEffect, useRef, useState } from "react";
import { FALSE_START, TIMEOUT, reactionOrder, type Reaction } from "@/lib/minigames/reaction";

type Props = { reaction: Reaction; myId: string; onReact: (ms: number) => void };
type Local = "wait" | "go" | "sent";

const msText = (ms: number | undefined) =>
  ms === undefined ? "누르는 중…" : ms === FALSE_START ? "부정 출발 😅" : ms >= TIMEOUT ? "시간 초과" : `${ms}ms`;

export function ReactionGame({ reaction, myId, onReact }: Props) {
  const playing = reaction.players.some((p) => p.id === myId) && !(myId in reaction.results);
  const [local, setLocal] = useState<Local>(playing ? "wait" : "sent");
  const greenAt = useRef(0);
  const sent = useRef(!playing);
  const reactRef = useRef(onReact);
  useEffect(() => {
    reactRef.current = onReact;
  }, [onReact]);

  useEffect(() => {
    if (sent.current) return;
    const toGreen = setTimeout(() => {
      greenAt.current = performance.now();
      setLocal("go");
    }, reaction.waitMs);
    const timeout = setTimeout(() => {
      if (sent.current) return;
      sent.current = true;
      setLocal("sent");
      reactRef.current(TIMEOUT);
    }, reaction.waitMs + TIMEOUT);
    return () => {
      clearTimeout(toGreen);
      clearTimeout(timeout);
    };
  }, [reaction.waitMs]);

  const press = () => {
    if (sent.current) return;
    sent.current = true;
    const ms = local === "go" ? performance.now() - greenAt.current : FALSE_START;
    setLocal("sent");
    onReact(ms);
  };

  const mine = reaction.results[myId];
  const order = reactionOrder(reaction);
  const color = local === "go" ? "bg-emerald-500" : local === "wait" ? "bg-rose-600" : "bg-zinc-700";

  return (
    <div className="flex flex-col gap-3">
      <button
        onPointerDown={press}
        disabled={local === "sent"}
        className={`flex h-56 w-full select-none items-center justify-center rounded-2xl text-2xl font-bold text-white transition-colors ${color}`}
      >
        {local === "wait" && "빨간불… 초록이 되면 누르세요!"}
        {local === "go" && "지금! 누르세요! ⚡"}
        {local === "sent" && (mine !== undefined ? `내 기록: ${msText(mine)}` : "구경 중이에요")}
      </button>
      <ol className="flex flex-col gap-1 text-sm">
        {order.map((i, rank) => {
          const p = reaction.players[i];
          const ms = reaction.results[p.id];
          return (
            <li key={p.id} className="flex justify-between rounded border border-zinc-200 px-3 py-1 dark:border-zinc-800">
              <span>
                {ms !== undefined && ms !== FALSE_START && ms < TIMEOUT ? `${rank + 1}. ` : ""}
                {p.name} {p.id === myId && <span className="text-xs text-zinc-500">(나)</span>}
              </span>
              <span className="font-mono">{msText(ms)}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
