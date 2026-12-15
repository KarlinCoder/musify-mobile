export interface ProxyOptions {
  /** Envuelve cada request HTTP en el proxy de Musify. */
  wrapRequests?: boolean;
  /** Proxy HTTP extra opcional. */
  extraProxy?: string;
}
