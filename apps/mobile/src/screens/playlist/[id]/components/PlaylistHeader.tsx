import Loader from "@/components/Loader";
import OptionsBar from "@/screens/album/[id]/components/OptionsBar";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Text, View } from "react-native";

interface PlaylistHeaderProps {
  playlist?: PlaylistFull;
  averageColor: string;
}

export default function PlaylistHeader({
  playlist,
  averageColor,
}: PlaylistHeaderProps) {
  return (
    <LinearGradient
      colors={[averageColor, "#0000"]}
      style={{ width: "100%" }}
      className="p-4 pt-10"
    >
      <Image
        source={playlist?.picture}
        contentFit="cover"
        placeholder={require("../../../../assets/images/fallback/playlist.png")}
        placeholderContentFit="cover"
        style={{
          width: 230,
          aspectRatio: 1,
          borderRadius: 5,
          marginHorizontal: "auto",
          marginBottom: 30,
        }}
      />

      {playlist ? (
        <View className="items-start gap-3">
          <Text className="font-spotify-bold text-[25px] text-white">
            {playlist.title}
          </Text>

          {playlist.owner && (
            <View className="flex-row items-center gap-2">
              <View
                style={{
                  width: 25,
                  height: 25,
                  borderRadius: 999,
                  backgroundColor: "#fff",
                  elevation: 8,
                  shadowColor: "#000",
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.4,
                  shadowRadius: 3,
                }}
              >
                <Image
                  source={require("../../../../assets/images/fallback/artist.png")}
                  contentFit="cover"
                  style={{
                    width: "100%",
                    height: "100%",
                    borderRadius: 999,
                  }}
                />
              </View>

              <Text className="font-spotify-medium text-white text-[14px]">
                {playlist.owner.name}
              </Text>
            </View>
          )}

          <View className="flex-row items-center gap-1">
            <Text className="text-text-muted font-spotify-regular">
              {playlist.is_official
                ? "Playlist oficial"
                : "Playlist de usuario"}
            </Text>
          </View>

          {!!playlist.description && (
            <Text
              numberOfLines={3}
              className="text-text-muted text-[13px] font-spotify-regular"
            >
              {playlist.description}
            </Text>
          )}

          <OptionsBar />
        </View>
      ) : (
        <View className="h-20 items-center justify-center">
          <Loader />
        </View>
      )}
    </LinearGradient>
  );
}
