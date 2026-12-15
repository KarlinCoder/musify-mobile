import { Pressable, Text } from "react-native";

interface Props {
  label: string;
  selected?: boolean;
  onPress?: () => void;
}

export default function Chip({ label, selected = false, onPress }: Props) {
  const backgroundClass = selected ? "bg-primary" : "bg-[#333333]";
  const textClass = selected ? "text-black" : "text-white";

  return (
    <Pressable
      onPress={onPress}
      className={`rounded-full px-4 py-2 ${backgroundClass}`}
    >
      <Text className={`text-[13px] ${textClass} font-spotify-medium`}>
        {label}
      </Text>
    </Pressable>
  );
}
