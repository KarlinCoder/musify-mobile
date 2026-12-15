import { Image } from "expo-image";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import ExplicitMark from "./ExplicitMark";
import CardBottomSheet, {
  handleDownload,
  type CardAction,
} from "./CardBottomSheet";
import { formatSecondsToMinutes } from "@/utils/format-seconds-to-minutes";

interface Props {
  track: Track;
  hideCover?: boolean;
}

const TRACK_ACTIONS_BASE: Omit<CardAction, "onPress">[] = [
  { id: "share", label: "Compartir", icon: "share-social-outline" },
  {
    id: "add-to-library",
    label: "Agregar a Biblioteca",
    icon: "add-circle-outline",
  },
  { id: "download", label: "Descargar", icon: "download-outline" },
  { id: "go-to-album", label: "Ir al álbum", icon: "albums-outline" },
  { id: "go-to-artist", label: "Ir al artista", icon: "person-outline" },
  {
    id: "go-to-radio",
    label: "Ir a radio de la canción",
    icon: "radio-outline",
  },
  {
    id: "go-to-mix",
    label: "Ver canciones similares",
    icon: "musical-note",
  },
  { id: "view-lyrics", label: "Ver letra", icon: "document-text-outline" },
  {
    id: "view-credits",
    label: "Ver créditos de la canción",
    icon: "information-circle-outline",
  },
  {
    id: "show-musify-code",
    label: "Mostrar código de Musify",
    icon: "qr-code-outline",
  },
];

export default function TrackCard({ track, hideCover = false }: Props) {
  const [bottomSheetIndex, setBottomSheetIndex] = useState(0);

  const actions: CardAction[] = TRACK_ACTIONS_BASE.map((a) => ({
    ...a,
    onPress:
      a.id === "download"
        ? () => handleDownload(track)
        : a.id === "view-lyrics"
          ? () => {
              // Navega con el track.id de Deezer (el parámetro original de la ruta).
              router.push(`/lyrics/${track.id}` as any);
            }
          : undefined,
  }));

  const openSheet = () => setBottomSheetIndex(1);

  return (
    <>
      <Pressable
        onPress={openSheet}
        onLongPress={async () => {
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          openSheet();
        }}
        className="flex-row justify-between items-center gap-2 p-2 rounded-lg w-full"
      >
        <View className="flex-1 flex-row items-center gap-3 min-w-0">
          {!hideCover && (
            <Image
              source={track.album.cover}
              contentFit="cover"
              placeholder={require("../assets/images/fallback/track.png")}
              placeholderContentFit="cover"
              style={{ width: 53, height: 53, borderRadius: 4 }}
            />
          )}

          <View className="flex-1 min-w-0 overflow-hidden gap-0.5">
            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
              className="text-text text-[16px] font-spotify-regular"
            >
              {track.title}
            </Text>

            <View className="flex-row items-center gap-1.5 w-full min-w-0">
              {track.explicit_lyrics && <ExplicitMark />}

              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                className="flex-1 text-text-muted text-[13px] font-spotify-regular"
              >
                {track.artists.map((artist) => artist.name).join(", ")}
              </Text>
            </View>
          </View>
        </View>

        <Text className="shrink-0 text-text-muted font-spotify-regular text-xs ml-10">
          {formatSecondsToMinutes(track.duration)}
        </Text>
      </Pressable>

      <CardBottomSheet
        item={track}
        actions={actions}
        index={bottomSheetIndex}
        onIndexChange={setBottomSheetIndex}
      />
    </>
  );
}
