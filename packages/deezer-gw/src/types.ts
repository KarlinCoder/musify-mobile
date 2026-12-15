/** Respuesta cruda de gw-light: los errores viajan dentro del body. */
export interface GwErrorInfo {
  [code: string]: string;
}

/** `error` es `[]` en éxito y `{ codigo: mensaje }` cuando falla. */
export type GwErrorPayload = GwErrorInfo | unknown[] | string;

export interface GwEnvelope<T> {
  error?: GwErrorPayload;
  results?: T;
}

/** Sección que falla de forma aislada (p. ej. `VIDEO` sin contenido). */
export interface GwSectionError {
  error?: GwErrorPayload;
}

export interface GwPicture {
  md5: string;
  type: string;
}

export interface GwCta {
  type: string;
  label: string;
}

export interface GwLayoutParameters {
  cta?: GwCta;
  /** Presente en módulos promocionados (`slideshow`). */
  is_promoted?: boolean;
}

export interface GwRelated {
  target: string;
  label: string;
  mandatory: boolean;
}

/** Nombres traducidos: `{ lang_en: { name: "..." }, ... }`. */
export interface GwLocales {
  [lang: string]: { name: string };
}

/** Bloques de paginación que acompañan a `data` (`TOP`, `ALBUMS`, ...). */
export interface GwPageMeta {
  count: number;
  total: number;
  filtered_count: number;
  filtered_items?: unknown[];
  version?: string | number;
  next?: number;
  checksum?: string;
}

/* -------------------------------------------------------------------------- */
/*                                 Artistas                                   */
/* -------------------------------------------------------------------------- */

export interface GwArtistStatus {
  status: string;
  date: string;
}

/** Bloque `DATA` del artista (banners, copyright, traducciones). */
export interface GwArtistProfile {
  ART_BANNER?: string;
  ART_BANNER_ALIGN?: string;
  ART_BANNER_BGCOLOR?: string;
  ART_BANNER_LINK?: string;
  locales?: GwLocales;
  DISABLE_CATALOG?: boolean;
  COPYRIGHT_PICTURE?: string;
  COPYRIGHT_PICTURE_HERO?: string;
}

/** Artista (`DATA` y `RELATED_ARTISTS.data` de `deezer.pageArtist`). */
export interface GwArtist {
  ART_ID: string;
  ART_NAME: string;
  URL_REWRITING: string;
  ART_PICTURE: string;
  NB_FAN: number;
  URL?: string;
  TWITTER?: string;
  FACEBOOK?: string;
  STATUS?: GwArtistStatus;
  USER_ID?: string;
  DATA?: GwArtistProfile;
  SMARTRADIO?: boolean | number;
  /** Presente cuando el artista está marcado como favorito. */
  DATE_FAVORITE?: string;
  /** Nombres traducidos del artista (módulos de `page.get`). */
  LOCALES?: GwLocales;
  __TYPE__: "artist";
}

/**
 * Artista relacionado (`RELATED_ARTISTS.data` de `deezer.pageAlbum`).
 * No trae `URL_REWRITING` y añade el top de canciones del artista.
 */
export interface GwRelatedArtist extends Omit<GwArtist, "URL_REWRITING"> {
  URL_REWRITING?: string;
  TOP: GwTrackPage;
}

export interface GwArtistPage extends GwPageMeta {
  data: GwArtist[];
}

/* -------------------------------------------------------------------------- */
/*                                  Canciones                                 */
/* -------------------------------------------------------------------------- */

export interface GwMedia {
  TYPE: string;
  HREF: string;
}

export interface GwTrackRights {
  STREAM_ADS_AVAILABLE: boolean;
  STREAM_ADS: string;
  STREAM_SUB_AVAILABLE: boolean;
  STREAM_SUB: string;
}

export interface GwExplicitContent {
  EXPLICIT_LYRICS_STATUS: number;
  EXPLICIT_COVER_STATUS: number;
}

/** Artista acreditado dentro de una canción (`ARTISTS[]`). */
export interface GwTrackArtist {
  ART_ID: string;
  ROLE_ID: string;
  ARTISTS_SONGS_ORDER: string;
  ART_NAME: string;
  ARTIST_IS_DUMMY: boolean;
  ART_PICTURE: string;
  RANK: string;
  LOCALES?: GwLocales;
  SMARTRADIO?: number;
  __TYPE__: "artist";
}

export interface GwTrackRankPayload {
  COUNTRY_RANK: number;
  GLOBAL_RANK: number;
}

