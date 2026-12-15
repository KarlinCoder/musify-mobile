import { useState, useRef, useEffect } from "react";
import { ScrollView, Text, View } from "react-native";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import DataLoadError from "@/components/DataLoadError";
import Loader from "@/components/Loader";
import TrackCard from "@/components/TrackCard";
import { searchDeezer } from "@/services/search.service";
import SearchBar from "./components/SearchBar";
import SearchResultCard from "./components/SearchResultCard";
import { saveSearch, getRecentSearches, clearAllSearches } from "@/services/recentSearches.service";
import type { RecentSearch } from "@/db/schema";

export default function FindSearch() {
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [selectedChip, setSelectedChip] = useState<string | null>(null);
  const [recentSearchesList, setRecentSearchesList] = useState<RecentSearch[]>([]);

  useEffect(() => {
    async function loadRecentSearches() {
      const data = await getRecentSearches(5);
      setRecentSearchesList(data);
    }
    loadRecentSearches();
  }, []);

  const queryClient = useQueryClient();
  const abortControllerRef = useRef<AbortController | null>(null);

  const handleSearchSubmit = () => {
    const trimmed = query.trim();
    if (trimmed.length >= 2) {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      abortControllerRef.current = new AbortController();
      saveSearch(trimmed);
      setSubmittedQuery(trimmed);
    }
  };

  const handleClear = () => {
    queryClient.cancelQueries({ queryKey: ["deezer-search"] });
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    setQuery("");
    setSubmittedQuery("");
    setSelectedChip(null);
  };

  const { data, isFetching, isError, error, refetch } = useQuery({
    queryKey: ["deezer-search", submittedQuery],
    queryFn: async () => {
      return searchDeezer(submittedQuery);
    },
    enabled: submittedQuery.length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  });

  // Filtrado según la chip seleccionada
  const showTracks = (!selectedChip || selectedChip === "Canciones") && !!data && data.tracks.length > 0;
  const showAlbums = (!selectedChip || selectedChip === "Albumes") && !!data && data.albums.length > 0;
  const showArtists = (!selectedChip || selectedChip === "Artistas") && !!data && data.artists.length > 0;
  const showPlaylists = (!selectedChip || selectedChip === "Playlists") && !!data && data.playlists.length > 0;

  const hasResults =
    !!data &&
    (data.tracks.length > 0 ||
      data.albums.length > 0 ||
      data.artists.length > 0 ||
      data.playlists.length > 0);

  const hasFilteredResults =
    !!data &&
    (!selectedChip ||
      (selectedChip === "Canciones" && data.tracks.length > 0) ||
      (selectedChip === "Albumes" && data.albums.length > 0) ||
      (selectedChip === "Artistas" && data.artists.length > 0) ||
      (selectedChip === "Playlists" && data.playlists.length > 0));

  const searching = submittedQuery.length >= 2;

  return (
    <View className="flex-1 bg-background-dark">
      <SearchBar
        value={query}
        onChangeText={setQuery}
        onSubmitEditing={handleSearchSubmit}
        onClear={handleClear}
        selectedChip={selectedChip}
        onSelectChip={(chip) => setSelectedChip(selectedChip === chip ? null : chip)}
        recentSearches={recentSearchesList}
        onSelectRecent={(query) => {
          setQuery(query);
          handleSearchSubmit();
        }}
        onClearHistory={() => clearAllSearches()}
      />

      {searching ? (
        isError && !data ? (
          <DataLoadError
            title="No pudimos buscar"
            error={error}
            onRetry={() => refetch()}
          />
        ) : (
          <ScrollView
            className="flex-1 mt-4"
            contentContainerClassName="gap-6 pb-20"
            overScrollMode="never"
          >
            {isFetching && !hasResults ? (
              <View className="flex-1 pb-20 items-center justify-center">
                <Loader />
              </View>
            ) : (
              <>
                {showTracks && (
                  <Section title="Canciones">
                    {data.tracks.map((track) => (
                      <TrackCard key={track.id} track={track} />
                    ))}
                  </Section>
                )}

                {showAlbums && (
                  <Section title="Álbumes">
                    {data.albums.map((album) => (
                      <SearchResultCard key={album.id} album={album} />
                    ))}
                  </Section>
                )}

                {showArtists && (
                  <Section title="Artistas">
                    {data.artists.map((artist) => (
                      <SearchResultCard key={artist.id} artist={artist} />
                    ))}
                  </Section>
                )}

                {showPlaylists && (
                  <Section title="Playlists">
                    {data.playlists.map((playlist) => (
                      <SearchResultCard key={playlist.id} playlist={playlist} />
                    ))}
                  </Section>
                )}

                {!isFetching && (!hasResults || !hasFilteredResults) && (
                  <Text className="text-text-muted font-spotify-regular text-[16px] px-4">
                    {selectedChip
                      ? `No se encontraron resultados de ${selectedChip} para "${submittedQuery}"`
                      : `No se encontraron resultados para "${submittedQuery}"`}
                  </Text>
                )}
              </>
            )}
          </ScrollView>
        )
      ) : (
        <View className="flex-1 px-4 pt-5">
          <Text className="font-spotify-medium text-[21px] text-text mb-2">
            Búsqueda
          </Text>
          <Text className="text-text-muted font-spotify-regular text-[16px]">
            Escribe lo que quieras escuchar y presiona Enter o Buscar en el teclado.
          </Text>
        </View>
      )}
    </View>
  );
}

/** Sección vertical: título + lista apilada. */
function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View className="gap">
      <Text className="text-text text-[21px] font-spotify-bold px-4 mb-1">
        {title}
      </Text>
      <View className="px-1">{children}</View>
    </View>
  );
}
