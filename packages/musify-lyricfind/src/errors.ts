/**
 * Custom error classes for musify-lyricfind.
 *
 * Errors carry a stable `code` (used by the CLI for exit codes and by
 * callers to branch on failure modes) plus a human `detail` line.
 */

export class LyricFindError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly detail: string | null = null,
  ) {
    super(message);
    this.name = "LyricFindError";
  }
}

/** Bad/missing configuration (e.g. no resolver, bad options). */
export class ConfigError extends LyricFindError {
  constructor(message: string, detail: string | null = null) {
    super("CONFIG", message, detail);
    this.name = "ConfigError";
  }
}

/** Network / proxy / HTTP failure reaching LyricFind or the resolver. */
export class NetworkError extends LyricFindError {
  constructor(code: string, message: string, detail: string | null = null) {
    super(code, message, detail);
    this.name = "NetworkError";
  }
}

/** Invalid caller input (bad ISRC, bad query). */
export class UsageError extends LyricFindError {
  constructor(message: string, detail: string | null = null) {
    super("USAGE", message, detail);
    this.name = "UsageError";
  }
}

/** The search returned nothing usable for the given ISRC. */
export class NoMatchError extends LyricFindError {
  constructor(message: string, detail: string | null = null) {
    super("NO_MATCH", message, detail);
    this.name = "NoMatchError";
  }
}

/**
 * A method was called that needs credentials that were not provided.
 *
 * Option 3 ships without credentials, so full-lyrics retrieval always
 * throws this until the caller plugs in a LyricFind `apiKey`/`displayKey`
 * or a cookie `token`.
 */
export class AuthRequiredError extends LyricFindError {
  /** What the caller must supply to make this call succeed. */
  public readonly requires: string[];

  constructor(message: string, requires: string[], detail: string | null = null) {
    super("AUTH_REQUIRED", message, detail);
    this.name = "AuthRequiredError";
    this.requires = requires;
  }
}
