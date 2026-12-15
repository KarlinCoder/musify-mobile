import type { AuthContext } from "./types";
import { wrapWithProxy } from "shared";

const PIPE_ENDPOINT = "https://pipe.deezer.com/api";
const USER_AGENT = "Deezer/5.30.230 (Android 13; SM-G991B)";

interface ProxyOptions {
  useProxy: boolean;
  extraProxy?: string;
}

/**
 * Crea fetch autenticado con ARL (deezer-sdk style: JWT via auth.deezer.com/login/arl)
 */
export function createDeezerClient(arl: string, options: ProxyOptions = { useProxy: true }) {
  const { useProxy, extraProxy } = options;
  const jar = new Map<string, string>([["arl", arl]]);
  let jwt = "";
  let jwtExpiresAt: number | null = null;
  const refreshMarginSeconds = 30;
  let authLock: Promise<void> = Promise.resolve();

  const invalidateJwt = () => {
    jwt = "";
    jwtExpiresAt = null;
  };

  const hasValidJwt = () => {
    if (!jwt || jwtExpiresAt === null) return false;
    const now = Date.now() / 1000;
    return now < jwtExpiresAt - refreshMarginSeconds;
  };

  const decodeExp = (token: string): number | null => {
    try {
      const payload = token.split(".")[1];
      if (!payload) return null;
      const claims = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
      return claims?.exp ?? null;
    } catch {
      return null;
    }
  };

  const getJwt = async (): Promise<string> => {
    if (hasValidJwt()) return jwt;

    const currentLock = authLock;
    let releaseLock: () => void = () => {};
    authLock = new Promise((resolve) => {
      releaseLock = resolve;
    });

    try {
      await currentLock;

      if (hasValidJwt()) return jwt;

      const authUrl = "https://auth.deezer.com/login/arl?jo=p&rto=c&i=c";
      const finalUrl = useProxy ? wrapWithProxy(authUrl, extraProxy) : authUrl;

      const response = await fetch(finalUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "),
          "User-Agent": USER_AGENT,
        },
      });

      const data = await response.json();
      if (!data?.jwt) throw new Error("No JWT received from Deezer auth");

      jwt = data.jwt;
      jwtExpiresAt = decodeExp(jwt);
      return jwt;
    } finally {
      releaseLock();
    }
  };

  const getAuthorizationHeader = async (): Promise<string> => {
    return `Bearer ${await getJwt()}`;
  };

  const applyProxy = (url: string) => (useProxy ? wrapWithProxy(url, extraProxy) : url);

  return {
    async fetch(url: string, init: RequestInit = {}): Promise<Response> {
      const headers = new Headers(init.headers);
      headers.set("Cookie", [...jar].map(([k, v]) => `${k}=${v}`).join("; "));
      headers.set("Authorization", await getAuthorizationHeader());
      headers.set("User-Agent", USER_AGENT);
      headers.set("Accept", "application/json");
      headers.set("Content-Type", "application/json");

      const finalUrl = applyProxy(url);

      const response = await fetch(finalUrl, {
        ...init,
        headers,
        credentials: "include",
      });

      const setCookie = response.headers.get("set-cookie");
      if (setCookie) {
        for (const raw of setCookie.split(",")) {
          const [pair] = raw.split(";");
          const i = pair.indexOf("=");
          if (i > 0) {
            jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
          }
        }
      }

      return response;
    },
    getJwt,
    getAuthorizationHeader,
  };
}

/**
 * Login con ARL → obtiene apiToken y licenseToken (deemix credentials flow via deezer.getUserData)
 */
export async function login(arl: string, options: ProxyOptions = { useProxy: true }): Promise<AuthContext> {
  const authFetch = createDeezerClient(arl, options);

  const sessionQuery = `
    query GetSession {
      deezer {
        getUserData(input: 3) {
          checkForm
          USER {
            OPTIONS {
              license_token
            }
          }
        }
      }
    }
  `;

  const response = await authFetch.fetch(PIPE_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: sessionQuery }),
  });

  if (!response.ok) {
    throw new Error(`Session query failed: ${response.status}`);
  }

  const sessionRes = await response.json() as {
    data?: {
      deezer: {
        getUserData: {
          checkForm: string;
          USER: { OPTIONS: { license_token: string } };
        };
      };
    };
    errors?: Array<{ message: string }>;
  };

  if (sessionRes.errors?.length) {
    throw new Error(sessionRes.errors.map(e => e.message).join("; "));
  }

  const apiToken = sessionRes.data?.deezer.getUserData.checkForm;
  const licenseToken = sessionRes.data?.deezer.getUserData.USER.OPTIONS.license_token;

  if (!apiToken || !licenseToken) {
    throw new Error("ARL inválido o expirado: no se obtuvo apiToken/licenseToken");
  }

  const cookies = new Map<string, string>([["arl", arl]]);

  return { apiToken, licenseToken, cookies };
}

/**
 * Cliente GraphQL autenticado listo para queries (usa apiToken como Bearer)
 */
export function createAuthenticatedClient(auth: AuthContext, options: ProxyOptions = { useProxy: true }) {
  const { useProxy, extraProxy } = options;
  const jar = new Map(auth.cookies);

  const applyProxy = (url: string) => (useProxy ? wrapWithProxy(url, extraProxy) : url);

  return {
    async request<TData>(query: string, variables: Record<string, unknown> = {}): Promise<TData> {
      const headers = new Headers();
      headers.set("Cookie", [...jar].map(([k, v]) => `${k}=${v}`).join("; "));
      headers.set("Authorization", `Bearer ${auth.apiToken}`);
      headers.set("User-Agent", USER_AGENT);
      headers.set("Accept", "application/json");
      headers.set("Content-Type", "application/json");

      const finalUrl = applyProxy(PIPE_ENDPOINT);

      const response = await fetch(finalUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({ query, variables }),
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error(`GraphQL request failed: ${response.status}`);
      }

      const data = await response.json() as {
        data?: TData;
        errors?: Array<{ message: string }>;
      };

      if (data.errors?.length) {
        throw new Error(data.errors.map(e => e.message).join("; "));
      }

      return data.data as TData;
    },
  };
}