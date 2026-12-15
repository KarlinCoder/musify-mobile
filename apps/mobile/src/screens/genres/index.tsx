import AppTopBar from "@/components/AppTopBar";
import DataLoadError from "@/components/DataLoadError";
import Loader from "@/components/Loader";
import { getGenresGw } from "@/services/deezer.service";
import { splitArray } from "@/screens/home/utils/split-array";
import { useQuery } from "@tanstack/react-query";
import { ScrollView, Text, View } from "react-native";
import GenreCard from "./components/GenreCard";

export default function GenresScreen() {
  const {
    data: genres,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["genres-gw"],
    queryFn: getGenresGw,
    staleTime: 5 * 60 * 1000,
  });

  const groupedGenres = genres
    ? splitArray(genres, Math.ceil(genres.length / 2))
    : [];

  return (
    <View className="flex-1 gap-1">
      <AppTopBar>
        <View className="flex-row justify-between items-center w-full grow shrink">
          <Text className="text-text text-[21px] font-spotify-bold">
            Géneros
          </Text>
        </View>
      </AppTopBar>

      {isError && (
        <DataLoadError
          title="No pudimos cargar los géneros"
          error={error}
          onRetry={() => refetch()}
        />
      )}

      {isLoading && <Loader />}

      {!!genres?.length && (
        <ScrollView
          className="flex-1 px-4"
          contentContainerClassName="pb-20"
          overScrollMode="never"
        >
          <View className="flex-row flex-wrap gap-3.5">
            {groupedGenres.map((group, index) => (
              <View key={index} className="flex-1 gap-3.5">
                {group.map((genre) => (
                  <GenreCard key={genre.id} genre={genre} />
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
}
