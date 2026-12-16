import React from "react";
import {
  View,
  Text,
  Switch,
  TouchableOpacity,
  Linking,
  ScrollView,
  StyleSheet,
} from "react-native";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";

import {
  createGlobalStyles,
  createHomeScreenStyles,
} from "@/constants/GlobalStyles";

import { useTheme } from "../context/ThemeContext";
import { useAppLanguage } from "../context/LanguageContext";
import { usePremium } from "../context/PremiumContext";
import { useSettings } from "../context/SettingsContext";
import ReusableModalSelector from "../components/ReusableModalSelector";
import { AboutModal, ConfirmModal, ScreenContainer } from "../components";
import { useFavorites } from "../context/FavoritesContext";
import { useCompare } from "../context/CompareContext";
import { Colors } from "@/constants/Colors";
import { monetizationConfig } from "../config/monetizationConfig";
import { APP_CONFIG } from "../config/apiConfig";
import {
  isPrivacyOptionsRequired,
  showPrivacyOptions,
} from "../services/adsConsent";

// Long translations (e.g. French "Supprimer les publicités") must wrap or
// shrink inside the row instead of overflowing the button.
const localStyles = StyleSheet.create({
  premiumLabel: { flex: 1, flexShrink: 1, marginRight: 12 },
  premiumButton: {
    flexShrink: 1,
    maxWidth: "55%",
    minHeight: 44,
    paddingVertical: 8,
  },
  premiumButtonText: { flexShrink: 1, textAlign: "center" },
  premiumActive: { flexShrink: 1, textAlign: "right" },
});

