import { TextInput, View, Pressable, ScrollView, Text } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import Chip from "@/components/Chip";
import { useState, useMemo } from "react";
import type { RecentSearch } from "@/db/schema";

interface Props {
  value: string;
  onChangeText: (text: string) => void;
  onSubmitEditing: () => void;
  onClear: () => void;
  selectedChip: string | null;
  onSelectChip: (chip: string) => void;
  recentSearches: RecentSearch[];
  onSelectRecent: (query: string) => void;
  onClearHistory: () => void;
}

const chipsOptions = ["Canciones", "Artistas", "Albumes", "Playlists"];

export default function SearchBar({
  value,
  onChangeText,
  onSubmitEditing,
  onClear,
  selectedChip,
  onSelectChip,
  recentSearches,
  onSelectRecent,
  onClearHistory,
}: Props) {
  const safeAreaInsets = useSafeAreaInsets();
  const router = useRouter();
  const [isFocused, setIsFocused] = useState(false);

  const suggestions = useMemo(() => {
    if (!value.trim()) {
      return recentSearches.slice(0, 5);
    }
    return recentSearches
      .filter((s) => s.query.toLowerCase().includes(value.toLowerCase()))
      .slice(0, 5);
  }, [value, recentSearches]);

  const showSuggestions = isFocused && (suggestions.length > 0 || (recentSearches.length > 0 && !value.trim()));

  return (
    <View
      style={{ paddingTop: safeAreaInsets.top + 8, zIndex: 100 }}
      className="bg-[#1F1F1F]"
    >
      <View className="flex-row items-center gap-3 py-2 px-4">
        <Pressable onPress={() => router.back()}>
          <Feather name="arrow-left" size={24} color="#fbfbfb" />
        </Pressable>

        <View className="flex-1 flex-row items-center bg-[#363636] h-10 rounded-full px-4">
          <TextInput
            placeholder="¿Qué quieres escuchar?"
            multiline={false}
            numberOfLines={1}
            maxLength={200}
            value={value}
            onChangeText={onChangeText}
            onSubmitEditing={() => {
              setIsFocused(false);
              onSubmitEditing();
            }}
            onFocus={() => setIsFocused(true)}
            onBlur={() => {
              // Delay slightly so pressable can trigger
              setTimeout(() => setIsFocused(false), 200);
            }}
            returnKeyType="search"
            autoFocus
            style={{ textAlignVertical: "center" }}
            className="flex-1 text-[#fbfbfb] font-spotify-regular text-[16px]"
            placeholderTextColor="#aeaeae"
          />
          {value.length > 0 && (
            <Pressable onPress={onClear} className="p-1 -mr-1">
              <Feather name="x" size={18} color="#aeaeae" />
            </Pressable>
          )}
        </View>
      </View>

      {showSuggestions && (
        <View className="absolute top-[100%] left-0 right-0 bg-[#1F1F1F] px-4 pb-4 shadow-lg border-b border-white/10 z-50">
          <View className="flex-row items-center justify-between mt-2 mb-2">
            <Text className="text-text-muted font-spotify-medium text-[12px] uppercase">
              {value.trim() ? "Sugerencias" : "Recientes"}
            </Text>
            {!value.trim() && recentSearches.length > 0 && (
              <Pressable onPress={onClearHistory}>
                <Text className="text-primary font-spotify-medium text-[12px]">
                  Limpiar historial
                </Text>
              </Pressable>
            )}
          </View>
          {suggestions.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => {
                onSelectRecent(item.query);
                setIsFocused(false);
              }}
              className="flex-row items-center py-3 gap-3"
            >
              <Feather name="clock" size={16} color="#aeaeae" />
              <Text className="text-[#fbfbfb] font-spotify-regular text-[16px] flex-1">
                {item.query}
              </Text>
              <Feather name="arrow-up-left" size={18} color="#aeaeae" />
            </Pressable>
          ))}
        </View>
      )}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="px-4 pb-2"
        contentContainerClassName="flex-row items-center gap-2"
      >
        {chipsOptions.map((item) => (
          <Chip
            key={item}
            label={item}
            selected={selectedChip === item}
            onPress={() => onSelectChip(item)}
          />
        ))}
      </ScrollView>
    </View>
  );
}
