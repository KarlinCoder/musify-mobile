import DiaryPostScreen from "@/screens/diary/[id]";
import { useLocalSearchParams } from "expo-router";

export default function DiaryPostRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <DiaryPostScreen postId={id} />;
}
