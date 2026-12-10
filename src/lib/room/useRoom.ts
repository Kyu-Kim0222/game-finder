"use client";
// 같이 고르기 방의 브라우저끼리 연결 (ADR-0007). 방장 브라우저가 상태의 기준이다.
// 방장: Peer ID = gamefinder-room-<코드>, 참여자 요청을 roomReducer로 반영하고 상태 전체를 모두에게 보낸다.
// 참여자: 임의 Peer ID로 방장에게 접속해 hello/pick만 보낸다.
import { useCallback, useEffect, useRef, useState } from "react";
import type { DataConnection, Peer as PeerType } from "peerjs";
import type { OwnedGame } from "@/lib/types";
import { initialRoom, roomReducer, type RoomAction, type RoomState } from "./state";

const PREFIX = "gamefinder-room-";
export const hostPeerId = (code: string) => `${PREFIX}${code}`;

/** 참여자 → 방장 */
/** 방에서 쓰는 Steam 정보: 닉네임 + 보유 게임 (보유 목록은 방장 브라우저에만 간다) */
export type RoomSteam = { nickname: string; owned: OwnedGame[] };
type ToHost =
  | { t: "hello"; clientId: string; name: string }
  | { t: "pick"; appid: number }
  | { t: "steam"; steam: RoomSteam | null }
  | { t: "om"; index: number }
  | { t: "react"; ms: number }
  | { t: "ud"; n: number };
const MAX_OWNED = 20_000;

function cleanSteam(x: unknown): RoomSteam | null {
  const v = x as RoomSteam | null;
  if (!v || typeof v.nickname !== "string" || !Array.isArray(v.owned)) return null;
  return {
    nickname: v.nickname.slice(0, 40),
    owned: v.owned
      .filter((o) => Number.isInteger(o?.appid))
      .slice(0, MAX_OWNED)
      .map((o) => ({ appid: o.appid, minutes: Number(o.minutes) || 0, minutes2w: Number(o.minutes2w) || 0 })),
  };
}
/** 방장 → 참여자 */
type ToMember = { t: "state"; state: RoomState };

export type RoomStatus = "connecting" | "open" | "notFound" | "hostLeft" | "taken" | "error" | "blocked";
/** 이 시간 안에 방장과 직접 연결이 안 되면 네트워크가 막은 것으로 본다 */
const CONNECT_TIMEOUT_MS = 12_000;

const storage = () => (typeof window === "undefined" ? null : window.sessionStorage);
const hostKey = (code: string) => `room:${code}:host`;
const stateKey = (code: string) => `room:${code}:state`;
const steamKey = (code: string) => `room:${code}:steam`;

export const markHost = (code: string) => storage()?.setItem(hostKey(code), "1");
export const isHostTab = (code: string) => storage()?.getItem(hostKey(code)) === "1";

/** 탭마다 고정된 참여자 ID (새로고침해도 같은 사람으로 본다) */
function clientId(): string {
  const s = storage();
  let id = s?.getItem("room:clientId");
  if (!id) {
    id = `c${Math.floor(Math.random() * 1e12).toString(36)}${Date.now().toString(36)}`;
    s?.setItem("room:clientId", id);
  }
  return id;
}

/** 방장이 새로고침했을 때 저장된 검색 조건 */
export const savedHostQuery = (code: string) => loadHostState(code)?.query ?? "";

function loadHostState(code: string): RoomState | null {
  try {
    const raw = storage()?.getItem(stateKey(code));
    return raw ? (JSON.parse(raw) as RoomState) : null;
  } catch {
    return null;
  }
}

