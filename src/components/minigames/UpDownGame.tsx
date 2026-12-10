"use client";
// 🔢 업다운 화면 (FR-17). 차례대로 숫자를 부르면 방장이 업/다운을 알려 준다.
import { useState } from "react";
import { UD_MAX, UD_MIN, middleOf, type UpDown } from "@/lib/minigames/upDown";

type Props = { ud: UpDown; myId: string; onGuess: (n: number) => void };

export function UpDownGame({ ud, myId, onGuess }: Props) {
  const current = ud.players[ud.turn];
  const myTurn = !ud.winner && current?.id === myId;
  const [value, setValue] = useState("");
  const n = Number.parseInt(value, 10);
  const valid = Number.isInteger(n) && n >= ud.low && n <= ud.high;
  const span = UD_MAX - UD_MIN;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="text-center text-3xl font-bold">
          {ud.winner ? `🎯 ${ud.secret}` : `${ud.low} ~ ${ud.high}`}
        </p>
        <div className="relative h-3 rounded-full bg-zinc-200 dark:bg-zinc-800" aria-hidden>
          <div
            className="absolute h-3 rounded-full bg-violet-600 transition-all"
            style={{ left: `${((ud.low - UD_MIN) / span) * 100}%`, width: `${Math.max(1, ((ud.high - ud.low) / span) * 100)}%` }}
          />
        </div>
      </div>

      {myTurn ? (
        <form
          className="flex flex-wrap items-center gap-2 rounded-xl border-2 border-violet-600 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!valid) return;
            onGuess(n);
            setValue("");
          }}
        >
          <span className="font-bold">내 차례!</span>
          <input
            autoFocus
            type="number"
            min={ud.low}
            max={ud.high}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="w-24 rounded-lg border border-zinc-300 bg-transparent px-2 py-1.5 text-lg dark:border-zinc-700"
            aria-label="숫자"
          />
          <button disabled={!valid} className="rounded-lg bg-violet-600 px-4 py-2 font-bold text-white disabled:opacity-40">
            부르기
          </button>
          <button type="button" onClick={() => onGuess(middleOf(ud))} className="rounded-lg border px-3 py-2 text-sm">
            가운데({middleOf(ud)})
          </button>
        </form>
      ) : (
        !ud.winner && <p className="text-center text-sm text-zinc-500">{current?.name}님이 숫자를 고르는 중이에요…</p>
      )}

      <ul className="flex flex-col-reverse gap-1 text-sm">
        {ud.guesses.map((g, i) => (
          <li key={i} className="flex justify-between rounded border border-zinc-200 px-3 py-1 dark:border-zinc-800">
            <span>{g.name}</span>
            <span className="font-mono">
              {g.n} {g.hint === "up" ? "⬆️ 업" : g.hint === "down" ? "⬇️ 다운" : "🎯 정답!"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
