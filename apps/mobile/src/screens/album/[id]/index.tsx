import FloatingHeader from "@/components/FloatingHeader";
import { shrinkText } from "@/lib/utils";
import { getAlbum, getArtistAlbums } from "@/services/deezer.service";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { getColors } from "react-native-image-colors";
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import AlbumHeader from "./components/AlbumHeader";
import AlbumTracksList from "./components/AlbumTracksList";
import DataLoadError from "@/components/DataLoadError";
import RelatedAlbums from "./components/RelatedAlbums";

interface ScreenProps {
  albumId: string;
}

export default function AlbumScreen({ albumId }: ScreenProps) {
  const [averageImageColor, setAverageImageColor] = useState("#000");

  const scrollY = useSharedValue(0);
  const {
    data: album,
    error,
    refetch,
  } = useQuery({
    queryKey: ["album", albumId],
    queryFn: () => getAlbum(albumId),
    refetchInterval: 60 * 1000,
    staleTime: 60 * 1000,
  });

  const artistId = album?.artists[0]?.id;
  const { data: artistAlbums } = useQuery({
    queryKey: ["artist-albums", artistId],
    queryFn: () => getArtistAlbums(artistId!),
    enabled: !!artistId,
    staleTime: 60 * 1000,
  });

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  useEffect(() => {
    (async () => {
      if (!album?.cover) return;

      const color = await getColors(album.cover, {
        fallback: "#000",
        cache: true,
        quality: "highest",
      });

      setAverageImageColor(
        color.platform === "android" ? color.vibrant : "#000",
      );
    })();
  }, [album?.cover]);

  if (error)
    return (
      <View className="size-full items-center justify-center">
        <DataLoadError
          title="No pudimos cargar el album"
          error={error}
          onRetry={refetch}
        />
      </View>
    );

  const relatedAlbums =
    artistAlbums?.filter((related) => related.id !== album?.id) ?? [];

  return (
    <View className="size-full">
      <FloatingHeader
        title={album ? shrinkText(album.title, 45) : ""}
        scrollY={scrollY}
        color={averageImageColor}
      />

      <Animated.ScrollView
        className="size-full"
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: 100 }}
        contentContainerClassName="items-center"
      >
        <View className="size-full">
          <View className="w-full items-center justify-start">
            <AlbumHeader album={album} averageColor={averageImageColor} />

            {album && (
              <>
                <AlbumTracksList album={album} />

                {relatedAlbums.length > 0 && (
                  <RelatedAlbums
                    artistName={album.artists[0].name}
                    albums={relatedAlbums}
                  />
                )}

                <View className="w-full px-4 mt-5 gap-1 items-start">
                  {album.copyright && (
                    <Text className="text-text-muted text-[14px] font-spotify-regular">
                      {album.copyright}
                    </Text>
                  )}

                  {album.label && (
                    <Text className="text-text-muted text-[14px] font-spotify-regular">
                      {album.label}
                    </Text>
                  )}
                </View>
              </>
            )}
          </View>
        </View>
      </Animated.ScrollView>
    </View>
  );
}