/** Canción (`__TYPE__: "song"`), p. ej. `TOP` o `ALBUMS[].SONGS`. */
export interface GwTrack {
  SNG_ID: string;
  PRODUCT_TRACK_ID: string;
  UPLOAD_ID: number;
  SNG_TITLE: string;
  ART_ID: string;
  PROVIDER_ID: string;
  ART_NAME: string;
  ARTIST_IS_DUMMY: boolean;
  ARTISTS: GwTrackArtist[];
  ALB_ID: string;
  ALB_TITLE: string;
  TYPE: number;
  MD5_ORIGIN: string;
  VIDEO: boolean;
  DURATION: string;
  ALB_PICTURE: string;
  ART_PICTURE: string;
  RANK_SNG: string;
  /** `FILESIZE_AAC_64`, `FILESIZE_MP3_128`, ... (0 si no está disponible). */
  [size: `FILESIZE_${string}`]: string;
  FILESIZE: string;
  GAIN: string;
  MEDIA_VERSION: string;
  DISK_NUMBER: string;
  TRACK_NUMBER: string;
  TRACK_TOKEN: string;
  TRACK_TOKEN_EXPIRE: number;
  VERSION: string;
  MEDIA: GwMedia[];
  EXPLICIT_LYRICS: string;
  RIGHTS: GwTrackRights;
  ISRC: string;
  HIERARCHICAL_TITLE: string;
  SNG_CONTRIBUTORS: Record<string, string[]>;
  LYRICS_ID: number;
  EXPLICIT_TRACK_CONTENT: GwExplicitContent;
  /** Versión alternativa cuando la original no está disponible en el país. */
  FALLBACK?: GwTrack;
  /** Unix (segundos) en playlists; algunas vistas lo mandan como fecha. */
  DATE_ADD?: number | string;
  /** Presente en las listas de recomendación (`TOP`). */
  __PAYLOAD__?: GwTrackRankPayload;
  /** Campos extra cuando la canción viene dentro de un álbum. */
  S_MOD?: number;
  S_PREMIUM?: number;
  DATE_START_PREMIUM?: string;
  DATE_START?: string;
  STATUS?: number;
  USER_ID?: string | number;
  URL_REWRITING?: string;
  __TYPE__: "song";
}

export interface GwTrackPage extends GwPageMeta {
  data: GwTrack[];
}

/* -------------------------------------------------------------------------- */
/*                                   Álbumes                                  */
/* -------------------------------------------------------------------------- */

export interface GwAlbumSubtypes {
  isStudio: boolean;
  isLive: boolean;
  isCompilation: boolean;
  isKaraoke: boolean;
}

/** Artista acreditado dentro de un álbum (`ALBUMS[].ARTISTS[]`). */
export interface GwAlbumArtist {
  ART_ID: string;
  ROLE_ID: string;
  ARTISTS_ALBUMS_ORDER: string;
  ART_NAME: string;
  ART_PICTURE: string;
  RANK: string;
  LOCALES?: GwLocales;
  ARTIST_IS_DUMMY?: boolean;
  __TYPE__: "artist";
}

/** Álbum (`ALBUMS.data` y `HIGHLIGHT.ITEM` de `deezer.pageArtist`). */
export interface GwAlbum {
  PRODUCT_ALBUM_ID?: string;
  ALB_ID: string;
  ALB_TITLE: string;
  ALB_PICTURE: string;
  HIGHLIGHT?: string;
  DIGITAL_RELEASE_DATE?: string;
  PHYSICAL_RELEASE_DATE?: string;
  ORIGINAL_RELEASE_DATE?: string;
  PRODUCER_LINE?: string;
  TYPE?: string;
  SUBTYPES?: GwAlbumSubtypes;
  ROLE_ID?: string | number;
  URL_REWRITING?: string;
  ARTISTS?: GwAlbumArtist[];
  /** Presente en `DATA`, pero no en los álbumes relacionados (`ALBUMS`). */
  ART_NAME?: string;
  /** En los items de `page.get` (p. ej. `channels/new`) viene como par directo. */
  ART_ID?: string;
  ARTIST_IS_DUMMY?: boolean;
  RANK?: string;
  NUMBER_TRACK?: string;
  COPYRIGHT?: string;
  EXPLICIT_ALBUM_CONTENT?: GwExplicitContent;
  ARTISTS_ALBUMS_IS_OFFICIAL?: boolean;
  /** Presente en los álbumes de `page.get`. */
  AVAILABLE?: boolean;
  SONGS?: GwTrackPage;
  /** Datos de recomendación de los módulos de `page.get`. */
  __PAYLOAD__?: GwAlbumPayload;
  __TYPE__: "album";
}

/** `ALBUMS[].__PAYLOAD__` en los módulos de `page.get`. */
export interface GwAlbumPayload {
  is_verified?: number;
  source_reco?: string;
  distance?: number;
}

export interface GwAlbumPage extends GwPageMeta {
  data: GwAlbum[];
  art_id?: number;
  start?: number;
  nb?: number;
}

/** `DATA` de `deezer.pageAlbum`: álbum con todos sus metadatos. */
export interface GwAlbumDetails extends GwAlbum {
  ART_ID: string;
  ART_NAME: string;
  URL_REWRITING: string;
  LABEL_NAME: string;
  STYLE_NAME: string;
  VERSION: string;
  SONY_PROD_ID: string;
  UPC: string;
  STATUS: string;
  ALB_CONTRIBUTORS: Record<string, string[]>;
  NB_FAN: number;
  AVAILABLE: boolean;
  DURATION: string;
  NUMBER_TRACK: string;
}

/* -------------------------------------------------------------------------- */
/*                                 Playlists                                  */
/* -------------------------------------------------------------------------- */

/** Playlist (`SELECTED_PLAYLIST` / `RELATED_PLAYLIST`). */
export interface GwPlaylist {
  PLAYLIST_ID: string;
  TITLE: string;
  PLAYLIST_PICTURE: string;
  PICTURE_TYPE: string;
  PARENT_USER_ID: string;
  PARENT_USERNAME?: string | null;
  /** Presente en los módulos de `page.get` de explorar. */
  PARENT_USER_PICTURE?: string | null;
  NB_FAN: number;
  NB_SONG: number;
  STATUS: number;
  TYPE?: string;
  DATE_MOD?: string;
  DATE_ADD?: string;
  DESCRIPTION?: string;
  /** Metadatos de origen en los módulos de `page.get` (p. ej. `country_charts`). */
  __PAYLOAD__?: GwPlaylistPayload;
  __TYPE__: "playlist";
}

