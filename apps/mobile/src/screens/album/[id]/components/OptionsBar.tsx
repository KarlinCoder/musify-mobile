import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useDownloadStore } from "@/stores/useDownloadStore";

interface OptionsBarProps {
  album?: { id: string; title: string; artists: { name: string }[]; cover: string | null; nb_tracks: number; tracks: { id: string }[] };
}

const options: {
  id: number;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { id: 0, label: "Más opciones", icon: "ellipsis-vertical" },
  { id: 1, label: "Guardar en tu biblioteca", icon: "add" },
  { id: 2, label: "Compartir", icon: "share-outline" },
];

const ICON_COLOR = "#eaeaea";

export default function OptionsBar({ album }: OptionsBarProps) {
  const { addToQueue } = useDownloadStore();

  const handleAlbumDownload = () => {
    if (!album) return;
    addToQueue({
      type: "album",
      deezerId: album.id,
      title: album.title,
      artist: album.artists.map((a) => a.name).join(", "),
      cover: album.cover,
      trackIds: album.tracks.map((t) => t.id),
      totalTracks: album.nb_tracks,
    });
  };

  return (
    <View className="flex-row justify-between w-full items-center">
      <View className="flex-row items-center gap-2">
        {options.map((option) => (
          <Pressable
            key={option.id}
            accessibilityLabel={option.label}
            hitSlop={8}
            className="size-9 items-center justify-center rounded-full border border-white/25 bg-white/5"
          >
            <Ionicons name={option.icon} size={18} color={ICON_COLOR} />
          </Pressable>
        ))}
      </View>

      <Pressable
        onPress={handleAlbumDownload}
        accessibilityLabel="Descargar álbum"
        className="size-12 items-center justify-center rounded-full bg-primary active:bg-primary/85"
      >
        <Ionicons name="arrow-down" size={24} color="white" />
      </Pressable>
    </View>
  );
}