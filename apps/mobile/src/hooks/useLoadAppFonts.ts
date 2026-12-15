import { useFonts } from "expo-font";
import { Ionicons } from "@expo/vector-icons";

export function useLoadAppFonts() {
  const [loaded, error] = useFonts({
    ...Ionicons.font,
    "Spotify-Bold": require("../assets/fonts/SpotifyMix-Bold.ttf"),
    "Spotify-Medium": require("../assets/fonts/SpotifyMix-Medium.ttf"),
    "Spotify-Regular": require("../assets/fonts/SpotifyMix-Regular.ttf"),
    "Spotify-Mono": require("../assets/fonts/SpotifyMix-Mono.ttf"),
  });

  return { loaded, error };
}
