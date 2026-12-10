// 브라우저 저장소 (NFR-05: Steam 정보는 서버에 저장하지 않고 브라우저에만 둔다)
import type { UserProfile } from "@/lib/types";

const PROFILE_KEY = "gf.profile";
const QUERY_KEY = "gf.lastQuery";

export function loadProfile(): UserProfile | null {
  try {
    const s = localStorage.getItem(PROFILE_KEY);
    return s ? (JSON.parse(s) as UserProfile) : null;
  } catch {
    return null;
  }
}
export const saveProfile = (p: UserProfile) => localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
export const clearProfile = () => localStorage.removeItem(PROFILE_KEY);

export const loadLastQuery = () => localStorage.getItem(QUERY_KEY);
export const saveLastQuery = (q: string) => localStorage.setItem(QUERY_KEY, q);
