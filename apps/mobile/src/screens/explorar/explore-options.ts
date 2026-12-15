import type { ComponentProps } from "react";
import type Ionicons from "@expo/vector-icons/Ionicons";
import type { Href } from "expo-router";

export interface ExploreOption {
  id: string;
  label: string;
  url: Href;
  icon: ComponentProps<typeof Ionicons>["name"];
}

export const EXPLORE_OPTIONS: ExploreOption[] = [
  {
    id: "new-releases",
    label: "Nuevos lanzamientos",
    url: "/new-releases",
    icon: "sparkles-outline",
  },
  {
    id: "genres",
    label: "Géneros",
    url: "/genres",
    icon: "albums-outline",
  },
  {
    id: "categories",
    label: "Categorías",
    url: "/categories",
    icon: "pricetag-outline",
  },
  {
    id: "for-you",
    label: "Para ti",
    url: "/for-you",
    icon: "heart-outline",
  },
  {
    id: "charts",
    label: "Charts",
    url: "/charts",
    icon: "trending-up-outline",
  },
  {
    id: "artists-100",
    label: "Artistas 100%",
    url: "/artists-100",
    icon: "star-outline",
  },
  {
    id: "weekly-summary",
    label: "Resumen semanal",
    url: "/weekly-summary",
    icon: "calendar-outline",
  },
  {
    id: "discover",
    label: "Descubrimiento",
    url: "/discover",
    icon: "compass-outline",
  },
  {
    id: "musify-ai",
    label: "Musify AI",
    url: "/musify-ai",
    icon: "hardware-chip-outline",
  },
  {
    id: "musify-space",
    label: "Musify Space",
    url: "/musify-space",
    icon: "planet-outline",
  },
];
