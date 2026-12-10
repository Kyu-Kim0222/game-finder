"use client";
// 방 화면은 브라우저 저장소와 WebRTC를 쓰므로 서버에서 그리지 않는다
import dynamic from "next/dynamic";

const Room = dynamic(() => import("./Room"), { ssr: false, loading: () => <p className="text-zinc-500">불러오는 중…</p> });

export function RoomLoader(props: { code: string; genres: string[] }) {
  return <Room {...props} />;
}
