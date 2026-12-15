import { Stack } from "expo-router";
import { View } from "react-native";
import AppNavbar from "@/components/AppNavbar";

export default function TabsLayout() {
  return (
    <View className="size-full">
      <Stack
        screenOptions={{
          headerShown: false,
          animation: "fade",
          animationDuration: 150,
        }}
      />

      <AppNavbar />
    </View>
  );
}
