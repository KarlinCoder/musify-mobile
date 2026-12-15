import { GwArtist100Row } from "@/services/deezer.service";
import { Image } from "expo-image";
import { Link } from "expo-router";
import { Pressable, Text, View } from "react-native";

interface Props {
  item: GwArtist100Row;
}

export default function Artist100Card({ item }: Props) {
  return (
    <Link href={`/playlist/${item.id}`} asChild>
      <Pressable className="flex-row items-center gap-3 rounded-lg p-2 active:opacity-80">
        {item.image ? (
          <Image
            source={{ uri: item.image }}
            placeholder={require("../../../assets/images/fallback/playlist.png")}
            placeholderContentFit="cover"
            contentFit="cover"
            style={{
              width: 80,
              height: 80,
              borderRadius: 5,
            }}
          />
        ) : (
          <View
            className="rounded-md bg-background-dark"
            style={{ width: 80, height: 80 }}
          />
        )}

        <View className="flex-1 gap-1">
          <Text
            numberOfLines={1}
            className="text-text text-[15px] font-spotify-medium"
          >
            {item.title}
          </Text>
          {item.subtitle ? (
            <Text
              numberOfLines={1}
              className="text-text-muted text-[13px] font-spotify-regular"
            >
              {item.subtitle}
            </Text>
          ) : null}
        </View>
      </Pressable>
    </Link>
  );
}
