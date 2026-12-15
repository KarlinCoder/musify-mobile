/** gw-light autenticado (www.deezer.com). */
export const AUTH_GATEAWAY_API = "https://www.deezer.com/ajax/gw-light.php";

/** gw-light "público" (fr-www.deezer.com), usado por deezer-arl para el autolog. */
export const GATEAWAY_API = "https://fr-www.deezer.com/ajax/gw-light.php";

export const WEB_ORIGIN = "https://www.deezer.com";

export const API_VERSION = "1.0";

/** Query fija de gw-light: `input=3`. */
export const INPUT = "3";

/** Versión de CMS que espera `page.get`. */
export const DEFAULT_PAGE_VERSION = "2.5";

const PAGE_ITEM_TYPES = [
  "album",
  "artist",
  "artistLineUp",
  "channel",
  "livestream",
  "flow",
  "playlist",
  "radio",
  "show",
  "smarttracklist",
  "track",
  "user",
  "video-link",
  "external-link",
];

/**
 * `SUPPORT` que manda el cliente web en `page.get`: layouts → tipos de item.
 * Sin este mapa Deezer responde `Page "..." without content`.
 */
export const DEFAULT_PAGE_SUPPORT: Record<string, string[]> = {
  "event-card": ["live-event"],
  "grid-preview-one": PAGE_ITEM_TYPES,
  "grid-preview-two": PAGE_ITEM_TYPES,
  grid: PAGE_ITEM_TYPES,
  "horizontal-grid": PAGE_ITEM_TYPES,
  "horizontal-list": ["track", "song"],
  "large-card": [
    "album",
    "external-link",
    "playlist",
    "show",
    "smarttracklist",
    "video-link",
  ],
  list: ["episode"],
  message: ["call_onboarding"],
  "mini-banner": ["external-link"],
  slideshow: [
    "album",
    "artist",
    "channel",
    "external-link",
    "flow",
    "livestream",
    "playlist",
    "show",
    "smarttracklist",
    "user",
    "video-link",
  ],
  "small-horizontal-grid": ["flow"],
  "long-card-horizontal-grid": PAGE_ITEM_TYPES,
  "filterable-grid": ["flow"],
};
