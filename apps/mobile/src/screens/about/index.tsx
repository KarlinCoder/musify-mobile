import React from "react";
import { View, Text, ScrollView } from "react-native";
import { Avatar } from "@kolking/react-native-avatar";
import AppTopBar from "@/components/AppTopBar";

export default function AboutScreen() {
  return (
    <View className="flex-1 bg-background-dark">
      <AppTopBar>
        <View className="justify-center h-full">
          <Text className="text-white font-bold text-xl">Sobre Musify</Text>
        </View>
      </AppTopBar>
      <View className="flex-1 p-6 items-center">
        <View className="my-6">
          <Avatar name="Musify" size={80} />
        </View>
        <Text className="text-white font-bold text-2xl mb-1">
          Musify Mobile
        </Text>
        <Text className="text-white/60 text-sm mb-6">
          Versión 1.0.0 (Build 2026)
        </Text>

        <Text className="text-white/80 text-center text-sm leading-6 mb-6">
          Musify es una aplicación cliente de streaming y reproducción musical
          moderna construida con Expo SDK, React Native y NativeWind. Diseñada
          para ofrecer la mejor experiencia auditiva y gestión offline.
        </Text>

        <View className="bg-white/5 w-full p-4 rounded-2xl gap-2">
          <Text className="text-white font-bold text-sm">
            Tecnologías Principales:
          </Text>
          <Text className="text-white/60 text-xs">
            • Expo SDK 57 & Expo Router
          </Text>
          <Text className="text-white/60 text-xs">
            • NativeWind v5 & Tailwind v4
          </Text>
          <Text className="text-white/60 text-xs">• Deezer SDK & SQLite</Text>
        </View>
      </View>
    </View>
  );
}
