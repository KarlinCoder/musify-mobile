export interface DeezerPublicErrorOptions extends ErrorOptions {
  /** Tipo de error de Deezer (`DataException`, `OAuthException`, ...). */
  type?: string;
  /** Código numérico de Deezer (800 = sin datos, 600 = query inválida). */
  code?: number;
  /** Estado HTTP de la respuesta. */
  status?: number;
  /** Ruta solicitada, útil para depurar. */
  path?: string;
}

/** Error devuelto por la API pública de Deezer. */
export class DeezerPublicError extends Error {
  readonly type?: string;
  readonly code?: number;
  readonly status?: number;
  readonly path?: string;

  constructor(message: string, options: DeezerPublicErrorOptions = {}) {
    super(message, options);
    this.name = this.constructor.name;
    this.type = options.type;
    this.code = options.code;
    this.status = options.status;
    this.path = options.path;
  }
}

/** Fallo de red o del proxy, no un error de negocio de Deezer. */
export class DeezerPublicNetworkError extends DeezerPublicError {}
