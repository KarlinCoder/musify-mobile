import { createDeezerPublicClient } from "deezer-public-sdk";
import { LyricsResult, MusicxmatchClient, parseIsrc } from "musify-musicxmatch";
import { useState } from "react";
import {
  View,
  Text,
  ActivityIndicator,
  ScrollView,
  Pressable,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const deezer = createDeezerPublicClient({ proxy: { wrapRequests: true } });

type DeezerTrack = Awaited<ReturnType<typeof deezer.getTrack>>;

export default function LyricsScreen({ trackId }: { trackId: string }) {
  const insets = useSafeAreaInsets();

  const [deezerTrack, setDeezerTrack] = useState<DeezerTrack | null>(null);
  const [lyrics, setLyrics] = useState<string | null>(null);

  const [loadingTrack, setLoadingTrack] = useState(false);
  const [loadingLyrics, setLoadingLyrics] = useState(false);

  const [error, setError] = useState<string | null>(null);

  async function loadTrackLyrics() {
    setLyrics(null);
    setError(null);

    try {
      setLoadingTrack(true);
      const track = await deezer.getTrack(trackId);
      setLoadingTrack(false);
      setDeezerTrack(track);

      if (!track?.isrc)
        throw new Error("No se obtuvo la cancion o no tiene codigo ISRC");

      let useProxy = true;
      setLoadingLyrics(true);
      const musicxmatch = new MusicxmatchClient({ proxy: useProxy });

      const parsedIsrc = parseIsrc(track.isrc) ?? track.isrc;

      alert(track.isrc + " " + parseIsrc);
      const foundLyrics = await musicxmatch.findByIsrc(parsedIsrc);
      setLyrics(JSON.stringify(foundLyrics, null, 3));
      setLoadingLyrics(false);
    } catch (error) {
      console.error(`Error cargando datos: ${JSON.stringify(error, null, 3)}`);
      setLoadingTrack(false);
      setLoadingLyrics(false);
      setError(JSON.stringify(error, null, 3));
    }
  }

  return (
    <View
      style={{
        paddingTop: insets.top,
      }}
      className="flex-1 p-5"
    >
      <Text className="text-white text-4xl">{trackId}</Text>

      <Pressable
        onPress={() => loadTrackLyrics()}
        className="bg-primary rounded-full px-4 py-2 active:opacity-70"
      >
        <Text className="text-white text-xl">Cargar</Text>
      </Pressable>

      {error ? (
        <Text className="text-red-400 text-lg" style={{ marginTop: 20 }}>
          {error}
        </Text>
      ) : (
        <>
          {/* Sección: Track */}
          {loadingTrack ? (
            <ActivityIndicator size="large" />
          ) : (
            <Text className="text-white text-4xl">
              {deezerTrack?.title ?? `Track ID: ${trackId}`}
            </Text>
          )}

          {/* Sección: Lyrics */}
          <ScrollView style={{ marginTop: 30 }}>
            {loadingLyrics ? (
              <ActivityIndicator size="small" />
            ) : lyrics ? (
              <Text className="text-white text-base">
                {JSON.stringify(lyrics)}
              </Text>
            ) : (
              <Text className="text-gray-400 text-base">
                Sin lyrics disponibles
              </Text>
            )}
          </ScrollView>
        </>
      )}
    </View>
  );
}
