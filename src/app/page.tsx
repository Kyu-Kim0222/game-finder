// 메인(검색) 화면 — Plan.md 8절
import { Suspense } from "react";
import Link from "next/link";
import { Finder } from "@/components/Finder";
import { allGenres, dataUpdatedAt, games } from "@/lib/data";
import { dateTimeKo } from "@/lib/format";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <header className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold">게임 찾아줘</h1>
          <Link href="/room" className="rounded-lg border-2 border-violet-600 px-4 py-2 text-sm font-bold text-violet-700 hover:bg-violet-50 dark:text-violet-300 dark:hover:bg-violet-950">
            👥 친구들과 같이 고르기
          </Link>
        </div>
        <p className="text-zinc-600 dark:text-zinc-400">친구들과 함께 할 게임도, 혼자 할 게임도 인원수·가격·평가로 찾고, 최저가까지 알려드려요.</p>
        <p className="text-xs text-zinc-500">
          게임 {games.length.toLocaleString("ko-KR")}개 · 가격 기준 {dateTimeKo(dataUpdatedAt)}
        </p>
      </header>
      <Suspense fallback={<p className="text-zinc-500">불러오는 중…</p>}>
        <Finder genres={allGenres} gameCount={games.length} />
      </Suspense>
    </main>
  );
}
