"use client";
// 🃏 도둑잡기 화면 (FR-17). 규칙은 lib/minigames/oldMaid, 상태는 방장이 바꿔서 모두에게 보낸다.
import type { OldMaid } from "@/lib/minigames/oldMaid";
import { isOver, rankLabel, targetOf } from "@/lib/minigames/oldMaid";
import type { SpinBall } from "@/lib/room/state";

type Props = { om: OldMaid; balls: SpinBall[]; myId: string; onDraw: (index: number) => void };

export function OldMaidGame({ om, balls, myId, onDraw }: Props) {
  const over = isOver(om);
  const current = om.players[om.turn];
  const target = om.players[targetOf(om)];
  const myTurn = !over && current.id === myId;
  const me = om.players.find((p) => p.id === myId);

  return (
    <div className="flex flex-col gap-4">
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {om.players.map((p, i) => {
          const place = om.finished.indexOf(p.id);
          const turnNow = !over && i === om.turn;
          return (
            <li
              key={p.id}
              className={`flex flex-col gap-1 rounded-lg border p-2 text-sm ${turnNow ? "border-violet-600 ring-2 ring-violet-600" : "border-zinc-200 dark:border-zinc-800"}`}
            >
              <p className="font-bold">
                {p.name} {p.id === myId && <span className="text-xs font-normal text-zinc-500">(나)</span>}
                {turnNow && <span className="ml-1 text-xs text-violet-600">뽑는 중</span>}
              </p>
              <p className="truncate text-xs text-zinc-500">🎮 {balls[i]?.name}</p>
              {place >= 0 ? (
                <p className="text-emerald-600">🏁 {place + 1}등으로 다 털었어요</p>
              ) : om.loser === p.id ? (
                <p className="text-rose-600">🃏 조커를 들고 남았어요</p>
              ) : (
                <div className="flex flex-wrap gap-0.5" aria-label={`카드 ${p.hand.length}장`}>
                  {p.hand.map((c) => (
                    <span key={c.id} className="h-6 w-4 rounded-sm bg-violet-700" />
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {myTurn && (
        <div className="flex flex-col gap-2 rounded-xl border-2 border-violet-600 p-3">
          <p className="font-bold">내 차례! {target.name}님 카드 중 하나를 뽑으세요</p>
          <div className="flex flex-wrap gap-2">
            {target.hand.map((c, i) => (
              <button
                key={c.id}
                onClick={() => onDraw(i)}
                className="h-20 w-14 rounded-lg border-2 border-violet-800 bg-violet-600 text-2xl text-white shadow transition hover:-translate-y-1 hover:bg-violet-500"
                aria-label={`${i + 1}번째 카드 뽑기`}
              >
                ?
              </button>
            ))}
          </div>
        </div>
      )}
      {!over && !myTurn && (
        <p className="text-sm text-zinc-500">
          {current.name}님이 {target.name}님 카드를 뽑는 중이에요…
        </p>
      )}

      {me && me.hand.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold">내 카드 ({me.hand.length}장)</p>
          <div className="flex flex-wrap gap-2">
            {me.hand.map((c) => (
              <span
                key={c.id}
                className={`flex h-16 w-12 items-center justify-center rounded-lg border-2 bg-white text-lg font-bold shadow dark:bg-zinc-900 ${c.rank === 0 ? "border-rose-500" : "border-zinc-300 dark:border-zinc-700"}`}
              >
                {rankLabel(c.rank)}
              </span>
            ))}
          </div>
        </div>
      )}

      <ul className="text-xs text-zinc-500" aria-live="polite">
        {om.log.slice(-4).map((l, i) => (
          <li key={i}>· {l}</li>
        ))}
      </ul>
    </div>
  );
}
