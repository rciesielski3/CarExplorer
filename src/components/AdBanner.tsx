import React from "react";
import {
  LayoutChangeEvent,
  Platform,
  useWindowDimensions,
  View,
} from "react-native";
import { NavigationContext } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  BannerAd,
  BannerAdSize,
  TestIds,
} from "react-native-google-mobile-ads";

import { Colors } from "@/constants/Colors";
import { createGlobalStyles } from "@/constants/GlobalStyles";

import { monetizationConfig } from "../config/monetizationConfig";
import { useTheme } from "../context/ThemeContext";
import { usePremium } from "../context/PremiumContext";
import { shouldShowAds } from "../domain/entitlement";
import { useAdsConsent } from "../services/adsConsent";
import { useReportAdBannerHeight } from "./AdBannerInset";

// Tab screens stay mounted when blurred; only the focused one may position the tab bar.
const useIsScreenFocused = (): boolean => {
  const navigation = React.useContext(NavigationContext);
  const [focused, setFocused] = React.useState(() => navigation?.isFocused() ?? true);
  React.useEffect(() => {
    if (!navigation) return undefined;
    setFocused(navigation.isFocused());
    const offFocus = navigation.addListener("focus", () => setFocused(true));
    const offBlur = navigation.addListener("blur", () => setFocused(false));
    return () => {
      offFocus();
      offBlur();
    };
  }, [navigation]);
  return focused;
};

const AdBanner = () => {
  const { theme } = useTheme();
  const { entitlement } = usePremium();
  const styles = createGlobalStyles(theme);
  const { adsReady } = useAdsConsent();
  const [adFailed, setAdFailed] = React.useState(false);
  const insets = useSafeAreaInsets();
  const focused = useIsScreenFocused();
  const { width } = useWindowDimensions();
  const [height, setHeight] = React.useState(0);

  // Render nothing until consent is resolved and the SDK is initialized.
  const visible =
    shouldShowAds(entitlement, { canRequestAds: adsReady }, monetizationConfig) &&
    Platform.OS === "android" &&
    !!monetizationConfig.androidBannerAdUnitId &&
    !adFailed;

  useReportAdBannerHeight(visible && focused ? height : 0);

  if (!visible) {
    return null;
  }

  const unitId = monetizationConfig.useTestAds
    ? TestIds.BANNER
    : monetizationConfig.androidBannerAdUnitId;

  return (
    // paddingBottom keeps the ad fully above the system navigation bar
    // (edge-to-edge): overlap there causes accidental ad clicks.
    <View
      testID="ad-banner-wrapper"
      onLayout={(e: LayoutChangeEvent) => setHeight(e.nativeEvent.layout.height)}
      style={[
        styles.adBannerContainer,
        { paddingBottom: insets.bottom, backgroundColor: Colors[theme].background },
      ]}
    >
      {/* An adaptive banner is sized once, when requested: remount on width change. */}
      <BannerAd
        key={width}
        unitId={unitId ?? ""}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        requestOptions={{
          requestNonPersonalizedAdsOnly: true,
        }}
        onAdFailedToLoad={() => setAdFailed(true)}
      />
    </View>
  );
};

export default AdBanner;
