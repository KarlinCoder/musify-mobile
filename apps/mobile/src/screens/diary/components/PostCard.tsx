import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Link } from "expo-router";
import { Pressable, Text, View } from "react-native";
import type { DiaryPost } from "../mock-data";
import { formatDiaryDate, getReadingLabel } from "../utils";

const FALLBACK_IMAGE = require("../../../assets/images/fallback/playlist.png");

interface Props {
  post: DiaryPost;
}

export default function PostCard({ post }: Props) {
  return (
    <Link href={`/diary/${post.id}` as any} asChild>
      <Pressable className="bg-white/5 rounded-2xl overflow-hidden active:opacity-80">
        <Image
          source={post.image}
          placeholder={FALLBACK_IMAGE}
          placeholderContentFit="cover"
          contentFit="cover"
          transition={250}
          style={{ width: "100%", aspectRatio: 16 / 9 }}
        />

        <View className="p-4 gap-1.5">
          <View className="flex-row items-center gap-2">
            <Text className="text-primary font-spotify-bold text-[11px] uppercase">
              {post.category}
            </Text>
            <Text className="text-white/30 text-[11px]">•</Text>
            <Text className="text-white/40 font-spotify-regular text-[11px]">
              {formatDiaryDate(post.publishedAt)}
            </Text>
          </View>

          <Text className="text-white font-spotify-bold text-lg leading-6">
            {post.title}
          </Text>

          <Text
            className="text-white/60 font-spotify-regular text-sm leading-5"
            numberOfLines={2}
          >
            {post.subtitle}
          </Text>

          <View className="flex-row items-center gap-1.5 mt-1">
            <Ionicons name="time-outline" size={13} color="#ffffff66" />
            <Text className="text-white/40 font-spotify-regular text-[11px]">
              {getReadingLabel(post.readMinutes)}
            </Text>
          </View>
        </View>
      </Pressable>
    </Link>
  );
}
