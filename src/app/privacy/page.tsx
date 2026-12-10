// 개인정보 처리방침 (NFR-05, Steam Web API 약관 요구사항)
import Link from "next/link";

export const metadata = { title: "개인정보 처리방침 · 게임 찾아줘" };

export default function PrivacyPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-8 sm:px-6">
      <Link href="/" className="text-sm text-zinc-500 hover:underline">
        ← 처음으로
      </Link>
      <h1 className="text-2xl font-bold">개인정보 처리방침</h1>
      <p className="text-sm text-zinc-500">시행일: 2026년 12월 10일</p>

      <h2 className="text-lg font-bold">1. 받는 정보</h2>
      <p>
        Steam 연동을 하면 입력한 Steam 프로필 주소(또는 SteamID)로 Steam Web API에서 <b>닉네임, 프로필 사진, 보유 게임 목록과 플레이 시간</b>을 가져와요.
        이 정보는 모두 Steam에서 공개로 설정된 정보예요. Steam 비밀번호는 어떤 경우에도 받지 않아요.
      </p>

      <h2 className="text-lg font-bold">2. 저장 위치와 기간</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          가져온 Steam 정보는 <b>사용자의 브라우저(localStorage)에만</b> 저장돼요. 서버나 데이터베이스에는 저장하지 않아요.
        </li>
        <li>추천을 계산할 때만 보유 게임 목록이 서버로 전송되고, 계산이 끝나면 버려져요.</li>
        <li>&quot;연동 해제&quot;를 누르면 브라우저에 저장된 Steam 정보가 바로 지워져요. 마지막 검색 조건도 브라우저에만 저장돼요.</li>
      </ul>

      <h2 className="text-lg font-bold">3. 사용 목적</h2>
      <p>보유 게임과 플레이 시간은 취향에 맞는 게임을 추천하고, 이미 가진 게임을 구분하는 데만 써요. 광고나 마케팅에 쓰지 않고 제3자에게 제공하지 않아요.</p>

      <h2 className="text-lg font-bold">4. 외부 서비스</h2>
      <p>
        Steam 정보는 Valve의 Steam Web API에서, 가격 정보는 IsThereAnyDeal에서 가져와요. 서비스는 Vercel에서 운영되며, Vercel이 일반적인 접속 기록(IP 주소 등)을
        보관할 수 있어요.
      </p>

      <h2 className="text-lg font-bold">5. 같이 고르기 방</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>방에서 입력한 닉네임과 고른 게임은 방장 브라우저에만 있고, 서버에 저장하지 않아요. 방장이 창을 닫으면 사라져요.</li>
        <li>
          방은 브라우저끼리 직접 연결(WebRTC)해서 동작해요. 이때 같은 방 사람끼리 서로의 IP 주소가 보일 수 있고, 연결을 이어 주는 PeerJS 공개 서버가 접속
          ID를 볼 수 있어요. 아는 친구하고만 링크를 나눠 주세요.
        </li>
        <li>닉네임은 다음에 다시 쓰도록 브라우저(localStorage)에 저장돼요.</li>
        <li>
          방에서 Steam을 연결하면 보유 게임 목록은 <b>방장 브라우저로만</b> 가고, 다른 친구에게는 Steam 닉네임과 게임 수만 보여요. 방장이 후보를 찾을 때만
          서버로 보내 계산하고 버려요.
        </li>
      </ul>

      <h2 className="text-lg font-bold">6. 문의</h2>
      <p>
        <a className="underline" href="https://github.com/Kyu-Kim0222/game-finder/issues" target="_blank" rel="noopener">
          GitHub 이슈
        </a>
        로 문의해 주세요.
      </p>
    </main>
  );
}
