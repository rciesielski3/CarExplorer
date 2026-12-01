import Purchases, {
  CustomerInfo,
  PURCHASES_ERROR_CODE,
  PurchasesStoreProduct,
} from "react-native-purchases";

import {
  Entitlement,
  PRODUCT_ID,
  entitlementFromActive,
} from "../domain/entitlement";

export type RemoveAdsProduct = PurchasesStoreProduct;

export type PurchaseOutcome =
  | { status: "premium" | "cancelled" | "pending" | "unconfirmed" | "error" | "unavailable" };

export type RestoreOutcome = { status: "premium" | "free" | "error" };

const toEntitlement = (info: Pick<CustomerInfo, "entitlements">): Entitlement =>
  entitlementFromActive(info.entitlements.active);

const errorCode = (error: unknown): string | undefined =>
  typeof error === "object" && error !== null && "code" in error
    ? String((error as { code: unknown }).code)
    : undefined;

export const configureBilling = (apiKey: string): void => {
  Purchases.configure({ apiKey });
};

export const fetchEntitlement = async (): Promise<Entitlement> =>
  toEntitlement(await Purchases.getCustomerInfo());

/** Returns an unsubscribe function. */
export const subscribeEntitlement = (
  onChange: (entitlement: Entitlement) => void
): (() => void) => {
  const listener = (info: CustomerInfo) => onChange(toEntitlement(info));
  Purchases.addCustomerInfoUpdateListener(listener);
  return () => {
    Purchases.removeCustomerInfoUpdateListener(listener);
  };
};

export const fetchRemoveAdsProduct =
  async (): Promise<RemoveAdsProduct | null> => {
    const products = await Purchases.getProducts([PRODUCT_ID]);
    return products.find((p) => p.identifier === PRODUCT_ID) ?? null;
  };

/** Premium is granted only when the returned CustomerInfo has the entitlement active. */
export const purchaseRemoveAds = async (
  product: RemoveAdsProduct
): Promise<PurchaseOutcome> => {
  try {
    const { customerInfo } = await Purchases.purchaseStoreProduct(product);
    return {
      status: toEntitlement(customerInfo) === "premium" ? "premium" : "unconfirmed",
    };
  } catch (error) {
    const code = errorCode(error);
    if (code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) {
      return { status: "cancelled" };
    }
    if (code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) {
      return { status: "pending" };
    }
    if (code === PURCHASES_ERROR_CODE.PRODUCT_ALREADY_PURCHASED_ERROR) {
      const restored = await restoreRemoveAds();
      return { status: restored.status === "premium" ? "premium" : "unconfirmed" };
    }
    return { status: "error" };
  }
};

export const restoreRemoveAds = async (): Promise<RestoreOutcome> => {
  try {
    const entitlement = toEntitlement(await Purchases.restorePurchases());
    return { status: entitlement === "premium" ? "premium" : "free" };
  } catch {
    return { status: "error" };
  }
};
