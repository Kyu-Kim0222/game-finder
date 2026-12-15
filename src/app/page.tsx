// 메인(검색) 화면 — Plan.md 8절
import { Suspense } from "react";
import Link from "next/link";
import { Finder } from "@/components/Finder";
import { allGenres, dataUpdatedAt, games } from "@/lib/data";
import { dateTimeKo } from "@/lib/format";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 sm:py-12">
      <section className="flex flex-col items-start gap-4">
        <span className="rounded-full border border-violet-400/30 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-200">
          게임 {games.length.toLocaleString("ko-KR")}개 · 가격 기준 {dateTimeKo(dataUpdatedAt)}
        </span>
        <h1 className="font-display text-4xl leading-tight text-white sm:text-6xl">
          오늘 밤엔 <span className="text-gradient">뭐 하지?</span>
        </h1>
        <p className="max-w-2xl text-base text-zinc-300 sm:text-lg">
          친구들과 함께 할 게임도, 혼자 할 게임도 인원수·가격·평가로 찾고 최저가까지 알려드려요.
        </p>
        <Link href="/room" className="btn-ghost inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold">
          👥 친구들과 방 만들어 같이 고르기 <span aria-hidden>→</span>
        </Link>
      </section>
      <Suspense fallback={<p className="text-zinc-400">불러오는 중…</p>}>
        <Finder genres={allGenres} gameCount={games.length} />
      </Suspense>
    </main>
  );
}
