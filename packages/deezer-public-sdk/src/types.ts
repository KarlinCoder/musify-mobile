/** ID numérico o string (la API devuelve números, los helpers aceptan ambos). */
export type DeezerId = number | string;

/**
 * Envelope de las respuestas con listas.
 *
 * Algunos endpoints (`/genre`, `/radio`, `/artist/{id}/radio`, ...) no
 * devuelven `total` ni `next`; por eso son opcionales.
 */
export interface DeezerList<T> {
  data: T[];
  total?: number;
  next?: string;
}

/** Lista de canciones; `/playlist/{id}/tracks` añade un `checksum`. */
export interface DeezerTrackList extends DeezerList<DeezerTrack> {
  checksum?: string;
}

export interface DeezerListParams {
  limit?: number;
  index?: number;
  [key: string]: string | number | boolean | undefined;
}

export interface DeezerSearchParams extends DeezerListParams {
  /** `RANKING`, `TRACK_ASC`, `ALBUM_ASC`, ... */
  order?: string;
  strict?: boolean;
}

/* -------------------------------------------------------------------------- */
/*                                   Géneros                                  */
/* -------------------------------------------------------------------------- */

export interface DeezerGenre {
  id: number;
  name: string;
  picture?: string;
  picture_small?: string;
  picture_medium?: string;
  picture_big?: string;
  picture_xl?: string;
  type: "genre";
}

/* -------------------------------------------------------------------------- */
/*                                   Usuarios                                 */
/* -------------------------------------------------------------------------- */

export interface DeezerUser {
  id: number;
  name: string;
  link?: string;
  picture?: string;
  picture_small?: string;
  picture_medium?: string;
  picture_big?: string;
  picture_xl?: string;
  nb_album?: number;
  nb_fan?: number;
  country?: string;
  tracklist?: string;
  type: "user";
}

/* -------------------------------------------------------------------------- */
/*                                  Artistas                                  */
/* -------------------------------------------------------------------------- */

export interface DeezerArtist {
  id: number;
  name: string;
  link?: string;
  share?: string;
  picture?: string;
  picture_small?: string;
  picture_medium?: string;
  picture_big?: string;
  picture_xl?: string;
  nb_album?: number;
  nb_fan?: number;
  radio?: boolean;
  tracklist?: string;
  /** Posición en charts y listas. */
  position?: number;
  type: "artist";
}

/* -------------------------------------------------------------------------- */
/*                                   Álbumes                                  */
/* -------------------------------------------------------------------------- */

export interface DeezerAlbum {
  id: number;
  title: string;
  upc?: string;
  link?: string;
  share?: string;
  cover: string;
  cover_small: string;
  cover_medium: string;
  cover_big: string;
  cover_xl: string;
  md5_image?: string;
  genre_id?: number;
  genres?: DeezerList<DeezerGenre>;
  label?: string;
  nb_tracks?: number;
  duration?: number;
  fans?: number;
  release_date?: string;
  record_type?: string;
  available?: boolean;
  tracklist?: string;
  explicit_lyrics?: boolean;
  explicit_content_lyrics?: number;
  explicit_content_cover?: number;
  contributors?: DeezerArtist[];
  artist?: DeezerArtist;
  tracks?: DeezerTrackList;
  /** Posición en charts y listas. */
  position?: number;
  type: "album";
}

/* -------------------------------------------------------------------------- */
/*                                  Canciones                                 */
/* -------------------------------------------------------------------------- */

export interface DeezerTrack {
  id: number;
  readable?: boolean;
  title: string;
  title_short?: string;
  title_version?: string;
  isrc?: string;
  link?: string;
  share?: string;
  duration: number;
  track_position?: number;
  disk_number?: number;
  rank: number;
  release_date?: string;
  explicit_lyrics?: boolean;
  explicit_content_lyrics?: number;
  explicit_content_cover?: number;
  preview?: string;
  bpm?: number;
  gain?: number;
  available_countries?: string[];
  contributors?: DeezerArtist[];
  md5_image?: string;
  track_token?: string;
  /** Fecha (epoch) en la que se añadió a una playlist. */
  time_add?: number;
  /** Posición en charts y listas. */
  position?: number;
  artist?: DeezerArtist;
  album?: DeezerAlbum;
  type: "track";
}

