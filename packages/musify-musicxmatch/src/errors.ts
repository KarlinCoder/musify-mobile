/**
 * Custom error classes for musify-musicxmatch
 */

export class MusicxmatchError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly detail: string | null = null,
  ) {
    super(message);
    this.name = "MusicxmatchError";
  }
}

export class ConfigError extends MusicxmatchError {
  constructor(message: string, detail: string | null = null) {
    super("CONFIG", message, detail);
    this.name = "ConfigError";
  }
}

export class NetworkError extends MusicxmatchError {
  constructor(code: string, message: string, detail: string | null = null) {
    super(code, message, detail);
    this.name = "NetworkError";
  }
}

export class UsageError extends MusicxmatchError {
  constructor(message: string) {
    super("USAGE", message);
    this.name = "UsageError";
  }
}