import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { print } from "graphql";
import { createDeezerClient } from "deezer-sdk";
import { GetHomeDataDocument } from "@/graphql/generated/index";
import { downloadTrack, type Progress } from "deezer-downloader";

// ARL temporal de la cuenta de prueba (misma que la Home usa mientras no
// se retome el flujo real de `getDeezerTokens`).
const TEMP_ARL =
  "e5ddfc0a92b78b9e49f5330961d30b14e0742b29224ac5e12502409b26cef4bf20911ebe98454ace45ee9a3f5a189e05c2954caf592b6d7d08fec217389071947ebfe7a980dea48452649e1ad155e1a68801c285b2bbe66772c44042b74a9894";

const TEST_TRACK_ID = "528330431"; // Whatever It Takes - Imagine Dragons

/* ------------------------------------------------------------------ */
/* Estilo del código (respuesta JSON coloreada)                        */
/* ------------------------------------------------------------------ */

const CODE_FONT = { fontFamily: "Spotify-Mono", fontSize: 13, lineHeight: 19 };

type Token = { text: string; color: string };

function tokenize(
  text: string,
  regexSource: string,
  tokenColorOf: (match: RegExpExecArray) => string,
  baseColor: string,
): Token[] {
  const tokens: Token[] = [];
  const re = new RegExp(regexSource, "g");
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = re.exec(text))) {
    if (match.index > lastIndex) {
      tokens.push({
        text: text.slice(lastIndex, match.index),
        color: baseColor,
      });
    }
    tokens.push({ text: match[0], color: tokenColorOf(match) });
    lastIndex = re.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push({ text: text.slice(lastIndex), color: baseColor });
  }

  return tokens;
}

/* ------------------- Coloreo de JSON (respuesta) ------------------- */

const JSON_COLORS = {
  key: "#7dd3fc", // claves: celeste
  string: "#98c379", // strings: verde
  number: "#f78c6c", // números: naranja
  literal: "#c792ea", // true/false/null: violeta
  punctuation: "#8a8a8a", // {} [] , :
  base: "#d4d4d4", // espacios/saltos
};

