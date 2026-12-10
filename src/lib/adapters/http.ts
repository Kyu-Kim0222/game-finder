// 외부 API 공통 요청 함수. 모든 어댑터는 이 함수로만 요청한다 (CLAUDE.md 4절).

export const USER_AGENT =
  "game-finder/0.1 (personal non-commercial project; https://github.com/Kyu-Kim0222/game-finder)";

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly url: string,
  ) {
    super(`HTTP ${status}`);
  }
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Options = RequestInit & { retries?: number; timeoutMs?: number };

/** JSON을 받아 온다. 429/5xx는 잠시 쉬었다가 다시 시도한다. URL은 오류 메시지에 넣지 않는다(키 노출 방지). */
export async function fetchJson<T = unknown>(url: string, options: Options = {}): Promise<T> {
  const { retries = 3, timeoutMs = 20_000, headers, ...init } = options;
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, {
      ...init,
      headers: { "User-Agent": USER_AGENT, Accept: "application/json", ...headers },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.ok) return (await res.json()) as T;
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= retries) throw new HttpError(res.status, new URL(url).pathname);
    const retryAfter = Number(res.headers.get("retry-after"));
    await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 5_000 * (attempt + 1));
  }
}