export interface GwPlaylistPayload {
  ORIGIN?: string;
}

export interface GwPlaylistPage extends GwPageMeta {
  data: GwPlaylist[];
  list_payload?: unknown;
}

/** Comentario de una playlist (el payload real vino vacío; tipar al tener uno). */
export interface GwComment {
  COMMENT_ID?: string;
  [key: string]: unknown;
}

export interface GwCommentPage {
  data: GwComment[];
  count: number;
  total: number;
}

/** `DATA` de `deezer.pagePlaylist`: playlist con todos sus metadatos. */
export interface GwPlaylistDetails extends GwPlaylist {
  TITLE_SEO: string;
  PARENT_PLAYLIST_ID: string;
  PARENT_USER_PICTURE: string;
  DURATION: number;
  CHECKSUM: string;
  HAS_ARTIST_LINKED: boolean;
  IS_SPONSORED: boolean;
  IS_FAVORITE: boolean;
}

/* -------------------------------------------------------------------------- */
/*                                  Canales                                   */
/* -------------------------------------------------------------------------- */

export interface GwChannelData {
  type: "channel";
  id: string;
  name: string;
  title: string;
  logo: string | null;
  description: string | null;
  slug: string;
  background_color: string;
  pictures: GwPicture[];
  __TYPE__: "channel";
}

/* -------------------------------------------------------------------------- */
/*                     Módulos de page.get (home y canales)                   */
/* -------------------------------------------------------------------------- */

/** Imagen de los módulos de `page.get` con claves en mayúsculas (`COVER`, ...). */
export interface GwSmartTracklistImage {
  TYPE: string;
  MD5: string;
}

export interface GwFlowAssets {
  wheelIcon: string;
  dynamicPageIcon: string;
  hardwareSquareIcon: string;
  hardwareCircleIcon: string;
}

/** `data` de un item `flow` (`filterable-grid`, `horizontal-grid`, ...). */
export interface GwFlow {
  id: string;
  title: string;
  description: string;
  assets: GwFlowAssets;
  __TYPE__: "flow";
}

export interface GwSmartTracklistCoverComposition {
  TITLE?: string | null;
  TEMPLATE: string;
  BACKGROUNDIMAGE?: GwSmartTracklistImage;
  FOREGROUNDIMAGES?: GwSmartTracklistImage[];
}

export interface GwSmartTracklistTemplateSize {
  SRCS: string[];
}

export interface GwSmartTracklistTemplateVariant {
  THEME: string;
  TITLE_EMBEDDED: boolean;
  SIZES: Record<string, GwSmartTracklistTemplateSize>;
}

export interface GwSmartTracklistTemplateImage {
  TITLE: string;
  VARIANTS: GwSmartTracklistTemplateVariant[];
}

export interface GwSmartTracklistContext {
  /** En home es string ("0"); en channels/new es number (0). */
  CLUSTER_NUMBER: string | number;
  PREVIEW_ALGO_VERSION: string;
  CARD_NAME: string;
  /** Solo viene en los smarttracklists de tipo `artistClusterTracks`. */
  CLUSTER_ID?: string;
  CREATION_TS?: number;
  CONFIG_NAME: string;
  CONFIG_VERSION?: string;
}

/**
 * `data` de un item `smarttracklist` ("Made for you").
 * Ojo: no trae `__TYPE__` (a diferencia del resto de `data`).
 */
export interface GwSmartTracklist {
  SMARTTRACKLIST_ID: string;
  ID: string;
  METHOD: string;
  USER_ID: number;
  COUNTRY: string;
  TITLE: string;
  AUTO_GENERATED_TITLE: string;
  SUBTITLE: string;
  LABEL: string;
  DESCRIPTION: string;
  TAGS: string[];
  COVER: GwSmartTracklistImage;
  PICTURES: GwSmartTracklistImage[];
  /** `null` en algunos smarttracklists (p. ej. `deezer-next`). */
  COVER_COMPOSITION: GwSmartTracklistCoverComposition | null;
  /** `null` en algunos smarttracklists (p. ej. `deezer-next`). */
  TEMPLATE_IMAGE: GwSmartTracklistTemplateImage | null;
  CONTEXT: GwSmartTracklistContext;
  EXPIRATION_DATE: string;
  LAST_UPDATE_DATE: string;
  CONFIGURATION_ID: string;
}

/** `__PAYLOAD__` de una canción dentro de un módulo de `page.get`. */
export interface GwPageTrackPayload {
  HOT?: boolean;
  FAV?: boolean;
  COLLECTED?: boolean;
  HOTNESS?: number;
  DATE_FAV?: number;
  LAST_LISTEN?: number;
}

/**
 * Canción "resumida" que devuelve `page.get` en los módulos de tracks.
 * No confundir con `GwTrack` (`deezer.pagePlaylist`), que trae tokens y
 * `TRACK_TOKEN`.
 */
export interface GwPageTrack {
  SNG_ID: string;
  SNG_TITLE: string;
  ALB_ID: string;
  ALB_PICTURE: string;
  ALB_TITLE: string;
  ALB_STATUS: string;
  ART_ID: string;
  ART_NAME: string;
  DURATION: string;
  EXPLICIT_LYRICS: string;
  GENRE_ID: string;
  MD5_ORIGIN: string;
  RIGHTS: GwTrackRights;
  SNG_RIGHTS: string;
  EXPLICIT_TRACK_CONTENT: GwExplicitContent;
  STATUS: number | string;
  __PAYLOAD__?: GwPageTrackPayload;
  __TYPE__: "song";
}

