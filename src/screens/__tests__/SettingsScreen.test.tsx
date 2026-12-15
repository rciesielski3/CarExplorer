import React from "react";
import { Switch, TouchableOpacity, Text, Linking, ScrollView, StyleSheet } from "react-native";
import TestRenderer, { act } from "react-test-renderer";
import AsyncStorage from "@react-native-async-storage/async-storage";

import SettingsScreen from "../SettingsScreen";
import Purchases from "react-native-purchases";
import { PremiumProvider } from "../../context/PremiumContext";
import { ThemeProvider } from "../../context/ThemeContext";
import { LanguageProvider } from "../../context/LanguageContext";
import { FavoritesProvider } from "../../context/FavoritesContext";
import { CompareProvider } from "../../context/CompareContext";
import { SettingsProvider } from "../../context/SettingsContext";
import { FAVORITES_STORAGE_KEY } from "../../services/favoritesStorage";

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

jest.mock("../../config/monetizationConfig", () => ({
  monetizationConfig: { adsEnabled: true, revenueCatAndroidKey: "test_key" },
}));
const mockConfig: { adsEnabled: boolean } = jest.requireMock(
  "../../config/monetizationConfig"
).monetizationConfig;

jest.mock("../../services/adsConsent", () => ({
  isPrivacyOptionsRequired: jest.fn(),
  showPrivacyOptions: jest.fn(),
}));

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, defaultValue?: string) => defaultValue || key,
  }),
}));

jest.mock("@expo/vector-icons", () => ({
  Ionicons: () => null,
}));

jest.mock("../../components/ReusableModalSelector", () => {
  const { View } = require("react-native");
  return () => <View testID="language-selector" />;
});

jest.mock("../../components", () => ({
  AboutModal: ({ visible }: { visible: boolean }) => {
    const { View } = require("react-native");
    return visible ? <View testID="about-modal" /> : null;
  },
  ConfirmModal: ({
    visible,
    onConfirm,
    onCancel,
  }: {
    visible: boolean;
    onConfirm: () => void;
    onCancel: () => void;
  }) => {
    const { View, TouchableOpacity, Text } = require("react-native");
    return visible ? (
      <View testID="confirm-modal">
        <TouchableOpacity testID="confirm-modal-confirm" onPress={onConfirm}>
          <Text>Confirm</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="confirm-modal-cancel" onPress={onCancel}>
          <Text>Cancel</Text>
        </TouchableOpacity>
      </View>
    ) : null;
  },
  ScreenContainer: ({ children }: { children: React.ReactNode }) => {
    const { View } = require("react-native");
    return <View testID="screen-container">{children}</View>;
  },
}));

jest.mock("@/constants/GlobalStyles", () => ({
  createGlobalStyles: () => ({
    title: {},
    settingRow: {},
    unitButton: {},
    unitButtonText: {},
    settingLabel: {},
    adBannerContainer: {},
    emptyText: {},
  }),
  createHomeScreenStyles: () => ({
    container: {},
  }),
}));

jest.mock("@/constants/Colors", () => ({
  Colors: {
    light: {
      icon: "#000",
    },
    dark: {
      icon: "#fff",
    },
  },
}));

const mockPurchases = Purchases as unknown as {
  getCustomerInfo: jest.Mock;
  getProducts: jest.Mock;
  purchaseStoreProduct: jest.Mock;
  restorePurchases: jest.Mock;
};
const mockConsent = jest.requireMock("../../services/adsConsent") as {
  isPrivacyOptionsRequired: jest.Mock;
  showPrivacyOptions: jest.Mock;
};
const info = (premium: boolean) => ({
  entitlements: { active: premium ? { no_ads: { isActive: true } } : {} },
});

const renderSettingsScreen = async () => {
  let renderer: TestRenderer.ReactTestRenderer;

  await act(async () => {
    renderer = TestRenderer.create(
      <ThemeProvider>
        <LanguageProvider>
          <SettingsProvider>
            <PremiumProvider>
              <FavoritesProvider>
                <CompareProvider>
                  <SettingsScreen />
                </CompareProvider>
              </FavoritesProvider>
            </PremiumProvider>
          </SettingsProvider>
        </LanguageProvider>
      </ThemeProvider>,
    );
  });

  return renderer!;
};

