import React, { useState, useEffect } from "react";
import { View, Text, TextInput, Pressable, ActivityIndicator } from "react-native";
import { Avatar } from "@kolking/react-native-avatar";
import AppTopBar from "@/components/AppTopBar";
import { useProfileStore } from "@/stores/useProfileStore";

export default function ProfileScreen() {
  const { profile, isSaving, saveProfile } = useProfileStore();
  const [isEditing, setIsEditing] = useState(false);
  
  const [firstName, setFirstName] = useState(profile?.firstName ?? "");
  const [lastName, setLastName] = useState(profile?.lastName ?? "");
  const [age, setAge] = useState(profile?.age?.toString() ?? "");

  useEffect(() => {
    if (profile) {
      setFirstName(profile.firstName);
      setLastName(profile.lastName);
      setAge(profile.age?.toString() ?? "");
    }
  }, [profile]);

  const handleSave = async () => {
    const success = await saveProfile({
      firstName,
      lastName,
      age: age ? parseInt(age, 10) : null,
    });
    if (success) setIsEditing(false);
  };

  if (!profile) {
    return (
      <View className="flex-1 bg-background-dark items-center justify-center">
        <ActivityIndicator color="#1d9bf0" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-background-dark">
      <AppTopBar>
        <View className="justify-center h-full">
          <Text className="text-white font-bold text-xl">Mi Perfil</Text>
        </View>
      </AppTopBar>

      <View className="flex-1 p-6 gap-6">
        <View className="items-center gap-4">
          <Avatar 
            name={`${profile.firstName} ${profile.lastName}`} 
            size={90} 
            source={profile.profilePictureUri ? { uri: profile.profilePictureUri } : undefined}
          />
          {isEditing ? (
            <Text className="text-white/60 text-xs">La edición de foto estará disponible pronto</Text>
          ) : (
            <Text className="text-white font-bold text-2xl">{profile.firstName} {profile.lastName}</Text>
          )}
        </View>

        {isEditing ? (
          <View className="gap-4">
            <TextInput
              className="bg-white/10 text-white p-4 rounded-lg"
              placeholder="Nombre"
              placeholderTextColor="#919191"
              value={firstName}
              onChangeText={setFirstName}
            />
            <TextInput
              className="bg-white/10 text-white p-4 rounded-lg"
              placeholder="Apellidos"
              placeholderTextColor="#919191"
              value={lastName}
              onChangeText={setLastName}
            />
            <TextInput
              className="bg-white/10 text-white p-4 rounded-lg"
              placeholder="Edad"
              placeholderTextColor="#919191"
              keyboardType="numeric"
              value={age}
              onChangeText={setAge}
            />
            <View className="flex-row gap-2 mt-4">
              <Pressable 
                className="flex-1 bg-white/10 p-4 rounded-full items-center"
                onPress={() => setIsEditing(false)}
              >
                <Text className="text-white font-medium">Cancelar</Text>
              </Pressable>
              <Pressable 
                className="flex-1 bg-primary p-4 rounded-full items-center"
                onPress={handleSave}
              >
                {isSaving ? <ActivityIndicator color="white" /> : <Text className="text-white font-bold">Guardar</Text>}
              </Pressable>
            </View>
          </View>
        ) : (
          <View className="items-center gap-2">
            <Text className="text-white/60">{profile.contactEmail}</Text>
            {profile.age && <Text className="text-white/60">Edad: {profile.age} años</Text>}
            <View className="bg-white/10 px-4 py-2 rounded-full mt-2">
              <Text className="text-white font-medium">Plan Premium Activo</Text>
            </View>
            <Pressable 
              className="mt-6 bg-white/10 px-8 py-3 rounded-full"
              onPress={() => setIsEditing(true)}
            >
              <Text className="text-white font-medium">Editar perfil</Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}