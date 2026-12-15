import React from "react";
import { View, Text, TextInput, Pressable, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AppTopBar from "@/components/AppTopBar";

export default function ArlManagerScreen() {
  return (
    <View className="flex-1 bg-background-dark">
      <AppTopBar>
        <View className="justify-center h-full">
          <Text className="text-white font-bold text-xl">ARL Manager</Text>
        </View>
      </AppTopBar>
      <ScrollView className="flex-1 p-4" showsVerticalScrollIndicator={false}>
        <Text className="text-white/60 text-sm mb-4">
          Gestiona el token ARL de Deezer para conectar tu cuenta o utilizar cuentas temporales de autolog.
        </Text>

        <View className="bg-white/5 p-4 rounded-2xl mb-4 gap-3">
          <Text className="text-white font-bold text-base">Token ARL Actual</Text>
          <TextInput
            className="bg-black/30 border border-white/10 rounded-xl p-3 text-white text-xs"
            placeholder="Introduce tu token ARL..."
            placeholderTextColor="#888"
            secureTextEntry
            defaultValue="sample_arl_token_mock_1234567890abcdef"
          />
          <Pressable className="bg-primary py-3 rounded-xl items-center mt-2">
            <Text className="text-white font-bold">Guardar y Probar Conexión</Text>
          </Pressable>
        </View>

        <Pressable className="flex-row items-center justify-center gap-2 bg-white/10 py-3.5 rounded-xl">
          <Ionicons name="refresh-outline" size={18} color="#ffffff" />
          <Text className="text-white font-medium">Generar Cuenta Temporal (Autolog)</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}
