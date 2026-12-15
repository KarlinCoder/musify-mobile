import { Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import AppTopBar from "@/components/AppTopBar";

export default function MusifyAIScreen() {
  return (
    <View className="flex-1 gap-1">
      <AppTopBar>
        <View className="flex-row justify-between items-center w-full grow shrink">
          <Text className="text-text text-[21px] font-spotify-bold">
            Musify AI
          </Text>
        </View>
      </AppTopBar>

      <View className="flex-1 items-center justify-center gap-3 px-8">
        <Ionicons name="hardware-chip-outline" size={56} color="#f4f4f455" />
        <Text className="text-text/60 font-spotify-regular">Próximamente</Text>
      </View>
    </View>
  );
}