/** Composición de portada a nivel de item (claves en minúsculas). */
export interface GwCoverComposition {
  title?: string | null;
  template: string;
  background?: GwPicture;
  foregrounds?: GwPicture[];
}

export interface GwTemplateImageSize {
  srcs: string[];
}

export interface GwTemplateImageVariant {
  theme: string;
  title_embedded: boolean;
  sizes: Record<string, GwTemplateImageSize>;
}

export interface GwTemplateImage {
  title: string;
  variants: GwTemplateImageVariant[];
}

/** `context` de un item `smarttracklist` (claves en minúsculas). */
export interface GwItemContext {
  /** En home es string ("0"); en channels/new es number (0). */
  cluster_number: string | number;
  preview_algo_version: string;
  card_name: string;
  /** Solo viene en los smarttracklists de tipo `artistClusterTracks`. */
  cluster_id?: string;
  creation_ts?: number;
  config_name: string;
  config_version?: string;
}

/** `data` de un item `livestream` (radios en directo). */
export interface GwLivestreamData {
  LIVESTREAM_ID: string;
  LIVESTREAM_DESCRIPTION: string;
  LIVESTREAM_IMAGE_MD5: string;
  LIVESTREAM_TITLE: string;
  /** Presente solo en algunas radios (30 de 34 vienen sin él). */
  LIVESTREAM_TARGET?: string;
  AVAILABLE: boolean;
  __TYPE__: "livestream";
}

export interface GwShowGenre {
  GENRE_ID: number;
  GENRE_NAME: string;
}

/** `data` de un item `show` (programas y podcasts). */
export interface GwShowData {
  AVAILABLE: boolean;
  GENRES: GwShowGenre[];
  LABEL_ID: string;
  LABEL_NAME: string;
  LANGUAGE_CD: string;
  NB_FAN: number;
  SHOW_ART_MD5: string;
  SHOW_DESCRIPTION: string;
  SHOW_EPISODE_DISPLAY_COUNT: string;
  SHOW_ID: string;
  SHOW_IS_ADVERTISING_ALLOWED: string;
  SHOW_IS_DIRECT_STREAM: string;
  SHOW_IS_EXPLICIT: string;
  SHOW_NAME: string;
  SHOW_STATUS: string;
  SHOW_TYPE: string;
  __TYPE__: "show";
}

export interface GwShowPage extends GwPageMeta {
  data: GwShowData[];
}

/** `data` de un item `external-link` (normalmente viene vacío). */
export interface GwExternalLinkData {
  [key: string]: unknown;
}

export interface GwUnknownItemData {
  __TYPE__?: string;
  [key: string]: unknown;
}

export type GwItemData =
  | GwPlaylist
  | GwAlbum
  | GwTrack
  | GwPageTrack
  | GwArtist
  | GwChannelData
  | GwFlow
  | GwSmartTracklist
  | GwLivestreamData
  | GwShowData
  | GwExternalLinkData
  | GwUnknownItemData;

export interface GwPageItemBase<TData extends GwItemData = GwItemData> {
  item_id: string;
  id: string;
  type: string;
  alignment: string;
  data: TData;
  target?: string;
  /** Texto del CTA cuando apunta a un destino externo (`external-link`). */
  target_title?: string;
  title?: string;
  subtitle?: string;
  description?: string;
  pictures?: GwPicture[];
  layout_parameters?: GwLayoutParameters;
  /** `light` | `dark` en módulos `slideshow`. */
  theme?: string;
  /** Botón de reproducción en items de tipo track/flow. */
  play_button?: boolean;
  /** P. ej. `explicit` en items de tipo track. */
  accessory_type?: string;
  /** Opciones de filtrado de un `filterable-grid` (Flow). */
  filter_option_ids?: string[];
  context?: GwItemContext;
  caption?: string;
  cover_title?: string;
  cover?: GwPicture;
  cover_composition?: GwCoverComposition;
  template_image?: GwTemplateImage;
  background_color?: string;
  image_linked_item?: GwPicture;
}

export interface GwPageArtistItem extends GwPageItemBase<GwArtist> {
  type: "artist";
}

export interface GwPageAlbumItem extends GwPageItemBase<GwAlbum> {
  type: "album";
}

export interface GwPagePlaylistItem extends GwPageItemBase<GwPlaylist> {
  type: "playlist";
}

export interface GwPageTrackItem extends GwPageItemBase<GwPageTrack> {
  type: "track";
}

export interface GwPageChannelItem extends GwPageItemBase<GwChannelData> {
  type: "channel";
}

export interface GwPageFlowItem extends GwPageItemBase<GwFlow> {
  type: "flow";
}

export interface GwPageSmartTracklistItem
  extends GwPageItemBase<GwSmartTracklist> {
  type: "smarttracklist";
}

export interface GwPageExternalLinkItem
  extends GwPageItemBase<GwExternalLinkData> {
  type: "external-link";
}

export interface GwPageLivestreamItem
  extends GwPageItemBase<GwLivestreamData> {
  type: "livestream";
}

export interface GwPageShowItem extends GwPageItemBase<GwShowData> {
  type: "show";
}