/* -------------------------------------------------------------------------- */
/*                                  Playlists                                 */
/* -------------------------------------------------------------------------- */

export interface DeezerPlaylist {
  id: number;
  title: string;
  description?: string;
  duration?: number;
  public: boolean;
  is_loved_track?: boolean;
  collaborative?: boolean;
  nb_tracks?: number;
  fans?: number;
  link?: string;
  share?: string;
  picture: string;
  picture_small: string;
  picture_medium: string;
  picture_big: string;
  picture_xl: string;
  checksum?: string;
  tracklist?: string;
  creation_date?: string;
  add_date?: string;
  mod_date?: string;
  md5_image?: string;
  picture_type?: string;
  /** Dueño de la playlist en `/playlist/{id}`. */
  creator?: DeezerUser;
  /** Dueño de la playlist en listas de artista/chart/búsqueda. */
  user?: DeezerUser;
  tracks?: DeezerTrackList;
  /** Posición en charts y listas. */
  position?: number;
  type: "playlist";
}

/* -------------------------------------------------------------------------- */
/*                                   Radios                                   */
/* -------------------------------------------------------------------------- */

export interface DeezerRadio {
  id: number;
  title: string;
  description?: string;
  share?: string;
  picture: string;
  picture_small: string;
  picture_medium: string;
  picture_big: string;
  picture_xl: string;
  tracklist?: string;
  md5_image?: string;
  type: "radio";
}

export interface DeezerRadioGenre {
  id: number;
  title: string;
  radios: DeezerRadio[];
}

/* -------------------------------------------------------------------------- */
/*                                  Editorial                                 */
/* -------------------------------------------------------------------------- */

export interface DeezerEditorial {
  id: number;
  name: string;
  picture: string;
  picture_small: string;
  picture_medium: string;
  picture_big: string;
  picture_xl: string;
  type: "editorial";
}

/** La selección editorial devuelve álbumes (`type: "album"`). */
export type DeezerEditorialSelectionItem = DeezerAlbum;

/* -------------------------------------------------------------------------- */
/*                                  Podcasts                                  */
/* -------------------------------------------------------------------------- */

export interface DeezerPodcast {
  id: number;
  title: string;
  description?: string;
  available?: boolean;
  fans?: number;
  link?: string;
  share?: string;
  picture?: string;
  picture_small?: string;
  picture_medium?: string;
  picture_big?: string;
  picture_xl?: string;
  type: "podcast";
}

/* -------------------------------------------------------------------------- */
/*                                   Charts                                   */
/* -------------------------------------------------------------------------- */

export interface DeezerChart {
  tracks: DeezerList<DeezerTrack>;
  albums: DeezerList<DeezerAlbum>;
  artists: DeezerList<DeezerArtist>;
  playlists: DeezerList<DeezerPlaylist>;
  podcasts?: DeezerList<DeezerPodcast>;
}

/* -------------------------------------------------------------------------- */
/*                              Infos y opciones                              */
/* -------------------------------------------------------------------------- */

export interface DeezerInfos {
  country_iso: string;
  country: string;
  open: boolean;
  pop: string;
  upload_token: string;
  upload_token_lifetime: number;
  user_token: string | null;
  hosts: {
    stream: string;
    images: string;
  };
  ads: {
    audio?: Record<string, DeezerAdRule>;
    display?: Record<string, DeezerAdRule>;
    big_native_ads_home?: Record<string, { enabled?: boolean }>;
  };
  has_podcasts: boolean;
  /** Ofertas de suscripción (vacío en la mayoría de países). */
  offers: unknown[];
}

export interface DeezerAdRule {
  start?: number;
  interval?: number;
  unit?: string;
}

export interface DeezerOptions {
  streaming: boolean;
  streaming_duration: number;
  offline: boolean;
  hq: boolean;
  ads_display: boolean;
  ads_audio: boolean;
  too_many_devices: boolean;
  can_subscribe: boolean;
  radio_skips: number;
  lossless: boolean;
  preview: boolean;
  radio: boolean;
  type: "options";
}

/* -------------------------------------------------------------------------- */
/*                                  Búsqueda                                  */
/* -------------------------------------------------------------------------- */

export type DeezerSearchResult =
  | DeezerTrack
  | DeezerAlbum
  | DeezerArtist
  | DeezerPlaylist
  | DeezerRadio
  | DeezerUser;
