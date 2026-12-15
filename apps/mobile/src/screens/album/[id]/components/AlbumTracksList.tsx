import TrackCard from "@/components/TrackCard";
import { formatDurationLabel } from "@/utils/format-duration-label";
import { Text, View } from "react-native";

interface AlbumTracksListProps {
  album: AlbumFull;
}

export default function AlbumTracksList({ album }: AlbumTracksListProps) {
  return (
    <View className="w-full">
      <View className="px-2">
        {album.tracks.map((track) => (
          <TrackCard key={track.id} track={track} hideCover />
        ))}
      </View>

      <Text className="px-4 pt-3 text-start self-start text-white text-[17px] font-spotify-regular">
        {`${album.nb_tracks} ${album.nb_tracks === 1 ? "canción" : "canciones"} · ${formatDurationLabel(album.duration)}`}
      </Text>
    </View>
  );
}