/**
 * Item de `page.get` con `type` y `data` correlacionados. Solo están los
 * tipos vistos en payloads reales: al aparecer uno nuevo, se añade aquí.
 */
export type GwPageItem =
  | GwPageArtistItem
  | GwPageAlbumItem
  | GwPagePlaylistItem
  | GwPageTrackItem
  | GwPageChannelItem
  | GwPageFlowItem
  | GwPageSmartTracklistItem
  | GwPageExternalLinkItem
  | GwPageLivestreamItem
  | GwPageShowItem;

export interface GwEnrichedTitle {
  id: number;
  lead_in: string;
  title: string;
  pictures: GwPicture[];
  type: string;
}

export interface GwPageSection {
  layout: string;
  section_id: string;
  group_id?: string;
  items: GwPageItem[];
  module_id: string;
  title?: string;
  subtitle?: string;
  alignment?: string;
  target?: string;
  related?: GwRelated;
  hasMoreItems?: boolean;
  /** `slideshow` animado. */
  hasAnimation?: boolean;
  /** `filterable-grid` (Flow). */
  filter?: boolean;
  enriched_title?: GwEnrichedTitle;
}

export interface GwPageArtistPage extends GwArtistPage {
  element_id?: number;
  start?: number;
  nb?: number;
}

/** `RELATED_ARTISTS` de `deezer.pageAlbum`. */
export interface GwRelatedArtistPage extends GwPageMeta {
  data: GwRelatedArtist[];
  element_id?: number;
  start?: number;
  nb?: number;
}

/* -------------------------------------------------------------------------- */
/*                            page.get (CMS pages)                            */
/* -------------------------------------------------------------------------- */

/** `results` de un `page.get` correcto (home, channels/rock, etc.). */
export interface GwPageGetResult {
  version: string;
  page_id: string;
  render_id: string;
  page_name: string;
  product_version: string;
  ga?: {
    screen_name?: string;
  };
  title: string;
  persistent?: boolean;
  sections: GwPageSection[];
  expire?: number;
}

/**
 * Cada layout declara qué tipos de item acepta, p. ej.
 * `horizontal-grid: ["album", "artist", ...]`.
 */
export type GwPageSupport = Record<string, string[]>;

export interface GwPageGetInput {
  PAGE: string;
  VERSION?: string;
  /** Idioma del contenido. Por defecto, el del header `Accept-Language`. */
  LANG?: string;
  OPTIONS?: string[];
  /** `channels/explore/explore-tab`: filtra por género. */
  GENRE_ID?: string | number;
  /** `channels/explore/explore-tab`: filtra por mood. */
  MOOD_ID?: string | number;
  /**
   * Mapa de layouts → tipos de item aceptados. Es obligatorio para que Deezer
   * devuelva contenido: sin él responde `Page "..." without content`.
   * Por defecto se usa `DEFAULT_PAGE_SUPPORT` (el del cliente web).
   */
  SUPPORT?: GwPageSupport;
}

/* -------------------------------------------------------------------------- */
/*                          deezer.pageArtist (artista)                       */
/* -------------------------------------------------------------------------- */

export interface GwArtistHighlight {
  TYPE: string;
  TITLE: string;
  ITEM: GwAlbum;
}

export interface GwArtistBio {
  BIO: string;
  RESUME: string;
  SOURCE: string;
}

/** `results` de `deezer.pageArtist` (payload real de The Weeknd). */
export interface GwPageArtistResult {
  DATA: GwArtist;
  TOP: GwTrackPage;
  HIGHLIGHT?: GwArtistHighlight;
  BIO?: GwArtistBio;
  SELECTED_PLAYLIST?: GwPlaylistPage;
  RELATED_PLAYLIST?: GwPlaylistPage;
  RELATED_ARTISTS?: GwPageArtistPage;
  VIDEO?: GwSectionError;
  ALBUMS?: GwAlbumPage;
}

export interface GwPageArtistInput {
  ART_ID: string | number;
  /** Idioma del contenido (`en`, `es`, `fr`, ...). Por defecto, el del cliente. */
  LANG?: string;
  NB_ALBUMS?: number;
  NB_TOP?: number;
}

/* -------------------------------------------------------------------------- */
/*                      deezer.pagePlaylist (playlist)                        */
/* -------------------------------------------------------------------------- */

/** `results` de `deezer.pagePlaylist` (payload real de "Christmas Hits"). */
export interface GwPagePlaylistResult {
  DATA: GwPlaylistDetails;
  COMMENTS: GwCommentPage;
  /** `true` cuando la playlist pertenece a un curador editorial de Deezer. */
  CURATOR: boolean;
  SONGS: GwTrackPage;
}

export interface GwPagePlaylistInput {
  PLAYLIST_ID: string | number;
  /** Idioma del contenido (`en`, `es`, `fr`, ...). Por defecto, el del cliente. */
  LANG?: string;
  /** Cantidad de canciones a devolver (por defecto Deezer usa 10). */
  NB?: number;
  /** Índice desde el que empieza `SONGS`. */
  START?: number;
}

/* -------------------------------------------------------------------------- */
/*                        deezer.pageAlbum (álbum)                            */
/* -------------------------------------------------------------------------- */

/** `results` de `deezer.pageAlbum` (payload real de "Evolve"). */
export interface GwPageAlbumResult {
  DATA: GwAlbumDetails;
  SONGS: GwTrackPage;
  /** Otros álbumes del artista, con sus canciones incluidas. */
  ALBUMS: GwAlbumPage;
  RELATED_ARTISTS: GwRelatedArtistPage;
  COMMENTS: GwCommentPage;
}

