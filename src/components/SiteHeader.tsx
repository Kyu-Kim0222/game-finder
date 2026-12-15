import Link from "next/link";

// 모든 화면 위의 상단 막대: 로고 + 같이 고르기 바로가기
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-white/5 bg-[#0a0b18]/70 backdrop-blur-lg">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <span aria-hidden className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-pink-500 text-base shadow-lg shadow-fuchsia-900/40">
            🎮
          </span>
          <span className="font-display text-xl tracking-tight text-white">게임 찾아줘</span>
        </Link>
        <nav className="flex items-center gap-1 text-sm">
          <Link href="/" className="rounded-lg px-3 py-1.5 text-zinc-300 transition hover:bg-white/5 hover:text-white">
            게임 찾기
          </Link>
          <Link href="/room" className="rounded-lg px-3 py-1.5 text-zinc-300 transition hover:bg-white/5 hover:text-white">
            👥 같이 고르기
          </Link>
        </nav>
      </div>
    </header>
  );
}
