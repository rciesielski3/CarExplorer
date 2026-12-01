import {
  ENTITLEMENT_ID,
  Entitlement,
  entitlementFromActive,
  parseCachedEntitlement,
  shouldShowAds,
} from "../entitlement";

describe("entitlementFromActive", () => {
  it("is premium when no_ads is active", () => {
    expect(entitlementFromActive({ [ENTITLEMENT_ID]: { isActive: true } })).toBe(
      "premium"
    );
  });

  it("is free when no_ads is absent (revoked/refunded) or other entitlements only", () => {
    expect(entitlementFromActive({})).toBe("free");
    expect(entitlementFromActive({ other: { isActive: true } })).toBe("free");
  });
});

describe("parseCachedEntitlement", () => {
  it.each([
    ["premium", "premium"],
    ["free", "free"],
    [null, "unknown"],
    ["", "unknown"],
    ["true", "unknown"],
    ["unknown", "unknown"],
    ["PREMIUM", "unknown"],
  ])("%p -> %p", (raw, expected) => {
    expect(parseCachedEntitlement(raw)).toBe(expected);
  });
});

describe("shouldShowAds", () => {
  const entitlements: Entitlement[] = ["unknown", "free", "premium"];
  const cases: [boolean, boolean, Entitlement][] = [];
  for (const adsEnabled of [true, false])
    for (const canRequestAds of [true, false])
      for (const e of entitlements) cases.push([adsEnabled, canRequestAds, e]);

  it.each(cases)(
    "adsEnabled=%p canRequestAds=%p entitlement=%p",
    (adsEnabled, canRequestAds, entitlement) => {
      const expected = adsEnabled && canRequestAds && entitlement === "free";
      expect(shouldShowAds(entitlement, { canRequestAds }, { adsEnabled })).toBe(
        expected
      );
    }
  );
});
