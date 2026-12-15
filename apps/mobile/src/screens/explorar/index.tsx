import AppTopBar from "@/components/AppTopBar";
import { Pressable, ScrollView, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import SearchButton from "./components/SearchButton";
import ExploreCard from "./components/ExploreCard";
import { EXPLORE_OPTIONS } from "./explore-options";
import { splitArray } from "../home/utils/split-array";

export default function ExplorarScreen() {
  const groupedOptions = splitArray(
    EXPLORE_OPTIONS,
    Math.ceil(EXPLORE_OPTIONS.length / 2),
  );

  return (
    <View className="flex-1 gap-1">
      <AppTopBar>
        <View className="flex-row justify-between items-center w-full grow shrink">
          <Text className="text-text text-[21px] font-spotify-bold">
            Explorar
          </Text>

          <Pressable hitSlop={8} onPress={() => alert("Click")}>
            <Ionicons name="camera-outline" size={30} color="#fff" />
          </Pressable>
        </View>
      </AppTopBar>

      <View className="px-4 pb-3">
        <SearchButton />
      </View>

      <ScrollView
        className="flex-1 px-4"
        contentContainerClassName="pb-20"
        overScrollMode="never"
      >
        <View className="flex-row flex-wrap gap-3.5">
          {groupedOptions.map((group, index) => (
            <View key={index} className="flex-1 gap-3.5">
              {group.map((option) => (
                <ExploreCard key={option.id} option={option} />
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
