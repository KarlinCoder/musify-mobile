import React from "react";
import { View, Text, ScrollView, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AppTopBar from "@/components/AppTopBar";

export default function HelpScreen() {
  const faqItems = [
    { q: "¿Cómo descargo música?", a: "Puedes descargar cualquier álbum o playlist haciendo clic en el icono de descarga." },
    { q: "¿Qué es el token ARL?", a: "Es el token de sesión oficial de Deezer para autenticar tus solicitudes de audio." },
    { q: "¿El servicio es gratuito?", a: "Musify es una interfaz de código abierto orientada a streaming y descarga." },
  ];

  return (
    <View className="flex-1 bg-background-dark">
      <AppTopBar>
        <View className="justify-center h-full">
          <Text className="text-white font-bold text-xl">Ayuda y Legal</Text>
        </View>
      </AppTopBar>
      <ScrollView className="flex-1 p-4" showsVerticalScrollIndicator={false}>
        <Text className="text-white font-bold text-lg mb-3">Preguntas Frecuentes</Text>
        
        {faqItems.map((item, idx) => (
          <View key={idx} className="bg-white/5 p-4 rounded-2xl mb-3 gap-1">
            <Text className="text-white font-semibold text-base">{item.q}</Text>
            <Text className="text-white/60 text-sm">{item.a}</Text>
          </View>
        ))}

        <Text className="text-white font-bold text-lg mt-4 mb-3">Legal</Text>
        <Pressable className="bg-white/5 p-4 rounded-2xl flex-row justify-between items-center mb-2">
          <Text className="text-white font-medium">Términos y Condiciones</Text>
          <Ionicons name="chevron-forward" size={18} color="#ffffff66" />
        </Pressable>
        <Pressable className="bg-white/5 p-4 rounded-2xl flex-row justify-between items-center mb-4">
          <Text className="text-white font-medium">Política de Privacidad</Text>
          <Ionicons name="chevron-forward" size={18} color="#ffffff66" />
        </Pressable>
      </ScrollView>
    </View>
  );
}
