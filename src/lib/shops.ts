// 판매처 분류와 구매 안내 (기능 명세 04 3.2~3.4)
import type { Deal } from "@/lib/adapters/itad";

export type ShopKind = "official" | "authorized" | "keyshop";

/** 게임사·플랫폼 직영 스토어 (ITAD 판매처 이름 기준) */
const OFFICIAL = new Set(["Steam", "Epic Game Store", "EA Store", "Ubisoft Store", "GOG", "Microsoft Store", "Blizzard"]);
/** 키 판매처(중개 장터). ITAD 한국 판매처 목록에는 없지만 대비해 둔다 */
const KEYSHOPS = new Set(["G2A", "Kinguin", "Eneba", "Gamivo", "K4G", "CDKeys", "HRK Game", "MMOGA"]);

export function shopKind(shop: string): ShopKind {
  if (OFFICIAL.has(shop)) return "official";
  if (KEYSHOPS.has(shop)) return "keyshop";
  return "authorized";
}

export const KIND_LABEL: Record<ShopKind, string> = {
  official: "공식",
  authorized: "인증 판매처",
  keyshop: "⚠ 키 판매처",
};

/** Steam에서 실행되는 상품인가 (Steam 직판이거나 Steam 키) */
export function runsOnSteam(d: Deal): boolean {
  return d.shop === "Steam" || d.drm.some((x) => /steam/i.test(x));
}

export function platformLabel(d: Deal): string {
  if (runsOnSteam(d)) return "Steam에서 실행";
  if (d.drm.some((x) => /drm free/i.test(x)) || (d.drm.length === 0 && d.shop === "GOG")) return "DRM 없이 실행 (설치 파일)";
  if (d.drm.length > 0) return `${d.drm.join(", ")}에서 실행`;
  return "실행 플랫폼 확인 필요";
}

/** 강조 카드: Steam에서 실행되는 공식·인증 판매처 중 최저가 (기능 명세 04 3.2b) */
export function bestSteamDeal(deals: Deal[]): Deal | null {
  return deals.filter((d) => runsOnSteam(d) && shopKind(d.shop) !== "keyshop").sort((a, b) => a.priceKrw - b.priceKrw)[0] ?? null;
}

export function howToBuy(d: Deal): string[] {
  if (d.shop === "Steam") {
    return ["Steam 상점에서 바로 구매해요.", "구매 14일 이내, 플레이 2시간 미만이면 Steam에서 환불을 신청할 수 있어요."];
  }
  const kind = shopKind(d.shop);
  if (!runsOnSteam(d)) {
    return [
      `${d.shop}에서 구매하면 ${platformLabel(d).replace(/ \(설치 파일\)$/, "")}돼요. Steam 라이브러리에는 추가되지 않아요.`,
      "친구들과 같은 플랫폼에서 하거나, 게임이 크로스플레이를 지원하는지 확인하세요.",
    ];
  }
  const steps = [
    `${d.shop}에서 구매하면 Steam 키(제품 코드)를 받아요.`,
    "Steam 클라이언트 → 게임 → \"Steam에서 제품 활성화\"에 키를 입력하면 라이브러리에 추가돼요.",
    "상품 설명에서 한국에서 등록할 수 있는 키인지(지역 제한) 꼭 확인하세요.",
    "키를 확인하거나 등록한 뒤에는 환불이 어려운 경우가 많아요.",
  ];
  if (kind === "keyshop") steps.push("키 판매처예요. 아래 주의 사항을 먼저 읽어 주세요.");
  return steps;
}

export const KEYSHOP_WARNINGS = [
  "환불이 거의 안 돼요. 키를 확인한 뒤에는 환불이 어려워요.",
  "지역 제한 키일 수 있어요. 다른 나라 전용 키는 한국 계정에서 등록이 안 될 수 있어요.",
  "출처를 알 수 없는 키가 섞여 있어요. 도용 카드로 산 키는 나중에 게임사가 회수(비활성화)할 수 있어요.",
  "판매자마다 신뢰도가 달라요. 판매자 평점과 거래 수를 확인하세요.",
  "추가 수수료나 '구매자 보호' 유료 옵션이 붙어서 최종 가격이 더 비쌀 수 있어요.",
  "키 판매처에서 산 게임은 개발사에 돈이 거의 가지 않아요.",
];