const JSON_TOKEN_RE =
  /("(?:\\.|[^"\\])*")(\s*:)|("(?:\\.|[^"\\])*")|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[{}[\],]/g;

function jsonColorOf(match: RegExpExecArray): string {
  if (match[1]) return JSON_COLORS.key;
  if (match[2]) return JSON_COLORS.punctuation;
  if (match[3]) return JSON_COLORS.string;
  const text = match[0];
  if (/^(?:true|false|null)$/.test(text)) return JSON_COLORS.literal;
  if (/^-?\d/.test(text)) return JSON_COLORS.number;
  return JSON_COLORS.punctuation;
}

function JsonHighlighted({ json }: { json: string }) {
  const tokens = tokenize(
    json,
    JSON_TOKEN_RE.source,
    jsonColorOf,
    JSON_COLORS.base,
  );
  return (
    <Text style={CODE_FONT}>
      {tokens.map((token, index) => (
        <Text key={index} style={{ color: token.color }}>
          {token.text}
        </Text>
      ))}
    </Text>
  );
}

function statusColor(status: number | null): string {
  if (status === null) return "#8a8a8a";
  if (status >= 200 && status < 300) return "#98c379";
  if (status >= 400) return "#f87171";
  return "#fbbf24";
}

/* ------------------------------------------------------------------ */
/* Pantalla                                                            */
/* ------------------------------------------------------------------ */

export default function TestingScreen() {
  const router = useRouter();

  const [queryText, setQueryText] = useState(print(GetHomeDataDocument));
  const [result, setResult] = useState("");
  const [running, setRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);
  const [status, setStatus] = useState<number | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<Progress | null>(null);
  const [downloadResult, setDownloadResult] = useState<string>("");

  const runQuery = async () => {
    setRunning(true);
    setResult("");
    setStatus(null);
    const startedAt = performance.now();

    try {
      const client = createDeezerClient(TEMP_ARL, {
        proxy: { wrapRequests: true },
        showLogs: true,
      });
      const response = await client.run(queryText);

      setResult(JSON.stringify(response, null, 2));
      setStatus(client.lastResponseStatus);
      setElapsedMs(Math.round(performance.now() - startedAt));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setResult(`❌ ${message}`);
      setElapsedMs(Math.round(performance.now() - startedAt));
    } finally {
      setRunning(false);
    }
  };

  const runDownload = async () => {
    setDownloading(true);
    setDownloadProgress(null);
    setDownloadResult("");
    const startedAt = performance.now();

    try {
      const result = await downloadTrack(TEST_TRACK_ID, {
        arl: TEMP_ARL,
        useProxy: true,
        onProgress: (progress) => {
          setDownloadProgress(progress);
        },
      });

      const elapsed = Math.round(performance.now() - startedAt);
      setDownloadResult(`✅ Descargado en ${elapsed}ms\n${JSON.stringify(result, null, 2)}`);
    } catch (error) {
      const elapsed = Math.round(performance.now() - startedAt);
      const message = error instanceof Error ? error.message : String(error);
      setDownloadResult(`❌ Error en ${elapsed}ms: ${message}`);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 gap-3 bg-background-dark p-4 pb-30"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView>
        <View className="flex-row items-center justify-between">
          <Pressable
            onPress={() => router.back()}
            className="rounded-full bg-[#333333] px-4 py-2"
          >
            <Text className="text-[13px] font-spotify-medium text-white">
              ← Volver
            </Text>
          </Pressable>
          <Text className="text-lg font-spotify-bold text-white">
            GraphQL Testing
          </Text>
        </View>

        {/* Editor de query (texto blanco simple) */}
        <TextInput
          value={queryText}
          onChangeText={setQueryText}
          multiline
          className="min-h-32 rounded-xl bg-black/40 px-3 py-2 font-spotify-mono text-sm text-white"
          selectionColor="#1d9bf0"
          placeholder="Pega tu query GraphQL..."
          placeholderTextColor="#666666"
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
        />

        <Pressable
          onPress={runQuery}
          disabled={running || !queryText.trim()}
          className="items-center rounded-full bg-primary px-4 py-3 disabled:opacity-50"
        >
          <Text className="text-[13px] font-spotify-bold text-black">
            {running ? "Ejecutando..." : "Enviar query"}
          </Text>
        </Pressable>

        <View className="gap-2">
          <Pressable
            onPress={runDownload}
            disabled={downloading}
            className="items-center rounded-full bg-green-600 px-4 py-3 disabled:opacity-50"
          >
            <Text className="text-[13px] font-spotify-bold text-black">
              {downloading ? "Descargando..." : "🔽 Probar descarga track 528330431"}
            </Text>
          </Pressable>

          {downloading && downloadProgress && (
            <View className="bg-white/5 rounded-xl p-4 gap-2">
              <Text className="font-spotify-medium text-white">
                Fase: {downloadProgress.phase}
                {downloadProgress.phase === "downloading" && downloadProgress.percent != null && (
                  <> — Progreso: {downloadProgress.percent.toFixed(1)}%</>
                )}
                {downloadProgress.phase === "decrypting" && downloadProgress.progress != null && (
                  <> — Descifrando: {downloadProgress.progress.toFixed(1)}%</>
                )}
              </Text>
              {downloadProgress.downloaded != null && downloadProgress.total != null && (
                <Text className="text-white/60 text-sm">
                  {downloadProgress.downloaded} / {downloadProgress.total} bytes
                </Text>
              )}
              {downloadProgress.phase === "downloading" && downloadProgress.percent != null && (
                <View className="bg-white/10 rounded-full h-2 overflow-hidden">
                  <View
                    className="bg-primary h-full rounded-full"
                    style={{ width: `${downloadProgress.percent}%` }}
                  />
                </View>
              )}
            </View>
          )}

          {downloadResult && (
            <View className="bg-white/5 rounded-xl p-4">
              <Text className="font-spotify-mono text-xs text-white">{downloadResult}</Text>
            </View>
          )}
        </View>

        {result && (
          <View className="flex-row items-center gap-2">
            <View className="rounded-full bg-white/10 px-3 py-1">
              <Text className="font-spotify-mono text-xs text-text-muted">
                ⏱ {elapsedMs ?? "—"} ms
              </Text>
            </View>
            <View className="rounded-full bg-white/10 px-3 py-1">
              <Text
                className="font-spotify-mono text-xs"
                style={{ color: statusColor(status) }}
              >
                HTTP {status ?? "n/a"}
              </Text>
            </View>
          </View>
        )}

        <View className="flex-1 rounded-xl border border-white/20 bg-black/40 p-3">
          <ScrollView>
            {result ? (
              <JsonHighlighted json={result} />
            ) : (
              <Text className="font-spotify-mono text-xs text-text-muted">
                {running
                  ? "Ejecutando query..."
                  : "La respuesta aparecerá acá (coloreada, con tiempo y status)"}
              </Text>
            )}
          </ScrollView>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
