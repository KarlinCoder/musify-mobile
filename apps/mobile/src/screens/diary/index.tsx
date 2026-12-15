import { FlatList, Text, View } from "react-native";
import AppTopBar from "@/components/AppTopBar";
import PostCard from "./components/PostCard";
import { DIARY_POSTS } from "./mock-data";

export default function DiaryScreen() {
  return (
    <View className="flex-1 bg-background-dark">
      <AppTopBar>
        <View className="justify-center h-full">
          <Text className="font-spotify-bold text-white text-xl">
            Diario de Musify
          </Text>
        </View>
      </AppTopBar>

      <FlatList
        data={DIARY_POSTS}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <PostCard post={item} />}
        contentContainerStyle={{ padding: 16, paddingBottom: 120, gap: 16 }}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View className="gap-1 pb-1">
            <Text className="text-white font-spotify-bold text-2xl">
              Historias detrás de la música
            </Text>
            <Text className="text-white/60 font-spotify-regular text-sm leading-5">
              Novedades, guías y entrevistas del equipo de Musify. Un nuevo
              artículo cada semana.
            </Text>
          </View>
        }
      />
    </View>
  );
}
