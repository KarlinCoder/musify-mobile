/**
 * Custom error classes for the lyrics CLI
 */

export class LyricsError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly detail: string | null = null,
  ) {
    super(message);
    this.name = "LyricsError";
  }
}

export class ConfigError extends LyricsError {
  constructor(message: string, detail: string | null = null) {
    super("CONFIG", message, detail);
    this.name = "ConfigError";
  }
}

export class DeezerError extends LyricsError {
  constructor(code: string, message: string, detail: string | null = null) {
    super(code, message, detail);
    this.name = "DeezerError";
  }
}

export class LrclibError extends LyricsError {
  constructor(code: string, message: string, detail: string | null = null) {
    super(code, message, detail);
    this.name = "LrclibError";
  }
}

export class UsageError extends LyricsError {
  constructor(message: string) {
    super("USAGE", message);
    this.name = "UsageError";
  }
}