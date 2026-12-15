import FloatingHeader from "@/components/FloatingHeader";
import { shrinkText } from "@/lib/utils";
import PlaylistHeader from "./components/PlaylistHeader";
import PlaylistTracksList from "./components/PlaylistTracksList";
import { getPlaylist, getPlaylistTracks } from "@/services/deezer.service";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { getColors } from "react-native-image-colors";
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import DataLoadError from "@/components/DataLoadError";

interface ScreenProps {
  playlistId: string;
}

export default function PlaylistScreen({ playlistId }: ScreenProps) {
  const [averageImageColor, setAverageImageColor] = useState("#000");

  const scrollY = useSharedValue(0);

  const {
    data: playlist,
    error: playlistError,
    refetch,
  } = useQuery({
    queryKey: ["playlist", playlistId],
    queryFn: () => getPlaylist(playlistId),
    staleTime: 60 * 1000,
  });

  const {
    data: infiniteTracks,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["playlist-tracks", playlistId],
    queryFn: ({ pageParam }) =>
      getPlaylistTracks(playlistId, pageParam as string | null),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.has_next_page ? lastPage.end_cursor : undefined,
    enabled: !!playlist,
    initialData: playlist
      ? {
          pages: [
            {
              tracks: playlist.tracks,
              end_cursor: playlist.next_cursor,
              has_next_page: playlist.has_next_page,
            },
          ],
          pageParams: [null],
        }
      : undefined,
    staleTime: 60 * 1000,
  });

  const allTracks = useMemo(() => {
    if (!infiniteTracks) {
      return playlist?.tracks ?? [];
    }
    return infiniteTracks.pages.flatMap((page) => page.tracks);
  }, [infiniteTracks, playlist?.tracks]);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;

      const { contentOffset, layoutMeasurement, contentSize } = event;
      const paddingToBottom = 800;
      const isCloseToBottom =
        layoutMeasurement.height + contentOffset.y >=
        contentSize.height - paddingToBottom;

      if (isCloseToBottom && hasNextPage && !isFetchingNextPage) {
        fetchNextPage();
      }
    },
  });

  useEffect(() => {
    (async () => {
      if (!playlist?.picture) return;

      const color = await getColors(playlist.picture, {
        fallback: "#000",
        cache: true,
        quality: "highest",
      });

      setAverageImageColor(
        color.platform === "android" ? color.vibrant : "#000",
      );
    })();
  }, [playlist?.picture]);

  if (playlistError) {
    return (
      <View className="size-full items-center justify-center">
        <DataLoadError
          title="No pudimos cargar la playlist"
          error={playlistError}
          onRetry={refetch}
        />
      </View>
    );
  }

  return (
    <View className="size-full">
      <FloatingHeader
        title={playlist ? shrinkText(playlist.title, 45) : ""}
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
            <PlaylistHeader
              playlist={playlist}
              averageColor={averageImageColor}
            />

            {playlist && (
              <PlaylistTracksList
                playlist={playlist}
                tracks={allTracks}
                isFetchingNextPage={isFetchingNextPage}
              />
            )}
          </View>
        </View>
      </Animated.ScrollView>
    </View>
  );
}