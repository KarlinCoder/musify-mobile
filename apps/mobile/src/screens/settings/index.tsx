import { useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Ionicons } from "@expo/vector-icons";
import {
  Modal,
  Pressable,
  ScrollView,
  Switch,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import AppTopBar from "@/components/AppTopBar";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

const TRACK_OFF = "#3f3f46";

const ACCENTS = [
  { label: "Azul", color: "#1d9bf0" },
  { label: "Verde", color: "#1db954" },
  { label: "Rosa", color: "#ec4899" },
  { label: "Naranja", color: "#f97316" },
] as const;

const LANGUAGES = ["Español", "English", "Português", "Français"];
const AUDIO_QUALITIES = [
  "FLAC · Sin pérdida",
  "MP3 · 320 kbps",
  "MP3 · 128 kbps",
];
const CONCURRENT_DOWNLOADS = [
  "1 descarga",
  "2 descargas",
  "3 descargas",
  "4 descargas",
];
const FOLDER_STRUCTURES = [
  "Artista / Álbum",
  "Solo álbum",
  "Sin subcarpetas",
];
const STORAGE_LIMITS = ["5 GB", "10 GB", "20 GB", "Sin límite"];

interface Toggles {
  kidsMode: boolean;
  hidePodcasts: boolean;
  hideAudiobooks: boolean;
  wifiOnly: boolean;
  autoDownloadFavorites: boolean;
  retryFailed: boolean;
  writeId3: boolean;
  saveCoverArt: boolean;
  lowSpaceWarning: boolean;
  notifyOnComplete: boolean;
  weeklySummary: boolean;
  noSearchHistory: boolean;
  reducedMotion: boolean;
}

interface Anchor {
  x: number;
  y: number;
  width: number;
  height: number;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="mb-6">
      <Text className="mb-2 ml-1 font-spotify-bold text-[11px] uppercase tracking-wide text-text-muted">
        {title}
      </Text>
      <View className="overflow-hidden rounded-2xl bg-white/5">{children}</View>
    </View>
  );
}

function RowIcon({
  icon,
  color = "#b2b2b2",
}: {
  icon: IoniconName;
  color?: string;
}) {
  return (
    <View className="h-9 w-9 items-center justify-center rounded-full bg-white/5">
      <Ionicons name={icon} size={18} color={color} />
    </View>
  );
}

function SwitchRow({
  icon,
  title,
  description,
  value,
  onValueChange,
  accent,
  last = false,
}: {
  icon: IoniconName;
  title: string;
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  accent: string;
  last?: boolean;
}) {
  return (
    <View
      className={`flex-row items-center gap-3 p-4 ${
        last ? "" : "border-b border-white/5"
      }`}
    >
      <RowIcon icon={icon} color={value ? accent : "#b2b2b2"} />
      <View className="min-w-0 flex-1">
        <Text className="font-spotify-medium text-[15px] text-text">
          {title}
        </Text>
        {description ? (
          <Text className="mt-0.5 font-spotify-regular text-[12px] leading-4 text-text-muted">
            {description}
          </Text>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ true: accent, false: TRACK_OFF }}
        thumbColor="#ffffff"
        ios_backgroundColor={TRACK_OFF}
      />
    </View>
  );
}

