import Link from "next/link";
import type { Recommendation } from "@/lib/recommend/recommend";
import { compact, koreanReviewText, modeBadges, playersText, won } from "@/lib/format";

const BADGE_TEXT = { historicalLow: "🔥 역대 최저가!", worthWaiting: "⏳ 할인 기다려볼 만함" } as const;
const BADGE_STYLE = {
  historicalLow: "bg-gradient-to-r from-rose-500 to-orange-500 text-white shadow shadow-rose-900/50",
  worthWaiting: "bg-amber-400/15 text-amber-200 ring-1 ring-amber-300/30",
} as const;

// 평가 비율에 따라 색을 바꾼다 (높을수록 푸르게)
const reviewTone = (pct: number) => (pct >= 90 ? "text-sky-300" : pct >= 80 ? "text-emerald-300" : pct >= 70 ? "text-lime-300" : "text-amber-300");

export function GameCard({ item, compactView = false }: { item: Recommendation; compactView?: boolean }) {
  const g = item.game;
  const onSale = g.price.discountPercent > 0;
  return (
    <Link
      href={`/game/${g.appid}`}
      className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/70 shadow-lg shadow-black/30 transition duration-200 hover:-translate-y-1 hover:border-violet-400/50 hover:shadow-violet-900/40"
    >
      <div className="relative aspect-[460/215] w-full overflow-hidden bg-gradient-to-br from-violet-900/60 via-zinc-900 to-sky-900/40">
        {/* eslint-disable-next-line @next/next/no-img-element -- Steam 이미지 도메인을 그대로 쓴다 */}
        {g.headerImage && <img src={g.headerImage} alt="" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" loading="lazy" />}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-900/90 via-transparent to-transparent" />
        {onSale && (
          <span className="absolute left-2 top-2 rounded-lg bg-lime-400 px-2 py-0.5 text-sm font-black text-zinc-950 shadow">-{g.price.discountPercent}%</span>
        )}
        {g.metacritic && !compactView && (
          <span title="Metacritic 전문가 평점" className="absolute right-2 top-2 rounded-lg bg-black/60 px-2 py-0.5 text-xs font-bold text-white ring-1 ring-white/20 backdrop-blur">
            MC {g.metacritic}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <h3 className="text-base font-bold leading-snug text-white group-hover:text-violet-200">{g.name}</h3>
        <p className="text-sm text-zinc-300">👥 {playersText(g)}</p>
        {!compactView && (
          <div className="flex flex-wrap gap-1.5">
            {modeBadges(g).map((m) => (
              <span key={m} className="rounded-md bg-white/5 px-2 py-0.5 text-xs text-zinc-300 ring-1 ring-white/10">
                {m}
              </span>
            ))}
            {g.korean.supported && (
              <span className="rounded-md bg-sky-400/10 px-2 py-0.5 text-xs text-sky-200 ring-1 ring-sky-300/30">
                한국어{g.korean.audio ? "·음성" : ""}
              </span>
            )}
          </div>
        )}
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-zinc-500">전체 평가</dt>
          <dd className={reviewTone(g.reviews.all.positivePercent)}>
            {g.reviews.all.desc} <span className="text-zinc-400">{g.reviews.all.positivePercent}% ({compact(g.reviews.all.total)})</span>
          </dd>
          {!compactView && (
            <>
              <dt className="text-zinc-500">한국어 평가</dt>
              <dd className="text-zinc-300">{koreanReviewText(g)}</dd>
            </>
          )}
        </dl>
        {item.badges.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {item.badges.map((b) => (
              <span key={b} className={`rounded-md px-2 py-0.5 text-xs font-bold ${BADGE_STYLE[b]}`}>
                {BADGE_TEXT[b]}
              </span>
            ))}
          </div>
        )}
        {item.reason && !compactView && (
          <p className="rounded-lg bg-violet-500/10 px-2.5 py-1.5 text-xs text-violet-200 ring-1 ring-violet-400/20">💡 {item.reason}</p>
        )}
        <div className="mt-auto flex flex-wrap items-baseline justify-end gap-x-2 border-t border-white/10 pt-3">
          {g.itad?.historyLowKrw != null && !g.price.isFree && (
            <span className="mr-auto text-xs text-zinc-500">역대 최저 {won(g.itad.historyLowKrw)}</span>
          )}
          {onSale && <span className="text-sm text-zinc-500 line-through">{won(g.price.initialKrw)}</span>}
          <span className={`text-xl font-black ${onSale ? "text-lime-300" : "text-white"}`}>{won(g.price.krw)}</span>
        </div>
      </div>
    </Link>
  );
}
