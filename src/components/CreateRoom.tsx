"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { makeRoomCode } from "@/lib/room/state";
import { markHost } from "@/lib/room/useRoom";

export function CreateRoom() {
  const router = useRouter();
  useEffect(() => {
    const code = makeRoomCode();
    markHost(code);
    router.replace(`/room/${code}`);
  }, [router]);
  return <p className="text-zinc-500">방을 만드는 중…</p>;
}
