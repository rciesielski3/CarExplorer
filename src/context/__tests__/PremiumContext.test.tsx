import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState } from "react-native";
import Purchases from "react-native-purchases";

import { PremiumProvider, usePremium } from "../PremiumContext";
import { ENTITLEMENT_CACHE_KEY } from "../../domain/entitlement";

jest.mock(
  "@react-native-async-storage/async-storage",
  () =>
    require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

jest.mock("../../config/monetizationConfig", () => ({
  monetizationConfig: { adsEnabled: true, revenueCatAndroidKey: "test_key" },
}));
const mockConfig: { revenueCatAndroidKey: string } =
  jest.requireMock("../../config/monetizationConfig").monetizationConfig;

const mocked = Purchases as unknown as {
  configure: jest.Mock;
  getCustomerInfo: jest.Mock;
  addCustomerInfoUpdateListener: jest.Mock;
  removeCustomerInfoUpdateListener: jest.Mock;
  getProducts: jest.Mock;
  purchaseStoreProduct: jest.Mock;
  restorePurchases: jest.Mock;
};

const info = (premium: boolean) => ({
  entitlements: { active: premium ? { no_ads: { isActive: true } } : {} },
});
const product = { identifier: "remove_ads", priceString: "1,99 zł" };

let ctx!: ReturnType<typeof usePremium>;
let renderer: TestRenderer.ReactTestRenderer | undefined;

const Probe = () => {
  ctx = usePremium();
  return null;
};

const mount = async () => {
  await act(async () => {
    renderer = TestRenderer.create(
      <PremiumProvider>
        <Probe />
      </PremiumProvider>
    );
  });
};

const pushUpdate = async (premium: boolean) => {
  const listener = mocked.addCustomerInfoUpdateListener.mock.calls[0][0];
  await act(async () => {
    listener(info(premium));
  });
};

describe("PremiumContext", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
    mockConfig.revenueCatAndroidKey = "test_key";
    mocked.getCustomerInfo.mockResolvedValue(info(false));
    mocked.getProducts.mockResolvedValue([product]);
    mocked.restorePurchases.mockResolvedValue(info(false));
  });

  afterEach(() => {
    act(() => renderer?.unmount());
    renderer = undefined;
  });

  it("starts unknown, then resolves to free from RevenueCat", async () => {
    let snapshots: string[] = [];
    const Spy = () => {
      snapshots.push(usePremium().entitlement);
      return null;
    };
    await act(async () => {
      renderer = TestRenderer.create(
        <PremiumProvider>
          <Spy />
        </PremiumProvider>
      );
    });
    expect(snapshots[0]).toBe("unknown");
    expect(snapshots.at(-1)).toBe("free");
    expect(mocked.configure).toHaveBeenCalledWith({ apiKey: "test_key" });
    expect(mocked.addCustomerInfoUpdateListener).toHaveBeenCalledTimes(1);
  });

  it("restore after reinstall: empty cache + active entitlement -> premium, cached", async () => {
    mocked.getCustomerInfo.mockResolvedValue(info(true));
    await mount();
    expect(ctx.entitlement).toBe("premium");
    expect(ctx.isPremium).toBe(true);
    expect(await AsyncStorage.getItem(ENTITLEMENT_CACHE_KEY)).toBe("premium");
  });

  it("offline with cache: keeps cached premium when RevenueCat is unreachable", async () => {
    await AsyncStorage.setItem(ENTITLEMENT_CACHE_KEY, "premium");
    mocked.getCustomerInfo.mockRejectedValue(new Error("offline"));
    await mount();
    expect(ctx.entitlement).toBe("premium");
    expect(ctx.isHydrated).toBe(true);
  });

  it("offline without cache stays unknown (no ads, no premium)", async () => {
    mocked.getCustomerInfo.mockRejectedValue(new Error("offline"));
    await mount();
    expect(ctx.entitlement).toBe("unknown");
    expect(ctx.isPremium).toBe(false);
  });

  it("ignores the legacy isPremium flag (no grandfathering)", async () => {
    await AsyncStorage.setItem("isPremium", "true");
    await mount();
    expect(ctx.entitlement).toBe("free");
    expect(ctx.isPremium).toBe(false);
  });

  it("purchase success grants premium and caches it", async () => {
    mocked.purchaseStoreProduct.mockResolvedValue({ customerInfo: info(true) });
    await mount();
    expect(ctx.price).toBe("1,99 zł");
    let outcome;
    await act(async () => {
      outcome = await ctx.purchase();
    });
    expect(outcome).toEqual({ status: "premium" });
    expect(mocked.purchaseStoreProduct).toHaveBeenCalledWith(product);
    expect(ctx.entitlement).toBe("premium");
    expect(await AsyncStorage.getItem(ENTITLEMENT_CACHE_KEY)).toBe("premium");
  });

  it("purchase cancelled leaves the user free", async () => {
    mocked.purchaseStoreProduct.mockRejectedValue({
      code: "1",
      userCancelled: true,
    });
    await mount();
    let outcome;
    await act(async () => {
      outcome = await ctx.purchase();
    });
    expect(outcome).toEqual({ status: "cancelled" });
    expect(ctx.entitlement).toBe("free");
  });

  it("pending purchase never grants premium, until RevenueCat later confirms", async () => {
    mocked.purchaseStoreProduct.mockRejectedValue({ code: "20" });
    await mount();
    let outcome;
    await act(async () => {
      outcome = await ctx.purchase();
    });
    expect(outcome).toEqual({ status: "pending" });
    expect(ctx.isPremium).toBe(false);
    expect(await AsyncStorage.getItem(ENTITLEMENT_CACHE_KEY)).toBe("free");

    await pushUpdate(true);
    expect(ctx.isPremium).toBe(true);
  });

  it("a purchase that resolves without the entitlement does not grant premium", async () => {
    mocked.purchaseStoreProduct.mockResolvedValue({ customerInfo: info(false) });
    await mount();
    let outcome;
    await act(async () => {
      outcome = await ctx.purchase();
    });
    expect(outcome).toEqual({ status: "unconfirmed" });
    expect(ctx.isPremium).toBe(false);
  });

  it("already-purchased error triggers an automatic restore", async () => {
    mocked.purchaseStoreProduct.mockRejectedValue({ code: "6" });
    await mount();
    mocked.restorePurchases.mockResolvedValue(info(true));
    let outcome;
    await act(async () => {
      outcome = await ctx.purchase();
    });
    expect(mocked.restorePurchases).toHaveBeenCalledTimes(1);
    expect(outcome).toEqual({ status: "premium" });
    expect(ctx.isPremium).toBe(true);
  });

  it("already-purchased with nothing restorable is unconfirmed", async () => {
    mocked.purchaseStoreProduct.mockRejectedValue({ code: "6" });
    await mount();
    let outcome;
    await act(async () => {
      outcome = await ctx.purchase();
    });
    expect(outcome).toEqual({ status: "unconfirmed" });
    expect(ctx.isPremium).toBe(false);
  });

  it("purchase error is reported and does not grant premium", async () => {
    mocked.purchaseStoreProduct.mockRejectedValue(new Error("boom"));
    await mount();
    let outcome;
    await act(async () => {
      outcome = await ctx.purchase();
    });
    expect(outcome).toEqual({ status: "error" });
    expect(ctx.entitlement).toBe("free");
  });

  it("purchase is unavailable when the product could not be loaded", async () => {
    mocked.getProducts.mockResolvedValue([]);
    await mount();
    expect(ctx.price).toBeNull();
    let outcome;
    await act(async () => {
      outcome = await ctx.purchase();
    });
    expect(outcome).toEqual({ status: "unavailable" });
    expect(mocked.purchaseStoreProduct).not.toHaveBeenCalled();
  });

  it("revoked/refunded entitlement downgrades to free and updates the cache", async () => {
    mocked.getCustomerInfo.mockResolvedValue(info(true));
    await mount();
    expect(ctx.isPremium).toBe(true);
    await pushUpdate(false);
    expect(ctx.entitlement).toBe("free");
    expect(await AsyncStorage.getItem(ENTITLEMENT_CACHE_KEY)).toBe("free");
  });

  it("restore() applies the restored entitlement", async () => {
    await mount();
    mocked.restorePurchases.mockResolvedValue(info(true));
    let outcome;
    await act(async () => {
      outcome = await ctx.restore();
    });
    expect(outcome).toEqual({ status: "premium" });
    expect(ctx.isPremium).toBe(true);
  });

  it("restore() with nothing to restore reports free; failure reports error", async () => {
    await mount();
    let outcome;
    await act(async () => {
      outcome = await ctx.restore();
    });
    expect(outcome).toEqual({ status: "free" });

    mocked.restorePurchases.mockRejectedValue(new Error("offline"));
    await act(async () => {
      outcome = await ctx.restore();
    });
    expect(outcome).toEqual({ status: "error" });
  });

  it("without an API key billing is not configured and the user is free", async () => {
    mockConfig.revenueCatAndroidKey = "";
    await mount();
    expect(mocked.configure).not.toHaveBeenCalled();
    expect(ctx.entitlement).toBe("free");
    expect(ctx.canPurchase).toBe(false);
  });

  it("without an API key a cached premium is ignored", async () => {
    mockConfig.revenueCatAndroidKey = "";
    await AsyncStorage.setItem(ENTITLEMENT_CACHE_KEY, "premium");
    await mount();
    expect(ctx.entitlement).toBe("free");
    expect(ctx.isPremium).toBe(false);
  });

  it("retries the entitlement fetch when the app returns to foreground while unknown", async () => {
    let handler: ((state: string) => void) | undefined;
    const remove = jest.fn();
    const spy = jest
      .spyOn(AppState, "addEventListener")
      .mockImplementation((_type, h) => {
        handler = h as (state: string) => void;
        return { remove } as unknown as ReturnType<
          typeof AppState.addEventListener
        >;
      });
    mocked.getCustomerInfo.mockRejectedValueOnce(new Error("offline"));
    await mount();
    expect(ctx.entitlement).toBe("unknown");

    mocked.getCustomerInfo.mockResolvedValue(info(true));
    await act(async () => {
      handler?.("active");
    });
    expect(ctx.entitlement).toBe("premium");

    // Once known, foregrounding does not refetch.
    mocked.getCustomerInfo.mockClear();
    await act(async () => {
      handler?.("active");
    });
    expect(mocked.getCustomerInfo).not.toHaveBeenCalled();

    act(() => renderer?.unmount());
    renderer = undefined;
    expect(remove).toHaveBeenCalled();
    spy.mockRestore();
  });

  it("removes the customer-info listener on unmount", async () => {
    await mount();
    act(() => renderer?.unmount());
    renderer = undefined;
    expect(mocked.removeCustomerInfoUpdateListener).toHaveBeenCalledTimes(1);
  });

  describe("dev override", () => {
    const original = (globalThis as { __DEV__?: boolean }).__DEV__;
    afterEach(() => {
      (globalThis as { __DEV__?: boolean }).__DEV__ = original;
    });

    it("works in dev builds (in-memory only)", async () => {
      (globalThis as { __DEV__?: boolean }).__DEV__ = true;
      await mount();
      await act(async () => ctx.setDevOverride("premium"));
      expect(ctx.entitlement).toBe("premium");
      expect(await AsyncStorage.getItem(ENTITLEMENT_CACHE_KEY)).toBe("free");
    });

    it("does nothing when __DEV__ is false (no release bypass)", async () => {
      (globalThis as { __DEV__?: boolean }).__DEV__ = false;
      await mount();
      await act(async () => ctx.setDevOverride("premium"));
      expect(ctx.entitlement).toBe("free");
      expect(ctx.isPremium).toBe(false);
    });
  });

  it("throws when used outside the provider", () => {
    const spy = jest.spyOn(console, "error").mockImplementation(() => {});
    let caught: unknown;
    const Catcher = () => {
      try {
        usePremium();
      } catch (error) {
        caught = error;
      }
      return null;
    };
    act(() => {
      TestRenderer.create(<Catcher />);
    });
    expect((caught as Error).message).toBe(
      "usePremium must be used within a PremiumProvider"
    );
    spy.mockRestore();
  });
});
