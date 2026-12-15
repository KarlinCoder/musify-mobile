import * as SecureStore from "expo-secure-store";
import * as Haptics from "expo-haptics";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

const TIP_HIDDEN_KEY = "artists100-tip-hidden";

/**
 * Recuadro al final de la lista de Artistas 100%:
 * avisa de que los resultados no son fijos y puede ocultarse
 * de forma permanente con "No volver a mostrar".
 */
export default function Artist100Tip() {
  // `undefined` = cargando el flag; `true` = visible; `false` = oculto.
  const [visible, setVisible] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    SecureStore.getItemAsync(TIP_HIDDEN_KEY)
      .then((value) => setVisible(value !== "true"))
      .catch(() => setVisible(true));
  }, []);

  if (visible !== true) return null;

  const hide = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setVisible(false);
    try {
      await SecureStore.setItemAsync(TIP_HIDDEN_KEY, "true");
    } catch {
      // Sin persistencia: al menos se oculta en esta sesión.
    }
  };

  return (
    <View className="mt-3.5 rounded-lg bg-background-dark p-4 gap-2">
      <Text className="text-text text-[15px] font-spotify-medium">
        Resultados dinámicos
      </Text>
      <Text className="text-text-muted text-[13px] font-spotify-regular">
        Estos resultados no son fijos y se van actualizando en dependencia a
        tus gustos.
      </Text>

      <Pressable
        onPress={hide}
        accessibilityRole="button"
        className="mt-2 items-center rounded-full bg-primary py-2.5 active:opacity-90"
      >
        <Text className="text-white text-[14px] font-spotify-medium">
          No volver a mostrar
        </Text>
      </Pressable>
    </View>
  );
}
