// Server local para probar `packages/deezer-graphql` desde el navegador.
// El paquete corre acá (Node) porque el navegador no puede mandar la cookie
// del ARL (header prohibido) ni saltarse CORS hacia pipe/auth.deezer.com.
// La web (Vite) solo es la UI y proxyea /api hacia este server.

import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";
import { inspect } from "node:util";
import { createDeezerGraphQLAuth } from "deezer-graphql";
import { createDeezerGwClient, type DeezerGwClient, type GwPageGetResult } from "deezer-gw";
import { getDeezerTokens } from "deezer-arl";

const PORT = Number(process.env.PORT ?? 4010);

interface RunPayload {
  query?: string;
  variables?: string;
  arl?: string;
  wrapRequests?: boolean;
  extraProxy?: string;
}

type LogLevel = "log" | "warn" | "error";
interface LogLine {
  level: LogLevel;
  text: string;
}

interface GwRunPayload {
  mode?: "pageGet" | "call";
  page?: string;
  method?: string;
  payload?: unknown;
  arl?: string;
  wrapRequests?: boolean;
  extraProxy?: string;
  lang?: string;
}

type Auth = ReturnType<typeof createDeezerGraphQLAuth>;

// El paquete cachea el JWT por instancia; reusamos una por combinación de
// settings (ARL + proxy), igual que hace deezer-graphql internamente.
const authCache = new Map<string, Auth>();

function getAuth(arl: string, wrapRequests: boolean, extraProxy: string): Auth {
  const key = `${arl}|${wrapRequests}|${extraProxy}`;
  let auth = authCache.get(key);
  if (!auth) {
    auth = createDeezerGraphQLAuth(arl, {
      proxy: { wrapRequests, extraProxy },
      // Los logs siempre se capturan; la UI decide si mostrarlos.
      showLogs: true,
    });
    authCache.set(key, auth);
  }
  return auth;
}

const gwCache = new Map<string, DeezerGwClient>();

function getGwClient(arl: string, wrapRequests: boolean, extraProxy: string, lang?: string): DeezerGwClient {
  const key = `${arl}|${wrapRequests}|${extraProxy}|${lang ?? ""}`;
  let client = gwCache.get(key);
  if (!client) {
    client = createDeezerGwClient({
      arl,
      proxy: { wrapRequests, extraProxy },
      lang: lang || undefined,
      showLogs: true,
    });
    gwCache.set(key, client);
  }
  return client;
}

// Logs de generación de ARL almacenados por operationId para streaming en tiempo real.
interface ArlGenLog {
  opId: string;
  finished: boolean;
  logs: LogLine[];
  arl?: string;
  error?: string;
  elapsedMs?: number;
}
const arlGenOps = new Map<string, ArlGenLog>();

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

// Captura los console.log/warn/error que emite el paquete durante la
// ejecución (JWT obtenido, retry 401/403, warnings de datos parciales),
// los reenvía a la terminal y los devuelve en la respuesta para la UI.
async function withCapturedLogs<T>(
  fn: () => Promise<T>,
): Promise<{ value?: T; error?: unknown; logs: LogLine[] }> {
  const logs: LogLine[] = [];
  const original = {
    log: console.log.bind(console),
    warn: console.warn.bind(console),
    error: console.error.bind(console),
  };
  const capture =
    (level: LogLevel, write: (...args: unknown[]) => void) =>
    (...args: unknown[]) => {
      write(...args);
      const text = args
        .map((arg) => (typeof arg === "string" ? arg : inspect(arg, { depth: 2, breakLength: 120 })))
        .join(" ");
      logs.push({
        level,
        text: text.length > 4000 ? `${text.slice(0, 4000)}… [truncado]` : text,
      });
    };

  console.log = capture("log", original.log);
  console.warn = capture("warn", original.warn);
  console.error = capture("error", original.error);
  try {
    const value = await fn();
    return { value, logs: logs.slice(-200) };
  } catch (error) {
    return { error, logs: logs.slice(-200) };
  } finally {
    console.log = original.log;
    console.warn = original.warn;
    console.error = original.error;
  }
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function handleRun(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const payload = (JSON.parse((await readBody(req)) || "{}")) as RunPayload;

  if (!payload.query?.trim()) {
    return sendJson(res, 400, { error: "Falta la query GraphQL" });
  }
  if (!payload.arl?.trim()) {
    return sendJson(res, 400, { error: "Falta el ARL (configúralo en ⚙ Configuración)" });
  }

  let variables: Record<string, unknown> = {};
  if (payload.variables?.trim()) {
    try {
      const parsed: unknown = JSON.parse(payload.variables);
      if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("debe ser un objeto JSON");
      }
      variables = parsed as Record<string, unknown>;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return sendJson(res, 400, { error: `Variables inválidas: ${message}` });
    }
  }

  const auth = getAuth(
    payload.arl.trim(),
    payload.wrapRequests ?? true,
    payload.extraProxy ?? "",
  );
  const started = performance.now();
  const { value, error, logs } = await withCapturedLogs(() =>
    auth.run(payload.query!.trim(), variables),
  );
  const elapsedMs = Math.round(performance.now() - started);

  // La respuesta HTTP siempre es 200; el status real de pipe viaja en el
  // body (`status`, tomado de auth.lastResponseStatus) para el chip de la UI.
  sendJson(res, 200, {
    status: auth.lastResponseStatus,
    elapsedMs,
    data: error ? null : value,
    error: error ? (error instanceof Error ? error.message : String(error)) : null,
    logs,
  });
}

