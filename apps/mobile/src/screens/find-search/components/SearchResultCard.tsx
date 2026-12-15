import { Image } from "expo-image";
import { Link } from "expo-router";
import { Pressable, Text, View } from "react-native";
import ExplicitMark from "@/components/ExplicitMark";

type Props =
  | { album: Album; playlist?: undefined; artist?: undefined }
  | { playlist: Playlist; album?: undefined; artist?: undefined }
  | { artist: Artist; album?: undefined; playlist?: undefined };

export default function SearchResultCard({ album, playlist, artist }: Props) {
  if (album) {
    const artists = album.artists.map((a) => a.name).join(", ");
    return (
      <Link href={{ pathname: "/album/[id]", params: { id: album.id } }} asChild>
        <Pressable className="w-full active:opacity-80">
          <View className="flex-row items-center gap-3 rounded-lg p-2">
            <Cover image={album.cover} fallback="album.png" />
            <View className="flex-1 gap-1 min-w-0">
              <Text
                numberOfLines={1}
                className="text-text text-[15px] font-spotify-medium"
              >
                {album.title}
              </Text>
              <View className="flex-row items-center gap-1.5 min-w-0">
                {album.explicit_lyrics ? <ExplicitMark /> : null}
                <Text
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  className="flex-1 text-text-muted text-[13px] font-spotify-regular"
                >
                  {album.type}
                  {artists ? ` - ${artists}` : ""}
                </Text>
              </View>
            </View>
          </View>
        </Pressable>
      </Link>
    );
  }

  if (playlist) {
    return (
      <Link
        href={{ pathname: "/playlist/[id]", params: { id: playlist.id } }}
        asChild
      >
        <Pressable className="w-full active:opacity-80">
          <View className="flex-row items-center gap-3 rounded-lg p-2">
            <Cover image={playlist.picture} fallback="playlist.png" />
            <View className="flex-1 gap-1 min-w-0">
              <Text
                numberOfLines={1}
                className="text-text text-[15px] font-spotify-medium"
              >
                {playlist.title}
              </Text>
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                className="flex-1 text-text-muted text-[13px] font-spotify-regular"
              >
                PLAYLIST - {playlist.nb_tracks} canciones
              </Text>
            </View>
          </View>
        </Pressable>
      </Link>
    );
  }

  if (artist) {
    return (
      <View className="w-full flex-row items-center gap-2 rounded-lg p-2">
        <Link
          href={{ pathname: "/artist/[id]", params: { id: artist.id } }}
          asChild
        >
          <Pressable className="flex-1 flex-row items-center gap-3 min-w-0 active:opacity-80">
            <Cover
              image={artist.picture}
              fallback="artist.png"
              round
            />
            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
              className="flex-1 min-w-0 text-text text-[15px] font-spotify-medium"
            >
              {artist.name}
            </Text>
          </Pressable>
        </Link>
        <Pressable
          accessibilityRole="button"
          className="shrink-0 rounded-full bg-transparent border border-text px-4 py-1.5 active:opacity-70"
        >
          <Text className="text-text text-[13px] font-spotify-medium">
            Seguir
          </Text>
        </Pressable>
      </View>
    );
  }

  return null;
}

const FALLBACKS = {
  "album.png": require("../../../assets/images/fallback/album.png"),
  "artist.png": require("../../../assets/images/fallback/artist.png"),
  "playlist.png": require("../../../assets/images/fallback/playlist.png"),
} as const;

function Cover({
  image,
  fallback,
  round = false,
}: {
  image: string | null;
  fallback: "album.png" | "artist.png" | "playlist.png";
  round?: boolean;
}) {
  const radius = round ? 40 : 5;
  return image ? (
    <Image
      source={{ uri: image }}
      placeholder={FALLBACKS[fallback]}
      placeholderContentFit="cover"
      contentFit="cover"
      style={{ width: 80, height: 80, borderRadius: radius }}
    />
  ) : (
    <View
      className="bg-background-dark"
      style={{ width: 80, height: 80, borderRadius: radius }}
    />
  );
}
