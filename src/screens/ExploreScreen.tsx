import React from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Image,
  useWindowDimensions,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  createGlobalStyles,
  createHomeScreenStyles,
} from "@/constants/GlobalStyles";
import { usePaginatedModels } from "../hooks/usePaginatedModels";

import {
  fetchModelsForMake,
  fetchModelsForMakeAndYear,
  fetchModelsForMakeAndType,
} from "../api/nhtsaApi";
import {
  AdBanner,
  CompareFloatingBar,
  CustomButton,
  ErrorMessage,
  LoadingIndicator,
  ScreenContainer,
  ErrorBoundary,
} from "../components";
import CarCard from "../components/CarCard";
import ReusableModalSelector from "../components/ReusableModalSelector";
import { useCompare } from "../context/CompareContext";
import { fetchCarLogos } from "../services/carLogoService";
import { useTheme } from "../context/ThemeContext";
import { getImageSource } from "../utils/imageSource";
import { POPULAR_CAR_MAKES } from "../../constants/carMakes";

interface CarModel {
  id: number;
  name: string;
}

const STICKY_BUTTON_HEIGHT = 64;

const ExploreScreen = () => {
  const { width } = useWindowDimensions();
  const numColumns = width < 400 ? 2 : 3;
  const [selectedMake, setSelectedMake] = React.useState<string | null>(null);
  const [allModels, setAllModels] = React.useState<CarModel[]>([]);
  const { displayedModels, hasMore, handleLoadMore } = usePaginatedModels(allModels, { batchSize: 25 });
  const [loading, setLoading] = React.useState(false);
  const [loadingLogos, setLoadingLogos] = React.useState(false);
  const [modelYear, setModelYear] = React.useState<string | null>(null);
  const [vehicleType, setVehicleType] = React.useState<string | null>(null);
  const [logos, setLogos] = React.useState<Record<string, string>>({});
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const { theme } = useTheme();
  const { compareList } = useCompare();
  const styles = createGlobalStyles(theme);
  const stylesHome = createHomeScreenStyles(theme);
  const bottomNavOffset = Math.max(insets.bottom + 12, 18) + 78;
  const stickyFooterBottom =
    compareList.length >= 2 ? bottomNavOffset + 82 : bottomNavOffset;

  // Clear the floating tab bar, optional compare bar and the "back to makes" button.
  const modelsListBottomPadding = stickyFooterBottom + STICKY_BUTTON_HEIGHT + 16;

  const MODEL_YEARS = Array.from({ length: 30 }, (_, i) => `${2025 - i}`);
  const VEHICLE_TYPES = [
    { key: "Car", label: "🚗  " + t("car"), value: "Car" },
    { key: "Truck", label: "🚚  " + t("truck"), value: "Truck" },
    { key: "Bus", label: "🚌  " + t("bus"), value: "Bus" },
    { key: "Motorcycle", label: "🏍️  " + t("motorcycle"), value: "Motorcycle" },
  ];

  useFocusEffect(
    React.useCallback(() => {
      setSelectedMake(null);
      setModelYear(null);
      setVehicleType(null);
      setAllModels([]);
      setErrorMessage(null);
    }, [])
  );

  const fetchModels = React.useCallback(async () => {
    if (!selectedMake) return;
    setLoading(true);
    setErrorMessage(null);

    try {
      let modelData: CarModel[] = [];

      if (modelYear && vehicleType) {
        const [byYear, byType] = await Promise.all([
          fetchModelsForMakeAndYear(selectedMake, Number(modelYear)),
          fetchModelsForMakeAndType(selectedMake, vehicleType),
        ]);
        modelData = [...byYear, ...byType];
      } else if (modelYear) {
        modelData = await fetchModelsForMakeAndYear(
          selectedMake,
          Number(modelYear)
        );
      } else if (vehicleType) {
        modelData = await fetchModelsForMakeAndType(selectedMake, vehicleType);
      } else {
        modelData = await fetchModelsForMake(selectedMake);
      }

      if (modelData.length === 0) {
        setErrorMessage(t("noModelsFound"));
      }

      setAllModels(modelData);
    } catch (error) {
      console.error("Error fetching models:", error);
      setErrorMessage(t("errorFetchingData"));
      setAllModels([]);
    } finally {
      setLoading(false);
    }
  }, [selectedMake, modelYear, vehicleType, t]);

  const resetFilters = () => {
    setModelYear(null);
    setVehicleType(null);
    setErrorMessage(null);

    // Do not call fetchModels() here: it would use stale modelYear/vehicleType
    // values from this closure (state updates above are async). The
    // useEffect below depends on [selectedMake, fetchModels], and fetchModels
    // itself depends on [selectedMake, modelYear, vehicleType, t], so once
    // modelYear/vehicleType actually update, fetchModels is re-created and
    // the effect re-fetches with the correct (reset) filter values.
  };

  const handleSelectMake = (make: string) => {
    setModelYear(null);
    setVehicleType(null);
    setErrorMessage(null);
    setSelectedMake(make);
  };

  const handleBackToMakes = () => {
    setSelectedMake(null);
    setModelYear(null);
    setVehicleType(null);
    setAllModels([]);
    setErrorMessage(null);
  };

  React.useEffect(() => {
    if (selectedMake) {
      fetchModels();
    }
  }, [selectedMake, fetchModels]);


  React.useEffect(() => {
    const loadLogos = async () => {
      setLoadingLogos(true);
      try {
        const fetchedLogos = await fetchCarLogos();
        setLogos(fetchedLogos);
      } catch (error) {
        console.error("Error fetching logos:", error);
      } finally {
        setLoadingLogos(false);
      }
    };
    loadLogos();
  }, []);

  const renderLoadMoreButton = () => {
    if (!hasMore) return null;
    return (
      <View style={{ padding: 16, alignItems: 'center' }}>
        <CustomButton
          onPress={handleLoadMore}
          title={t('loadMore')}
          style={{ paddingVertical: 12 }}
        />
      </View>
    );
  };

  return (
    <ErrorBoundary apiName="Explore">
      <ScreenContainer>
        <View style={stylesHome.container}>
          <Text style={styles.title}>{selectedMake || t("exploreCars")}</Text>
        <Text style={stylesHome.subtitle}>
          {selectedMake ? t("selectVehicleType") : t("quickExploreSubtitle")}
        </Text>
        {loadingLogos ? (
          <LoadingIndicator />
        ) : !selectedMake ? (
          <FlatList
            data={POPULAR_CAR_MAKES}
            keyExtractor={(item) => item}
            // FlatList cannot change numColumns in place; remount on change.
            key={numColumns}
            numColumns={numColumns}
            style={styles.flexFill}
            contentContainerStyle={styles.makesContainer}
            renderItem={({ item }) => {
              const logoUrl = logos[item] || logos[item.toLowerCase()] || null;
              return (
                <TouchableOpacity
                  style={styles.makeButton}
                  onPress={() => handleSelectMake(item)}
                >
                  {logoUrl ? (
                    <Image source={getImageSource(logoUrl)} style={styles.logo} />
                  ) : (
                    <Text style={styles.makeAbbreviationText}>
                      {item.slice(0, 3).toUpperCase()}
                    </Text>
                  )}
                  <Text style={styles.makeButtonText}>{item}</Text>
                </TouchableOpacity>
              );
            }}
          />
        ) : (
          <>
            <View
              style={[
                styles.settingRow,
                {
                  flexDirection: "row",
                  justifyContent: "space-between",
                  marginVertical: 10,
                },
              ]}
            >
              <ReusableModalSelector
                label={t("selectModelYear")}
                data={MODEL_YEARS.map((year) => ({
                  key: year,
                  label: year,
                  value: year,
                }))}
                selectedValue={modelYear}
                onValueChange={setModelYear}
              />
              <ReusableModalSelector
                label={t("selectVehicleType")}
                data={VEHICLE_TYPES}
                selectedValue={vehicleType}
                onValueChange={setVehicleType}
              />
            </View>
            <View style={styles.buttonContainer}>
              <CustomButton
                title={t("applyFilters")}
                onPress={fetchModels}
                variant="success"
              />
              <CustomButton
                title={t("resetFilters")}
                onPress={resetFilters}
                variant="secondary"
              />
            </View>
            {loading ? (
              <LoadingIndicator />
            ) : errorMessage ? (
              <ErrorMessage message={errorMessage} />
            ) : (
              <FlatList
                data={displayedModels}
                numColumns={1}
                keyExtractor={(item) => item.id.toString()}
                style={styles.flexFill}
                contentContainerStyle={[
                  styles.listContent,
                  styles.listContentWithStickyAction,
                  { paddingBottom: modelsListBottomPadding },
                ]}
                maxToRenderPerBatch={12}
                updateCellsBatchingPeriod={50}
                scrollEventThrottle={16}
                ListFooterComponent={renderLoadMoreButton}
                renderItem={({ item }) => (
                  <CarCard
                    make={selectedMake!}
                    model={item.name}
                    year={modelYear}
                    showCompare
                    compareCar={{
                      make: selectedMake!,
                      model: item.name,
                      year: modelYear,
                      vehicleType,
                    }}
                  />
                )}
              />
            )}
            <View
              style={[
                styles.stickyNavFooter,
                { bottom: stickyFooterBottom },
              ]}
            >
              <CustomButton
                title={t("backToMakes")}
                onPress={handleBackToMakes}
                variant="secondary"
              />
            </View>
          </>
        )}
        </View>
        <CompareFloatingBar />
        <AdBanner />
      </ScreenContainer>
    </ErrorBoundary>
  );
};

export default ExploreScreen;
