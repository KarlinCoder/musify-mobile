import FloatingHeader from "@/components/FloatingHeader";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Share, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";
import PostCard from "../components/PostCard";
import { DIARY_POSTS } from "../mock-data";
import { formatDiaryDate, getReadingLabel } from "../utils";

const FALLBACK_IMAGE = require("../../../assets/images/fallback/playlist.png");

interface ScreenProps {
  postId: string;
}

export default function DiaryPostScreen({ postId }: ScreenProps) {
  const scrollY = useSharedValue(0);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  const post = DIARY_POSTS.find((item) => item.id === postId);
  const relatedPosts = DIARY_POSTS.filter(
    (item) => item.id !== postId,
  ).slice(0, 2);

  if (!post) {
    return (
      <View className="flex-1 bg-background-dark">
        <FloatingHeader title="Diario de Musify" scrollY={scrollY} />
        <View className="flex-1 items-center justify-center px-8 gap-2">
          <Ionicons
            name="document-text-outline"
            size={40}
            color="#ffffff55"
          />
          <Text className="text-white font-spotify-bold text-lg text-center">
            Publicación no encontrada
          </Text>
          <Text className="text-white/60 font-spotify-regular text-sm text-center">
            Puede que esta entrada haya sido movida o eliminada del diario.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-background-dark">
      <FloatingHeader
        title={post.title}
        scrollY={scrollY}
        onShare={() => {
          Share.share({ message: `${post.title} — Diario de Musify` });
        }}
      />

      <Animated.ScrollView
        className="flex-1"
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}
      >
        <View className="h-80 bg-black overflow-hidden">
          <Image
            source={post.image}
            placeholder={FALLBACK_IMAGE}
            placeholderContentFit="cover"
            contentFit="cover"
            transition={250}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={["transparent", "#121212"]}
            locations={[0.45, 1]}
            style={StyleSheet.absoluteFill}
          />
        </View>

        <View className="px-4 -mt-14 gap-2">
          <View className="flex-row items-center gap-2">
            <Text className="bg-primary/20 text-primary font-spotify-bold text-[11px] uppercase px-2.5 py-1 rounded-full overflow-hidden">
              {post.category}
            </Text>
            <Text className="text-white/50 font-spotify-regular text-xs">
              {formatDiaryDate(post.publishedAt)}
            </Text>
          </View>

          <Text className="text-white font-spotify-bold text-3xl leading-9">
            {post.title}
          </Text>

          <Text className="text-white/70 font-spotify-regular text-base leading-6">
            {post.subtitle}
          </Text>

          <View className="flex-row items-center gap-2 mt-2 pb-4 border-b border-white/10">
            <View className="bg-white/10 rounded-full p-1.5">
              <Ionicons name="person-outline" size={14} color="#ffffffaa" />
            </View>
            <Text className="text-white/70 font-spotify-medium text-xs">
              {post.author}
            </Text>
            <Text className="text-white/30 text-xs">•</Text>
            <Text className="text-white/40 font-spotify-regular text-xs">
              {getReadingLabel(post.readMinutes)}
            </Text>
          </View>

          <View className="gap-4 mt-3">
            {post.body.map((paragraph, index) => (
              <Text
                key={index}
                className="text-white/80 font-spotify-regular text-[15px] leading-7"
              >
                {paragraph}
              </Text>
            ))}
          </View>

          {relatedPosts.length > 0 && (
            <View className="mt-8 gap-3">
              <Text className="text-white font-spotify-bold text-lg">
                Sigue leyendo
              </Text>
              {relatedPosts.map((related) => (
                <PostCard key={related.id} post={related} />
              ))}
            </View>
          )}
        </View>
      </Animated.ScrollView>
    </View>
  );
}
