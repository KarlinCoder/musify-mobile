import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import { Pressable, Text, View } from "react-native";
import ExplicitMark from "./ExplicitMark";
import { Link } from "expo-router";
import CardBottomSheet, { type CardAction } from "./CardBottomSheet";
import { useState } from "react";

interface Props {
  album: Album;
}

const ALBUM_ACTIONS: CardAction[] = [
  { id: "play", label: "Reproducir", icon: "play-outline" },
  {
    id: "album-info",
    label: "Ver información del álbum",
    icon: "information-circle-outline",
  },
  {
    id: "share",
    label: "Compartir",
    icon: "share-social-outline",
  },
];

export default function AlbumCard({ album }: Props) {
  const [sheetIndex, setSheetIndex] = useState(0);

  const openSheet = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSheetIndex(1);
  };

  return (
    <>
      <Link
        href={{
          pathname: "/album/[id]",
          params: { id: album.id },
        }}
        asChild
      >
        <Pressable
          onLongPress={openSheet}
          className="gap-2 rounded-lg p-2"
          style={{ width: 180 }}
        >
          <Image
            source={album.cover}
            placeholder={require("../assets/images/fallback/album.png")}
            placeholderContentFit="cover"
            contentFit="cover"
            style={{ width: "100%", aspectRatio: 1, borderRadius: 5 }}
          />

          <View className="gap-1">
            <Text
              numberOfLines={2}
              className="text-text text-[15px] font-spotify-medium"
            >
              {album.title}
            </Text>
            <View className="flex-row items-center gap-1.5">
              {album.explicit_lyrics && <ExplicitMark />}

              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                className="flex-row gap-2 text-text-muted text-[13px] font-spotify-regular pr-6"
              >
                {album.type} <Text className="font-spotify-bold">·</Text>{" "}
                {album.artists?.map((artist) => artist.name).join(", ") ?? ""}
              </Text>
            </View>
          </View>
        </Pressable>
      </Link>

      <CardBottomSheet
        item={album}
        actions={ALBUM_ACTIONS}
        index={sheetIndex}
        onIndexChange={setSheetIndex}
      />
    </>
  );
}
