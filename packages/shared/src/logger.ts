export type LogLevel = "log" | "warn" | "error";

export interface Logger {
  log: (...args: unknown[]) => void;
  warn: (...args: unknown[]) => void;
  error: (...args: unknown[]) => void;
}

/**
 * Logger con prefijo de scope que se puede apagar con `enabled`.
 * Los playgrounds capturan `console.*`, así que respetamos esa vía.
 */
export function createLogger(enabled: boolean, scope: string): Logger {
  const write = (level: LogLevel) => (...args: unknown[]) => {
    if (!enabled) return;
    console[level](`[${scope}]`, ...args);
  };

  return {
    log: write("log"),
    warn: write("warn"),
    error: write("error"),
  };
}
