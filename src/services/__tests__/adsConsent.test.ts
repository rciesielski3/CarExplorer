import mobileAds, {
  AdsConsent,
  AdsConsentPrivacyOptionsRequirementStatus,
  AdsConsentStatus,
  type AdsConsentInfo,
} from "react-native-google-mobile-ads";

import {
  getAdsConsentSnapshot,
  isPrivacyOptionsRequired,
  resetAdsConsentForTests,
  showPrivacyOptions,
  startAdsConsent,
} from "../adsConsent";

const mockConfig = { adsEnabled: true };

jest.mock("../../config/monetizationConfig", () => ({
  get monetizationConfig() {
    return mockConfig;
  },
}));

jest.mock("react-native-google-mobile-ads", () => {
  const setRequestConfiguration = jest.fn();
  const initialize = jest.fn();
  const mobileAdsFn = jest.fn(() => ({ setRequestConfiguration, initialize }));
  return {
    __esModule: true,
    default: mobileAdsFn,
    AdsConsent: {
      gatherConsent: jest.fn(),
      getConsentInfo: jest.fn(),
      showPrivacyOptionsForm: jest.fn(),
    },
    AdsConsentDebugGeography: { EEA: 1 },
    AdsConsentStatus: {
      UNKNOWN: "UNKNOWN",
      REQUIRED: "REQUIRED",
      NOT_REQUIRED: "NOT_REQUIRED",
      OBTAINED: "OBTAINED",
    },
    AdsConsentPrivacyOptionsRequirementStatus: {
      UNKNOWN: "UNKNOWN",
      REQUIRED: "REQUIRED",
      NOT_REQUIRED: "NOT_REQUIRED",
    },
    MaxAdContentRating: { G: "G" },
  };
});

const consent = AdsConsent as jest.Mocked<typeof AdsConsent>;
const ads = mobileAds() as unknown as {
  setRequestConfiguration: jest.Mock;
  initialize: jest.Mock;
};

const info = (overrides: Partial<AdsConsentInfo>): AdsConsentInfo => ({
  status: AdsConsentStatus.OBTAINED,
  canRequestAds: true,
  privacyOptionsRequirementStatus:
    AdsConsentPrivacyOptionsRequirementStatus.NOT_REQUIRED,
  isConsentFormAvailable: false,
  ...overrides,
});

