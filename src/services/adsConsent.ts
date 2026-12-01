import { useSyncExternalStore } from "react";
import mobileAds, {
  AdsConsent,
  AdsConsentDebugGeography,
  AdsConsentPrivacyOptionsRequirementStatus,
  AdsConsentStatus,
  MaxAdContentRating,
  type AdsConsentInfo,
  type AdsConsentInfoOptions,
} from "react-native-google-mobile-ads";

import { monetizationConfig } from "../config/monetizationConfig";

export type ConsentState =
  "unknown" | "required" | "obtained" | "notRequired" | "error";

export interface AdsConsentSnapshot {
  readonly state: ConsentState;
  readonly adsReady: boolean;
}

const INITIAL: AdsConsentSnapshot = { state: "unknown", adsReady: false };

let snapshot: AdsConsentSnapshot = INITIAL;
let sdkInitialized = false;
let inFlight: Promise<void> | null = null;
const listeners = new Set<() => void>();

const setSnapshot = (next: AdsConsentSnapshot): void => {
  snapshot = next;
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const getAdsConsentSnapshot = (): AdsConsentSnapshot => snapshot;

export const useAdsConsent = (): AdsConsentSnapshot =>
  useSyncExternalStore(subscribe, getAdsConsentSnapshot);

export const resetAdsConsentForTests = (): void => {
  sdkInitialized = false;
  inFlight = null;
  snapshot = INITIAL;
};

const toState = (status: AdsConsentStatus): ConsentState => {
  switch (status) {
    case AdsConsentStatus.OBTAINED:
      return "obtained";
    case AdsConsentStatus.NOT_REQUIRED:
      return "notRequired";
    case AdsConsentStatus.REQUIRED:
      return "required";
    default:
      return "unknown";
  }
};

const debugOptions = (): AdsConsentInfoOptions =>
  __DEV__
    ? {
        debugGeography: AdsConsentDebugGeography.EEA,
        testDeviceIdentifiers: ["EMULATOR"],
      }
    : {};

const initializeSdkOnce = async (): Promise<void> => {
  if (sdkInitialized) return;
  const ads = mobileAds();
  await ads.setRequestConfiguration({
    maxAdContentRating: MaxAdContentRating.G,
    ...(__DEV__ ? { testDeviceIdentifiers: ["EMULATOR"] } : {}),
  });
  await ads.initialize();
  sdkInitialized = true;
};

const applyConsentInfo = async (
  info: AdsConsentInfo,
  gatherFailed: boolean
): Promise<void> => {
  if (!info.canRequestAds) {
    setSnapshot({
      state: gatherFailed ? "error" : toState(info.status),
      adsReady: false,
    });
    return;
  }

  try {
    await initializeSdkOnce();
  } catch {
    setSnapshot({ state: "error", adsReady: false });
    return;
  }
  setSnapshot({ state: toState(info.status), adsReady: true });
};

const run = async (): Promise<void> => {
  let gatherFailed = false;
  try {
    await AdsConsent.gatherConsent(debugOptions());
  } catch {
    // Offline or form error: fall back to consent stored by a previous run.
    gatherFailed = true;
  }

  let info: AdsConsentInfo;
  try {
    info = await AdsConsent.getConsentInfo();
  } catch {
    setSnapshot({ state: "error", adsReady: false });
    return;
  }

  await applyConsentInfo(info, gatherFailed);
};

/** Gathers UMP consent, then initializes the Ads SDK once if allowed. */
export const startAdsConsent = (): Promise<void> => {
  if (!monetizationConfig.adsEnabled) return Promise.resolve();
  if (!inFlight) {
    inFlight = run().finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
};

export const isPrivacyOptionsRequired = async (): Promise<boolean> => {
  try {
    const info = await AdsConsent.getConsentInfo();
    return (
      info.privacyOptionsRequirementStatus ===
      AdsConsentPrivacyOptionsRequirementStatus.REQUIRED
    );
  } catch {
    return false;
  }
};

export const showPrivacyOptions = async (): Promise<void> => {
  try {
    await AdsConsent.showPrivacyOptionsForm();
  } catch {
    // Form unavailable or failed to load; fall through to re-read consent.
  }
  if (!monetizationConfig.adsEnabled) return;
  try {
    await applyConsentInfo(await AdsConsent.getConsentInfo(), false);
  } catch {
    // Keep the current snapshot if consent cannot be re-read.
  }
};
