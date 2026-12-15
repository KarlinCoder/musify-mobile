/**
 * Cookie jar mínimo para clientes HTTP que corren fuera del navegador.
 * Absorbe los `set-cookie` de las respuestas y serializa el header `Cookie`.
 */
export class CookieJar {
  private readonly cookies = new Map<string, string>();

  set(name: string, value: string): void {
    this.cookies.set(name, value);
  }

  get(name: string): string | undefined {
    return this.cookies.get(name);
  }

  has(name: string): boolean {
    return this.cookies.has(name);
  }

  delete(name: string): void {
    this.cookies.delete(name);
  }

  clear(): void {
    this.cookies.clear();
  }

  /** Lee uno o varios headers `set-cookie` (axios los entrega como array). */
  absorb(setCookie: string | string[] | undefined | null): void {
    if (!setCookie) return;
    const list = Array.isArray(setCookie) ? setCookie : [setCookie];
    for (const cookie of list) {
      const pair = cookie.split(";")[0] ?? "";
      const index = pair.indexOf("=");
      if (index <= 0) continue;
      this.cookies.set(pair.slice(0, index).trim(), pair.slice(index + 1).trim());
    }
  }

  /** Header `Cookie` listo para usar, o `undefined` si el jar está vacío. */
  header(): string | undefined {
    if (!this.cookies.size) return undefined;
    return [...this.cookies].map(([name, value]) => `${name}=${value}`).join("; ");
  }
}