function DropdownRow({
  icon,
  title,
  options,
  selectedIndex,
  onSelect,
  accent,
  last = false,
}: {
  icon: IoniconName;
  title: string;
  options: readonly string[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  accent: string;
  last?: boolean;
}) {
  const rowRef = useRef<View>(null);
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const { height: windowHeight } = useWindowDimensions();

  const menuHeight = options.length * 46 + 2;
  const openAbove =
    anchor !== null &&
    anchor.y + anchor.height + menuHeight + 12 > windowHeight;

  const openMenu = () => {
    rowRef.current?.measureInWindow((x, y, width, height) => {
      setAnchor({ x, y, width, height });
      setOpen(true);
    });
  };

  return (
    <>
      <Pressable
        ref={rowRef}
        onPress={openMenu}
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${options[selectedIndex]}`}
        className={`flex-row items-center gap-3 p-4 active:bg-white/5 ${
          last ? "" : "border-b border-white/5"
        }`}
      >
        <RowIcon icon={icon} />
        <Text className="min-w-0 flex-1 font-spotify-medium text-[15px] text-text">
          {title}
        </Text>
        <Text className="font-spotify-regular text-[13px] text-text-muted">
          {options[selectedIndex]}
        </Text>
        <Ionicons name="chevron-down" size={16} color="#6b7280" />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        <View className="flex-1">
          <Pressable
            className="absolute inset-0 bg-black/50"
            accessibilityLabel="Cerrar menú"
            onPress={() => setOpen(false)}
          />

          {anchor ? (
            <View
              className="absolute overflow-hidden rounded-xl border border-white/10 bg-neutral-800"
              style={{
                left: anchor.x,
                width: anchor.width,
                top: openAbove
                  ? Math.max(8, anchor.y - menuHeight - 6)
                  : anchor.y + anchor.height + 6,
              }}
            >
              {options.map((option, index) => (
                <Pressable
                  key={option}
                  onPress={() => {
                    onSelect(index);
                    setOpen(false);
                  }}
                  className={`flex-row items-center justify-between px-4 py-3 active:bg-white/10 ${
                    index < options.length - 1
                      ? "border-b border-white/5"
                      : ""
                  }`}
                >
                  <Text
                    className={`font-spotify-regular text-[14px] ${
                      index === selectedIndex ? "text-white" : "text-text-muted"
                    }`}
                  >
                    {option}
                  </Text>
                  {index === selectedIndex ? (
                    <Ionicons name="checkmark" size={16} color={accent} />
                  ) : null}
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      </Modal>
    </>
  );
}

function ActionRow({
  icon,
  title,
  onPress,
  destructive = false,
  last = false,
}: {
  icon: IoniconName;
  title: string;
  onPress: () => void;
  destructive?: boolean;
  last?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      className={`flex-row items-center gap-3 p-4 active:bg-white/5 ${
        last ? "" : "border-b border-white/5"
      }`}
    >
      <RowIcon icon={icon} color={destructive ? "#ef4444" : "#b2b2b2"} />
      <Text
        className={`min-w-0 flex-1 font-spotify-medium text-[15px] ${
          destructive ? "text-red-400" : "text-text"
        }`}
      >
        {title}
      </Text>
      <Ionicons
        name="chevron-forward"
        size={16}
        color={destructive ? "#ef4444" : "#6b7280"}
      />
    </Pressable>
  );
}

export default function SettingsScreen() {
  const [toggles, setToggles] = useState<Toggles>({
    kidsMode: false,
    hidePodcasts: false,
    hideAudiobooks: false,
    wifiOnly: true,
    autoDownloadFavorites: false,
    retryFailed: true,
    writeId3: true,
    saveCoverArt: true,
    lowSpaceWarning: true,
    notifyOnComplete: true,
    weeklySummary: false,
    noSearchHistory: false,
    reducedMotion: false,
  });

  const [languageIndex, setLanguageIndex] = useState(0);
  const [qualityIndex, setQualityIndex] = useState(1);
  const [concurrentIndex, setConcurrentIndex] = useState(1);
  const [folderIndex, setFolderIndex] = useState(0);
  const [storageIndex, setStorageIndex] = useState(1);
  const [accentIndex, setAccentIndex] = useState(0);

  const accent = ACCENTS[accentIndex].color;

  const toggle = (key: keyof Toggles) => (value: boolean) =>
    setToggles((previous) => ({ ...previous, [key]: value }));

  return (
    <View className="flex-1 bg-background-dark">
      <AppTopBar>
        <View className="h-full justify-center">
          <Text className="font-spotify-bold text-xl text-white">
            Configuración
          </Text>
        </View>
      </AppTopBar>

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      >
        {/* Contenido */}
        <Section title="Contenido">
          <SwitchRow
            icon="happy-outline"
            title="Modo niños"
            description="Oculta canciones y álbumes con contenido explícito"
            value={toggles.kidsMode}
            onValueChange={toggle("kidsMode")}
            accent={accent}
          />
          <SwitchRow
            icon="mic-outline"
            title="Ocultar podcasts"
            description="No mostrar podcasts en búsquedas y descargas"
            value={toggles.hidePodcasts}
            onValueChange={toggle("hidePodcasts")}
            accent={accent}
          />
          <SwitchRow
            icon="book-outline"
            title="Ocultar audiolibros"
            description="Quitarlos de los resultados y recomendaciones"
            value={toggles.hideAudiobooks}
            onValueChange={toggle("hideAudiobooks")}
            accent={accent}
          />
          <DropdownRow
            icon="language-outline"
            title="Idioma de búsqueda"
            options={LANGUAGES}
            selectedIndex={languageIndex}
            onSelect={setLanguageIndex}
            accent={accent}
            last
          />
        </Section>

        {/* Descargas */}
        <Section title="Descargas">
          <DropdownRow
            icon="musical-notes-outline"
            title="Calidad de descarga"
            options={AUDIO_QUALITIES}
            selectedIndex={qualityIndex}
            onSelect={setQualityIndex}
            accent={accent}
          />
          <SwitchRow
            icon="wifi-outline"
            title="Descargar solo con Wi-Fi"
            description="Evitar consumir datos móviles"
            value={toggles.wifiOnly}
            onValueChange={toggle("wifiOnly")}
            accent={accent}
          />
          <SwitchRow
            icon="heart-outline"
            title="Descarga automática de favoritos"
            description="Descargar lo que marques con el corazón"
            value={toggles.autoDownloadFavorites}
            onValueChange={toggle("autoDownloadFavorites")}
            accent={accent}
          />
          <SwitchRow
            icon="refresh-outline"
            title="Reintentar descargas fallidas"
            description="Volver a intentarlo automáticamente"
            value={toggles.retryFailed}
            onValueChange={toggle("retryFailed")}
            accent={accent}
          />
          <DropdownRow
            icon="layers-outline"
            title="Descargas simultáneas"
            options={CONCURRENT_DOWNLOADS}
            selectedIndex={concurrentIndex}
            onSelect={setConcurrentIndex}
            accent={accent}
          />
          <DropdownRow
            icon="folder-outline"
            title="Estructura de carpetas"
            options={FOLDER_STRUCTURES}
            selectedIndex={folderIndex}
            onSelect={setFolderIndex}
            accent={accent}
          />
          <SwitchRow
            icon="pricetags-outline"
            title="Escribir etiquetas ID3"
            description="Añadir título, artista y carátula al MP3"
            value={toggles.writeId3}
            onValueChange={toggle("writeId3")}
            accent={accent}
          />
          <SwitchRow
            icon="image-outline"
            title="Guardar portada en la carpeta"
            description="Copiar la carátula junto al audio"
            value={toggles.saveCoverArt}
            onValueChange={toggle("saveCoverArt")}
            accent={accent}
            last
          />
        </Section>

        {/* Almacenamiento */}
        <Section title="Almacenamiento">
          <DropdownRow
            icon="server-outline"
            title="Límite de almacenamiento"
            options={STORAGE_LIMITS}
            selectedIndex={storageIndex}
            onSelect={setStorageIndex}
            accent={accent}
          />
          <SwitchRow
            icon="alert-circle-outline"
            title="Avisar cuando quede poco espacio"
            description="Notificar antes de quedarte sin almacenamiento"
            value={toggles.lowSpaceWarning}
            onValueChange={toggle("lowSpaceWarning")}
            accent={accent}
          />
          <ActionRow
            icon="trash-outline"
            title="Borrar caché de descargas"
            onPress={() => {}}
            destructive
            last
          />
        </Section>

        {/* Notificaciones */}
        <Section title="Notificaciones">
          <SwitchRow
            icon="checkmark-done-outline"
            title="Notificar al completar una descarga"
            description="Aviso cuando termine un álbum o playlist"
            value={toggles.notifyOnComplete}
            onValueChange={toggle("notifyOnComplete")}
            accent={accent}
          />
          <SwitchRow
            icon="calendar-outline"
            title="Resumen semanal de descargas"
            description="Lo que descargaste durante la semana"
            value={toggles.weeklySummary}
            onValueChange={toggle("weeklySummary")}
            accent={accent}
            last
          />
        </Section>

        {/* Privacidad */}
        <Section title="Privacidad">
          <SwitchRow
            icon="eye-off-outline"
            title="No guardar historial de búsqueda"
            description="No registrar lo que buscas en la app"
            value={toggles.noSearchHistory}
            onValueChange={toggle("noSearchHistory")}
            accent={accent}
          />
          <ActionRow
            icon="time-outline"
            title="Borrar historial de búsqueda"
            onPress={() => {}}
            destructive
            last
          />
        </Section>

        {/* Apariencia */}
        <Section title="Apariencia">
          <SwitchRow
            icon="accessibility-outline"
            title="Animaciones reducidas"
            description="Menos movimiento en la interfaz"
            value={toggles.reducedMotion}
            onValueChange={toggle("reducedMotion")}
            accent={accent}
          />
          <DropdownRow
            icon="color-palette-outline"
            title="Color de acento"
            options={ACCENTS.map((option) => option.label)}
            selectedIndex={accentIndex}
            onSelect={setAccentIndex}
            accent={accent}
            last
          />
        </Section>
      </ScrollView>
    </View>
  );
}
