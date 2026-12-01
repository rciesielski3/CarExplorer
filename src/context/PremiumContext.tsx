import React, { ReactNode } from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { monetizationConfig } from "../config/monetizationConfig";
import {
  ENTITLEMENT_CACHE_KEY,
  Entitlement,
  parseCachedEntitlement,
} from "../domain/entitlement";
import {
  PurchaseOutcome,
  RemoveAdsProduct,
  RestoreOutcome,
  configureBilling,
  fetchEntitlement,
  fetchRemoveAdsProduct,
  purchaseRemoveAds,
  restoreRemoveAds,
  subscribeEntitlement,
} from "../services/billing";

interface PremiumContextProps {
  entitlement: Entitlement;
  isPremium: boolean;
  isHydrated: boolean;
  /** Localized price from the store product; null until loaded or if unavailable. */
  price: string | null;
  canPurchase: boolean;
  purchase: () => Promise<PurchaseOutcome>;
  restore: () => Promise<RestoreOutcome>;
  /** Development builds only (in-memory); a no-op when __DEV__ is false. */
  setDevOverride: (value: Entitlement | null) => void;
}

const PremiumContext = React.createContext<PremiumContextProps | undefined>(
  undefined
);

export const PremiumProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [actual, setActual] = React.useState<Entitlement>("unknown");
  const [devOverride, setDevOverrideState] = React.useState<Entitlement | null>(
    null
  );
  const [isHydrated, setIsHydrated] = React.useState(false);
  const [product, setProduct] = React.useState<RemoveAdsProduct | null>(null);
  const apiKey = monetizationConfig.revenueCatAndroidKey;

  const apply = React.useCallback(async (value: Entitlement) => {
    setActual(value);
    try {
      await AsyncStorage.setItem(ENTITLEMENT_CACHE_KEY, value);
    } catch (error) {
      console.error("Failed to cache entitlement:", error);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    let appStateSub: { remove: () => void } | undefined;

    const start = async () => {
      let cached: Entitlement = "unknown";
      try {
        cached = parseCachedEntitlement(
          await AsyncStorage.getItem(ENTITLEMENT_CACHE_KEY)
        );
      } catch (error) {
        console.error("Failed to load cached entitlement:", error);
      }
      if (!active) return;
      setActual(cached);
      setIsHydrated(true);

      if (!apiKey) {
        // Nothing can verify a purchase without a key, so a cached premium is not trusted.
        setActual("free");
        return;
      }

      configureBilling(apiKey);
      unsubscribe = subscribeEntitlement((value) => {
        if (active) void apply(value);
      });
      let known = cached !== "unknown";
      const refresh = async () => {
        try {
          const value = await fetchEntitlement();
          known = true;
          if (active) await apply(value);
        } catch (error) {
          // Offline or store unavailable: keep the cached value.
          console.warn("Failed to fetch entitlement:", error);
        }
      };
      appStateSub = AppState.addEventListener("change", (state) => {
        if (state === "active" && !known) void refresh();
      });
      await refresh();
      try {
        const loaded = await fetchRemoveAdsProduct();
        if (active) setProduct(loaded);
      } catch (error) {
        console.warn("Failed to load product:", error);
      }
    };

    void start();
    return () => {
      active = false;
      unsubscribe?.();
      appStateSub?.remove();
    };
  }, [apiKey, apply]);

  const purchase = React.useCallback(async (): Promise<PurchaseOutcome> => {
    if (!product) return { status: "unavailable" };
    const outcome = await purchaseRemoveAds(product);
    if (outcome.status === "premium") await apply("premium");
    return outcome;
  }, [product, apply]);

  const restore = React.useCallback(async (): Promise<RestoreOutcome> => {
    const outcome = await restoreRemoveAds();
    if (outcome.status !== "error") await apply(outcome.status);
    return outcome;
  }, [apply]);

  const setDevOverride = React.useCallback((value: Entitlement | null) => {
    if (!__DEV__) return;
    setDevOverrideState(value);
  }, []);

  const entitlement = __DEV__ && devOverride ? devOverride : actual;

  const value = React.useMemo(
    () => ({
      entitlement,
      isPremium: entitlement === "premium",
      isHydrated,
      price: product?.priceString ?? null,
      canPurchase: apiKey !== "",
      purchase,
      restore,
      setDevOverride,
    }),
    [entitlement, isHydrated, product, apiKey, purchase, restore, setDevOverride]
  );

  return (
    <PremiumContext.Provider value={value}>{children}</PremiumContext.Provider>
  );
};

export const usePremium = () => {
  const context = React.useContext(PremiumContext);
  if (!context) {
    throw new Error("usePremium must be used within a PremiumProvider");
  }
  return context;
};
