// 메인(검색) 화면 — Plan.md 8절. 실제 검색·결과 화면은 Phase 3(T-303)에서 구현한다.
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-4 px-6 py-24 text-center">
      <h1 className="text-3xl font-bold">게임 찾아줘</h1>
      <p className="text-zinc-600 dark:text-zinc-400">
        친구들과 함께 할 게임을 인원수·가격·평가로 찾고, 최저가까지 알려드려요.
      </p>
      <p className="rounded-full bg-zinc-100 px-4 py-1 text-sm text-zinc-500 dark:bg-zinc-900">
        준비 중이에요
      </p>
    </main>
  );
}
