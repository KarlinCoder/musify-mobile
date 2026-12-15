import AlbumCard from "@/components/AlbumCard";
import RowContainer from "@/components/RowContainer";
import { View } from "react-native";

interface RelatedAlbumsProps {
  artistName: string;
  albums: Album[];
}

export default function RelatedAlbums({
  artistName,
  albums,
}: RelatedAlbumsProps) {
  return (
    <View className="w-full px-4 mt-8">
      <RowContainer title={`Más de ${artistName}`}>
        {albums.map((related) => (
          <AlbumCard key={related.id} album={related} />
        ))}
      </RowContainer>
    </View>
  );
}