describe("SettingsScreen", () => {
  it("always links to the privacy policy, also with ads off", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    mockConfig.adsEnabled = false;
    try {
      const renderer = await renderSettingsScreen();
      await act(async () => {
        renderer.root.findByProps({ testID: "privacy-policy" }).props.onPress();
      });
      expect(openURL).toHaveBeenCalledWith(
        "https://rciesielski.dev/privacy-policy/",
      );
    } finally {
      mockConfig.adsEnabled = true;
      openURL.mockRestore();
    }
  });

  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
    mockPurchases.getCustomerInfo.mockResolvedValue(info(false));
    mockPurchases.getProducts.mockResolvedValue([
      { identifier: "remove_ads", priceString: "1,99 zł" },
    ]);
    mockPurchases.restorePurchases.mockResolvedValue(info(false));
    mockConfig.adsEnabled = true;
    mockConsent.isPrivacyOptionsRequired.mockResolvedValue(false);
    mockConsent.showPrivacyOptions.mockResolvedValue(undefined);
  });

  it("keeps the last rows reachable on short (landscape) screens by scrolling", async () => {
    const renderer = await renderSettingsScreen();

    const scroll = renderer.root.findByType(ScrollView);

    expect(
      scroll.findAllByProps({ testID: "clear-favorites-button" }).length,
    ).toBeGreaterThan(0);
    act(() => renderer.unmount());
  });

  it("shows buy with the store price and restore for free users, no premium switch", async () => {
    const renderer = await renderSettingsScreen();
    const buy = renderer.root.findByProps({ testID: "premium-buy" });
    const texts = buy.findAllByType(Text).map((n) => n.props.children);
    expect(texts).toContain("1,99 zł");
    expect(buy.props.disabled).toBe(false);
    expect(renderer.root.findAllByProps({ testID: "premium-restore" }).length).toBeGreaterThan(0);
    // dark mode is the only Switch left
    expect(renderer.root.findAllByType(Switch)).toHaveLength(1);
  });

  it("lets the remove-ads label and button text wrap or shrink for long translations", async () => {
    mockPurchases.getProducts.mockResolvedValue([]);
    const renderer = await renderSettingsScreen();
    const flat = (style: unknown) => StyleSheet.flatten(style as never) as Record<string, unknown>;

    const text = renderer.root.findByProps({ testID: "premium-buy-text" });
    expect(text.props.numberOfLines).toBe(2);
    expect(text.props.adjustsFontSizeToFit).toBeUndefined();
    expect(flat(text.props.style).flexShrink).toBe(1);

    const buy = renderer.root.findByProps({ testID: "premium-buy" });
    expect(flat(buy.props.style).flexShrink).toBe(1);
    expect(flat(buy.props.style).height).toBeUndefined();
    expect(flat(buy.props.style).minHeight).toBeGreaterThanOrEqual(44);
    expect(flat(buy.props.style).maxWidth).toBe("55%");

    const label = renderer.root.findByProps({ testID: "premium-label" });
    expect(flat(label.props.style).flexShrink).toBe(1);
    expect(flat(label.props.style).flex).toBe(1);
  });

  it("keeps the wrap rules when a store price is shown", async () => {
    const renderer = await renderSettingsScreen();
    const text = renderer.root.findByProps({ testID: "premium-buy-text" });
    expect(text.props.children).toBe("1,99 zł");
    expect(text.props.numberOfLines).toBe(2);
    expect((StyleSheet.flatten(text.props.style) as { flexShrink?: number }).flexShrink).toBe(1);
  });

  it("lets the premium-active text wrap once ads are removed", async () => {
    mockPurchases.getCustomerInfo.mockResolvedValue(info(true));
    const renderer = await renderSettingsScreen();
    const active = renderer.root.findByProps({ testID: "premium-active" });
    expect(active.props.numberOfLines).toBe(2);
    expect((StyleSheet.flatten(active.props.style) as { flexShrink?: number }).flexShrink).toBe(1);
  });

  it("buy stays tappable without a price and explains unavailability", async () => {
    mockPurchases.getProducts.mockResolvedValue([]);
    const renderer = await renderSettingsScreen();
    const buy = renderer.root.findByProps({ testID: "premium-buy" });
    expect(buy.props.disabled).toBe(false);
    await act(async () => {
      await buy.props.onPress();
    });
    expect(mockPurchases.purchaseStoreProduct).not.toHaveBeenCalled();
    expect(
      String(renderer.root.findByProps({ testID: "premium-message" }).props.children)
    ).toContain("unavailable");
  });

  it("successful purchase replaces buy/restore with the active state", async () => {
    mockPurchases.purchaseStoreProduct.mockResolvedValue({
      customerInfo: info(true),
    });
    const renderer = await renderSettingsScreen();
    await act(async () => {
      await renderer.root.findByProps({ testID: "premium-buy" }).props.onPress();
    });
    expect(renderer.root.findAllByProps({ testID: "premium-active" }).length).toBeGreaterThan(0);
    expect(renderer.root.findAllByProps({ testID: "premium-buy" })).toHaveLength(0);
  });

  it("pending purchase shows a message and keeps buy visible", async () => {
    mockPurchases.purchaseStoreProduct.mockRejectedValue({ code: "20" });
    const renderer = await renderSettingsScreen();
    await act(async () => {
      await renderer.root.findByProps({ testID: "premium-buy" }).props.onPress();
    });
    const msg = renderer.root.findByProps({ testID: "premium-message" });
    expect(String(msg.props.children)).toContain("pending");
    expect(renderer.root.findAllByProps({ testID: "premium-buy" }).length).toBeGreaterThan(0);
  });

  it("cancelled purchase shows no error message", async () => {
    mockPurchases.purchaseStoreProduct.mockRejectedValue({ code: "1" });
    const renderer = await renderSettingsScreen();
    await act(async () => {
      await renderer.root.findByProps({ testID: "premium-buy" }).props.onPress();
    });
    expect(renderer.root.findAllByProps({ testID: "premium-message" })).toHaveLength(0);
  });

  it("unconfirmed purchase points the user to Restore, not 'not charged'", async () => {
    mockPurchases.purchaseStoreProduct.mockResolvedValue({
      customerInfo: info(false),
    });
    const renderer = await renderSettingsScreen();
    await act(async () => {
      await renderer.root.findByProps({ testID: "premium-buy" }).props.onPress();
    });
    const text = String(
      renderer.root.findByProps({ testID: "premium-message" }).props.children
    );
    expect(text).toContain("could not be confirmed");
    expect(text).not.toContain("not charged");
  });

  it("does not query privacy options when ads are disabled", async () => {
    mockConfig.adsEnabled = false;
    mockConsent.isPrivacyOptionsRequired.mockResolvedValue(true);
    const renderer = await renderSettingsScreen();
    expect(mockConsent.isPrivacyOptionsRequired).not.toHaveBeenCalled();
    expect(renderer.root.findAllByProps({ testID: "privacy-options" })).toHaveLength(0);
  });

  it.each([["3"], ["10"], ["11"]])(
    "thrown billing error code %s on buy shows the error message and re-enables buttons",
    async (code) => {
      mockPurchases.purchaseStoreProduct.mockRejectedValue({ code });
      const renderer = await renderSettingsScreen();
      await act(async () => {
        await renderer.root.findByProps({ testID: "premium-buy" }).props.onPress();
      });
      expect(
        String(renderer.root.findByProps({ testID: "premium-message" }).props.children)
      ).toContain("Purchase failed");
      expect(renderer.root.findByProps({ testID: "premium-buy" }).props.disabled).toBe(false);
      expect(renderer.root.findByProps({ testID: "premium-restore" }).props.disabled).toBe(false);
    }
  );

  it.each([["3"], ["10"], ["11"]])(
    "thrown billing error code %s on restore shows the error message and re-enables buttons",
    async (code) => {
      mockPurchases.restorePurchases.mockRejectedValue({ code });
      const renderer = await renderSettingsScreen();
      await act(async () => {
        await renderer.root.findByProps({ testID: "premium-restore" }).props.onPress();
      });
      expect(
        String(renderer.root.findByProps({ testID: "premium-message" }).props.children)
      ).toContain("Could not restore");
      expect(renderer.root.findByProps({ testID: "premium-buy" }).props.disabled).toBe(false);
      expect(renderer.root.findByProps({ testID: "premium-restore" }).props.disabled).toBe(false);
    }
  );

  it("with the product failing to load (billing unavailable) tapping buy explains why instead of doing nothing", async () => {
    mockPurchases.getProducts.mockRejectedValue({ code: "3" });
    const renderer = await renderSettingsScreen();
    const buy = renderer.root.findByProps({ testID: "premium-buy" });
    expect(buy.props.disabled).toBe(false);
    await act(async () => {
      await buy.props.onPress();
    });
    expect(
      String(renderer.root.findByProps({ testID: "premium-message" }).props.children)
    ).toContain("unavailable");
  });

  it("failed purchase shows an error message", async () => {
    mockPurchases.purchaseStoreProduct.mockRejectedValue(new Error("boom"));
    const renderer = await renderSettingsScreen();
    await act(async () => {
      await renderer.root.findByProps({ testID: "premium-buy" }).props.onPress();
    });
    expect(
      String(renderer.root.findByProps({ testID: "premium-message" }).props.children)
    ).toContain("failed");
  });

  it("restore with an active entitlement unlocks premium", async () => {
    mockPurchases.restorePurchases.mockResolvedValue(info(true));
    const renderer = await renderSettingsScreen();
    await act(async () => {
      await renderer.root.findByProps({ testID: "premium-restore" }).props.onPress();
    });
    expect(renderer.root.findAllByProps({ testID: "premium-active" }).length).toBeGreaterThan(0);
  });

  it("restore with nothing to restore shows a message", async () => {
    const renderer = await renderSettingsScreen();
    await act(async () => {
      await renderer.root.findByProps({ testID: "premium-restore" }).props.onPress();
    });
    expect(
      String(renderer.root.findByProps({ testID: "premium-message" }).props.children)
    ).toContain("No previous purchase");
  });

  it("privacy options row is hidden unless required and opens the form when pressed", async () => {
    const hidden = await renderSettingsScreen();
    expect(hidden.root.findAllByProps({ testID: "privacy-options" })).toHaveLength(0);

    mockConsent.isPrivacyOptionsRequired.mockResolvedValue(true);
    const shown = await renderSettingsScreen();
    await act(async () => {
      shown.root.findByProps({ testID: "privacy-options" }).props.onPress();
    });
    expect(mockConsent.showPrivacyOptions).toHaveBeenCalledTimes(1);
  });

  it("clear favorites button appears", async () => {
    const renderer = await renderSettingsScreen();
    const buttons = renderer.root.findAllByType(TouchableOpacity);

    // Should have multiple buttons: reset data, clear favorites, about
    expect(buttons.length).toBeGreaterThanOrEqual(3);
  });

  it("clear favorites modal shows confirmation", async () => {
    const renderer = await renderSettingsScreen();
    // Filter to the action buttons (reset / clear favorites / about), which
    // are the only TouchableOpacity elements with accessibilityRole="button".
    const clearFavoritesButton = renderer.root.findByProps({
      testID: "clear-favorites-button",
    });

    await act(async () => {
      clearFavoritesButton.props.onPress();
    });

    const modals = renderer.root.findAllByProps({ testID: "confirm-modal" });
    expect(modals.length).toBeGreaterThan(0);
  });

  it("confirm clears favorites and shows success message", async () => {
    const { useFavorites } = require("../../context/FavoritesContext");
    let favoritesContext: ReturnType<typeof useFavorites>;

    // Set up some favorites first
    await AsyncStorage.setItem(
      FAVORITES_STORAGE_KEY,
      JSON.stringify([{ make: "BMW", model: "M3" }]),
    );

    const Probe = () => {
      favoritesContext = useFavorites();
      return <SettingsScreen />;
    };

    let renderer!: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(
        <ThemeProvider>
          <LanguageProvider>
            <SettingsProvider>
              <PremiumProvider>
                <FavoritesProvider>
                  <CompareProvider>
                    <Probe />
                  </CompareProvider>
                </FavoritesProvider>
              </PremiumProvider>
            </SettingsProvider>
          </LanguageProvider>
        </ThemeProvider>,
      );
    });

    // Filter to the action buttons (reset / clear favorites / about), which
    // are the only TouchableOpacity elements with accessibilityRole="button".
    // This avoids relying on a raw index, which breaks whenever unrelated
    // buttons (e.g. the unit system toggle) are added earlier in the tree.
    const clearFavoritesButton = renderer.root.findByProps({
      testID: "clear-favorites-button",
    });

    // Open the modal
    await act(async () => {
      clearFavoritesButton.props.onPress();
    });

    const confirmButton = renderer.root.findByProps({
      testID: "confirm-modal-confirm",
    });

    // Confirm the action
    await act(async () => {
      confirmButton.props.onPress();
    });

    // Check that success message appears
    const successTexts = renderer.root
      .findAllByType(Text)
      .filter(
        (text) =>
          text.props.children && text.props.children.includes("cleared"),
      );

    expect(successTexts.length).toBeGreaterThan(0);

    // Verify favorites were cleared
    expect(favoritesContext.favorites).toEqual([]);

    // Unmount so the 3s success-message timer is cancelled instead of firing
    // after this file's Jest environment is torn down.
    act(() => {
      renderer.unmount();
    });
  });

  it("success message disappears after timeout", async () => {
    const { useFavorites } = require("../../context/FavoritesContext");

    const Probe = () => {
      useFavorites();
      return <SettingsScreen />;
    };

    let renderer!: TestRenderer.ReactTestRenderer;

    jest.useFakeTimers();

    await act(async () => {
      renderer = TestRenderer.create(
        <ThemeProvider>
          <LanguageProvider>
            <SettingsProvider>
              <PremiumProvider>
                <FavoritesProvider>
                  <CompareProvider>
                    <Probe />
                  </CompareProvider>
                </FavoritesProvider>
              </PremiumProvider>
            </SettingsProvider>
          </LanguageProvider>
        </ThemeProvider>,
      );
    });

    // Filter to the action buttons (reset / clear favorites / about), which
    // are the only TouchableOpacity elements with accessibilityRole="button".
    // This avoids relying on a raw index, which breaks whenever unrelated
    // buttons (e.g. the unit system toggle) are added earlier in the tree.
    const clearFavoritesButton = renderer.root.findByProps({
      testID: "clear-favorites-button",
    });

    // Open the modal
    await act(async () => {
      clearFavoritesButton.props.onPress();
    });

    const confirmButton = renderer.root.findByProps({
      testID: "confirm-modal-confirm",
    });

    // Confirm the action
    await act(async () => {
      confirmButton.props.onPress();
    });

    // Check that success message appears
    let successTexts = renderer.root
      .findAllByType(Text)
      .filter(
        (text) =>
          text.props.children && text.props.children.includes("cleared"),
      );
    expect(successTexts.length).toBeGreaterThan(0);

    // Fast-forward time by 3001ms
    await act(async () => {
      jest.advanceTimersByTime(3001);
    });

    // Success message should be gone
    successTexts = renderer.root
      .findAllByType(Text)
      .filter(
        (text) =>
          text.props.children && text.props.children.includes("cleared"),
      );
    expect(successTexts.length).toBe(0);

    jest.useRealTimers();
  });

  it("cancels the success-message timer on unmount", async () => {
    jest.useFakeTimers();
    // Track the 3 s success timer by id: React 19 schedules its own short-lived
    // timers, so a global timer count is not a reliable signal.
    const setTimeoutSpy = jest.spyOn(global, "setTimeout");
    const clearTimeoutSpy = jest.spyOn(global, "clearTimeout");

    try {
      const renderer = await renderSettingsScreen();
      const clearFavoritesButton = renderer.root.findByProps({
        testID: "clear-favorites-button",
      });

      await act(async () => {
        clearFavoritesButton.props.onPress();
      });

      await act(async () => {
        renderer.root
          .findByProps({ testID: "confirm-modal-confirm" })
          .props.onPress();
      });

      const successTimerIds = setTimeoutSpy.mock.calls
        .map((call, i) => ({
          delay: call[1],
          id: setTimeoutSpy.mock.results[i].value,
        }))
        .filter(({ delay }) => delay === 3000)
        .map(({ id }) => id);
      expect(successTimerIds).toHaveLength(1);

      act(() => {
        renderer.unmount();
      });

      // A timer surviving unmount fires into a torn-down Jest environment
      // and crashes whichever test file the worker is running next.
      expect(clearTimeoutSpy).toHaveBeenCalledWith(successTimerIds[0]);
    } finally {
      setTimeoutSpy.mockRestore();
      clearTimeoutSpy.mockRestore();
      jest.useRealTimers();
    }
  });
});
