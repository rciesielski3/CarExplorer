import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { Platform, StyleSheet } from "react-native";

import AdBanner from "../AdBanner";

jest.mock("react-native-google-mobile-ads", () => ({
  BannerAd: jest.fn(() => {
    const { View } = require("react-native");
    return <View testID="banner-ad-mock" />;
  }),
  BannerAdSize: { ANCHORED_ADAPTIVE_BANNER: "ANCHORED_ADAPTIVE_BANNER" },
  TestIds: { BANNER: "test-banner" },
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 24, left: 0, right: 0 }),
}));

jest.mock("@/constants/GlobalStyles", () => ({
  createGlobalStyles: () => ({ adBannerContainer: {} }),
}));

jest.mock("../../context/ThemeContext", () => ({
  useTheme: () => ({ theme: "light" }),
}));

jest.mock("../../context/PremiumContext", () => ({
  usePremium: () => ({
    entitlement: "free",
    isPremium: false,
    isHydrated: true,
  }),
}));

const mockConfig = {
  adsEnabled: true,
  useTestAds: true,
  androidBannerAdUnitId: "test-unit-id",
};

jest.mock("../../config/monetizationConfig", () => ({
  get monetizationConfig() {
    return mockConfig;
  },
}));

let mockAdsReady = true;

jest.mock("../../services/adsConsent", () => ({
  useAdsConsent: () => ({
    state: mockAdsReady ? "obtained" : "unknown",
    adsReady: mockAdsReady,
  }),
}));

const renderBanner = async (): Promise<TestRenderer.ReactTestRenderer> => {
  let renderer: TestRenderer.ReactTestRenderer | undefined;
  await act(async () => {
    renderer = TestRenderer.create(<AdBanner />);
  });
  if (!renderer) throw new Error("render failed");
  return renderer;
};

describe("AdBanner consent gating", () => {
  beforeEach(() => {
    mockAdsReady = true;
    mockConfig.adsEnabled = true;
    Platform.OS = "android";
  });

  it("renders the banner once adsReady", async () => {
    const renderer = await renderBanner();
    expect(
      renderer.root.findAllByProps({ testID: "banner-ad-mock" }).length,
    ).toBeGreaterThan(0);
  });

  it("pads the banner by the bottom safe-area inset so it clears the system nav bar", async () => {
    const renderer = await renderBanner();
    const wrapper = renderer.root.findByProps({ testID: "ad-banner-wrapper" });
    const style = StyleSheet.flatten(wrapper.props.style);
    expect(style.paddingBottom).toBe(24);
    expect(style.backgroundColor).toBe("#F2EFE9");
  });

  it("renders nothing until adsReady", async () => {
    mockAdsReady = false;
    expect((await renderBanner()).toJSON()).toBeNull();
  });

  it("renders nothing when adsEnabled is false", async () => {
    mockConfig.adsEnabled = false;
    expect((await renderBanner()).toJSON()).toBeNull();
  });
});
