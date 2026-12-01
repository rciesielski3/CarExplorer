import React from "react";
import { Platform, View } from "react-native";
import {
  BannerAd,
  BannerAdSize,
  TestIds,
} from "react-native-google-mobile-ads";

import { createGlobalStyles } from "@/constants/GlobalStyles";

import { monetizationConfig } from "../config/monetizationConfig";
import { useTheme } from "../context/ThemeContext";
import { usePremium } from "../context/PremiumContext";
import { shouldShowAds } from "../domain/entitlement";
import { useAdsConsent } from "../services/adsConsent";

const AdBanner = () => {
  const { theme } = useTheme();
  const { entitlement } = usePremium();
  const styles = createGlobalStyles(theme);
  const { adsReady } = useAdsConsent();
  const [adFailed, setAdFailed] = React.useState(false);

  // Render nothing until consent is resolved and the SDK is initialized.
  if (
    !shouldShowAds(entitlement, { canRequestAds: adsReady }, monetizationConfig) ||
    Platform.OS !== "android" ||
    !monetizationConfig.androidBannerAdUnitId ||
    adFailed
  ) {
    return null;
  }

  const unitId = monetizationConfig.useTestAds
    ? TestIds.BANNER
    : monetizationConfig.androidBannerAdUnitId;

  return (
    <View style={styles.adBannerContainer}>
      <BannerAd
        unitId={unitId}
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
