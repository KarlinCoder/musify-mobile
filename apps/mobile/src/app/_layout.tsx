import "../global.css";
import "react-native-reanimated";

import { SplashScreen } from "expo-router";
import { Drawer } from "expo-router/drawer";
import { useEffect } from "react";
import { useLoadAppFonts } from "@/hooks/useLoadAppFonts";
import AppProviders from "@/providers/AppProviders";
import { View } from "react-native";
import CustomDrawerContent from "@/components/CustomDrawerContent";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { loaded, error } = useLoadAppFonts();

  useEffect(() => {
    if (loaded || error) {
      SplashScreen.hideAsync().catch((error) => {
        console.log(error);
      });
    }
  }, [loaded, error]);

  return (
    <AppProviders>
      <View className="flex-1 bg-background-dark">
        <Drawer
          drawerContent={(props: any) => <CustomDrawerContent {...props} />}
          screenOptions={{
            headerShown: false,
            drawerType: "slide",
            drawerStyle: { backgroundColor: "#121212" },
          }}
        >
          <Drawer.Screen name="(tabs)" />
        </Drawer>
      </View>
    </AppProviders>
  );
}
