// 메인(검색) 화면 — Plan.md 8절, 디자인은 ADR-0013
import { Suspense } from "react";
import Link from "next/link";
import { Finder } from "@/components/Finder";
import { allGenres, dataUpdatedAt, games } from "@/lib/data";
import { dateTimeKo } from "@/lib/format";

export default function Home() {
  const intro = (
    <section className="flex flex-col items-start gap-3 pt-2 lg:pt-8">
      <p className="text-sm text-zinc-400">
        게임 {games.length.toLocaleString("ko-KR")}개 · 가격 기준 {dateTimeKo(dataUpdatedAt)}
      </p>
      <h1 className="font-display text-4xl text-white sm:text-5xl">오늘 밤엔 뭐 하지?</h1>
      <p className="max-w-2xl text-base text-zinc-400 sm:text-lg">
        조건을 고르고 <b className="font-semibold text-zinc-200">게임 찾기</b>를 누르세요. 친구들과 할 게임도, 혼자 할 게임도 최저가까지 알려드려요.
      </p>
      <Link href="/room" className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-mint hover:underline">
        친구들과 방 만들어 같이 고르기 <span aria-hidden>→</span>
      </Link>
    </section>
  );
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8">
      <Suspense fallback={<p className="text-zinc-400">불러오는 중…</p>}>
        <Finder genres={allGenres} gameCount={games.length} intro={intro} />
      </Suspense>
    </main>
  );
}
