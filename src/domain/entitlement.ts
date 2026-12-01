export type Entitlement = "unknown" | "free" | "premium";

// RevenueCat entitlement id and the Play Console product id that unlocks it.
export const ENTITLEMENT_ID = "no_ads";
export const PRODUCT_ID = "remove_ads";
export const ENTITLEMENT_CACHE_KEY = "entitlement:v1";

export const entitlementFromActive = (
  active: Record<string, unknown>
): Entitlement => (ENTITLEMENT_ID in active ? "premium" : "free");

export const parseCachedEntitlement = (raw: string | null): Entitlement =>
  raw === "premium" || raw === "free" ? raw : "unknown";

export const shouldShowAds = (
  entitlement: Entitlement,
  consent: { canRequestAds: boolean },
  config: { adsEnabled: boolean }
): boolean =>
  config.adsEnabled && consent.canRequestAds && entitlement === "free";
