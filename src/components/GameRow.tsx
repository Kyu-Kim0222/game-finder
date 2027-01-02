import Link from "next/link";
import type { Recommendation } from "@/lib/recommend/recommend";
import { compact, modeBadges, playersShort, playersText, won } from "@/lib/format";

const BADGE_TEXT = { historicalLow: "역대 최저가", worthWaiting: "할인 기다려볼 만함" } as const;
const BADGE_STYLE = {
  historicalLow: "bg-mint/15 text-mint",
  worthWaiting: "bg-amber-400/10 text-amber-200",
} as const;

/** 결과 표의 칸 너비. 머리줄과 각 줄이 같이 쓴다 */
export const ROW_GRID = "md:grid md:grid-cols-[minmax(0,1fr)_88px_170px_64px_112px] md:items-center md:gap-4";

// 결과 표 한 줄 (ADR-0013). 넓은 화면은 표, 좁은 화면은 쌓아서 보여준다.
export function GameRow({ item }: { item: Recommendation }) {
  const g = item.game;
  const onSale = g.price.discountPercent > 0;
  const pct = g.reviews.all.positivePercent;
  const modes = [...modeBadges(g), ...(g.korean.supported ? [g.korean.audio ? "한국어·음성" : "한국어"] : [])];
  return (
    <Link
      href={`/game/${g.appid}`}
      className={`group flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-zinc-800 px-4 py-3.5 transition last:border-b-0 hover:bg-zinc-800/50 sm:px-5 ${ROW_GRID}`}
    >
      <div className="flex w-full min-w-0 items-center gap-3.5 md:w-auto">
        <div className="h-[43px] w-[92px] shrink-0 overflow-hidden rounded-md bg-zinc-800">
          {/* eslint-disable-next-line @next/next/no-img-element -- Steam 이미지 도메인을 그대로 쓴다 */}
          {g.headerImage && <img src={g.headerImage} alt="" className="h-full w-full object-cover" loading="lazy" />}
        </div>
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold text-white group-hover:text-mint">{g.name}</p>
          <p className="mt-0.5 truncate text-xs text-zinc-400">{modes.join(" · ")}</p>
          {(item.badges.length > 0 || item.reason) && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {item.badges.map((b) => (
                <span key={b} className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${BADGE_STYLE[b]}`}>
                  {BADGE_TEXT[b]}
                </span>
              ))}
              {item.reason && <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[11px] text-zinc-300">{item.reason}</span>}
            </div>
          )}
        </div>
      </div>
      <div className="text-sm text-zinc-200" title={playersText(g)}>
        <span className="text-zinc-500 md:hidden">인원 </span>
        {playersShort(g)}
      </div>
      <div className="min-w-[150px] flex-1 md:min-w-0">
        <div className="flex justify-between gap-2 text-[13px]">
          <span className="truncate text-zinc-200">{g.reviews.all.desc}</span>
          <span className="font-mono text-zinc-400" title={`리뷰 ${compact(g.reviews.all.total)}개`}>
            {pct}%
          </span>
        </div>
        <div className="mt-1.5 h-1 rounded-full bg-zinc-800" aria-hidden>
          <div className="h-1 rounded-full bg-mint" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <div className="md:text-right">
        {onSale ? (
          <span className="rounded-md bg-mint/15 px-2 py-1 font-mono text-[13px] text-mint">-{g.price.discountPercent}%</span>
        ) : (
          <span className="font-mono text-[13px] text-zinc-500">—</span>
        )}
      </div>
      <div className="ml-auto text-right md:ml-0">
        <p className="font-mono text-base text-white">{won(g.price.krw)}</p>
        {onSale && <p className="font-mono text-[11px] text-zinc-500 line-through">{won(g.price.initialKrw)}</p>}
        {g.itad?.historyLowKrw != null && !g.price.isFree && (
          <p className="mt-0.5 text-[11px] text-zinc-400">역대 최저 {won(g.itad.historyLowKrw)}</p>
        )}
      </div>
    </Link>
  );
}
