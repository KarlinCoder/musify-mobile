import { generateColorRGB } from "@marko19907/string-to-color";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Link } from "expo-router";
import { Pressable, Text } from "react-native";
import type { ExploreOption } from "../explore-options";

interface Props {
  option: ExploreOption;
}

export default function ExploreCard({ option }: Props) {
  const backgroundColor = generateColorRGB(option.label, {
    lightness: 40,
    saturation: 30,
  });

  return (
    <Link href={option.url} asChild>
      <Pressable
        style={{ backgroundColor }}
        className="relative h-24 rounded-md p-3 overflow-hidden active:opacity-90"
      >
        <Text
          className="text-white font-spotify-bold text-[17px] self-start z-1"
          numberOfLines={2}
        >
          {option.label}
        </Text>

        <Ionicons
          name={option.icon}
          size={80}
          color="#fff"
          style={{
            position: "absolute",
            bottom: -10,
            right: -10,
            transform: "rotate(25deg)",
            opacity: 0.3,
          }}
        />
      </Pressable>
    </Link>
  );
}
