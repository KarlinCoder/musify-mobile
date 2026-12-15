import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import { Pressable, Text } from "react-native";
import CardBottomSheet, { type CardAction } from "./CardBottomSheet";
import { useState } from "react";
import { Link } from "expo-router";

interface Props {
  artist: Artist;
}

const ARTIST_ACTIONS: CardAction[] = [
  { id: "play", label: "Reproducir", icon: "play-outline" },
  {
    id: "show-more",
    label: "Mostrar más",
    icon: "ellipsis-horizontal-outline",
  },
];

export default function ArtistCard({ artist }: Props) {
  const [sheetIndex, setSheetIndex] = useState(0);

  const openSheet = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSheetIndex(1);
  };

  return (
    <>
      <Link
        href={{
          pathname: "/artist/[id]",
          params: { id: artist.id },
        }}
        asChild
      >
        <Pressable
          onLongPress={openSheet}
          className="gap-2 items-center p-2 rounded-lg"
        >
          <Image
            source={artist.picture}
            placeholder={require("../assets/images/fallback/artist.png")}
            placeholderContentFit="cover"
            contentFit="cover"
            style={{ width: 160, height: 160, borderRadius: 99999999 }}
          />

          <Text
            numberOfLines={1}
            className="text-text text-[15px] font-spotify-medium text-center"
          >
            {artist.name}
          </Text>
        </Pressable>
      </Link>

      <CardBottomSheet
        item={artist}
        actions={ARTIST_ACTIONS}
        index={sheetIndex}
        onIndexChange={setSheetIndex}
      />
    </>
  );
}
