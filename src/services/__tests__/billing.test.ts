import Purchases from "react-native-purchases";

import { purchaseRemoveAds, restoreRemoveAds } from "../billing";

const mocked = Purchases as unknown as {
  purchaseStoreProduct: jest.Mock;
  restorePurchases: jest.Mock;
};
const product = { identifier: "remove_ads", priceString: "1,99 zł" } as never;

// Codes from PURCHASES_ERROR_CODE: BILLING_UNAVAILABLE is PURCHASE_NOT_ALLOWED_ERROR "3",
// NETWORK_ERROR "10", INVALID_CREDENTIALS_ERROR "11".
describe("billing failures", () => {
  it.each(["3", "10", "11"])(
    "purchase with thrown error code %s is an error, not silent",
    async (code) => {
      mocked.purchaseStoreProduct.mockRejectedValue({ code });
      await expect(purchaseRemoveAds(product)).resolves.toEqual({
        status: "error",
      });
    }
  );

  it("purchase cancel stays cancelled", async () => {
    mocked.purchaseStoreProduct.mockRejectedValue({ code: "1", userCancelled: true });
    await expect(purchaseRemoveAds(product)).resolves.toEqual({
      status: "cancelled",
    });
  });

  it.each(["3", "10", "11"])(
    "restore with thrown error code %s is an error",
    async (code) => {
      mocked.restorePurchases.mockRejectedValue({ code });
      await expect(restoreRemoveAds()).resolves.toEqual({ status: "error" });
    }
  );
});
