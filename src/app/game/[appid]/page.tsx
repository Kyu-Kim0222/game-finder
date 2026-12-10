// 게임 상세(가격 비교) 화면 — 기능 명세 04, Plan.md 8절
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cacheLife } from "next/cache";
import { gamesByAppid } from "@/lib/data";
import * as itad from "@/lib/adapters/itad";
import { compact, dateTimeKo, koreanReviewText, modeBadges, playersText, won } from "@/lib/format";
import { KEYSHOP_WARNINGS, KIND_LABEL, bestSteamDeal, howToBuy, platformLabel, shopKind } from "@/lib/shops";

/** ITAD 실시간 가격 (6시간 단위 캐시 — NFR-03) */
async function getLivePrices(appid: number, knownItadId: string | null) {
  "use cache";
  cacheLife("hours");
  if (!itad.hasItadKey()) return null;
  try {
    const id = knownItadId ?? (await itad.lookupItadId(appid));
    if (!id) return null;
    const [p] = await itad.getPrices([id]);
    return p ? { ...p, fetchedAt: new Date().toISOString() } : null;
  } catch {
    return null;
  }
}

export default function GamePage({ params }: PageProps<"/game/[appid]">) {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <Link href="/" className="text-sm text-zinc-500 hover:underline">
        ← 검색으로 돌아가기
      </Link>
      <Suspense fallback={<p className="text-zinc-500">불러오는 중…</p>}>
        <GameDetail params={params} />
      </Suspense>
    </main>
  );
}

