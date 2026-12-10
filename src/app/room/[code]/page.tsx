// 같이 고르기 방 (FR-14~16, 기능 명세 05)
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RoomLoader as RoomClient } from "@/components/RoomLoader";
import { allGenres } from "@/lib/data";
import { isRoomCode } from "@/lib/room/state";

export const metadata = { title: "같이 고르기 방 · 게임 찾아줘" };

export default function RoomPage({ params }: PageProps<"/room/[code]">) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <Link href="/" className="text-sm text-zinc-500 hover:underline">
        ← 처음으로
      </Link>
      <Suspense fallback={<p className="text-zinc-500">불러오는 중…</p>}>
        <RoomLoader params={params} />
      </Suspense>
    </main>
  );
}

async function RoomLoader({ params }: { params: PageProps<"/room/[code]">["params"] }) {
  const { code } = await params;
  const upper = code.toUpperCase();
  if (!isRoomCode(upper)) notFound();
  return <RoomClient code={upper} genres={allGenres} />;
}
