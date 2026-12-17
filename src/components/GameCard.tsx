import Link from "next/link";
import type { Recommendation } from "@/lib/recommend/recommend";
import { compact, koreanReviewText, modeBadges, playersText, won } from "@/lib/format";

const BADGE_TEXT = { historicalLow: "역대 최저가", worthWaiting: "할인 기다려볼 만함" } as const;
const BADGE_STYLE = {
  historicalLow: "bg-mint/15 text-mint",
  worthWaiting: "bg-amber-400/10 text-amber-200",
} as const;

// 평가 비율에 따라 색을 바꾼다 (높을수록 강조색)
const reviewTone = (pct: number) => (pct >= 90 ? "text-mint" : pct >= 70 ? "text-zinc-100" : "text-amber-300");

export function GameCard({ item, compactView = false }: { item: Recommendation; compactView?: boolean }) {
  const g = item.game;
  const onSale = g.price.discountPercent > 0;
  return (
    <Link
      href={`/game/${g.appid}`}
      className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 transition hover:border-zinc-600"
    >
      <div className="relative aspect-[460/215] w-full overflow-hidden bg-zinc-800">
        {/* eslint-disable-next-line @next/next/no-img-element -- Steam 이미지 도메인을 그대로 쓴다 */}
        {g.headerImage && <img src={g.headerImage} alt="" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" loading="lazy" />}
        {onSale && (
          <span className="absolute left-2 top-2 rounded-md bg-mint px-2 py-0.5 font-mono text-sm text-zinc-950">-{g.price.discountPercent}%</span>
        )}
        {g.metacritic && !compactView && (
          <span title="Metacritic 전문가 평점" className="absolute right-2 top-2 rounded-md bg-zinc-950/80 px-2 py-0.5 font-mono text-xs text-white">
            MC {g.metacritic}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <h3 className="text-base font-bold leading-snug text-white group-hover:text-mint">{g.name}</h3>
        <p className="text-sm text-zinc-300">{playersText(g)}</p>
        {!compactView && (
          <div className="flex flex-wrap gap-1.5">
            {modeBadges(g).map((m) => (
              <span key={m} className="rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">
                {m}
              </span>
            ))}
            {g.korean.supported && (
              <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-100">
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
          <p className="rounded-md bg-zinc-800 px-2.5 py-1.5 text-xs text-zinc-300">{item.reason}</p>
        )}
        <div className="mt-auto flex flex-wrap items-baseline justify-end gap-x-2 border-t border-zinc-800 pt-3">
          {g.itad?.historyLowKrw != null && !g.price.isFree && (
            <span className="mr-auto text-xs text-zinc-400">역대 최저 {won(g.itad.historyLowKrw)}</span>
          )}
          {onSale && <span className="text-sm text-zinc-500 line-through">{won(g.price.initialKrw)}</span>}
          <span className={`font-mono text-lg ${onSale ? "text-mint" : "text-white"}`}>{won(g.price.krw)}</span>
        </div>
      </div>
    </Link>
  );
}
