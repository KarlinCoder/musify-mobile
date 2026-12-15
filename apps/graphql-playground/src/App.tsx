import { useEffect, useState, type KeyboardEvent } from "react";
import { JsonHighlighted, statusColor } from "./lib/highlight";

/* ------------------------------------------------------------------ */
/* Config y presets                                                    */
/* ------------------------------------------------------------------ */

// ARL temporal de la cuenta de prueba (la misma que usa mobile mientras no
// se retome el flujo real de `getDeezerTokens`). Es editable en la UI y se
// persiste en localStorage.
const TEMP_ARL =
  "e5ddfc0a92b78b9e49f5330961d30b14e0742b29224ac5e12502409b26cef4bf20911ebe98454ace45ee9a3f5a189e05c2954caf592b6d7d08fec217389071947ebfe7a980dea48452649e1ad155e1a68801c285b2bbe66772c44042b74a9894";

const TRACK_QUERY = `{
  track(trackId: "675343142") {
    id
    title
    duration
    isExplicit
    popularity
    album {
      id
      displayTitle
      cover {
        urls(pictureRequest: { width: 264, height: 264 })
      }
    }
  }
}`;

const ALBUM_QUERY = `{
  album(albumId: "302127") {
    id
    displayTitle
    cover {
      urls(pictureRequest: { width: 264, height: 264 })
    }
    tracksCount
    tracks(first: 5) {
      edges {
        node {
          id
          title
          duration
        }
      }
    }
  }
}`;

const ARTIST_QUERY = `{
  artist(artistId: "27") {
    id
    name
    fansCount
    nbAlbums
    picture(pictureRequest: { width: 264, height: 264 }) {
      urls(pictureRequest: { width: 264, height: 264 })
    }
  }
}`;

const SEARCH_QUERY = `{
  search(query: "daft punk") {
    results {
      tracks(first: 5) {
        edges {
          node {
            id
            title
          }
        }
      }
    }
  }
}`;

const PRESETS: Array<{ label: string; query: string }> = [
  { label: "Track", query: TRACK_QUERY },
  { label: "Álbum", query: ALBUM_QUERY },
  { label: "Artista", query: ARTIST_QUERY },
  { label: "Búsqueda", query: SEARCH_QUERY },
];

// Presets de page.get (rutas CMS populares)
const GW_PAGE_PRESETS: Array<{ label: string; payload: unknown }> = [
  { label: "Explorar", payload: { PAGE: "channels/explore/explore-tab" } },
  { label: "Rap", payload: { PAGE: "channels/rap" } },
  { label: "Electrónica", payload: { PAGE: "channels/electronic" } },
  { label: "Home feed", payload: { PAGE: "home/home-feed" } },
];

// Presets de call genérico
const CALL_METHODS = [
  "deezer.getUserData",
  "artist.getData",
  "album.getData",
  "playlist.getData",
  "channel.getData",
  "user.getHistory",
];

/* ------------------------------------------------------------------ */
/* Tipos + persistencia                                                */
/* ------------------------------------------------------------------ */

interface Settings {
  arl: string;
  wrapRequests: boolean;
  extraProxy: string;
  showLogs: boolean;
  lang: string;
}

type LogLevel = "log" | "warn" | "error";
interface LogLine {
  level: LogLevel;
  text: string;
}

interface RunResult {
  status: number | null;
  elapsedMs: number | null;
  data: unknown;
  error: string | null;
  session: { userId: number } | null;
  logs: LogLine[];
}

const SETTINGS_KEY = "playground.settings";
const QUERY_KEY = "playground.query";
const VARIABLES_KEY = "playground.variables";
const ENGINE_KEY = "playground.engine";
const GW_MODE_KEY = "playground.gwMode";

function loadSettings(): Settings {
  const fallback: Settings = {
    arl: TEMP_ARL,
    wrapRequests: true,
    extraProxy: "",
    showLogs: true,
    lang: "es-ES,es;q=0.9",
  };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? { ...fallback, ...(JSON.parse(raw) as Partial<Settings>) } : fallback;
  } catch {
    return fallback;
  }
}

function logColorClass(level: LogLevel): string {
  if (level === "error") return "text-red-400";
  if (level === "warn") return "text-amber-400";
  return "text-text-muted";
}

