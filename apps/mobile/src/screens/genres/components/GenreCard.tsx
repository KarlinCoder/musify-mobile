import { GwGenreRow } from "@/services/deezer.service";
import { generateColorRGB } from "@marko19907/string-to-color";
import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";

interface Props {
  genre: GwGenreRow;
}

export default function GenreCard({ genre }: Props) {
  const backgroundColor = generateColorRGB(genre.name, {
    lightness: 40,
    saturation: 30,
  });

  return (
    <View
      className="h-20 rounded-md flex-row items-start p-2 overflow-hidden"
      style={{ backgroundColor }}
    >
      <Text
        className="text-white font-spotify-bold text-[16px] flex-1 mr-16 z-1"
        numberOfLines={3}
      >
        {genre.name}
      </Text>

      {genre.image ? (
        <View
          style={[StyleSheet.absoluteFill]}
          className="absolute flex-row items-center justify-end p-2"
        >
          <Image
            source={{ uri: genre.image }}
            contentFit="cover"
            placeholderContentFit="cover"
            placeholder={require("../../../assets/images/fallback/playlist.png")}
            style={{
              width: 60,
              height: 60,
              borderRadius: 5,
              backgroundColor: "red",
            }}
          />
        </View>
      ) : null}
    </View>
  );
}
