import AppTopBar from "@/components/AppTopBar";
import DataLoadError from "@/components/DataLoadError";
import Loader from "@/components/Loader";
import { getArtist100Gw } from "@/services/deezer.service";
import { useQuery } from "@tanstack/react-query";
import { ScrollView, Text, View } from "react-native";
import Artist100Card from "./components/Artist100Card";
import Artist100Tip from "./components/Artist100Tip";

export default function Artists100Screen() {
  const {
    data: playlists,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["artists-100-gw"],
    queryFn: getArtist100Gw,
    staleTime: 5 * 60 * 1000,
  });

  return (
    <View className="flex-1 gap-1">
      <AppTopBar>
        <View className="flex-row justify-between items-center w-full grow shrink">
          <Text className="text-text text-[21px] font-spotify-bold">
            Artistas 100%
          </Text>
        </View>
      </AppTopBar>

      {isError && (
        <DataLoadError
          title="No pudimos cargar Artistas 100%"
          error={error}
          onRetry={() => refetch()}
        />
      )}

      {isLoading && <Loader />}

      {!!playlists?.length && (
        <ScrollView
          className="flex-1 px-2"
          contentContainerClassName="pb-20"
          overScrollMode="never"
        >
          <View className="">
            {playlists.map((item) => (
              <Artist100Card key={item.id} item={item} />
            ))}

            <Artist100Tip />
          </View>
        </ScrollView>
      )}
    </View>
  );
}
