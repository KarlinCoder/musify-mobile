import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import { Link } from "expo-router";
import { Pressable, Text, View } from "react-native";
import CardBottomSheet, { type CardAction } from "./CardBottomSheet";
import { useState } from "react";

interface Props {
  playlist: Playlist;
}

const PLAYLIST_ACTIONS: CardAction[] = [
  { id: "play", label: "Reproducir", icon: "play-outline" },
  { id: "share", label: "Compartir", icon: "share-social-outline" },
];

export default function PlaylistCard({ playlist }: Props) {
  const [sheetIndex, setSheetIndex] = useState(0);

  const openSheet = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSheetIndex(1);
  };

  return (
    <>
      <Link
        href={{
          pathname: "/playlist/[id]",
          params: { id: playlist.id },
        }}
        asChild
      >
        <Pressable
          onLongPress={openSheet}
          className="gap-2 p-2 rounded-lg"
          style={{ width: 180 }}
        >
          <Image
            source={playlist.picture}
            placeholder={require("../assets/images/fallback/playlist.png")}
            placeholderContentFit="cover"
            contentFit="cover"
            style={{ width: "100%", aspectRatio: 1, borderRadius: 5 }}
          />

          <View className="gap-1">
            <Text
              numberOfLines={2}
              ellipsizeMode="tail"
              className="w-40 h-9 leading-4.5 text-text-muted text-[13px] font-spotify-regular"
            >
              {`${playlist.title}. ${playlist.description ?? ""}`}
            </Text>
          </View>
        </Pressable>
      </Link>

      <CardBottomSheet
        item={playlist}
        actions={PLAYLIST_ACTIONS}
        index={sheetIndex}
        onIndexChange={setSheetIndex}
      />
    </>
  );
}
