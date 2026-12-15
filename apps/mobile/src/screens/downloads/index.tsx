import { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, ScrollView, Text, View, FlatList } from "react-native";
import {
  useDownloadStore,
  type DownloadQueueItem,
} from "@/stores/useDownloadStore";
import SongDownloadCard from "./components/SongDownloadCard";
import AlbumDownloadCard from "./components/AlbumDownloadCard";
import PlaylistDownloadCard from "./components/PlaylistDownloadCard";
import Chip from "@/components/Chip";
import AppTopBar from "@/components/AppTopBar";

const downloadTypes = [
  { id: 0, label: "Todos" },
  { id: 1, label: "Canciones" },
  { id: 2, label: "Álbumes" },
  { id: 3, label: "Playlists" },
];

export default function DownloadsScreen() {
  const { queue, clearCompleted } = useDownloadStore();

  const [selectedDownloadType, setSelectedDownloadType] = useState<number>(0);

  const handleDownloadTypePress = (id: number) => {
    setSelectedDownloadType(id);
  };

  const filteredQueue = queue.filter((item) => {
    if (selectedDownloadType === 0) return true;
    if (selectedDownloadType === 1) return item.type === "track";
    if (selectedDownloadType === 2) return item.type === "album";
    if (selectedDownloadType === 3) return item.type === "playlist";
    return true;
  });

  const renderItem = ({ item }: { item: DownloadQueueItem }) => {
    switch (item.type) {
      case "album":
        return <AlbumDownloadCard item={item} />;
      case "playlist":
        return <PlaylistDownloadCard item={item} />;
      default:
        return <SongDownloadCard item={item} />;
    }
  };

  return (
    <View className="flex-1 bg-bg pb-20">
      {/* Header */}
      <AppTopBar>
        <View className="flex-row items-center justify-between">
          <Text className="text-text text-[21px] font-spotify-bold">
            Descargas
          </Text>

          <Pressable
            onPress={clearCompleted}
            className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-full border border-gray-500/50 bg-gray-500/10 active:bg-gray-500/20"
            accessibilityLabel="Limpiar completadas"
          >
            <Ionicons name="trash-outline" size={18} color="#6b7280" />
            <Text className="font-spotify-medium text-sm text-text-muted">
              Limpiar
            </Text>
          </Pressable>
        </View>
      </AppTopBar>

      {/* Chips */}
      <View className="px-4">
        <ScrollView
          horizontal
          overScrollMode="never"
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="gap-2"
          className="pb-3"
        >
          {downloadTypes.map((type) => (
            <Chip
              key={type.id}
              label={type.label}
              selected={selectedDownloadType === type.id}
              onPress={() => handleDownloadTypePress(type.id)}
            />
          ))}
        </ScrollView>
      </View>

      {/* Queue List */}
      <FlatList
        data={filteredQueue}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={{ padding: 16, gap: 20 }}
        ListEmptyComponent={
          filteredQueue.length === 0 ? (
            <View className="items-center justify-center py-12">
              <Text className="font-spotify-regular text-text-muted">
                Sin descargas
              </Text>
            </View>
          ) : null
        }
      />
    </View>
  );
}