const SettingsScreen = () => {
  const { t } = useTranslation();

  const { language, setLanguage } = useAppLanguage();
  const { theme, toggleTheme } = useTheme();
  const { isPremium, price, purchase, restore, setDevOverride } = usePremium();
  const { clearFavorites } = useFavorites();
  const { resetCompare } = useCompare();
  const { settings, setPreferredUnitSystem } = useSettings();
  const styles = createGlobalStyles(theme);
  const homeStyles = createHomeScreenStyles(theme);
  const [showAbout, setShowAbout] = React.useState(false);
  const [showResetModal, setShowResetModal] = React.useState(false);
  const [resetSuccess, setResetSuccess] = React.useState(false);
  const [showClearFavoritesModal, setShowClearFavoritesModal] = React.useState(false);
  const [clearFavoritesSuccess, setClearFavoritesSuccess] = React.useState(false);

  const [billingMessage, setBillingMessage] = React.useState<string | null>(
    null
  );
  const [billingBusy, setBillingBusy] = React.useState(false);
  const [privacyOptionsRequired, setPrivacyOptionsRequired] =
    React.useState(false);

  React.useEffect(() => {
    if (!monetizationConfig.adsEnabled) return;
    let active = true;
    isPrivacyOptionsRequired()
      .then((required) => {
        if (active) setPrivacyOptionsRequired(required);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleBuy = async () => {
    setBillingBusy(true);
    setBillingMessage(null);
    let outcome: Awaited<ReturnType<typeof purchase>>;
    try {
      outcome = await purchase();
    } catch {
      outcome = { status: "error" };
    } finally {
      setBillingBusy(false);
    }
    switch (outcome.status) {
      case "pending":
        setBillingMessage(
          t("premiumPending", "Purchase pending. Ads will be removed once it completes.")
        );
        break;
      case "unavailable":
        setBillingMessage(
          t("premiumUnavailable", "Purchase is unavailable right now. Try again later.")
        );
        break;
      case "unconfirmed":
        setBillingMessage(
          t(
            "premiumUnconfirmed",
            "Purchase could not be confirmed. Tap Restore purchases."
          )
        );
        break;
      case "error":
        setBillingMessage(t("premiumError", "Purchase failed. Please try again."));
        break;
      default:
        break;
    }
  };

  const handleRestore = async () => {
    setBillingBusy(true);
    setBillingMessage(null);
    let outcome: Awaited<ReturnType<typeof restore>>;
    try {
      outcome = await restore();
    } catch {
      outcome = { status: "error" };
    } finally {
      setBillingBusy(false);
    }
    if (outcome.status === "free") {
      setBillingMessage(
        t("premiumRestoreNone", "No previous purchase found.")
      );
    } else if (outcome.status === "error") {
      setBillingMessage(
        t("premiumRestoreError", "Could not restore purchases. Check your connection.")
      );
    }
  };

  const handleReset = () => {
    clearFavorites();
    resetCompare();
    setShowResetModal(false);
    setResetSuccess(true);
  };

  const handleClearFavorites = () => {
    clearFavorites();
    resetCompare();
    setShowClearFavoritesModal(false);
    setClearFavoritesSuccess(true);
  };

  React.useEffect(() => {
    if (!clearFavoritesSuccess) return;
    const timer = setTimeout(() => setClearFavoritesSuccess(false), 3000);
    return () => clearTimeout(timer);
  }, [clearFavoritesSuccess]);

  const languageOptions = React.useMemo(
    () => [
      { key: "en", label: "English", value: "en" },
      { key: "de", label: "Deutsch", value: "de" },
      { key: "pl", label: "Polski", value: "pl" },
      { key: "fr", label: "Français", value: "fr" },
    ],
    []
  );

  return (
    <ScreenContainer>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[homeStyles.container, { flex: 0, flexGrow: 1 }]}
      >
        <Text style={styles.title}>{t("settings")}</Text>
        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>{t("darkMode")}</Text>
          <Switch value={theme === "dark"} onValueChange={toggleTheme} />
        </View>
        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>{t("language")}</Text>
          <ReusableModalSelector
            label={t("selectLanguage")}
            data={languageOptions}
            selectedValue={language}
            onValueChange={setLanguage}
          />
        </View>
        <View style={styles.settingRow}>
          <Text
            testID="premium-label"
            style={[styles.settingLabel, localStyles.premiumLabel]}
          >
            {t("premium", "Remove Ads")}
          </Text>
          {isPremium ? (
            <Text
              testID="premium-active"
              style={[styles.settingLabel, localStyles.premiumActive]}
              numberOfLines={2}
            >
              {t("premiumActive", "Ads removed")}
            </Text>
          ) : (
            <TouchableOpacity
              testID="premium-buy"
              accessibilityRole="button"
              accessibilityLabel={t("premiumBuy", "Remove ads")}
              style={[styles.unitButton, localStyles.premiumButton]}
              disabled={billingBusy}
              onPress={handleBuy}
            >
              <Text
                testID="premium-buy-text"
                style={[styles.unitButtonText, localStyles.premiumButtonText]}
                numberOfLines={2}
              >
                {price ?? t("premiumBuy", "Remove ads")}
              </Text>
            </TouchableOpacity>
          )}
        </View>
        {!isPremium && (
          <TouchableOpacity
            testID="premium-restore"
            accessibilityRole="button"
            style={styles.settingRow}
            disabled={billingBusy}
            onPress={handleRestore}
          >
            <Text style={styles.settingLabel}>
              {t("premiumRestore", "Restore purchases")}
            </Text>
          </TouchableOpacity>
        )}
        {billingMessage && (
          <Text testID="premium-message" style={styles.emptyText}>
            {billingMessage}
          </Text>
        )}
        {__DEV__ && (
          <TouchableOpacity
            testID="premium-dev-override"
            accessibilityRole="button"
            style={styles.settingRow}
            onPress={() => setDevOverride(isPremium ? "free" : "premium")}
          >
            <Text style={styles.settingLabel}>Dev: toggle premium</Text>
          </TouchableOpacity>
        )}
        {privacyOptionsRequired && (
          <TouchableOpacity
            testID="privacy-options"
            accessibilityRole="button"
            style={styles.settingRow}
            onPress={() => {
              showPrivacyOptions().catch(() => {});
            }}
          >
            <Text style={styles.settingLabel}>
              {t("privacyOptions", "Privacy options")}
            </Text>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={Colors[theme].icon}
            />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          testID="privacy-policy"
          accessibilityRole="link"
          style={styles.settingRow}
          onPress={() => {
            Linking.openURL(APP_CONFIG.PRIVACY_POLICY_URL).catch(() => {});
          }}
        >
          <Text style={styles.settingLabel}>
            {t("privacyPolicy", "Privacy policy")}
          </Text>
          <Ionicons name="open-outline" size={18} color={Colors[theme].icon} />
        </TouchableOpacity>
        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>
            {t('unitSystem', 'Unit System')}
          </Text>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <TouchableOpacity
              style={[
                styles.unitButton,
                settings.preferredUnitSystem === 'metric' && styles.unitButtonActive,
              ]}
              onPress={() => setPreferredUnitSystem('metric')}
            >
              <Text style={styles.unitButtonText}>Metric</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.unitButton,
                settings.preferredUnitSystem === 'imperial' && styles.unitButtonActive,
              ]}
              onPress={() => setPreferredUnitSystem('imperial')}
            >
              <Text style={styles.unitButtonText}>Imperial</Text>
            </TouchableOpacity>
          </View>
        </View>
        <TouchableOpacity
          testID="reset-data-button"
          accessibilityRole="button"
          style={styles.settingRow}
          onPress={() => setShowResetModal(true)}
        >
          <Text style={styles.settingLabel}>
            {t("resetDataTitle", "Reset all data")}
          </Text>
          <Ionicons
            name="trash-outline"
            size={18}
            color={Colors[theme].icon}
          />
        </TouchableOpacity>
        {resetSuccess && (
          <Text style={styles.emptyText}>
            {t("resetDataSuccess", "All data cleared")}
          </Text>
        )}
        <TouchableOpacity
          testID="clear-favorites-button"
          accessibilityRole="button"
          style={styles.settingRow}
          onPress={() => setShowClearFavoritesModal(true)}
        >
          <Text style={styles.settingLabel}>
            {t("clearFavorites", "Clear Favorites & Garage")}
          </Text>
          <Ionicons
            name="trash-outline"
            size={18}
            color={Colors[theme].icon}
          />
        </TouchableOpacity>
        {clearFavoritesSuccess && (
          <Text style={styles.emptyText}>
            {t("clearFavoritesSuccess", "Favorites and Garage cleared")}
          </Text>
        )}
          <TouchableOpacity
          accessibilityRole="button"
          style={styles.settingRow}
          onPress={() => setShowAbout(true)}
          >
          <Text style={styles.settingLabel}>{t("about", "About")}</Text>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={Colors[theme].icon}
          />
          </TouchableOpacity>
      </ScrollView>
      <ConfirmModal
        visible={showResetModal}
        title={t("resetDataTitle", "Reset all data")}
        message={t(
          "resetDataMessage",
          "This will clear your Garage and comparison selections permanently."
        )}
        cancelLabel={t("resetDataCancel", "Cancel")}
        confirmLabel={t("resetDataConfirm", "Reset")}
        onCancel={() => setShowResetModal(false)}
        onConfirm={handleReset}
      />
      <ConfirmModal
        visible={showClearFavoritesModal}
        title={t("clearFavoritesTitle", "Clear Favorites & Garage")}
        message={t(
          "clearFavoritesMessage",
          "This will permanently remove all your saved favorites and garage selections. This action cannot be undone."
        )}
        cancelLabel={t("clearFavoritesCancel", "Cancel")}
        confirmLabel={t("clearFavoritesConfirm", "Clear")}
        onCancel={() => setShowClearFavoritesModal(false)}
        onConfirm={handleClearFavorites}
      />
      <AboutModal
        visible={showAbout}
        title={t("aboutTitle", "Car Explorer")}
        description={t(
          "aboutDescription",
          "Your automotive companion — browse makes, decode VINs, compare models."
        )}
        developerLabel={t("aboutDeveloper", "Developer")}
        closeLabel={t("aboutClose", "Close")}
        onClose={() => setShowAbout(false)}
      />
    </ScreenContainer>
  );
};

export default SettingsScreen;
