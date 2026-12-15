import { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import AppTopBar from "@/components/AppTopBar";

const TOPICS = ["Sugerencia", "Problema", "Contenido", "Otro"];

export default function SupportScreen() {
  const [topic, setTopic] = useState(TOPICS[0]);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  const canSend = message.trim().length > 0;

  const handleSend = () => {
    if (!canSend) return;
    setSent(true);
  };

  const handleReset = () => {
    setSent(false);
    setTopic(TOPICS[0]);
    setSubject("");
    setMessage("");
  };

  return (
    <View className="flex-1 bg-background-dark">
      <AppTopBar>
        <View className="justify-center h-full">
          <Text className="font-spotify-bold text-white text-xl">Soporte</Text>
        </View>
      </AppTopBar>

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
      >
        {sent ? (
          <View className="items-center justify-center py-16 gap-3">
            <View className="bg-primary/20 rounded-full p-4">
              <Ionicons name="checkmark-circle" size={40} color="#1d9bf0" />
            </View>
            <Text className="text-white font-spotify-bold text-xl text-center">
              ¡Gracias por tu feedback!
            </Text>
            <Text className="text-white/60 font-spotify-regular text-sm text-center leading-5">
              Leemos cada mensaje que llega. Tu opinión nos ayuda a construir
              una mejor versión de Musify.
            </Text>
            <Pressable
              onPress={handleReset}
              className="mt-4 bg-white/10 px-5 py-3 rounded-xl active:opacity-80"
            >
              <Text className="text-white font-spotify-medium text-sm">
                Enviar otro mensaje
              </Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Text className="text-white/60 font-spotify-regular text-sm leading-5 mb-5">
              Cuéntanos qué piensas de Musify, reporta un problema o propón una
              idea. Tu opinión ayuda a mejorar la app.
            </Text>

            <Text className="text-white font-spotify-bold text-sm mb-2">
              Tipo de mensaje
            </Text>
            <View className="flex-row flex-wrap gap-2 mb-5">
              {TOPICS.map((item) => {
                const isSelected = topic === item;

                return (
                  <Pressable
                    key={item}
                    onPress={() => setTopic(item)}
                    className={`rounded-full px-4 py-2 ${
                      isSelected ? "bg-primary" : "bg-white/10"
                    }`}
                  >
                    <Text
                      className={`font-spotify-medium text-[13px] ${
                        isSelected ? "text-black" : "text-white"
                      }`}
                    >
                      {item}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text className="text-white font-spotify-bold text-sm mb-2">
              Asunto
            </Text>
            <TextInput
              value={subject}
              onChangeText={setSubject}
              placeholder="Resumen breve de tu mensaje"
              placeholderTextColor="#7a7a7a"
              className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white font-spotify-regular text-sm mb-5"
            />

            <Text className="text-white font-spotify-bold text-sm mb-2">
              Mensaje
            </Text>
            <TextInput
              value={message}
              onChangeText={setMessage}
              placeholder="Escribe aquí los detalles..."
              placeholderTextColor="#7a7a7a"
              multiline
              textAlignVertical="top"
              className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white font-spotify-regular text-sm min-h-32"
            />

            <Pressable
              onPress={handleSend}
              disabled={!canSend}
              className={`mt-5 py-3.5 rounded-xl items-center flex-row justify-center gap-2 ${
                canSend ? "bg-primary active:opacity-80" : "bg-white/10"
              }`}
            >
              <Ionicons
                name="paper-plane-outline"
                size={18}
                color={canSend ? "#ffffff" : "#8a8a8a"}
              />
              <Text
                className={`font-spotify-bold text-sm ${
                  canSend ? "text-white" : "text-white/40"
                }`}
              >
                Enviar feedback
              </Text>
            </Pressable>

            <Text className="text-white/30 font-spotify-regular text-[11px] text-center mt-3">
              También puedes escribirnos a soporte@musify.app
            </Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}
