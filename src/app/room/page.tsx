// 같이 고르기 방 만들기 (FR-14): 코드를 만들고 이 탭을 방장으로 표시한 뒤 방으로 이동한다
import { CreateRoom } from "@/components/CreateRoom";

export const metadata = { title: "같이 고르기 · 게임 찾아줘" };

export default function RoomCreatePage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <CreateRoom />
    </main>
  );
}
