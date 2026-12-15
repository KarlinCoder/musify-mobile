import AlbumCard from "@/components/AlbumCard";
import ArtistCard from "@/components/ArtistCard";
import CardBottomSheet, { type CardAction } from "@/components/CardBottomSheet";
import DataLoadError from "@/components/DataLoadError";
import FloatingHeader from "@/components/FloatingHeader";
import Loader from "@/components/Loader";
import PlaylistCard from "@/components/PlaylistCard";
import TrackCard from "@/components/TrackCard";
import RowContainer from "@/components/RowContainer";
import TracksSection from "@/screens/home/components/TracksSection";
import {
  getArtist,
  getArtistPlaylists,
  getRadio,
  getSimilarArtists,
  // 
  
} from "@/services/deezer.service";
import { Ionicons } from "@expo/vector-icons";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import { getColors } from "react-native-image-colors";

interface ScreenProps {
  artistId: string;
}

const TABS = [
  "Discografía",
  "Popular",
  "Radio",
  "Similares",
  "Playlists",
  "Menciones",
] as const;

const ARTIST_ACTIONS: CardAction[] = [
  { id: "share", label: "Compartir", icon: "share-social-outline" },
  {
    id: "add-library",
    label: "Agregar a mi biblioteca",
    icon: "add-circle-outline",
  },
  { id: "bio", label: "Ver biografía", icon: "document-text-outline" },
  { id: "similar", label: "Buscar similares", icon: "musical-note" },
  { id: "report", label: "Reportar", icon: "warning-outline" },
  { id: "block", label: "Bloquear artista", icon: "ban-outline" },
];

