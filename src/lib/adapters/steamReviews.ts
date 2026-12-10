// Steam 리뷰 요약 어댑터: IUserReviewsService/GetAppReviews (키 불필요)
import type { ReviewSummary } from "@/lib/types";
import { fetchJson } from "./http";

type Raw = {
  response?: {
    query_summary?: {
      review_score?: number;
      review_score_desc?: string;
      total_positive?: number;
      total_negative?: number;
      total_reviews?: number;
    };
  };
};

export function parseReviewSummary(json: Raw): ReviewSummary | null {
  const q = json.response?.query_summary;
  if (!q || q.total_reviews === undefined) return null;
  const total = q.total_reviews ?? 0;
  return {
    score: q.review_score ?? 0,
    desc: q.review_score_desc ?? "",
    positivePercent: total > 0 ? Math.round(((q.total_positive ?? 0) / total) * 100) : 0,
    total,
  };
}

/** language: "all"(전체) 또는 "koreana"(한국어 리뷰만) */
export async function getReviewSummary(appid: number, language: "all" | "koreana") {
  const params = new URLSearchParams({
    appid: String(appid),
    num_per_page: "0",
    "languages[0]": language,
    display_language: "koreana",
  });
  const json = await fetchJson<Raw>(
    `https://api.steampowered.com/IUserReviewsService/GetAppReviews/v1/?${params}`,
  );
  return parseReviewSummary(json);
}
