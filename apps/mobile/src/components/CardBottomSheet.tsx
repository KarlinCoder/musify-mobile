import { Ionicons } from "@expo/vector-icons";
import { ModalBottomSheet } from "@swmansion/react-native-bottom-sheet";
import { Image } from "expo-image";
import type { ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDownloadStore } from "@/stores/useDownloadStore";
export type CardItem = Track | Album | Playlist | Artist;
export interface CardAction {
  id: string;
  label: string;
  icon: ComponentProps<typeof Ionicons>["name"];
  onPress?: () => void;
}

interface Props {
  item: CardItem;
  actions: CardAction[];
  index: number;
  onIndexChange: (index: number) => void;
  hideHeader?: boolean;
}

interface CardPresentation {
  title: string;
  subtitle: string;
  image: string | null;
  placeholder: number;
  rounded?: boolean;
}

const getCardPresentation = (item: CardItem): CardPresentation => {
  if ("duration" in item) {
    return {
      title: item.title,
      subtitle: item.artists.map((artist) => artist.name).join(", "),
      image: item.album.cover,
      placeholder: require("@/assets/images/fallback/track.png"),
    };
  }

  if ("type" in item) {
    return {
      title: item.title,
      subtitle: `${item.type} · ${
        item.artists?.map((artist) => artist.name).join(", ") ?? ""
      }`,
      image: item.cover,
      placeholder: require("@/assets/images/fallback/album.png"),
    };
  }

  if ("nb_tracks" in item) {
    return {
      title: item.title,
      subtitle: `${item.nb_tracks} canciones`,
      image: item.picture,
      placeholder: require("@/assets/images/fallback/playlist.png"),
    };
  }

  return {
    title: item.name,
    subtitle: "Artista",
    image: item.picture,
    placeholder: require("@/assets/images/fallback/artist.png"),
    rounded: true,
  };
};

export const handleDownload = (item: CardItem) => {
  console.log("🎵 handleDownload called with:", item);
  const { addToQueue } = useDownloadStore.getState();

  if ("duration" in item) {
    // It's a Track
    const track = item as Track;
    addToQueue({
      type: "track",
      deezerId: track.id,
      title: track.title,
      artist: track.artists.map((artist: Artist) => artist.name).join(", "),
      cover: track.album?.cover ?? null,
    });
  } else if ("nb_tracks" in item && "tracks" in item && Array.isArray((item as any).tracks)) {
    // It's an AlbumFull
    const album = item as unknown as AlbumFull;
    addToQueue({
      type: "album",
      deezerId: album.id,
      title: album.title,
      artist: album.artists.map((artist: Artist) => artist.name).join(", "),
      cover: album.cover,
      trackIds: album.tracks.map((t: Track) => t.id),
      totalTracks: album.nb_tracks,
    });
  } else if ("type" in item) {
    // It's an Album (not full)
    const album = item as Album;
    addToQueue({
      type: "album",
      deezerId: album.id,
      title: album.title,
      artist: album.artists?.map((artist: Artist) => artist.name).join(", ") ?? "",
      cover: album.cover,
    });
  } else if ("nb_tracks" in item) {
    // It's a Playlist - not supported yet
    console.log("Descarga de playlist no soportada aún");
  }
};

export default function CardBottomSheet({
  item,
  actions,
  index,
  onIndexChange,
  hideHeader = false,
}: Props) {
  const insets = useSafeAreaInsets();
  const presentation = getCardPresentation(item);

  const close = () => {
    onIndexChange(0);
  };

  return (
    <ModalBottomSheet
      index={index}
      detents={[0, "content"]}
      onIndexChange={onIndexChange}
      scrimColor="#0005"
      onCloseRequest={close}
      surface={
        <View
          style={[
            StyleSheet.absoluteFill,
            { paddingBottom: insets.bottom + 20 },
          ]}
          className="bg-[#1f1f1f] rounded-2xl"
        />
      }
    >
      <View style={{ paddingBottom: insets.bottom + 20 }}>
        <View className="items-center pt-3">
          <View className="w-10 h-1.5 rounded-full bg-[#636363]" />
        </View>

        {!hideHeader && (
          <>
            <View className="flex-row items-center gap-3 w-full px-5 pt-2 pb-4">
              <Image
                source={presentation.image}
                contentFit="cover"
                placeholder={presentation.placeholder}
                placeholderContentFit="cover"
                style={{
                  aspectRatio: 1,
                  height: 54,
                  borderRadius: presentation.rounded ? 999 : 5,
                }}
              />
              <View className="flex-1 flex-col justify-center items-start">
                <Text
                  numberOfLines={2}
                  className="text-white text-[17px] font-spotify-regular"
                >
                  {presentation.title}
                </Text>
                <Text
                  numberOfLines={1}
                  className="text-text-muted text-[14px] font-spotify-regular"
                >
                  {presentation.subtitle}
                </Text>
              </View>
            </View>

            <View className="w-full bg-white/20 h-px" />
          </>
        )}

        <View className="w-full p-2">
          {actions.map((action) => (
            <Pressable
              key={action.id}
              onPress={() => {
                action.onPress?.();
                close();
              }}
              className="flex-row items-center justify-start gap-3 px-2 py-3 active:opacity-60"
            >
              <Ionicons name={action.icon} size={27} color={"#B3B3B3"} />
              <Text className="text-white font-spotify-regular text-[17px]">
                {action.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </ModalBottomSheet>
  );
}
