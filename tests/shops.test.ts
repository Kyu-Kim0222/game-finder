import { describe, expect, it } from "vitest";
import type { Deal } from "@/lib/adapters/itad";
import { bestSteamDeal, howToBuy, platformLabel, runsOnSteam, shopKind } from "@/lib/shops";

const deal = (shop: string, priceKrw: number, drm: string[] = []): Deal => ({
  shopId: 1, shop, priceKrw, regularKrw: priceKrw, cut: 0, drm, url: "https://x", expiry: null,
});

describe("판매처 (기능 명세 04)", () => {
  it("종류 구분", () => {
    expect(shopKind("Steam")).toBe("official");
    expect(shopKind("Humble Store")).toBe("authorized");
    expect(shopKind("G2A")).toBe("keyshop");
  });

  it("실행 플랫폼(DRM) 표시", () => {
    expect(runsOnSteam(deal("Steam", 1))).toBe(true);
    expect(runsOnSteam(deal("Fanatical", 1, ["Steam"]))).toBe(true);
    expect(platformLabel(deal("Epic Game Store", 1, ["Epic"]))).toBe("Epic에서 실행");
    expect(platformLabel(deal("GOG", 1, ["Drm Free"]))).toBe("DRM 없이 실행 (설치 파일)");
  });

  it("강조 카드는 Steam에서 실행되는 공식·인증 판매처 최저가 (키 판매처·Epic이 더 싸도)", () => {
    const deals = [deal("G2A", 5000, ["Steam"]), deal("Epic Game Store", 6000, ["Epic"]), deal("Fanatical", 9000, ["Steam"]), deal("Steam", 10000)];
    expect(bestSteamDeal(deals)?.shop).toBe("Fanatical");
  });

  it("구매 방법: Epic은 Steam 라이브러리에 안 들어간다고 안내", () => {
    expect(howToBuy(deal("Epic Game Store", 1, ["Epic"])).join(" ")).toContain("Steam 라이브러리에는 추가되지 않아요");
    expect(howToBuy(deal("G2A", 1, ["Steam"])).join(" ")).toContain("주의 사항");
  });
});