export interface GwPageAlbumInput {
  ALB_ID: string | number;
  /** Idioma del contenido (`en`, `es`, `fr`, ...). Por defecto, el del cliente. */
  LANG?: string;
}

/* -------------------------------------------------------------------------- */
/*                        deezer.pageTrack (canción)                          */
/* -------------------------------------------------------------------------- */

/** `results` de `deezer.pageTrack` (payload real de "Harder, Better..."). */
export interface GwPageTrackResult {
  DATA: GwTrack;
  /** Otras versiones de la misma canción (mismo ISRC). */
  ISRC: GwTrackPage;
  RELATED_ALBUMS: GwAlbumPage;
}

export interface GwPageTrackInput {
  SNG_ID: string | number;
  /** Idioma del contenido (`en`, `es`, `fr`, ...). Por defecto, el del cliente. */
  LANG?: string;
}

/* -------------------------------------------------------------------------- */
/*                        deezer.pageProfile (usuario)                        */
/* -------------------------------------------------------------------------- */

export interface GwProfileOnline {
  STATUS: boolean;
  SONG: GwTrack | null;
}

/** `DATA.USER` de `deezer.pageProfile`. */
export interface GwProfileUser {
  USER_ID: string;
  BLOG_NAME: string;
  USER_PICTURE: string;
  ACTIVATION: string;
  ONLINE: GwProfileOnline;
  /** Suele venir vacío (`{ ALB_PICTURE: "" }`). */
  TOP_TRACK: Partial<GwTrack> & { ALB_PICTURE?: string };
  LOVEDTRACKS_ID: string;
  DISPLAY_NAME: string;
  __TYPE__: "user";
}

/** `DATA` de `deezer.pageProfile`. */
export interface GwProfileData {
  USER: GwProfileUser;
  FOLLOW: boolean;
  FOLLOWING: boolean;
  HAS_BLOCKED: boolean;
  IS_BLOCKED: boolean;
  IS_PUBLIC: boolean;
  CURATOR: boolean;
  IS_PERSONNAL: boolean;
  NB_FOLLOWER: number;
  NB_FOLLOWING: number;
  /** Solo en `TAB: "playlists"`. */
  UNSEEN_PLAYLISTS_COUNT?: number;
}

export interface GwUserPage extends GwPageMeta {
  data: GwProfileUser[];
}

/**
 * `TAB` de `deezer.pageProfile`: solo viene la pestaña solicitada
 * (`TAB: "playlists"` → `{ playlists, playlists_suggest, top_playlists }`).
 */
export interface GwProfileTab {
  top_track?: GwTrackPage;
  top_album?: GwAlbumPage;
  top_artist?: GwArtistPage;
  playlists?: GwPlaylistPage;
  playlists_suggest?: GwPlaylistPage;
  top_playlists?: GwPlaylistPage;
  albums?: GwAlbumPage;
  albums_suggest?: GwAlbumPage;
  top_albums?: GwAlbumPage;
  artists?: GwArtistPage;
  shows?: GwShowPage;
  shows_suggest?: GwShowPage;
  loved?: GwTrackPage;
  history?: GwTrackPage;
  followers?: GwUserPage;
  following?: GwUserPage;
  following_suggest?: GwUserPage;
  recently_played?: GwTrackPage;
  display_tmm_entrypoint?: boolean;
  [key: string]: unknown;
}

export interface GwPageProfileResult {
  DATA: GwProfileData;
  TAB: GwProfileTab;
}

/** Pestañas verificadas de `deezer.pageProfile`. */
export type GwProfileTabName =
  | "home"
  | "playlists"
  | "albums"
  | "artists"
  | "loved"
  | "history"
  | "followers"
  | "podcasts";

export interface GwPageProfileInput {
  USER_ID: string | number;
  TAB?: GwProfileTabName;
  /** Idioma del contenido (`en`, `es`, `fr`, ...). Por defecto, el del cliente. */
  LANG?: string;
}

/* -------------------------------------------------------------------------- */
/*                         deezer.pageShow (podcast)                          */
/* -------------------------------------------------------------------------- */

export interface GwEpisode {
  EPISODE_ID: string;
  EPISODE_STATUS: string;
  AVAILABLE: boolean;
  SHOW_ID: string;
  SHOW_NAME: string;
  SHOW_ART_MD5: string;
  SHOW_DESCRIPTION: string;
  SHOW_IS_EXPLICIT: string;
  EPISODE_TITLE: string;
  EPISODE_DESCRIPTION: string;
  [key: string]: unknown;
}

export interface GwEpisodePage extends GwPageMeta {
  data: GwEpisode[];
}

export interface GwPageShowResult {
  DATA: GwShowData;
  FAVORITE_STATUS: boolean;
  EPISODES: GwEpisodePage;
}

export interface GwPageShowInput {
  SHOW_ID: string | number;
  /** Idioma del contenido (`en`, `es`, `fr`, ...). Por defecto, el del cliente. */
  LANG?: string;
  NB?: number;
  START?: number;
}

/* -------------------------------------------------------------------------- */
/*                         deezer.pageRadio (radio)                           */
/* -------------------------------------------------------------------------- */

