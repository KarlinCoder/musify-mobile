import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { getCharts, getRecomendations } from "@/services/deezer.service";
import { useQueries } from "@tanstack/react-query";
import RowContainer from "@/components/RowContainer";
import TracksSection from "./components/TracksSection";
import AlbumCard from "@/components/AlbumCard";
import ArtistCard from "@/components/ArtistCard";
import PlaylistCard from "@/components/PlaylistCard";
import AppTopBar from "@/components/AppTopBar";
import Chip from "@/components/Chip";
import DataLoadError from "@/components/DataLoadError";
import Loader from "@/components/Loader";

export default function HomeScreen() {
  const router = useRouter();
  const groups = ["Canciones", "Albumes", "Artistas", "Playlists"] as const;

  const [chartsQuery, recommendationsQuery] = useQueries({
    queries: [
      {
        queryKey: ["charts"],
        queryFn: getCharts,
        refetchInterval: 60 * 1000,
        staleTime: 60 * 1000,
      },
      {
        queryKey: ["recomendations"],
        queryFn: getRecomendations,
        refetchInterval: 60 * 1000,
        staleTime: 60 * 1000,
      },
    ],
  });

  const dataCharts = chartsQuery.data;
  const errorCharts = chartsQuery.error;

  const dataRecommendations = recommendationsQuery.data;
  const errorRecommendations = recommendationsQuery.error;

  const [selectedGroup, setSelectedGroup] = useState<(typeof groups)[number]>();

  const isReady = !!dataCharts && !!dataRecommendations;

  return (
    <View className="flex-1  items-start justify-start">
      <AppTopBar scroll>
        <View className="flex-row gap-1 bg-wshite h-full">
          {groups.map((group) => (
            <Chip
              key={group}
              label={group}
              selected={selectedGroup === group}
              onPress={() => setSelectedGroup(group)}
            />
          ))}
        </View>
      </AppTopBar>

      {/* Home sections */}
      <ScrollView className="px-4">
        <Text className="text-text-muted text-[13px] font-spotify-regular">
          Explora la musica que la gente ama actualmente
        </Text>

        {errorCharts && (
          <DataLoadError
            title="No pudimos cargar los charts"
            error={errorCharts}
            onRetry={chartsQuery.refetch}
          />
        )}

        {errorRecommendations && (
          <DataLoadError
            title="No pudimos cargar las recomendaciones"
            error={errorRecommendations}
            onRetry={recommendationsQuery.refetch}
          />
        )}

        {!isReady && !errorCharts && !errorRecommendations && (
          <View className="size-full items-center justify-center bg-white">
            <Loader />
          </View>
        )}

        {isReady && (
          <View className="gap-3 pb-30">
            <TracksSection title="Escuchar ahora" tracks={dataCharts.tracks} />

            <RowContainer title="Lanzamientos recientes">
              {dataRecommendations.newReleases.map((release) => (
                <AlbumCard key={release.id} album={release} />
              ))}
            </RowContainer>

            <TracksSection
              title="Te puede gustar"
              tracks={dataRecommendations.tracks}
            />

            <RowContainer title="Albumes del momento">
              {dataCharts.albums.map((album) => (
                <AlbumCard key={album.id} album={album} />
              ))}
            </RowContainer>

            <RowContainer title="Listas mas gustadas">
              {dataCharts.playlists.map((playlist) => (
                <PlaylistCard key={playlist.id} playlist={playlist} />
              ))}
            </RowContainer>

            <RowContainer title="Artistas mas sonados">
              {dataCharts.artists.map((artist) => (
                <ArtistCard key={artist.id} artist={artist} />
              ))}
            </RowContainer>

            <RowContainer title="Lo mejor de los artistas">
              {dataRecommendations.artistsPlaylists.map((playlist) => (
                <PlaylistCard key={playlist.id} playlist={playlist} />
              ))}
            </RowContainer>

            <RowContainer title="Tambien te sugerimos">
              {dataRecommendations.artists.map((artist) => (
                <ArtistCard key={artist.id} artist={artist} />
              ))}
            </RowContainer>

            <RowContainer title="Listas que te pueden gustar">
              {dataRecommendations.playlists.map((playlist) => (
                <PlaylistCard key={playlist.id} playlist={playlist} />
              ))}
            </RowContainer>
          </View>
        )}

        {/* Testing de GraphQL (pantalla /testing) */}
        <Pressable
          onPress={() => router.push("/testing")}
          className="mt-3 mb-30 items-center rounded-full bg-primary px-4 py-3"
        >
          <Text className="text-[13px] font-spotify-bold text-black">
            🧪 GraphQL Testing
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}
