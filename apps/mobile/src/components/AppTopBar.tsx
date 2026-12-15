import { Avatar } from "@kolking/react-native-avatar";
import React from "react";
import { View, ScrollView, Pressable } from "react-native";
import { useNavigation } from "expo-router";
import { DrawerActions } from "expo-router/react-navigation";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useProfileStore } from "@/stores/useProfileStore";

interface Props {
  scroll?: boolean;
  children: React.ReactNode;
}

export default function AppTopBar({ scroll = false, children }: Props) {
  const navigation = useNavigation();
  const safeAreaInsets = useSafeAreaInsets();
  const { profile } = useProfileStore();

  const handleOpenDrawer = () => {
    try {
      navigation.dispatch(DrawerActions.openDrawer());
    } catch (e) {
      console.log("Drawer not available", e);
    }
  };

  return (
    <View
      className="flex-row items-center gap-2 relative p-4 pb-2"
      style={{
        paddingTop: safeAreaInsets.top + 3,
        marginRight: scroll ? -41 : 0,
      }}
    >
      <Pressable onPress={handleOpenDrawer} className="active:opacity-80">
        <Avatar
          name={
            profile ? `${profile.firstName} ${profile.lastName}` : "Usuario"
          }
          size={38}
          source={
            profile?.profilePictureUri
              ? { uri: profile.profilePictureUri }
              : undefined
          }
        />
      </Pressable>

      {!scroll && <View className="shrink grow h-10">{children}</View>}

      {scroll && (
        <View className="relative pr-5 flex-1 flex-row">
          <View
            pointerEvents="none"
            className="absolute w-2 h-full z-1 top-0 left-0 bg-linear-90 from-background-dark to-transparent"
          ></View>

          <ScrollView
            horizontal
            overScrollMode="never"
            showsHorizontalScrollIndicator={false}
            className="flex-1"
            contentContainerClassName="pl-1.5 pr-5 relative gap-2 min-w-full items-center"
          >
            {children}
          </ScrollView>
        </View>
      )}
    </View>
  );
}
