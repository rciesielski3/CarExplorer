import React from "react";
import { Dimensions, Platform } from "react-native";
import TestRenderer, { act } from "react-test-renderer";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Purchases from "react-native-purchases";

import AdBanner from "../AdBanner";
import { PremiumProvider } from "../../context/PremiumContext";
import { ThemeProvider } from "../../context/ThemeContext";

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

const mockBannerMounted = jest.fn();
const mockBannerProps: {
  current: { onAdFailedToLoad?: () => void; onAdLoaded?: () => void } | null;
} = { current: null };
jest.mock("react-native-google-mobile-ads", () => ({
  BannerAd: jest.fn((props: { onAdFailedToLoad?: () => void; onAdLoaded?: () => void }) => {
    const { View } = require("react-native");
    mockBannerProps.current = props;
    require("react").useEffect(() => {
      mockBannerMounted();
    }, []);
    return <View testID="banner-ad-mock" />;
  }),
  BannerAdSize: {
    ANCHORED_ADAPTIVE_BANNER: "ANCHORED_ADAPTIVE_BANNER",
  },
  TestIds: {
    BANNER: "ca-app-pub-3940256099942544/6300978111",
  },
}));

const mockConsent = { state: "obtained", adsReady: true };
jest.mock("../../services/adsConsent", () => ({
  useAdsConsent: () => mockConsent,
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 24, left: 0, right: 0 }),
}));

jest.mock("@/constants/GlobalStyles", () => ({
  createGlobalStyles: () => ({
    adBannerContainer: {},
  }),
}));

jest.mock("../../config/monetizationConfig", () => ({
  monetizationConfig: {
    adsEnabled: true,
    useTestAds: true,
    androidAppId: "test-app-id",
    androidBannerAdUnitId: "test-unit-id",
    revenueCatAndroidKey: "test_key",
  },
}));

const mockPurchases = Purchases as unknown as {
  getCustomerInfo: jest.Mock;
  getProducts: jest.Mock;
};
const info = (premium: boolean) => ({
  entitlements: { active: premium ? { no_ads: { isActive: true } } : {} },
});

const render = async () => {
  let renderer!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = TestRenderer.create(
      <ThemeProvider>
        <PremiumProvider>
          <AdBanner />
        </PremiumProvider>
      </ThemeProvider>,
    );
  });
  return renderer;
};

const bannerCount = (r: TestRenderer.ReactTestRenderer) =>
  r.root.findAllByProps({ testID: "banner-ad-mock" }).length;

describe("AdBanner", () => {
  const originalOS = Platform.OS;

  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
    Platform.OS = "android";
    mockConsent.adsReady = true;
    mockPurchases.getCustomerInfo.mockResolvedValue(info(false));
    mockPurchases.getProducts.mockResolvedValue([]);
  });

  afterEach(() => {
    Platform.OS = originalOS;
  });

  it("renders the banner for a free user when consent is resolved", async () => {
    const renderer = await render();
    expect(bannerCount(renderer)).toBeGreaterThan(0);
    act(() => renderer.unmount());
  });

  it("requests a new banner when the window width changes (rotation, resize)", async () => {
    const original = Dimensions.get("window");
    const setWidth = (width: number) =>
      act(() => {
        const next = { ...original, width };
        Dimensions.set({ window: next, screen: next });
      });
    const renderer = await render();
    expect(mockBannerMounted).toHaveBeenCalledTimes(1);

    setWidth(original.width + 400);

    expect(mockBannerMounted).toHaveBeenCalledTimes(2);
    act(() => renderer.unmount());
    setWidth(original.width);
  });

  describe("when an ad fails to load", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    const fail = () => act(() => mockBannerProps.current?.onAdFailedToLoad?.());
    const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms));

    it("hides the banner, then requests a new one after the first delay", async () => {
      const renderer = await render();
      fail();
      expect(bannerCount(renderer)).toBe(0);

      wait(29_999);
      expect(bannerCount(renderer)).toBe(0);
      wait(1);
      expect(bannerCount(renderer)).toBeGreaterThan(0);
      act(() => renderer.unmount());
    });

    it("waits longer after each consecutive failure", async () => {
      const renderer = await render();
      fail();
      wait(30_000);
      fail();

      wait(30_000);
      expect(bannerCount(renderer)).toBe(0);
      wait(30_000);
      expect(bannerCount(renderer)).toBeGreaterThan(0);
      act(() => renderer.unmount());
    });

    it("starts over from the first delay once an ad has loaded", async () => {
      const renderer = await render();
      fail();
      wait(30_000);
      act(() => mockBannerProps.current?.onAdLoaded?.());
      fail();

      wait(30_000);
      expect(bannerCount(renderer)).toBeGreaterThan(0);
      act(() => renderer.unmount());
    });

    it("gives up after the last retry", async () => {
      const renderer = await render();
      for (const delay of [30_000, 60_000, 120_000, 300_000]) {
        fail();
        wait(delay);
      }
      expect(bannerCount(renderer)).toBeGreaterThan(0);

      fail();
      wait(60 * 60_000);
      expect(bannerCount(renderer)).toBe(0);
      act(() => renderer.unmount());
    });
  });

  it("renders nothing for a premium user", async () => {
    mockPurchases.getCustomerInfo.mockResolvedValue(info(true));
    const renderer = await render();
    expect(bannerCount(renderer)).toBe(0);
  });

  it("renders nothing while the entitlement is unknown (offline, no cache)", async () => {
    mockPurchases.getCustomerInfo.mockRejectedValue(new Error("offline"));
    const renderer = await render();
    expect(bannerCount(renderer)).toBe(0);
  });

  it("renders nothing for a cached premium user who is offline", async () => {
    await AsyncStorage.setItem("entitlement:v1", "premium");
    mockPurchases.getCustomerInfo.mockRejectedValue(new Error("offline"));
    const renderer = await render();
    expect(bannerCount(renderer)).toBe(0);
  });

  it("renders nothing until consent allows ad requests", async () => {
    mockConsent.adsReady = false;
    const renderer = await render();
    expect(bannerCount(renderer)).toBe(0);
  });

  it("renders nothing on non-android platforms", async () => {
    Platform.OS = "ios";
    const renderer = await render();
    expect(bannerCount(renderer)).toBe(0);
  });
});