async function handleGwRun(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const body = (JSON.parse((await readBody(req)) || "{}")) as GwRunPayload;

  if (!body.arl?.trim()) {
    return sendJson(res, 400, { error: "Falta el ARL (configúralo en ⚙ Configuración)" });
  }

  // gw-light siempre va por el proxy: el catálogo de Deezer depende del país
  // de la IP (p. ej. sin proxy se pierden canales/categorías).
  const client = getGwClient(
    body.arl.trim(),
    true,
    body.extraProxy ?? "",
    body.lang,
  );

  const started = performance.now();
  const { value, error, logs } = await withCapturedLogs(async () => {
    if (body.mode === "call") {
      if (!body.method?.trim()) {
        throw new Error("Falta el método de gw-light (p. ej. 'deezer.getUserData')");
      }
      return client.call(body.method.trim(), body.payload ?? {});
    }

    // Default: pageGet
    if (!body.page?.trim()) {
      throw new Error("Falta la página CMS (p. ej. 'channels/explore/explore-tab')");
    }
    return client.pageGet({
      PAGE: body.page.trim(),
      VERSION: "2.5",
      LANG: body.lang?.startsWith("es") ? "es" : "en",
      OPTIONS: ["deeplink_newsandentertainment", "deeplink_subscribeoffer"],
    });
  });
  const elapsedMs = Math.round(performance.now() - started);

  sendJson(res, 200, {
    status: 200,
    elapsedMs,
    data: error ? null : value,
    error: error ? (error instanceof Error ? error.message : String(error)) : null,
    session: error ? null : client.session,
    logs,
  });
}

async function handleGenerateArl(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const body = (JSON.parse((await readBody(req)) || "{}")) as { opId?: string };
  const opId = body.opId ?? randomUUID();

  arlGenOps.set(opId, { opId, finished: false, logs: [] });

  // Enviar headers SSE primero para que el cliente empiece a recibir datos
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });

  const send = (data: unknown) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  const started = performance.now();
  try {
    const { value, error, logs } = await withCapturedLogs(() => getDeezerTokens());
    const elapsedMs = Math.round(performance.now() - started);

    arlGenOps.set(opId, {
      opId,
      finished: true,
      logs,
      arl: error ? undefined : value?.arl,
      error: error ? (error instanceof Error ? error.message : String(error)) : undefined,
      elapsedMs,
    });
    send({ finished: true, arl: error ? undefined : value?.arl, error, elapsedMs, logs });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    arlGenOps.set(opId, { opId, finished: true, logs: [], error: message, elapsedMs: Math.round(performance.now() - started) });
    send({ finished: true, error: message, logs: [] });
  } finally {
    // Eliminar después de un breve retraso para permitir la última lectura del cliente
    setTimeout(() => arlGenOps.delete(opId), 60_000);
    res.end();
  }
}

async function handleGetArlLogs(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? "", `http://${req.headers.host}`);
  const opId = url.searchParams.get("opId");
  if (!opId) return sendJson(res, 400, { error: "Falta opId" });

  const op = arlGenOps.get(opId);
  if (!op) return sendJson(res, 404, { error: "Operación no encontrada o expirada" });

  sendJson(res, 200, { finished: op.finished, arl: op.arl, error: op.error, elapsedMs: op.elapsedMs, logs: op.logs });
}

const server = createServer((req, res) => {
  const path = req.url?.split("?")[0] ?? "";
  if (req.method === "POST" && path === "/api/run") {
    handleRun(req, res).catch((error) => {
      const message = error instanceof Error ? error.message : String(error);
      sendJson(res, 500, { error: `Error interno del server: ${message}` });
    });
    return;
  }
  if (req.method === "POST" && path === "/api/gw") {
    handleGwRun(req, res).catch((error) => {
      const message = error instanceof Error ? error.message : String(error);
      sendJson(res, 500, { error: `Error interno del server: ${message}` });
    });
    return;
  }
  if (req.method === "POST" && path === "/api/generate-arl") {
    handleGenerateArl(req, res).catch((error) => {
      const message = error instanceof Error ? error.message : String(error);
      sendJson(res, 500, { error: `Error interno del server: ${message}` });
    });
    return;
  }
  if (req.method === "GET" && path === "/api/arl-logs") {
    handleGetArlLogs(req, res).catch((error) => {
      const message = error instanceof Error ? error.message : String(error);
      sendJson(res, 500, { error: `Error interno del server: ${message}` });
    });
    return;
  }
  sendJson(res, 404, {
    error: "Ruta no encontrada. POST /api/run, POST /api/gw o GET /api/arl-logs",
  });
});

server.listen(PORT, () => {
  console.log(`▶ deezer-graphql API escuchando en http://localhost:${PORT} (POST /api/run)`);
});