async function GameDetail({ params }: { params: PageProps<"/game/[appid]">["params"] }) {
  const { appid } = await params;
  const g = gamesByAppid.get(Number(appid));
  if (!g) notFound();

  return (
    <>
      <section className="flex flex-col gap-4 sm:flex-row">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {g.headerImage && <img src={g.headerImage} alt="" className="w-full rounded-xl sm:w-80" />}
        <div className="flex flex-1 flex-col gap-2">
          <h1 className="text-2xl font-bold">{g.name}</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">👥 {playersText(g)}</p>
          <div className="flex flex-wrap gap-1">
            {[...modeBadges(g), ...g.genres].map((b) => (
              <span key={b} className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs dark:bg-zinc-800">
                {b}
              </span>
            ))}
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-zinc-500">전체 평가</dt>
            <dd>
              {g.reviews.all.desc} {g.reviews.all.positivePercent}% ({compact(g.reviews.all.total)})
            </dd>
            <dt className="text-zinc-500">한국어 평가</dt>
            <dd>{koreanReviewText(g)}</dd>
            {g.metacritic && (
              <>
                <dt className="text-zinc-500">Metacritic</dt>
                <dd>{g.metacritic}점</dd>
              </>
            )}
            <dt className="text-zinc-500">한국어</dt>
            <dd>{g.korean.supported ? `지원${g.korean.audio ? " (음성 포함)" : ""}` : "미지원"}</dd>
          </dl>
          <a
            href={`https://store.steampowered.com/app/${g.appid}`}
            target="_blank"
            rel="noopener"
            className="mt-1 self-start text-sm text-violet-700 hover:underline dark:text-violet-300"
          >
            Steam 상점에서 보기 ↗
          </a>
        </div>
      </section>

      <section className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <h2 className="mb-2 text-lg font-bold">가격 요약</h2>
        <p className="flex flex-wrap items-baseline gap-2">
          <span className="text-sm text-zinc-500">Steam 현재가</span>
          {g.price.discountPercent > 0 && <span className="rounded bg-lime-600 px-1.5 text-sm font-bold text-white">-{g.price.discountPercent}%</span>}
          <span className="text-2xl font-bold">{won(g.price.krw)}</span>
          {g.price.discountPercent > 0 && <span className="text-zinc-400 line-through">{won(g.price.initialKrw)}</span>}
        </p>
        <p className="text-xs text-zinc-500">Steam 가격 기준: {dateTimeKo(g.priceUpdatedAt)}</p>
      </section>

      <Suspense fallback={<p className="text-zinc-500">판매처 가격을 불러오는 중…</p>}>
        <PriceComparison appid={g.appid} itadId={g.itad?.id ?? null} isFree={g.price.isFree} />
      </Suspense>

      <section className="rounded-xl bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-900/20 dark:text-amber-100">
        <h2 className="mb-2 font-bold">⚠ 키 판매처(G2A, Kinguin 등)에서 사기 전에</h2>
        <p className="mb-2">더 싸게 보이는 키 판매처는 개인·업체가 키를 사고파는 중개 장터예요. 아래 위험이 있어요.</p>
        <ul className="list-disc space-y-1 pl-5">
          {KEYSHOP_WARNINGS.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      </section>

      {g.pcgwTitle && (
        <p className="text-xs text-zinc-500">
          인원 정보 출처:{" "}
          <a className="underline" href={`https://www.pcgamingwiki.com/wiki/${encodeURIComponent(g.pcgwTitle.replace(/ /g, "_"))}`} target="_blank" rel="noopener">
            PCGamingWiki – {g.pcgwTitle}
          </a>{" "}
          (CC BY-NC-SA)
        </p>
      )}
    </>
  );
}

async function PriceComparison({ appid, itadId, isFree }: { appid: number; itadId: string | null; isFree: boolean }) {
  if (isFree) return null;
  const prices = await getLivePrices(appid, itadId);
  if (!prices || prices.deals.length === 0) {
    return <p className="text-sm text-zinc-500">다른 판매처 정보가 없어요. Steam 가격만 확인할 수 있어요.</p>;
  }
  const best = bestSteamDeal(prices.deals);
  return (
    <>
      {best && (
        <section className="rounded-xl border-2 border-violet-500 p-4">
          <h2 className="text-sm font-semibold text-violet-700 dark:text-violet-300">Steam에서 실행되는 최저가</h2>
          <p className="mt-1 flex flex-wrap items-baseline gap-2">
            <span className="text-2xl font-bold">{won(best.priceKrw)}</span>
            {best.cut > 0 && <span className="text-sm text-zinc-500">({best.cut}% 할인)</span>}
            <span className="text-sm">· {best.shop}</span>
          </p>
          {prices.historyLowKrw != null && (
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              역대 최저가 {won(prices.historyLowKrw)}
              {best.priceKrw <= prices.historyLowKrw ? " · 지금이 역대 최저가예요!" : ""}
            </p>
          )}
          <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm">
            {howToBuy(best).map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          <a href={best.url} target="_blank" rel="noopener nofollow" className="mt-3 inline-block rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white hover:bg-violet-700">
            구매하러 가기 ↗
          </a>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">판매처별 가격</h2>
        <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {prices.deals.map((d) => {
            const kind = shopKind(d.shop);
            return (
              <li key={`${d.shopId}-${d.url}`}>
                <details className="group p-3">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-semibold">{d.shop}</span>
                    <span className={`rounded px-1.5 text-xs ${kind === "keyshop" ? "bg-rose-600 text-white" : "bg-zinc-100 dark:bg-zinc-800"}`}>{KIND_LABEL[kind]}</span>
                    <span className="text-xs text-zinc-500">{platformLabel(d)}</span>
                    <span className="ml-auto font-bold">{won(d.priceKrw)}</span>
                    {d.cut > 0 && <span className="text-sm text-lime-700 dark:text-lime-400">-{d.cut}%</span>}
                  </summary>
                  <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm text-zinc-700 dark:text-zinc-300">
                    {howToBuy(d).map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                  <a href={d.url} target="_blank" rel="noopener nofollow" className="mt-2 inline-block text-sm text-violet-700 hover:underline dark:text-violet-300">
                    {d.shop}에서 보기 ↗
                  </a>
                </details>
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-zinc-500">가격 출처: IsThereAnyDeal · 기준 {dateTimeKo(prices.fetchedAt)} · 실제 결제 금액은 판매처에서 확인하세요.</p>
      </section>
    </>
  );
}
