"use client";
// Steam 연동 칸 (기능 명세 01). 결과는 브라우저에만 저장한다.
import { useState } from "react";
import type { UserProfile } from "@/lib/types";

type Props = {
  profile: UserProfile | null;
  tasteSummary: string[];
  onLinked: (p: UserProfile) => void;
  onUnlink: () => void;
};

export function SteamLink({ profile, tasteSummary, onLinked, onUnlink }: Props) {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function link(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/steam/profile?input=${encodeURIComponent(input)}`);
      const body = await res.json();
      if (!res.ok) setError(body.error ?? "연동에 실패했어요");
      else {
        onLinked(body as UserProfile);
        setInput("");
      }
    } catch {
      setError("Steam 응답이 없어요. 연동 없이 먼저 찾아볼까요?");
    } finally {
      setBusy(false);
    }
  }

  if (profile) {
    return (
      <section className="panel flex flex-wrap items-center gap-4 p-4 sm:p-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {profile.avatar && <img src={profile.avatar} alt="" className="h-12 w-12 rounded-xl ring-2 ring-violet-400/50" />}
        <div className="flex-1 text-sm">
          <p className="text-zinc-300">
            <span className="mr-1.5 rounded-md bg-emerald-400/15 px-1.5 py-0.5 text-xs font-bold text-emerald-300">연동됨</span>
            <b className="text-white">{profile.nickname}</b> · 보유 게임 {profile.owned.length.toLocaleString("ko-KR")}개
          </p>
          {tasteSummary.length > 0 && <p className="mt-0.5 text-zinc-400">많이 한 장르: {tasteSummary.join(", ")}</p>}
        </div>
        <button onClick={onUnlink} className="btn-ghost px-3 py-1.5 text-sm">
          연동 해제
        </button>
      </section>
    );
  }

  return (
    <section className="panel p-4 sm:p-5">
      <p className="mb-3 text-sm font-bold text-white">
        Steam 연동 <span className="ml-1 text-xs font-normal text-zinc-400">선택 · 내가 하던 게임과 비슷한 걸 먼저 보여드려요</span>
      </p>
      <form onSubmit={link} className="flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor="steam-input">
          Steam 프로필 주소 또는 SteamID
        </label>
        <input
          id="steam-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Steam 프로필 주소나 SteamID를 붙여넣으세요"
          className="field flex-1 px-3.5 py-2.5 text-sm"
        />
        <button
          disabled={busy || !input.trim()}
          className="rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-sky-900/40 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy ? "불러오는 중…" : "Steam 연동"}
        </button>
      </form>
      <p className="mt-2 text-xs text-zinc-500">
        🔒 비밀번호는 필요 없고, 정보는 이 브라우저에만 저장돼요.
      </p>
      {error === "PRIVATE" ? (
        <div className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">
          게임 목록이 비공개예요. Steam 프로필 → <b>프로필 편집</b> → <b>개인 정보 설정</b>에서 <b>게임 세부 정보</b>를
          &quot;공개&quot;로 바꾼 뒤 다시 시도해 주세요.
        </div>
      ) : (
        error && <p className="mt-2 text-sm text-rose-400">{error}</p>
      )}
    </section>
  );
}