/* ------------------------------------------------------------------ */
/* Pantalla                                                            */
/* ------------------------------------------------------------------ */

export default function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [query, setQuery] = useState(() => localStorage.getItem(QUERY_KEY) ?? TRACK_QUERY);
  const [variables, setVariables] = useState(() => localStorage.getItem(VARIABLES_KEY) ?? "");
  const [running, setRunning] = useState(false);
  const [generatingArl, setGeneratingArl] = useState(false);
  const [arlOpId, setArlOpId] = useState<string | null>(null);
  const [arlModalLogs, setArlModalLogs] = useState<LogLine[]>([]);
  const [arlModalError, setArlModalError] = useState<string | null>(null);
  const [arlModalElapsed, setArlModalElapsed] = useState<number | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [logsOpen, setLogsOpen] = useState(true);

  // Engine selector + gw submode
  type Engine = "graphql" | "gw";
  type GwMode = "pageGet" | "call";
  const [engine, setEngine] = useState<Engine>(() => (localStorage.getItem(ENGINE_KEY) as Engine) ?? "graphql");
  const [gwMode, setGwMode] = useState<GwMode>(() => (localStorage.getItem(GW_MODE_KEY) as GwMode) ?? "pageGet");
  const [gwPage, setGwPage] = useState("channels/explore/explore-tab");
  const [gwMethod, setGwMethod] = useState(CALL_METHODS[0]);
  const [gwPayload, setGwPayload] = useState("{}");

  useEffect(() => { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); }, [settings]);
  useEffect(() => { localStorage.setItem(QUERY_KEY, query); }, [query]);
  useEffect(() => { localStorage.setItem(VARIABLES_KEY, variables); }, [variables]);
  useEffect(() => { localStorage.setItem(ENGINE_KEY, engine); }, [engine]);
  useEffect(() => { localStorage.setItem(GW_MODE_KEY, gwMode); }, [gwMode]);

  const generateNewArl = async () => {
    const opId = crypto.randomUUID();
    setGeneratingArl(true);
    setArlOpId(opId);
    setArlModalLogs([]);
    setArlModalError(null);
    setArlModalElapsed(null);

    // Polling cada segundo hasta que termine la operación (timeout 120 s)
    let polls = 0;
    const MAX_POLLS = 120;
    const interval = setInterval(async () => {
      polls++;
      try {
        const r = await fetch(`/api/arl-logs?opId=${encodeURIComponent(opId)}`);
        if (!r.ok) return; // aún no disponible o expiró
        const data = await r.json() as { finished: boolean; arl?: string; error?: string; elapsedMs?: number; logs?: LogLine[] };
        if (data.elapsedMs != null) setArlModalElapsed(data.elapsedMs);
        if (data.logs?.length) {
          const fixed = data.logs.map((l) =>
            l.text.startsWith("[*]") ? { ...l, level: ("log" as const) } : l,
          );
          setArlModalLogs((prev) => [...prev, ...fixed]);
        }
        if (data.error && !data.finished) setArlModalError(data.error);
        if (data.finished) {
          clearInterval(interval);
          setGeneratingArl(false);
          setArlOpId(null);
          if (data.arl) {
            const newArl = data.arl;
            setSettings((s) => ({ ...s, arl: newArl }));
          }
        } else if (polls >= MAX_POLLS) {
          clearInterval(interval);
          setGeneratingArl(false);
          setArlOpId(null);
          setArlModalError("Tiempo de espera agotado al generar la cuenta.");
        }
      } catch {
        clearInterval(interval);
        setGeneratingArl(false);
        setArlOpId(null);
        setArlModalError("Error de red al generar ARL.");
      }
    }, 1000);
  };

  const runQuery = async () => {
    setRunning(true);
    const started = performance.now();
    try {
      if (engine === "gw") {
        const body: Record<string, unknown> = {
          arl: settings.arl.trim(),
          // gw-light siempre usa proxy para evitar el filtrado geográfico.
          wrapRequests: true,
          extraProxy: settings.extraProxy.trim(),
          lang: settings.lang,
          mode: gwMode,
        };
        if (gwMode === "pageGet") {
          body["page"] = gwPage;
        } else {
          body["method"] = gwMethod;
          try { body["payload"] = JSON.parse(gwPayload || "{}"); } catch { /* keep undefined */ }
        }
        const response = await fetch("/api/gw", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const payload = (await response.json()) as RunResult;
        payload.elapsedMs = Math.round(performance.now() - started);
        setResult(payload);
        if (settings.showLogs) setLogsOpen(true);
      } else {
        const response = await fetch("/api/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query,
            variables,
            arl: settings.arl.trim(),
            wrapRequests: settings.wrapRequests,
            extraProxy: settings.extraProxy.trim(),
          }),
        });
        const payload = (await response.json()) as RunResult;
        payload.elapsedMs = Math.round(performance.now() - started);
        setResult(payload);
        if (settings.showLogs) setLogsOpen(true);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setResult({
        status: null,
        elapsedMs: Math.round(performance.now() - started),
        data: null,
        error: `No se pudo contactar el server local (¿está corriendo?): ${message}`,
        session: null,
        logs: [],
      });
    } finally {
      setRunning(false);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      if (!running && query.trim()) void runQuery();
    }
  };

  const dataText =
    result && result.data !== null && result.data !== undefined
      ? typeof result.data === "string"
        ? result.data
        : JSON.stringify(result.data, null, 2)
      : null;

  const graphQLErrors =
    result && result.data && typeof result.data === "object" && "errors" in result.data
      ? ((result.data as { errors?: unknown[] }).errors ?? [])
      : [];

  return (
    <div className="mx-auto flex min-h-screen max-w-4xl flex-col gap-3 p-4">
      {/* Header */}
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-text">Deezer API Playground</h1>
          <p className="text-xs text-text-muted">
            {engine === "graphql"
              ? "pipe.deezer.com · corre sobre packages/deezer-graphql"
              : "www.deezer.com/ajax/gw-light.php · corre sobre packages/deezer-gw"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSettingsOpen((open) => !open)}
          className="rounded-full bg-white/10 px-4 py-2 text-[13px] font-medium text-white hover:bg-white/20"
        >
          {settingsOpen ? "Cerrar config" : "⚙ Configuración"}
        </button>
      </header>

      {/* Config */}
      {settingsOpen && (
        <section className="flex flex-col gap-3 rounded-xl border border-white/10 bg-black/40 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-text-muted">ARL</span>
            <button
              type="button"
              onClick={() => void generateNewArl()}
              disabled={generatingArl}
              className="rounded-full bg-primary/20 px-3 py-1 text-xs font-medium text-primary hover:bg-primary/30 disabled:opacity-50"
            >
              {generatingArl ? "Generando cuenta temporal..." : "✨ Generar nuevo ARL"}
            </button>
          </div>
          <label className="flex flex-col gap-1">
            <textarea
              value={settings.arl}
              onChange={(event) => setSettings((s) => ({ ...s, arl: event.target.value }))}
              rows={2}
              spellCheck={false}
              className="resize-y rounded-lg bg-black/60 p-2 font-mono text-xs break-all text-text outline-none"
            />
          </label>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-sm text-text">
              <input
                type="checkbox"
                checked={engine === "gw" ? true : settings.wrapRequests}
                disabled={engine === "gw"}
                onChange={(event) => setSettings((s) => ({ ...s, wrapRequests: event.target.checked }))}
                className="accent-primary"
              />
              {engine === "gw" ? "Proxy wrapper (siempre activo para gw-light)" : "Proxy wrapper"}
            </label>
            <label className="flex items-center gap-2 text-sm text-text">
              <input
                type="checkbox"
                checked={settings.showLogs}
                onChange={(event) => setSettings((s) => ({ ...s, showLogs: event.target.checked }))}
                className="accent-primary"
              />
              Mostrar logs
            </label>
            <label className="flex min-w-56 flex-1 flex-col gap-1">
              <span className="text-xs text-text-muted">extraProxy (opcional)</span>
              <input
                value={settings.extraProxy}
                onChange={(event) => setSettings((s) => ({ ...s, extraProxy: event.target.value }))}
                placeholder="https://user:pass@host:port"
                spellCheck={false}
                className="rounded-lg bg-black/60 px-2 py-1.5 font-mono text-xs text-text outline-none"
              />
            </label>
          </div>
          {engine === "gw" && (
            <label className="flex flex-col gap-1">
              <span className="text-xs text-text-muted">Accept-Language header</span>
              <input
                value={settings.lang}
                onChange={(event) => setSettings((s) => ({ ...s, lang: event.target.value }))}
                placeholder="es-ES,es;q=0.9"
                spellCheck={false}
                className="rounded-lg bg-black/60 px-2 py-1.5 font-mono text-xs text-text outline-none"
              />
            </label>
          )}
          <p className="text-[11px] text-text-muted">
            Se guarda en el localStorage de este navegador. Las requests salen del server Node local:
            el navegador no puede mandar la cookie del ARL ni saltarse CORS.
          </p>
        </section>
      )}

      {/* Engine toggle */}
      <div className="flex items-center gap-2">
        <span className="text-xs text-text-muted">Motor:</span>
        {(
          [
            { key: "graphql", label: "GraphQL (pipe.deezer.com)" },
            { key: "gw", label: "Gw-light (page.get / call)" },
          ] as const
        ).map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => setEngine(key)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              engine === key ? "bg-primary text-black" : "bg-white/10 text-text hover:bg-white/20"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* GraphQL section */}
      {engine === "graphql" && (
        <>
          {/* Presets */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-text-muted">Presets:</span>
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setQuery(preset.query)}
                className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white hover:bg-white/20"
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Editor */}
          <textarea
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onKeyDown}
            spellCheck={false}
            rows={14}
            className="w-full resize-y rounded-xl border border-white/10 bg-black/40 p-3 font-mono text-sm text-text outline-none focus:border-primary/60"
          />

          {/* Variables */}
          <div className="flex flex-col gap-1">
            <span className="text-xs text-text-muted">Variables JSON (opcional)</span>
            <textarea
              value={variables}
              onChange={(event) => setVariables(event.target.value)}
              spellCheck={false}
              rows={2}
              placeholder='{"trackId": "675343142"}'
              className="w-full resize-y rounded-xl border border-white/10 bg-black/40 p-3 font-mono text-xs text-text outline-none focus:border-primary/60"
            />
          </div>

          {/* Run */}
          <button
            type="button"
            onClick={() => void runQuery()}
            disabled={running || !query.trim()}
            className="rounded-full bg-primary px-6 py-2.5 text-sm font-bold text-black disabled:opacity-50"
          >
            {running ? "Ejecutando..." : "Enviar query (Ctrl+Enter)"}
          </button>
        </>
      )}

      {/* Gw-light section */}
      {engine === "gw" && (
        <>
          {/* Submode toggle */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-text-muted">Modo:</span>
            {(
              [
                { key: "pageGet", label: "page.get" },
                { key: "call", label: "call genérico" },
              ] as const
            ).map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => setGwMode(key)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  gwMode === key ? "bg-primary/80 text-black" : "bg-white/10 text-text hover:bg-white/20"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* page.get presets + input */}
          {gwMode === "pageGet" && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-text-muted">Páginas CMS:</span>
                {GW_PAGE_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setGwPage(String((p.payload as Record<string, unknown>)["PAGE"]))}
                    className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white hover:bg-white/20"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-text-muted">Ruta de página</span>
                <input
                  value={gwPage}
                  onChange={(event) => setGwPage(event.target.value)}
                  spellCheck={false}
                  placeholder="channels/explore/explore-tab"
                  className="rounded-lg bg-black/60 px-3 py-2 font-mono text-xs text-text outline-none focus:border-primary/60"
                />
              </div>
            </>
          )}

          {/* call presets + inputs */}
          {gwMode === "call" && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-text-muted">Métodos:</span>
                {CALL_METHODS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setGwMethod(m)}
                    className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white hover:bg-white/20"
                  >
                    {m}
                  </button>
                ))}
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-text-muted">Método gw-light</span>
                <input
                  value={gwMethod}
                  onChange={(event) => setGwMethod(event.target.value)}
                  spellCheck={false}
                  placeholder="deezer.getUserData"
                  className="rounded-lg bg-black/60 px-3 py-2 font-mono text-xs text-text outline-none focus:border-primary/60"
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-text-muted">Payload JSON</span>
                <textarea
                  value={gwPayload}
                  onChange={(event) => setGwPayload(event.target.value)}
                  spellCheck={false}
                  rows={3}
                  placeholder="{}"
                  className="w-full resize-y rounded-xl border border-white/10 bg-black/40 p-3 font-mono text-xs text-text outline-none focus:border-primary/60"
                />
              </div>
            </>
          )}

          {/* Run */}
          <button
            type="button"
            onClick={() => void runQuery()}
            disabled={running}
            className="rounded-full bg-primary/90 px-6 py-2.5 text-sm font-bold text-black disabled:opacity-50"
          >
            {running ? "Ejecutando..." : "Ejecutar gw-call"}
          </button>
        </>
      )}

      {/* Chips */}
      {result && (
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-3 py-1 font-mono text-xs ${
              engine === "gw" ? "bg-emerald-500/20 text-emerald-300" : "bg-white/10 text-text-muted"
            }`}
          >
            {engine === "gw" ? "gw-light" : "graphql"}
          </span>
          <span className="rounded-full bg-white/10 px-3 py-1 font-mono text-xs text-text-muted">
            ⏱ {result.elapsedMs ?? "—"} ms
          </span>
          <span
            className="rounded-full bg-white/10 px-3 py-1 font-mono text-xs"
            style={{ color: statusColor(result.status) }}
          >
            HTTP {result.status ?? "n/a"}
          </span>
          {engine === "gw" && result.session?.userId === 0 && (
              <span className="rounded-full bg-amber-500/20 px-3 py-1 font-mono text-xs text-amber-400">
                ⚠ Sesión invitado — el ARL parece expirado
              </span>
            )}
          {graphQLErrors.length > 0 && (
            <span className="rounded-full bg-white/10 px-3 py-1 font-mono text-xs text-amber-400">
              ⚠ {graphQLErrors.length} error(es) GraphQL
            </span>
          )}
        </div>
      )}

      {/* Resultado */}
      <section className="min-h-24 rounded-xl border border-white/10 bg-black/40 p-3">
        {result?.error ? (
          <p className="font-mono text-xs break-all text-red-400">❌ {result.error}</p>
        ) : dataText ? (
          <div className="max-h-[55vh] overflow-auto">
            <JsonHighlighted json={dataText} />
          </div>
        ) : (
          <p className="font-mono text-xs text-text-muted">
            {running
              ? engine === "gw" ? "Ejecutando gw-call..." : "Ejecutando query..."
              : "La respuesta aparecerá acá (coloreada, con tiempo y status)"}
          </p>
        )}
      </section>

      {/* Logs del paquete (showLogs) */}
      {settings.showLogs && result && result.logs.length > 0 && (
        <section className="flex flex-col gap-2 rounded-xl border border-white/10 bg-black/60 p-3">
          <button
            type="button"
            onClick={() => setLogsOpen((open) => !open)}
            className="text-left text-xs font-medium text-text-muted hover:text-text"
          >
            {logsOpen ? "▾" : "▸"} Logs del paquete ({result.logs.length})
          </button>
          {logsOpen && (
            <div className="max-h-56 overflow-auto font-mono text-xs">
              {result.logs.map((line, index) => (
                <p key={index} className={`break-all whitespace-pre-wrap ${logColorClass(line.level)}`}>
                  {line.text}
                </p>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Modal de generación de ARL en tiempo real */}
      {generatingArl && arlOpId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <div className="flex w-full max-w-xl flex-col gap-3 rounded-2xl border border-white/10 bg-gray-950 p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Generando cuenta Deezer…</h2>
              <span className="animate-pulse rounded-full bg-primary/20 px-2 py-0.5 text-[11px] font-mono text-primary">
                ⏳ {(arlModalElapsed ?? 0) / 1000 | 0}s
              </span>
            </div>
            <div className="max-h-72 overflow-auto rounded-lg bg-black/60 p-3 font-mono text-xs leading-relaxed">
              {[
                { level: "log" as const, text: "> Conectando con servicio autolog…" },
                ...arlModalLogs,
              ].map((line, i) => (
                <p key={i} className={`break-all ${logColorClass(line.level)}`}>{line.text}</p>
              ))}
              {!arlModalError && arlModalElapsed == null && (
                <p className="text-text-muted animate-pulse">● esperando logs…</p>
              )}
              {arlModalError && (
                <p className="mt-1 break-all font-semibold text-red-400">❌ {arlModalError}</p>
              )}
            </div>
            <p className="text-[11px] text-text-muted">
              Esto crea una cuenta temporal de Deezer y obtiene su ARL. Puede tardar 30–90 s.
              Al terminar el ARL se copiará automáticamente en la configuración.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
