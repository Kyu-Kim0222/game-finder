import Link from "next/link";

// 출처 표시와 Valve 무관 안내 (NFR-09)
export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-zinc-800 bg-zinc-950 px-6 py-8 text-xs text-zinc-500">
      <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-3">
        <p>
          데이터: Steam, IsThereAnyDeal, PCGamingWiki(CC BY-NC-SA), SteamSpy. Valve 및 각 서비스와 관련이 없는 개인 프로젝트예요.
        </p>
        <nav className="flex gap-4">
          <Link href="/about" className="transition hover:text-zinc-200">
            소개
          </Link>
          <Link href="/privacy" className="transition hover:text-zinc-200">
            개인정보 처리방침
          </Link>
        </nav>
      </div>
    </footer>
  );
}
