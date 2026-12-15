import { View, Text, Pressable, ScrollView } from "react-native";
import { DrawerContentComponentProps } from "@react-navigation/drawer";
import { Link, useRouter } from "expo-router";
import { Avatar } from "@kolking/react-native-avatar";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useProfileStore } from "@/stores/useProfileStore";

const STATS = [
  { label: "Descargas totales", value: 128 },
  { label: "Canciones", value: 96 },
  { label: "Álbumes", value: 24 },
  { label: "Playlists", value: 8 },
];

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <View className="flex-1 bg-[#2a2a2a] rounded-xl p-3">
      <Text className="font-spotify-bold text-white text-[22px]">{value}</Text>
      <Text className="font-spotify-regular text-[#919191] text-[12px] mt-0.5">
        {label}
      </Text>
    </View>
  );
}

export default function CustomDrawerContent(
  props: DrawerContentComponentProps,
) {
  const router = useRouter();
  const { profile } = useProfileStore();
  const insets = useSafeAreaInsets();

  const menuItems = [
    { title: "Herramientas", icon: "key-outline", route: "/arl-manager" },
    {
      title: "Configuración",
      icon: "settings-outline",
      route: "/settings",
    },
    {
      title: "Diario de Musify",
      icon: "newspaper-outline",
      route: "/diary",
    },
    {
      title: "Soporte",
      icon: "chatbubble-ellipses-outline",
      route: "/support",
    },
    { title: "Ayuda y Legal", icon: "help-circle-outline", route: "/help" },
    {
      title: "Sobre Musify",
      icon: "information-circle-outline",
      route: "/about",
    },
  ];

  return (
    <View
      style={[
        {
          paddingTop: insets.top,
        },
      ]}
      className="flex-1 bg-[#1f1f1f] px-2"
    >
      {/* Drawer Header */}
      <View className="bg-[#2a2a2a] rounded-lg overflow-hidden">
        <View className="flex-row items-start justify-center gap-2 p-3 border-b border-[#464646]">
          <Avatar 
            name={profile ? `${profile.firstName} ${profile.lastName}` : "Usuario"} 
            size={50} 
            source={profile?.profilePictureUri ? { uri: profile.profilePictureUri } : undefined}
          />
          <View className="flex-1 gap-0.5">
            <Text className="font-spotify-bold text-white text-[20px]">
              {profile ? `${profile.firstName} ${profile.lastName}` : "Usuario"}
            </Text>
            <Text className="font-spotify-regular text-[#919191] text-[12px]">
              Premium
            </Text>
          </View>
        </View>

        <Link href="/profile" className="w-full" asChild>
          <Pressable className="flex-row items-center gap-3 p-3 active:opacity-80 transition-all duration-200">
            <View className="bg-[#404040] rounded-full p-1">
              <MaterialIcons name="brush" size={20} color="#acacac" />
            </View>

            <View className="flex-1 justify-center">
              <Text className="text-[15px] text-[#fdfdfd] font-spotify-regular">
                Editar perfil
              </Text>
              <Text className="text-[#919191] font-spotify-regular text-[12px]">
                Personaliza por completo tu Musify
              </Text>
            </View>
          </Pressable>
        </Link>
      </View>

      <View className="mt-4 gap-2">
        <View className="flex-row gap-2">
          <StatCard label={STATS[0].label} value={STATS[0].value} />
          <StatCard label={STATS[1].label} value={STATS[1].value} />
        </View>
        <View className="flex-row gap-2">
          <StatCard label={STATS[2].label} value={STATS[2].value} />
          <StatCard label={STATS[3].label} value={STATS[3].value} />
        </View>
      </View>

      {/* Drawer Menu */}
      <View className="mt-3">
        {menuItems.map((item, index) => (
          <Pressable
            key={index}
            onPress={() => {
              props.navigation.closeDrawer();
              router.push(item.route as any);
            }}
            className="flex-row items-center gap-4 py-3.5 px-3 rounded-xl"
          >
            <Ionicons name={item.icon as any} size={26} color="#fefefe" />
            <Text className="text-[#fefefe] font-spotify-regular text-base">
              {item.title}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Resumen de descargas */}

      {/* Drawer Footer */}
      <View className="mt-auto py-2 px-4">
        <Text className="text-white/40 text-xs font-spotify-regular">
          Musify v0.1.0
        </Text>
        <Text className="text-white/40 text-xs font-spotify-regular mt-0.5">
          Made with <Text className="text-[#ff4d4d]">❤️</Text> by{" "}
          <Text className="text-white/70 font-spotify-medium">KarlinCoder</Text>
        </Text>
      </View>
    </View>
  );
}
