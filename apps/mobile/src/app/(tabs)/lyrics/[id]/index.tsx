import LyricsScreen from "@/screens/lyrics/[trackId]";
import { useLocalSearchParams } from "expo-router";

export default function LyricsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <LyricsScreen trackId={id} />;
}
