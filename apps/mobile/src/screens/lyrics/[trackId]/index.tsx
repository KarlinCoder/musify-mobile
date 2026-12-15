import { createDeezerPublicClient } from "deezer-public-sdk";
import { LyricsResult, MusicxmatchClient } from "musify-musicxmatch";
import { useEffect, useState } from "react";
import { View, Text, ActivityIndicator, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const deezer = createDeezerPublicClient({ proxy: { wrapRequests: true } });

type DeezerTrack = Awaited<ReturnType<typeof deezer.getTrack>>;

export default function LyricsScreen({ trackId }: { trackId: string }) {
  const insets = useSafeAreaInsets();

  const [deezerTrack, setDeezerTrack] = useState<DeezerTrack | null>(null);
  const [lyrics, setLyrics] = useState<LyricsResult | null>(null);

  const [loadingTrack, setLoadingTrack] = useState(true);
  const [loadingLyrics, setLoadingLyrics] = useState(true);

  const [errorTrack, setErrorTrack] = useState<string | null>(null);
  const [errorLyrics, setErrorLyrics] = useState<string | null>(null);

  useEffect(() => {
    async function loadTrackLyrics() {
      try {
        setLoadingTrack(true);
        const track = await deezer.getTrack(trackId);
        setLoadingTrack(false);
        setDeezerTrack(track);
      } catch (error) {
        console.error(`Deezer track error: ${JSON.stringify(error, null, 3)}`);
        setErrorTrack(JSON.stringify(error, null, 3));
      }

      if (!deezerTrack || !deezerTrack.isrc) return;

      try {
        let useProxy = false;
        setLoadingLyrics(true);
        const musicxmatch = new MusicxmatchClient({ proxy: useProxy });
        const lyrics = await musicxmatch.findByIsrc(deezerTrack.isrc);
        setLyrics(lyrics);
        setLoadingLyrics(false);
      } catch (error) {
        console.error(`Lyrics error: ${JSON.stringify(error, null, 3)}`);
        setErrorLyrics(JSON.stringify(error, null, 3));
      }
    }

    loadTrackLyrics();
  }, [deezerTrack, trackId]);

  return (
    <View
      style={{
        paddingTop: insets.top,
      }}
      className="flex-1 p-5"
    >
      <Text className="text-white text-4xl">{trackId}</Text>

      {/* Sección: Track */}
      {loadingTrack ? (
        <ActivityIndicator size="large" />
      ) : errorTrack ? (
        <Text className="text-red-400 text-lg">{errorTrack}</Text>
      ) : (
        <Text className="text-white text-4xl">
          {deezerTrack?.title ?? `Track ID: ${trackId}`}
        </Text>
      )}

      {/* Sección: Lyrics */}
      <ScrollView style={{ marginTop: 30 }}>
        {loadingLyrics ? (
          <ActivityIndicator size="small" />
        ) : errorLyrics ? (
          <Text className="text-red-400 text-base">{errorLyrics}</Text>
        ) : lyrics ? (
          <Text className="text-white text-base">{JSON.stringify(lyrics)}</Text>
        ) : (
          <Text className="text-gray-400 text-base">
            Sin lyrics disponibles
          </Text>
        )}
      </ScrollView>
    </View>
  );
}