export function useRoom(code: string, host: boolean, name: string | null) {
  const [state, setState] = useState<RoomState | null>(null);
  const [status, setStatus] = useState<RoomStatus>("connecting");
  const [attempt, setAttempt] = useState(0);
  const [myId] = useState(clientId);
  const stateRef = useRef<RoomState | null>(null);
  const conns = useRef(new Map<string, { conn: DataConnection; clientId: string | null }>());
  const hostConn = useRef<DataConnection | null>(null);
  /** 방장만: 참여자 ID → Steam 보유 게임 */
  const steamById = useRef(new Map<string, RoomSteam>());

  const saveSteam = useCallback(() => {
    try {
      storage()?.setItem(steamKey(code), JSON.stringify([...steamById.current]));
    } catch {
      /* 저장 공간이 모자라면 새로고침 때만 다시 연결하면 된다 */
    }
  }, [code]);


  // 방장: 상태를 바꾸고 저장하고 모두에게 보낸다
  const apply = useCallback(
    (action: RoomAction) => {
      const prev = stateRef.current ?? initialRoom(code);
      const next = roomReducer(prev, action);
      if (next === prev) return;
      stateRef.current = next;
      setState(next);
      storage()?.setItem(stateKey(code), JSON.stringify(next));
      const msg: ToMember = { t: "state", state: next };
      for (const { conn } of conns.current.values()) if (conn.open) conn.send(msg);
    },
    [code],
  );

  /** 방장: Steam 연결을 반영 (목록은 내 브라우저에, 요약만 모두에게) */
  const setSteam = useCallback(
    (id: string, steam: RoomSteam | null) => {
      if (steam) steamById.current.set(id, steam);
      else steamById.current.delete(id);
      saveSteam();
      apply({ type: "linkSteam", id, steam: steam ? { nickname: steam.nickname, games: steam.owned.length } : null });
    },
    [saveSteam, apply],
  );

  useEffect(() => {
    if (!name) return;
    let cancelled = false;
    let peer: PeerType | null = null;
    const connMap = conns.current;

    void (async () => {
      const { Peer } = await import("peerjs");
      // 주소에 ?debug 를 붙이면 연결 과정을 콘솔에 남긴다 (문제 확인용)
      const debug = new URLSearchParams(window.location.search).has("debug") ? 3 : 0;
      if (cancelled) return;
      setStatus("connecting");

      if (host) {
        try {
          const saved = storage()?.getItem(steamKey(code));
          if (saved) steamById.current = new Map(JSON.parse(saved) as [string, RoomSteam][]);
        } catch {
          /* 무시 */
        }
        const restored = loadHostState(code);
        stateRef.current = restored ?? initialRoom(code);
        setState(stateRef.current);
        apply({ type: "join", id: myId, name, host: true });

        peer = new Peer(hostPeerId(code), { debug });
        peer.on("open", () => !cancelled && setStatus("open"));
        peer.on("connection", (conn) => {
          connMap.set(conn.peer, { conn, clientId: null });
          conn.on("open", () => {
            if (stateRef.current) conn.send({ t: "state", state: stateRef.current } satisfies ToMember);
          });
          conn.on("data", (raw) => {
            const msg = raw as ToHost;
            const entry = connMap.get(conn.peer);
            if (!entry) return;
            if (msg?.t === "hello" && typeof msg.clientId === "string") {
              entry.clientId = msg.clientId.slice(0, 40);
              apply({ type: "join", id: entry.clientId, name: String(msg.name ?? "") });
            } else if (msg?.t === "pick" && entry.clientId && Number.isInteger(msg.appid)) {
              apply({ type: "pick", id: entry.clientId, appid: msg.appid });
            } else if (msg?.t === "react" && entry.clientId && typeof msg.ms === "number") {
              apply({ type: "react", id: entry.clientId, ms: msg.ms });
            } else if (msg?.t === "ud" && entry.clientId && Number.isInteger(msg.n)) {
              apply({ type: "udGuess", id: entry.clientId, n: msg.n });
            } else if (msg?.t === "om" && entry.clientId && Number.isInteger(msg.index)) {
              apply({ type: "omDraw", id: entry.clientId, index: msg.index });
            } else if (msg?.t === "steam" && entry.clientId) {
              setSteam(entry.clientId, cleanSteam(msg.steam));
            }
          });
          const gone = () => {
            const entry = connMap.get(conn.peer);
            connMap.delete(conn.peer);
            const stillHere = entry?.clientId && [...connMap.values()].some((e) => e.clientId === entry.clientId);
            if (entry?.clientId && !stillHere) apply({ type: "leave", id: entry.clientId });
          };
          conn.on("close", gone);
          conn.on("error", gone);
        });
        peer.on("error", (e) => {
          if (cancelled) return;
          // 새로고침 직후엔 예전 ID가 잠시 남아 있다 → 조금 뒤 다시 시도
          if (e.type === "unavailable-id") {
            if (attempt < 4) setTimeout(() => !cancelled && setAttempt((a) => a + 1), 2500);
            else setStatus("taken");
          } else if (e.type !== "peer-unavailable") setStatus("error");
        });
        peer.on("disconnected", () => !cancelled && peer?.reconnect());
      } else {
        peer = new Peer({ debug });
        peer.on("open", () => {
          if (cancelled || !peer) return;
          const conn = peer.connect(hostPeerId(code), { reliable: true });
          hostConn.current = conn;
          // 신호는 오갔는데 직접 연결이 안 열리는 네트워크가 있다 → 계속 "연결 중"으로 두지 않고 알려 준다
          const giveUp = setTimeout(() => {
            if (!cancelled && !conn.open) setStatus("blocked");
          }, CONNECT_TIMEOUT_MS);
          conn.on("open", () => {
            clearTimeout(giveUp);
            conn.send({ t: "hello", clientId: myId, name } satisfies ToHost);
            setStatus("open");
          });
          conn.on("data", (raw) => {
            const msg = raw as ToMember;
            if (msg?.t === "state") {
              stateRef.current = msg.state;
              setState(msg.state);
            }
          });
          conn.on("close", () => !cancelled && setStatus("hostLeft"));
        });
        peer.on("error", (e) => {
          if (cancelled) return;
          if (e.type === "peer-unavailable") setStatus(stateRef.current ? "hostLeft" : "notFound");
          else setStatus("error");
        });
      }
    })();

    return () => {
      cancelled = true;
      connMap.clear();
      hostConn.current = null;
      peer?.destroy();
    };
  }, [code, host, name, attempt, apply, myId, setSteam]);

  /** 방장은 바로 반영, 참여자는 방장에게 보낸다 */
  const pick = useCallback(
    (appid: number) => {
      if (host) apply({ type: "pick", id: myId, appid });
      else hostConn.current?.send({ t: "pick", appid } satisfies ToHost);
    },
    [host, apply, myId],
  );

  /** 내 Steam 연결/해제: 방장은 바로, 참여자는 방장에게 보낸다 */
  const linkSteam = useCallback(
    (steam: RoomSteam | null) => {
      if (host) setSteam(myId, steam);
      else hostConn.current?.send({ t: "steam", steam } satisfies ToHost);
    },
    [host, myId, setSteam],
  );

  /** 도둑잡기에서 내 차례에 상대 카드 index번째를 뽑는다 */
  const omDraw = useCallback(
    (index: number) => {
      if (host) apply({ type: "omDraw", id: myId, index });
      else hostConn.current?.send({ t: "om", index } satisfies ToHost);
    },
    [host, apply, myId],
  );

  /** 반응속도: 내 반응 시간(ms, 부정 출발은 -1)을 보낸다 */
  const react = useCallback(
    (ms: number) => {
      if (host) apply({ type: "react", id: myId, ms });
      else hostConn.current?.send({ t: "react", ms } satisfies ToHost);
    },
    [host, apply, myId],
  );

  /** 업다운: 내 차례에 숫자를 부른다 */
  const udGuess = useCallback(
    (n: number) => {
      if (host) apply({ type: "udGuess", id: myId, n });
      else hostConn.current?.send({ t: "ud", n } satisfies ToHost);
    },
    [host, apply, myId],
  );

  /** 방장만: 접속 중이고 Steam을 연결한 사람들의 이름과 보유 게임 */
  const steamLists = useCallback(() => {
    const members = stateRef.current?.members ?? [];
    return members
      .filter((m) => m.online && steamById.current.has(m.id))
      .map((m) => ({ id: m.id, name: m.name, owned: steamById.current.get(m.id)!.owned }));
  }, []);

  const reconnect = useCallback(() => setAttempt((a) => a + 1), []);

  return { state, status, myId, apply, pick, omDraw, react, udGuess, linkSteam, steamLists, reconnect };
}
