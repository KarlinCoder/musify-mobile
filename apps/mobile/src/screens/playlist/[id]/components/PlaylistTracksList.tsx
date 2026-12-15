import Loader from "@/components/Loader";
import TrackCard from "@/components/TrackCard";
import { formatDurationLabel } from "@/utils/format-duration-label";
import { Text, View } from "react-native";

interface PlaylistTracksListProps {
  playlist: PlaylistFull;
  tracks: Track[];
  isFetchingNextPage: boolean;
}

export default function PlaylistTracksList({
  playlist,
  tracks,
  isFetchingNextPage,
}: PlaylistTracksListProps) {
  return (
    <View className="w-full">
      <View className="px-2">
        {tracks.map((track) => (
          <TrackCard key={track.id} track={track} />
        ))}
      </View>

      {isFetchingNextPage && (
        <View className="py-4 items-center justify-center">
          <Loader />
        </View>
      )}

      <Text className="px-4 pt-3 text-start self-start text-white text-[17px] font-spotify-regular">
        {`${playlist.nb_tracks} ${
          playlist.nb_tracks === 1 ? "canción" : "canciones"
        }${
          playlist.duration > 0
            ? ` · ${formatDurationLabel(playlist.duration)}`
            : ""
        }`}
      </Text>
    </View>
  );
}