export default function ArtistScreen({ artistId }: ScreenProps) {
  const [averageImageColor, setAverageImageColor] = useState("#000");
  const [isFollowing, setIsFollowing] = useState(false);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [tabIndex, setTabIndex] = useState(0);

  const scrollY = useSharedValue(0);

  const artistQuery = useQuery({
    queryKey: ["artist", artistId],
    queryFn: () => getArtist(artistId),
    staleTime: 60 * 1000,
  });

  const radioQuery = useQuery({
    queryKey: ["artist-radio", artistId],
    queryFn: () => getRadio(artistId),
    staleTime: 60 * 1000,
  });

  const playlistsQuery = useQuery({
    queryKey: ["artist-playlists", artistId],
    queryFn: () => getArtistPlaylists(artistId),
    staleTime: 60 * 1000,
  });

  const similarQuery = useQuery({
    queryKey: ["similar-artists", artistId],
    queryFn: () => getSimilarArtists(artistId),
    staleTime: 60 * 1000,
  });

  const artist = artistQuery.data;

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  useEffect(() => {
    (async () => {
      if (!artist?.artist.picture) return;

      const color = await getColors(artist.artist.picture, {
        fallback: "#000",
        cache: true,
        quality: "highest",
      });

      setAverageImageColor(
        color.platform === "android" ? color.vibrant : "#000",
      );
    })();
  }, [artist?.artist.picture]);

  const handleTabPress = async (index: number) => {
    if (tabIndex === index) return;

    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setTabIndex(index);
  };

  const toggleFollow = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsFollowing((prev) => !prev);
  };

  if (artistQuery.isLoading) {
    return (
      <View className="size-full items-center justify-center">
        <Loader />
      </View>
    );
  }

  if (artistQuery.isError || !artist) {
    return (
      <View className="size-full items-center justify-center">
        <DataLoadError
          title="No pudimos cargar el artista"
          error={artistQuery.error ?? undefined}
          onRetry={artistQuery.refetch}
        />
      </View>
    );
  }

  return (
    <View className="size-full">
      <FloatingHeader
        title={artist.artist.name}
        scrollY={scrollY}
        color={averageImageColor}
      />

      <Animated.ScrollView
        className="size-full"
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero: imagen del artista */}
        <View className="relative h-72 w-full overflow-hidden">
          <Image
            source={artist.artist.picture}
            placeholder={require("@/assets/images/fallback/artist.png")}
            placeholderContentFit="cover"
            contentFit="cover"
            style={{ width: "100%", height: "100%" }}
          />

          <LinearGradient
            colors={["transparent", "#00000090", "#121212"]}
            locations={[0.3, 0.75, 1]}
            style={{ width: "100%", height: "100%" }}
            className="absolute inset-0 justify-end"
          >
            <Text
              numberOfLines={1}
              className="px-5 pb-2 text-white text-4xl font-spotify-bold"
            >
              {artist.artist.name}
            </Text>
          </LinearGradient>
        </View>

        {/* Acciones: Seguir + más opciones */}
        <View className="flex-row items-center gap-2 px-5 pt-2">
          <Pressable
            accessibilityRole="button"
            onPress={toggleFollow}
            className={`rounded-full px-6 py-2.5 ${
              isFollowing ? "bg-white/15" : "bg-primary"
            }`}
          >
            <Text
              className={`font-spotify-medium text-base ${
                isFollowing ? "text-white" : "text-black"
              }`}
            >
              {isFollowing ? "Siguiendo" : "Seguir"}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => setSheetIndex(1)}
            hitSlop={8}
            className="size-10 shrink-0 items-center justify-center rounded-full border border-white/30 bg-white/10 active:opacity-60"
          >
            <Ionicons name="ellipsis-vertical" size={20} color="#fff" />
          </Pressable>
        </View>

        {/* Barra de tabs */}
        <ScrollView
          horizontal
          overScrollMode="never"
          showsHorizontalScrollIndicator={false}
          className="mt-4"
          contentContainerClassName="px-5 gap-2"
        >
          {TABS.map((tab, index) => {
            const isActive = tabIndex === index;

            return (
              <Pressable
                key={tab}
                accessibilityRole="tab"
                onPress={() => handleTabPress(index)}
                className={`rounded-full px-4 py-2 active:opacity-70 ${
                  isActive ? "bg-primary" : "bg-[#333]"
                }`}
              >
                <Text
                  className={`text-[13px] font-spotify-medium ${
                    isActive ? "text-black" : "text-white"
                  }`}
                >
                  {tab}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Contenido por tab */}
        <View className="mt-4 px-4 pb-32">
          {tabIndex === 0 && <DiscographyTab albums={artist.albums} />}
          {tabIndex === 1 && <PopularTab topTracks={artist.topTracks} />}
          {tabIndex === 2 && <RadioTab radioQuery={radioQuery} />}
          {tabIndex === 3 && <SimilarTab similarQuery={similarQuery} />}
          {tabIndex === 4 && <PlaylistsTab playlistsQuery={playlistsQuery} />}
          {tabIndex === 5 && (
            <MentionsTab bio={artist.bio} fansCount={artist.fansCount} />
          )}
        </View>
      </Animated.ScrollView>

      <CardBottomSheet
        item={artist.artist}
        actions={ARTIST_ACTIONS}
        index={sheetIndex}
        onIndexChange={setSheetIndex}
      />
    </View>
  );
}

interface DiscographyTabProps {
  albums: Album[];
}

function DiscographyTab({ albums }: DiscographyTabProps) {
  if (!albums.length) {
    return (
      <View className="w-full">
        <Text className="text-text text-[21px] font-spotify-bold">
          Discografía
        </Text>
        <Text className="text-center text-text-muted py-8">
          No encontramos discografía de este artista.
        </Text>
      </View>
    );
  }

  return (
    <RowContainer title="Discografía">
      {albums.map((album) => (
        <AlbumCard key={album.id} album={album} />
      ))}
    </RowContainer>
  );
}

interface PopularTabProps {
  topTracks: Track[];
}

function PopularTab({ topTracks }: PopularTabProps) {
  if (!topTracks.length) {
    return (
      <Text className="text-center text-text-muted py-8">
        No encontramos canciones populares de este artista.
      </Text>
    );
  }

  return (
    <View className="gap-1">
      {topTracks.map((track) => (
        <TrackCard key={track.id} track={track} />
      ))}
    </View>
  );
}

interface RadioTabProps {
  radioQuery: UseQueryResult<Track[], Error>;
}

function RadioTab({ radioQuery }: RadioTabProps) {
  if (radioQuery.isLoading) {
    return (
      <View className="h-20 items-center justify-center">
        <Loader />
      </View>
    );
  }

  if (radioQuery.isError) {
    return (
      <DataLoadError
        title="No pudimos cargar la radio"
        error={radioQuery.error}
        onRetry={radioQuery.refetch}
      />
    );
  }

  if (!radioQuery.data?.length) {
    return (
      <Text className="text-center text-text-muted py-8">
        No hay radio disponible para este artista.
      </Text>
    );
  }

  return <TracksSection title="Radio del artista" tracks={radioQuery.data} />;
}

interface SimilarTabProps {
  similarQuery: UseQueryResult<Artist[], Error>;
}

function SimilarTab({ similarQuery }: SimilarTabProps) {
  if (similarQuery.isLoading) {
    return (
      <View className="h-20 items-center justify-center">
        <Loader />
      </View>
    );
  }

  if (similarQuery.isError) {
    return (
      <DataLoadError
        title="No pudimos cargar los artistas similares"
        error={similarQuery.error}
        onRetry={similarQuery.refetch}
      />
    );
  }

  if (!similarQuery.data?.length) {
    return (
      <Text className="text-center text-text-muted py-8">
        No encontramos artistas similares.
      </Text>
    );
  }

  return (
    <RowContainer title="Artistas similares">
      {similarQuery.data.map((similar) => (
        <ArtistCard key={similar.id} artist={similar} />
      ))}
    </RowContainer>
  );
}

interface PlaylistsTabProps {
  playlistsQuery: UseQueryResult<Playlist[], Error>;
}

function PlaylistsTab({ playlistsQuery }: PlaylistsTabProps) {
  if (playlistsQuery.isLoading) {
    return (
      <View className="h-20 items-center justify-center">
        <Loader />
      </View>
    );
  }

  if (playlistsQuery.isError) {
    return (
      <DataLoadError
        title="No pudimos cargar las playlists"
        error={playlistsQuery.error}
        onRetry={playlistsQuery.refetch}
      />
    );
  }

  if (!playlistsQuery.data?.length) {
    return (
      <Text className="text-center text-text-muted py-8">
        No encontramos playlists de este artista.
      </Text>
    );
  }

  return (
    <RowContainer title="Playlists">
      {playlistsQuery.data.map((playlist) => (
        <PlaylistCard key={playlist.id} playlist={playlist} />
      ))}
    </RowContainer>
  );
}

interface MentionsTabProps {
  bio: string | null;
  fansCount: number;
}

function MentionsTab({ bio, fansCount }: MentionsTabProps) {
  return (
    <View className="gap-3">
      <Text className="text-text text-[21px] font-spotify-bold">Menciones</Text>
      <Text className="text-text-muted text-[14px] font-spotify-regular">
        {fansCount.toLocaleString("es-ES")} seguidores en Deezer.
      </Text>
      {bio && (
        <Text className="text-text-muted text-[14px] font-spotify-regular">
          {bio}
        </Text>
      )}
    </View>
  );
}
