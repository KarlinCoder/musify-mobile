import { Pressable, Text, View } from "react-native";

interface DataLoadErrorProps {
  title?: string;
  description?: string;
  error?: Error;
  onRetry?: () => void;
  retryLabel?: string;
}

export default function DataLoadError({
  title = "Algo salió mal",
  description,
  error,
  onRetry,
  retryLabel = "Reintentar",
}: DataLoadErrorProps) {
  const resolvedDescription =
    description ?? error?.message ?? "No pudimos cargar los datos. Inténtalo de nuevo.";

  return (
    <View className="flex-1 items-center justify-center gap-2 px-6">
      <Text className="font-spotify-bold text-lg text-text">
        {title}
      </Text>
      <Text className="text-center text-text-muted">
        {resolvedDescription}
      </Text>
      {onRetry && (
        <Pressable
          android_ripple={{ color: "rgba(0,0,0,0.15)" }}
          accessibilityRole="button"
          onPress={onRetry}
          className="mt-2 flex-row items-center justify-center rounded-full bg-primary px-6 py-3"
          style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
        >
          <Text className="font-spotify-medium text-base text-black">
            {retryLabel}
          </Text>
        </Pressable>
      )}
    </View>
  );
}