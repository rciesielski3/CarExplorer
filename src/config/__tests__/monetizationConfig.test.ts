import {
  createMonetizationConfig,
  MONETIZATION_DEFAULTS,
  TEST_ANDROID_APP_ID,
  TEST_ANDROID_BANNER_AD_UNIT_ID,
} from "../monetizationConfig";

const globalWithDev = globalThis as unknown as { __DEV__?: boolean };
const originalDev = globalWithDev.__DEV__;

describe("monetizationConfig", () => {
  beforeEach(() => {
    globalWithDev.__DEV__ = false;
  });

  afterAll(() => {
    globalWithDev.__DEV__ = originalDev;
  });

  it("keeps ads disabled by default", () => {
    expect(createMonetizationConfig({})).toEqual(MONETIZATION_DEFAULTS);
  });

  it("enables AdMob only when explicitly configured", () => {
    expect(
      createMonetizationConfig({
        enableAds: "TRUE",
        useTestAds: "False",
        androidAppId: "ca-app-pub-test~app",
        androidBannerAdUnitId: "ca-app-pub-test/banner",
      })
    ).toEqual({
      adsEnabled: true,
      useTestAds: false,
      androidAppId: "ca-app-pub-test~app",
      androidBannerAdUnitId: "ca-app-pub-test/banner",
      revenueCatAndroidKey: "",
    });
  });

  it("does not enable ads without an Android banner ad unit", () => {
    expect(
      createMonetizationConfig({
        enableAds: "true",
        useTestAds: "false",
      })
    ).toEqual(MONETIZATION_DEFAULTS);
  });

  it("handles false test-ad flags regardless of casing", () => {
    expect(
      createMonetizationConfig({
        enableAds: "true",
        useTestAds: "False",
        androidAppId: "ca-app-pub-test~app",
        androidBannerAdUnitId: "ca-app-pub-test/banner",
      })
    ).toEqual({
      adsEnabled: true,
      useTestAds: false,
      androidAppId: "ca-app-pub-test~app",
      androidBannerAdUnitId: "ca-app-pub-test/banner",
      revenueCatAndroidKey: "",
    });
  });

  it("uses Google test IDs when test ads are enabled", () => {
    expect(
      createMonetizationConfig({
        enableAds: "true",
        useTestAds: "true",
      })
    ).toEqual({
      adsEnabled: true,
      useTestAds: true,
      androidAppId: TEST_ANDROID_APP_ID,
      androidBannerAdUnitId: TEST_ANDROID_BANNER_AD_UNIT_ID,
      revenueCatAndroidKey: "",
    });
  });

  it("forces Google test IDs in __DEV__ even when production mode is requested", () => {
    globalWithDev.__DEV__ = true;
    expect(
      createMonetizationConfig({
        enableAds: "true",
        useTestAds: "false",
        androidAppId: "ca-app-pub-real~app",
        androidBannerAdUnitId: "ca-app-pub-real/banner",
      })
    ).toEqual({
      adsEnabled: true,
      useTestAds: true,
      androidAppId: TEST_ANDROID_APP_ID,
      androidBannerAdUnitId: TEST_ANDROID_BANNER_AD_UNIT_ID,
      revenueCatAndroidKey: "",
    });
  });

  it("defaults the RevenueCat key to an empty string", () => {
    expect(createMonetizationConfig({}).revenueCatAndroidKey).toBe("");
    expect(MONETIZATION_DEFAULTS.revenueCatAndroidKey).toBe("");
  });

  it("passes the trimmed RevenueCat key through, even with ads disabled", () => {
    expect(
      createMonetizationConfig({ revenueCatAndroidKey: " goog_abc " })
        .revenueCatAndroidKey
    ).toBe("goog_abc");
  });
});
