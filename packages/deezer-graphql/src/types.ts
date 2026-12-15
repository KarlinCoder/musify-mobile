export interface ProxyOptions {
  wrapRequests?: boolean;
  extraProxy?: string;
}

export interface DeezerGraphQLOptions {
  proxy?: ProxyOptions;
  showLogs?: boolean;
}
