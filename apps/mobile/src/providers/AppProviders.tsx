import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SplashScreen } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Platform, StatusBar, Text, View } from "react-native";
import { NavigationBar } from "expo-navigation-bar";
import { ThemeProvider, DefaultTheme } from "expo-router/react-navigation";
import React, { useEffect } from "react";
import { SQLiteProvider } from "expo-sqlite";
import { useMigrations } from "drizzle-orm/expo-sqlite/migrator";
import { useDrizzleStudio } from "expo-drizzle-studio-plugin";
import { useLoadAppFonts } from "@/hooks/useLoadAppFonts";
import { DATABASE_NAME, db, expoDb } from "@/db";
import migrations from "@/db/migrations/migrations";
import { BottomSheetProvider } from "@swmansion/react-native-bottom-sheet";
import { useDownloadStore } from "@/stores/useDownloadStore";
import { useProfileStore } from "@/stores/useProfileStore";
import Loader from "@/components/Loader";

const transparentTheme: ReactNavigation.Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: "#121212",
  },
};

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      gcTime: 1000 * 60 * 60 * 24,
    },
  },
});

function DrizzleStudioDevTool() {
  useDrizzleStudio(expoDb);
  return null;
}

interface Props {
  children: React.ReactNode;
}

export default function AppProviders({ children }: Props) {
  const { loaded, error } = useLoadAppFonts();
  const { success, error: migrationError } = useMigrations(db, migrations);
  const loadProfile = useProfileStore((state) => state.loadProfile);

  useEffect(() => {
    if (success) {
      loadProfile();
    }
  }, [success, loadProfile]);
  const { setArl } = useDownloadStore();

  // Initialize ARL from env and start queue processor
  useEffect(() => {
    const envArl = process.env.EXPO_PUBLIC_DEEZER_ARL;
    if (envArl) {
      setArl(envArl);
    }
    // Import downloadQueue to start the processor (side effect)
    import("@/services/downloadQueue").catch(console.error);
  }, [setArl]);

  useEffect(() => {
    if ((loaded || error) && (success || migrationError)) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [loaded, error, success, migrationError]);

  if (migrationError) {
    return (
      <>
        <SafeAreaView edges={["bottom"]} className="relative size-full">
          <View className="flex-1 items-center justify-center gap-2 bg-background-dark px-6">
            <Text className="text-center font-spotify-bold text-lg text-text">
              No se pudo inicializar la base de datos
            </Text>
            <Text className="text-center text-sm text-muted">
              {migrationError.message}
            </Text>
          </View>

          <StatusBar barStyle={"light-content"} />
          <NavigationBar style="dark" />
        </SafeAreaView>
      </>
    );
  }

  if ((!loaded && !error) || !success) {
    return <Loader />;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <SQLiteProvider
        databaseName={DATABASE_NAME}
        options={{ enableChangeListener: true }}
      >
        <SafeAreaView edges={["bottom"]} className="relative" style={{ flex: 1 }}>
          <BottomSheetProvider>
            <ThemeProvider value={transparentTheme}>{children}</ThemeProvider>
          </BottomSheetProvider>

          <StatusBar barStyle={"light-content"} />
          <NavigationBar style="dark" />
        </SafeAreaView>

        {__DEV__ && Platform.OS !== "web" ? <DrizzleStudioDevTool /> : null}
      </SQLiteProvider>
    </QueryClientProvider>
  );
}