/** `results` de `radio.getData` y `DATA` de `deezer.pageRadio`. */
export interface GwRadioDetails {
  CATEGORY_ID: string;
  DESCRIPTION: string;
  LANG?: string;
  RADIO_ID: string;
  RADIO_PICTURE: string;
  STYLE_ID: string;
  TITLE: string;
  COUNTRIES?: string[];
  STATUS?: number;
  PARTNER?: unknown;
  TAGS: string[];
  __TYPE__: "radio";
}

export interface GwPageRadioResult {
  DATA: GwRadioDetails;
  DISCOVERY_LEVEL: number | null;
  /**
   * `null` para radios de género (`TYPE: "genre"`); trae canciones en los
   * tipos que las devuelven (p. ej. `artist`).
   */
  SONGS: GwTrackPage | null;
}

/** Tipos aceptados por `deezer.pageRadio` (verificados: `genre`, `artist`). */
export type GwPageRadioType = "genre" | "artist";

export interface GwPageRadioInput {
  /** `GENRE_ID` o `ART_ID`, según `TYPE`. */
  ID: string | number;
  TYPE: GwPageRadioType;
  /** Idioma del contenido (`en`, `es`, `fr`, ...). Por defecto, el del cliente. */
  LANG?: string;
}

/* -------------------------------------------------------------------------- */
/*                    deezer.pageSmartTracklist (recomendados)                */
/* -------------------------------------------------------------------------- */

export interface GwPageSmartTracklistResult {
  DATA: GwSmartTracklist;
  SONGS: GwTrackPage & { expirationDate?: number };
  CONTEXT_ID: string;
}

export interface GwPageSmartTracklistInput {
  /**
   * ID del smarttracklist. Los IDs que devuelven datos (verificados) son de
   * la forma `inspired-by-1`…`inspired-by-5`, que salen en `page.get` de
   * home. `new-releases` responde `Not enough raw data available`.
   */
  SMARTTRACKLIST_ID: string;
  ID?: string;
  METHOD?: string;
  USER_ID?: string | number;
  /** Idioma del contenido (`en`, `es`, `fr`, ...). Por defecto, el del cliente. */
  LANG?: string;
}

/* -------------------------------------------------------------------------- */
/*                          deezer.pageSearch (búsqueda)                       */
/* -------------------------------------------------------------------------- */

/** Tipo de búsqueda. El servidor no lo usa para filtrar: las 12 secciones
 * se devuelven igual (`TYPE` solo se reenvía). */
export type GwSearchType =
  | "all"
  | "song"
  | "album"
  | "artist"
  | "playlist"
  | "show";

export interface GwPageSearchInput {
  /** Consulta de búsqueda (texto libre). */
  QUERY: string;
  /** Tipo de búsqueda; ver `GwSearchType` (sin efecto a nivel de servidor). */
  TYPE?: GwSearchType;
  /** Resultados por sección. */
  NB?: number;
  /** Offset de paginación (cada sección devuelve su `next`). */
  START?: number;
  /** Idioma del contenido (`en`, `es`, `fr`, ...). Por defecto, el del cliente. */
  LANG?: string;
}

/** Metadatos de una sección de `deezer.pageSearch`. */
export interface GwSearchSectionMeta {
  /** Resultados de la página actual. */
  count: number;
  /** Total de resultados disponibles. */
  total: number;
  /** Solo en secciones filtrables. */
  filtered_count?: number;
  /** Índices de `data` que pasan el filtro. Solo en secciones filtrables. */
  filtered_items?: number[];
  /** Offset para la siguiente página (`START`). */
  next?: number;
}

/** Sección de búsqueda: metadatos más `data` (presente aunque esté vacía). */
export interface GwSearchSection<T> extends GwSearchSectionMeta {
  data: T[];
}

/** Item de la sección `ARTIST` (forma más corta que `GwArtist`). */
export interface GwSearchArtist {
  ART_ID: string;
  ART_NAME: string;
  /** MD5 de la foto. */
  ART_PICTURE: string;
  NB_FAN: number;
  /** Puede venir vacía (`[]`) o con nombres locales. */
  LOCALES: GwLocales | [];
  ARTIST_IS_DUMMY: boolean;
  __TYPE__: "artist";
}

/** Item de la sección `PLAYLIST` (forma más corta que `GwPlaylist`). */
export interface GwSearchPlaylist {
  PLAYLIST_ID: string;
  PARENT_PLAYLIST_ID: string;
  /** Estado numérico en string. */
  TYPE: string;
  TITLE: string;
  PARENT_USER_ID: string;
  PARENT_USERNAME: string;
  /** MD5 de la foto del dueño (puede venir vacía). */
  PARENT_USER_PICTURE: string;
  STATUS: number;
  /** MD5 de la portada. */
  PLAYLIST_PICTURE: string;
  PICTURE_TYPE: string;
  NB_SONG: number;
  HAS_ARTIST_LINKED: boolean;
  /** Fecha en formato `YYYY-MM-DD HH:mm:ss`. */
  DATE_ADD: string;
  /** Fecha en formato `YYYY-MM-DD HH:mm:ss`. */
  DATE_MOD: string;
  __TYPE__: "playlist";
}

/** Item de la sección `USER`. */
export interface GwSearchUser {
  USER_ID: string;
  FIRSTNAME: string;
  LASTNAME: string;
  /** Nombre de blog; puede traer espacios finales. */
  BLOG_NAME: string;
  /** MD5 de la foto. */
  USER_PICTURE: string;
  IS_FOLLOW: boolean;
  __TYPE__: "user";
}