describe("adsConsent", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetAdsConsentForTests();
    mockConfig.adsEnabled = true;
    consent.gatherConsent.mockResolvedValue(info({}));
    ads.setRequestConfiguration.mockResolvedValue(undefined);
    ads.initialize.mockResolvedValue([]);
  });

  it("starts unknown with ads not ready", () => {
    expect(getAdsConsentSnapshot()).toEqual({
      state: "unknown",
      adsReady: false,
    });
  });

  it.each([
    [AdsConsentStatus.OBTAINED, "obtained"],
    [AdsConsentStatus.NOT_REQUIRED, "notRequired"],
  ] as const)(
    "status %s -> %s, ads ready, SDK initialized",
    async (status, state) => {
      consent.getConsentInfo.mockResolvedValue(info({ status }));
      await startAdsConsent();
      expect(getAdsConsentSnapshot()).toEqual({ state, adsReady: true });
      expect(ads.setRequestConfiguration).toHaveBeenCalledTimes(1);
      expect(ads.initialize).toHaveBeenCalledTimes(1);
    },
  );

  it("required + refused: state required, no ads, no init", async () => {
    consent.getConsentInfo.mockResolvedValue(
      info({ status: AdsConsentStatus.REQUIRED, canRequestAds: false }),
    );
    await startAdsConsent();
    expect(getAdsConsentSnapshot()).toEqual({
      state: "required",
      adsReady: false,
    });
    expect(ads.initialize).not.toHaveBeenCalled();
    expect(ads.setRequestConfiguration).not.toHaveBeenCalled();
  });

  it("unknown status and cannot request: no init", async () => {
    consent.getConsentInfo.mockResolvedValue(
      info({ status: AdsConsentStatus.UNKNOWN, canRequestAds: false }),
    );
    await startAdsConsent();
    expect(getAdsConsentSnapshot()).toEqual({
      state: "unknown",
      adsReady: false,
    });
    expect(ads.initialize).not.toHaveBeenCalled();
  });

  it("no network: gather fails but cached consent allows ads", async () => {
    consent.gatherConsent.mockRejectedValue(new Error("network"));
    consent.getConsentInfo.mockResolvedValue(info({}));
    await startAdsConsent();
    expect(getAdsConsentSnapshot()).toEqual({
      state: "obtained",
      adsReady: true,
    });
    expect(ads.initialize).toHaveBeenCalledTimes(1);
  });

  it("no network and no cached consent: error, no init", async () => {
    consent.gatherConsent.mockRejectedValue(new Error("network"));
    consent.getConsentInfo.mockResolvedValue(
      info({ status: AdsConsentStatus.UNKNOWN, canRequestAds: false }),
    );
    await startAdsConsent();
    expect(getAdsConsentSnapshot()).toEqual({
      state: "error",
      adsReady: false,
    });
    expect(ads.initialize).not.toHaveBeenCalled();
  });

  it("form error with nothing readable: error, no init", async () => {
    consent.gatherConsent.mockRejectedValue(new Error("form"));
    consent.getConsentInfo.mockRejectedValue(new Error("info"));
    await startAdsConsent();
    expect(getAdsConsentSnapshot()).toEqual({
      state: "error",
      adsReady: false,
    });
    expect(ads.initialize).not.toHaveBeenCalled();
  });

  it("SDK init failure: error, ads not ready", async () => {
    consent.getConsentInfo.mockResolvedValue(info({}));
    ads.initialize.mockRejectedValue(new Error("init"));
    await startAdsConsent();
    expect(getAdsConsentSnapshot()).toEqual({
      state: "error",
      adsReady: false,
    });
  });

  it("initializes the SDK only once across repeated and concurrent starts", async () => {
    consent.getConsentInfo.mockResolvedValue(info({}));
    await Promise.all([startAdsConsent(), startAdsConsent()]);
    await startAdsConsent();
    expect(ads.initialize).toHaveBeenCalledTimes(1);
    expect(ads.setRequestConfiguration).toHaveBeenCalledTimes(1);
  });

  it("does nothing when ads are disabled", async () => {
    mockConfig.adsEnabled = false;
    await startAdsConsent();
    expect(consent.gatherConsent).not.toHaveBeenCalled();
    expect(ads.initialize).not.toHaveBeenCalled();
    expect(getAdsConsentSnapshot().adsReady).toBe(false);
  });

  it("passes debug options only under __DEV__", async () => {
    consent.getConsentInfo.mockResolvedValue(info({}));
    const g = globalThis as unknown as { __DEV__: boolean };
    const original = g.__DEV__;
    try {
      g.__DEV__ = false;
      await startAdsConsent();
      expect(consent.gatherConsent).toHaveBeenLastCalledWith({});

      resetAdsConsentForTests();
      g.__DEV__ = true;
      await startAdsConsent();
      const arg = consent.gatherConsent.mock.calls[1][0];
      expect(arg).toEqual(
        expect.objectContaining({
          debugGeography: expect.anything(),
          testDeviceIdentifiers: expect.any(Array),
        }),
      );
    } finally {
      g.__DEV__ = original;
    }
  });

  describe("privacy options", () => {
    it("isPrivacyOptionsRequired true when REQUIRED", async () => {
      consent.getConsentInfo.mockResolvedValue(
        info({
          privacyOptionsRequirementStatus:
            AdsConsentPrivacyOptionsRequirementStatus.REQUIRED,
        }),
      );
      await expect(isPrivacyOptionsRequired()).resolves.toBe(true);
    });

    it("isPrivacyOptionsRequired false when NOT_REQUIRED or on error", async () => {
      consent.getConsentInfo.mockResolvedValue(info({}));
      await expect(isPrivacyOptionsRequired()).resolves.toBe(false);
      consent.getConsentInfo.mockRejectedValue(new Error("x"));
      await expect(isPrivacyOptionsRequired()).resolves.toBe(false);
    });

    it("showPrivacyOptions opens the form", async () => {
      consent.showPrivacyOptionsForm.mockResolvedValue(info({}));
      await expect(showPrivacyOptions()).resolves.toBeUndefined();
      expect(consent.showPrivacyOptionsForm).toHaveBeenCalledTimes(1);
    });

    it("showPrivacyOptions turns adsReady off when the user withdraws consent", async () => {
      consent.gatherConsent.mockResolvedValue(info({}));
      consent.getConsentInfo.mockResolvedValue(info({ canRequestAds: true }));
      await startAdsConsent();
      expect(getAdsConsentSnapshot().adsReady).toBe(true);

      consent.showPrivacyOptionsForm.mockResolvedValue(info({}));
      consent.getConsentInfo.mockResolvedValue(
        info({ canRequestAds: false, status: AdsConsentStatus.REQUIRED })
      );
      await showPrivacyOptions();
      expect(getAdsConsentSnapshot()).toEqual({
        state: "required",
        adsReady: false,
      });
    });

    it("showPrivacyOptions initializes the SDK now if consent allows and it was not yet", async () => {
      consent.gatherConsent.mockResolvedValue(info({}));
      consent.getConsentInfo.mockResolvedValue(info({ canRequestAds: false }));
      await startAdsConsent();
      expect(getAdsConsentSnapshot().adsReady).toBe(false);
      expect(ads.initialize).not.toHaveBeenCalled();

      consent.showPrivacyOptionsForm.mockResolvedValue(info({}));
      consent.getConsentInfo.mockResolvedValue(info({ canRequestAds: true }));
      await showPrivacyOptions();
      expect(ads.initialize).toHaveBeenCalledTimes(1);
      expect(getAdsConsentSnapshot().adsReady).toBe(true);
    });

    it("showPrivacyOptions swallows form errors", async () => {
      consent.showPrivacyOptionsForm.mockRejectedValue(new Error("form"));
      await expect(showPrivacyOptions()).resolves.toBeUndefined();
    });
  });
});
