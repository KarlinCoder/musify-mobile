import { useEffect, useState, type ComponentProps } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import {
  useDownloadStore,
  type DownloadQueueItem,
  type DownloadStatus,
} from "@/stores/useDownloadStore";
import { formatBytes, formatSpeed } from "../utils/formatters";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

/** Texto animado para la fase de descifrado. */
function useDecryptingText(): string {
  const [dots, setDots] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => {
      setDots((d) => (d + 1) % 4);
    }, 400);
    return () => clearInterval(interval);
  }, []);
  const suffixes = ["...", "..", ".", "..."];
  return `Desencriptando${suffixes[dots]}`;
}

interface Props {
  item: DownloadQueueItem;
  showArtist?: boolean;
}

function ActionButton({
  icon,
  color,
  label,
  onPress,
}: {
  icon: IoniconName;
  color: string;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      className="h-8 w-8 items-center justify-center rounded-full bg-white/5 active:bg-white/10"
    >
      <Ionicons name={icon} size={16} color={color} />
    </Pressable>
  );
}

export default function DownloadCardBase({ item, showArtist = true }: Props) {
  const {
    cancelDownload,
    pauseDownload,
    resumeDownload,
    retryDownload,
    removeFromQueue,
  } = useDownloadStore();

  /** Los items mock no viven en el store, así que se pausan en estado local. */
  const isQueued = useDownloadStore((state) =>
    state.queue.some((queued) => queued.id === item.id),
  );
  const [mockStatus, setMockStatus] = useState<DownloadStatus | null>(null);
  const status = isQueued ? item.status : (mockStatus ?? item.status);

  const isDownloading = status === "downloading";
  const isPaused = status === "paused";
  const canTogglePause = isDownloading || isPaused;

  // Barra única: la fase de descarga muestra el % de descarga (0-100, escala propia)
  const isDownloadingPhase = isDownloading && item.phase === "downloading";
  // La fase de descifrado reutiliza la misma barra con su % propio (0-100, escala independiente)
  const isDecryptingPhase = isDownloading && item.phase === "decrypting";
  // Fase completada
  const isCompletedPhase = status === "completed" || item.phase === "completed";

  const canCancel = status !== "completed" && status !== "cancelled";

  /** Tocar la tarjeta pausa la descarga; si ya está pausada, la reanuda. */
  const handleCardPress = () => {
    if (isDownloading) {
      if (isQueued) {
        pauseDownload(item.id);
      } else {
        setMockStatus("paused");
      }
    } else if (isPaused) {
      if (isQueued) {
        resumeDownload(item.id);
      } else {
        setMockStatus("downloading");
      }
    }
  };

  const decryptingText = useDecryptingText();

  const typeLabel =
    item.type === "album"
      ? "Álbum -"
      : item.type === "playlist"
        ? "Playlist -"
        : "Canción -";

  const subtitle = [typeLabel, showArtist ? item.artist : null]
    .filter(Boolean)
    .join(" ");

  const isAlbumOrPlaylist = item.type === "album" || item.type === "playlist";

  // Barra única con escala 0-100% por fase: en descarga muestra el % de
  // descarga; en descifrado muestra el % propio de la pista, o el % general
  // del álbum cuando es álbum/playlist.
  const barValue = isDecryptingPhase
    ? isAlbumOrPlaylist
      ? item.progress
      : item.decryptProgress ?? 0
    : item.progress;
  const barClassName = isDecryptingPhase ? "bg-[#1d9bf0]" : "bg-white/25";

  const info =
    isDecryptingPhase
      ? decryptingText
      : status === "downloading"
        ? isAlbumOrPlaylist
          ? `${formatSpeed(item.speed)}    Pista ${(item.currentTrackIndex ?? 0) + 1} de ${item.totalTracks ?? "?"}`
          : `${formatSpeed(item.speed)}    ${formatBytes(item.downloaded)} / ${formatBytes(item.total)}`
        : status === "paused"
          ? "En pausa"
          : isCompletedPhase
            ? "Guardado en Music/musify"
            : status === "error"
              ? (item.error ?? "Error")
              : status === "cancelled"
                ? "Cancelado"
                : "En espera";

  return (
    <Pressable
      onPress={handleCardPress}
      disabled={!canTogglePause}
      accessibilityRole="button"
      accessibilityState={{ disabled: !canTogglePause }}
      accessibilityLabel={
        isPaused
          ? "Reanudar descarga"
          : isDownloading
            ? "Pausar descarga"
            : undefined
      }
      className={`w-full rounded-xl ${isPaused ? "opacity-55" : ""}`}
    >
      {/* Header */}
      <View className="flex-row items-center gap-3">
        <Image
          source={item.cover}
          style={{ width: 68, height: 68, borderRadius: 4 }}
          contentFit="cover"
          placeholder={require("@/assets/images/fallback/album.png")}
        />

        {/* Todo el contenido a la derecha de la imagen */}
        <View className="min-w-0 flex-1 gap-2">
          {/* Título, subtítulo y acciones */}
          <View className="flex-row items-start gap-2">
            <View className="min-w-0 flex-1">
              <Text
                numberOfLines={1}
                className="font-spotify-regular text-[16px] text-white"
              >
                {item.title}
              </Text>
              {subtitle.length > 0 && (
                <Text
                  numberOfLines={1}
                  className="font-spotify-regular text-[13px] text-text-muted"
                >
                  {subtitle}
                </Text>
              )}
            </View>

            <View className="flex-row items-center gap-1.5">
              {canCancel && (
                <ActionButton
                  icon="close"
                  color="#ef4444"
                  label="Cancelar descarga"
                  onPress={() => cancelDownload(item.id)}
                />
              )}
              {status === "error" && (
                <ActionButton
                  icon="refresh"
                  color="#1d9bf0"
                  label="Reintentar descarga"
                  onPress={() => retryDownload(item.id)}
                />
              )}
              {status === "completed" && (
                <ActionButton
                  icon="trash"
                  color="#6b7280"
                  label="Eliminar de la lista"
                  onPress={() => removeFromQueue(item.id)}
                />
              )}
            </View>
          </View>

          {/* Barra de progreso única (escala 0-100% por fase) */}
          <View className="gap-1">
            {(isDownloadingPhase || isDecryptingPhase || isPaused || isCompletedPhase) && (
              <View className="flex-row items-center gap-2">
                <View className="h-1 flex-1 overflow-hidden rounded-full bg-white/3">
                  <View
                    className={`h-full rounded-full ${barClassName}`}
                    style={{ width: `${barValue}%` }}
                  />
                </View>
                <Text className="w-9 text-right font-spotify-medium text-[10px] text-text-muted">
                  {barValue.toFixed(0)}%
                </Text>
              </View>
            )}

            <View className="flex-row items-center gap-3">
              {isDecryptingPhase && (
                <ActivityIndicator
                  size="small"
                  color="#1d9bf0"
                  style={{ marginRight: 4 }}
                />
              )}
              <Text
                numberOfLines={1}
                className="flex-1 font-spotify-regular text-[11px] text-text-muted"
              >
                {info}
              </Text>
            </View>
          </View>
        </View>
      </View>
    </Pressable>
  );
}
