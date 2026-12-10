// 소개 — 데이터 출처와 Valve 무관 안내 (NFR-09, Plan.md 8절)
import Link from "next/link";

export const metadata = { title: "소개 · 게임 찾아줘" };

export default function AboutPage() {
  return (
    <main className="prose-sm mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-8 sm:px-6">
      <Link href="/" className="text-sm text-zinc-500 hover:underline">
        ← 처음으로
      </Link>
      <h1 className="text-2xl font-bold">게임 찾아줘 소개</h1>
      <p>친구들과 함께 할 멀티플레이 게임(그리고 혼자 할 싱글 게임)을 인원수·가격·평가로 찾고, 판매처별 가격과 역대 최저가를 알려주는 개인 비상업 프로젝트예요.</p>
      <h2 className="text-lg font-bold">데이터 출처</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <b>Steam</b>: 게임 정보, 한국 상점 가격, 사용자 평가(전체·한국어), 보유 게임. Steam Web API를 사용해요.
        </li>
        <li>
          <b>IsThereAnyDeal</b>: 판매처별 가격과 역대 최저가.
        </li>
        <li>
          <b>PCGamingWiki</b>: 게임별 최대 멀티 인원. 콘텐츠는 CC BY-NC-SA 라이선스를 따르고, 게임 상세 화면에 문서 링크를 표시해요.
        </li>
        <li>
          <b>SteamSpy</b>: 멀티·싱글 게임 후보 목록과 사용자 태그.
        </li>
        <li>
          <b>PeerJS</b>: 같이 고르기 방에서 브라우저끼리 연결을 이어 주는 공개 서버(MIT 라이선스 라이브러리).
        </li>
        <li>
          <b>Metacritic</b> 점수는 Steam 상점 정보에 포함된 값을 보여줘요.
        </li>
      </ul>
      <p>게임 정보와 Steam 가격은 하루에 한 번 갱신되고, 판매처 가격은 몇 시간마다 갱신돼요. 실제 가격은 판매처에서 꼭 확인하세요.</p>
      <h2 className="text-lg font-bold">관계 안내</h2>
      <p>이 사이트는 Valve Corporation, Steam 및 위 서비스들과 관련이 없고, 보증을 받지 않았어요. Steam과 Steam 로고는 Valve Corporation의 상표예요.</p>
      <p>
        소스 코드:{" "}
        <a className="underline" href="https://github.com/Kyu-Kim0222/game-finder" target="_blank" rel="noopener">
          GitHub
        </a>
      </p>
    </main>
  );
}
