import ExplicitMark from "@/components/ExplicitMark";
import Loader from "@/components/Loader";
import { formatDate } from "@/utils/format-date";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Link } from "expo-router";
import { Text, View } from "react-native";
import OptionsBar from "./OptionsBar";

interface AlbumHeaderProps {
  album?: AlbumFull;
  averageColor: string;
}

export default function AlbumHeader({
  album,
  averageColor,
}: AlbumHeaderProps) {
  return (
    <LinearGradient
      colors={[averageColor, "#0000"]}
      style={{ width: "100%" }}
      className="p-4 pt-10"
    >
      <Image
        source={album?.cover}
        contentFit="cover"
        placeholder={require("../../../../assets/images/fallback/album.png")}
        placeholderContentFit="cover"
        style={{
          width: 230,
          aspectRatio: 1,
          borderRadius: 5,
          marginHorizontal: "auto",
          marginBottom: 30,
        }}
      />

      {album ? (
        <View className="items-start gap-3">
          <Text className="font-spotify-bold text-[25px] text-white">
            {album.title}
          </Text>

          <View className="flex-row items-center gap-2">
            <View
              style={{
                width: 25,
                height: 25,
                borderRadius: 999,
                backgroundColor: "#fff", // necesario para que Android pinte la sombra
                elevation: 8, // Android
                shadowColor: "#000", // iOS
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.4,
                shadowRadius: 3,
              }}
            >
              <Image
                source={album.artists[0].picture}
                contentFit="cover"
                placeholder={require("../../../../assets/images/fallback/artist.png")}
                placeholderContentFit="cover"
                style={{
                  width: "100%",
                  height: "100%",
                  borderRadius: 999,
                }}
              />
            </View>

            <Link
              href={{
                pathname: "/artist/[id]",
                params: { id: album.artists[0].id },
              }}
            >
              <Text className="font-spotify-medium text-white text-[14px]">
                {album.artists[0].name}
              </Text>
            </Link>
          </View>

          <View className="flex-row items-center gap-1">
            {album.explicit_lyrics && <ExplicitMark />}

            <View className="flex-row items-center gap-1.5">
              <Text className="text-text-muted font-spotify-regular">
                {album.type === "ALBUM"
                  ? "Album"
                  : album.type === "SINGLE"
                    ? "Single"
                    : album.type === "EP"
                      ? "Ep"
                      : ""}
              </Text>

              <Text className="text-white">•</Text>

              <Text className="text-text-muted font-spotify-regular">
                {formatDate(album.release_date)}
              </Text>
            </View>
          </View>

          <OptionsBar album={album} />
        </View>
      ) : (
        <View className="h-20 items-center justify-center">
          <Loader />
        </View>
      )}
    </LinearGradient>
  );
}