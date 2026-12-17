import Link from "next/link";

// 모든 화면 위의 상단 막대: 로고 + 같이 고르기 바로가기
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span aria-hidden className="grid h-7 w-7 place-items-center rounded-md bg-mint text-sm font-bold text-zinc-950">
            G
          </span>
          <span className="text-[17px] font-bold tracking-tight text-white">게임 찾아줘</span>
        </Link>
        <nav className="flex items-center gap-1 text-sm">
          <Link href="/" className="rounded-lg px-3 py-1.5 text-zinc-300 transition hover:bg-zinc-800 hover:text-white">
            게임 찾기
          </Link>
          <Link href="/room" className="rounded-lg border border-zinc-800 px-3 py-1.5 text-zinc-200 transition hover:border-zinc-600 hover:text-white">
            친구랑 같이 고르기
          </Link>
        </nav>
      </div>
    </header>
  );
}
