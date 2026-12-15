export class GwError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = this.constructor.name;
  }
}

export class GwAuthError extends GwError {}

export class GwNetworkError extends GwError {}