/** Item de la sección `SHOW` (programas y podcasts). */
export interface GwSearchShow extends GwShowData {
  SHOW_IS_DOWNLOAD_ALLOWED: string;
}

/** URLs de una radio en directo: `data` mapea calidad (`"128"`) → stream. */
export interface GwSearchLivestreamUrls {
  data: Record<string, { mp3: string }>;
  count: number;
  total: number;
  version: number;
  filtered_count: number;
}

/** Item de la sección `LIVESTREAM` (radios en directo). */
export interface GwSearchLivestream extends GwLivestreamData {
  /** `"0"` o `"1"`. */
  LIVESTREAM_IS_FINGERPRINTED: string;
  LIVESTREAM_URLS: GwSearchLivestreamUrls;
}

/** Item de la sección `EPISODE` (episodios de podcast en la búsqueda). */
export interface GwSearchEpisode {
  EPISODE_ID: string;
  /** Estado numérico en string (`"1"`). */
  EPISODE_STATUS: string;
  AVAILABLE: boolean;
  SHOW_ID: string;
  SHOW_NAME: string;
  /** MD5 de la imagen del programa. */
  SHOW_ART_MD5: string;
  SHOW_DESCRIPTION: string;
  SHOW_IS_EXPLICIT: string;
  EPISODE_TITLE: string;
  EPISODE_DESCRIPTION: string;
  MD5_ORIGIN: string;
  FILESIZE_MP3_32: string;
  FILESIZE_MP3_64: string;
  EPISODE_DIRECT_STREAM_URL: string;
  SHOW_IS_DIRECT_STREAM: string;
  /** Duración en segundos (en string). */
  DURATION: string;
  /** Fecha en formato `YYYY-MM-DD HH:mm:ss`. */
  EPISODE_PUBLISHED_TIMESTAMP: string;
  EPISODE_PUBLISHED_TS: number;
  /** Fecha en formato `YYYY-MM-DD HH:mm:ss`. */
  EPISODE_UPDATE_TIMESTAMP: string;
  SHOW_IS_ADVERTISING_ALLOWED: string;
  SHOW_IS_DOWNLOAD_ALLOWED: string;
  TRACK_TOKEN: string;
  TRACK_TOKEN_EXPIRE: number;
  /** Solo en algunos episodios. */
  MD5_64?: string;
  /** Solo en algunos episodios. */
  EPISODE_IMAGE_MD5?: string;
  __TYPE__: "episode";
}

/** Item de la sección `CHANNEL` (módulos web de `page.get`).
 * Ojo: `image_linked_item` se ha observado siempre `null`, y en los canales
 * de radio aparece `logo_image`. */
export interface GwSearchChannelItem
  extends Omit<GwPageItemBase<GwChannelData>, "image_linked_item"> {
  image_linked_item?: GwPicture | null;
  /** Solo en algunos canales (los de radio). */
  logo_image?: GwPicture;
}

/** Resultado destacado (0-1 items, discriminados por `__TYPE__`). */
export type GwSearchTopResult =
  | GwSearchArtist
  | GwSearchShow
  | GwSearchPlaylist;

/** Nombres de sección que el servidor declara en `ORDER`. */
export type GwPageSearchSectionName =
  | "TOP_RESULT"
  | "TRACK"
  | "PLAYLIST"
  | "ALBUM"
  | "ARTIST"
  | "LYRICS"
  | "CHANNEL"
  | "EPISODE"
  | "SHOW"
  | "RADIO"
  | "LIVESTREAM"
  | "FLOW_CONFIG"
  | "USER";

/** Resultado de `deezer.pageSearch`. */
export interface GwPageSearchResult {
  /** La consulta solicitada, tal cual se mandó. */
  QUERY: string;
  /** Orden de secciones declarado por el servidor; `TOP_RESULT` va primero. */
  ORDER: GwPageSearchSectionName[];
  /** Primer resultado destacado (0-1 items). */
  TOP_RESULT: GwSearchTopResult[];
  /** En las capturas, `data` ha venido siempre vacía pese a `total > 0`. */
  TRACK: GwSearchSection<unknown>;
  PLAYLIST: GwSearchSection<GwSearchPlaylist>;
  /** En las capturas, `data` ha venido siempre vacía pese a `total > 0`. */
  ALBUM: GwSearchSection<unknown>;
  ARTIST: GwSearchSection<GwSearchArtist>;
  /** En las capturas, `data` ha venido siempre vacía (solo `count`/`total`). */
  LYRICS: GwSearchSection<unknown>;
  CHANNEL: GwSearchSection<GwSearchChannelItem>;
  EPISODE: GwSearchSection<GwSearchEpisode>;
  SHOW: GwSearchSection<GwSearchShow>;
  /** En las capturas, `data` ha venido siempre vacía (solo `count`/`total`). */
  RADIO: GwSearchSection<unknown>;
  LIVESTREAM: GwSearchSection<GwSearchLivestream>;
  FLOW_CONFIG: GwSearchSection<GwFlow>;
  USER: GwSearchSection<GwSearchUser>;
}

/* -------------------------------------------------------------------------- */
/*                       Nombres usados por page.get                          */
/* -------------------------------------------------------------------------- */

/** @deprecated Usa `GwPlaylist` (mismo shape). */
export type GwPlaylistData = GwPlaylist;

/** @deprecated Usa `GwAlbum` (mismo shape). */
export type GwAlbumData = GwAlbum;
