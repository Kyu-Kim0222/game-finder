import Link from "next/link";
import type { Recommendation } from "@/lib/recommend/recommend";
import { compact, koreanReviewText, modeBadges, playersText, won } from "@/lib/format";

const BADGE_TEXT = { historicalLow: "역대 최저가!", worthWaiting: "할인 기다려볼 만함" } as const;
const BADGE_STYLE = {
  historicalLow: "bg-rose-600 text-white",
  worthWaiting: "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200",
} as const;

export function GameCard({ item, compactView = false }: { item: Recommendation; compactView?: boolean }) {
  const g = item.game;
  return (
    <Link
      href={`/game/${g.appid}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white transition hover:border-zinc-400 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- Steam 이미지 도메인을 그대로 쓴다 */}
      {g.headerImage && <img src={g.headerImage} alt="" className="aspect-[460/215] w-full object-cover" loading="lazy" />}
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold leading-snug group-hover:underline">{g.name}</h3>
          {g.metacritic && !compactView && (
            <span title="Metacritic 전문가 평점" className="shrink-0 rounded bg-zinc-800 px-1.5 py-0.5 text-xs font-bold text-white">
              MC {g.metacritic}
            </span>
          )}
        </div>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">👥 {playersText(g)}</p>
        {!compactView && (
          <div className="flex flex-wrap gap-1">
            {modeBadges(g).map((m) => (
              <span key={m} className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs dark:bg-zinc-800">
                {m}
              </span>
            ))}
            {g.korean.supported && (
              <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs text-sky-900 dark:bg-sky-900/40 dark:text-sky-200">
                한국어{g.korean.audio ? "·음성" : ""}
              </span>
            )}
          </div>
        )}
        <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-sm">
          <dt className="text-zinc-500">전체 평가</dt>
          <dd>
            {g.reviews.all.desc} {g.reviews.all.positivePercent}% ({compact(g.reviews.all.total)})
          </dd>
          {!compactView && (
            <>
              <dt className="text-zinc-500">한국어 평가</dt>
              <dd>{koreanReviewText(g)}</dd>
            </>
          )}
        </dl>
        <div className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-1">
          {g.price.discountPercent > 0 && (
            <span className="rounded bg-lime-600 px-1.5 text-sm font-bold text-white">-{g.price.discountPercent}%</span>
          )}
          {g.price.discountPercent > 0 && <span className="text-sm text-zinc-400 line-through">{won(g.price.initialKrw)}</span>}
          <span className="text-lg font-bold">{won(g.price.krw)}</span>
          {g.itad?.historyLowKrw != null && !g.price.isFree && (
            <span className="text-xs text-zinc-500">역대 최저 {won(g.itad.historyLowKrw)}</span>
          )}
        </div>
        {item.badges.length > 0 && (
          <div className="flex gap-1">
            {item.badges.map((b) => (
              <span key={b} className={`rounded px-2 py-0.5 text-xs font-semibold ${BADGE_STYLE[b]}`}>
                {BADGE_TEXT[b]}
              </span>
            ))}
          </div>
        )}
        {item.reason && !compactView && <p className="text-xs text-violet-700 dark:text-violet-300">💡 {item.reason}</p>}
      </div>
    </Link>
  );
}
