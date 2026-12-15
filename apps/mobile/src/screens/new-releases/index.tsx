import AlbumCard from "@/components/AlbumCard";
import AppTopBar from "@/components/AppTopBar";
import DataLoadError from "@/components/DataLoadError";
import Loader from "@/components/Loader";
import PlaylistCard from "@/components/PlaylistCard";
import RowContainer from "@/components/RowContainer";
import { getNewReleaseSectionsGw } from "@/services/new-releases.service";
import { useQuery } from "@tanstack/react-query";
import { ScrollView, Text, View } from "react-native";

export default function NewReleasesScreen() {
  const {
    data: sections,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["new-release-sections-gw"],
    queryFn: getNewReleaseSectionsGw,
    staleTime: 5 * 60 * 1000,
  });

  return (
    <View className="flex-1">
      <AppTopBar>
        <View className="flex-row justify-between items-center w-full grow shrink">
          <Text className="text-text text-[21px] font-spotify-bold">
            Nuevos lanzamientos
          </Text>
        </View>
      </AppTopBar>

      {isError && (
        <DataLoadError
          title="No pudimos cargar Nuevos lanzamientos"
          error={error}
          onRetry={() => refetch()}
        />
      )}

      {isLoading && <Loader />}

      {!!sections?.length && (
        <ScrollView
          className="flex-1 px-4"
          contentContainerClassName="pb-20"
          overScrollMode="never"
        >
          <View className="gap-6">
            {sections.map((section) => (
              <RowContainer key={section.title} title={section.title}>
                {section.albums.map((album) => (
                  <AlbumCard key={album.id} album={album} />
                ))}
                {section.playlists.map((playlist) => (
                  <PlaylistCard key={playlist.id} playlist={playlist} />
                ))}
              </RowContainer>
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
}
