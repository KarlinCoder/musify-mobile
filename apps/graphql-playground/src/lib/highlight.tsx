/* Coloreo de JSON (mismo criterio que usaba la pantalla de testing de mobile). */

type Token = { text: string; color: string };

const JSON_COLORS = {
  key: "#7dd3fc", // claves: celeste
  string: "#98c379", // strings: verde
  number: "#f78c6c", // números: naranja
  literal: "#c792ea", // true/false/null: violeta
  punctuation: "#8a8a8a", // {} [] , :
  base: "#d4d4d4", // espacios/saltos
} as const;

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
      tokens.push({ text: text.slice(lastIndex, match.index), color: baseColor });
    }
    tokens.push({ text: match[0], color: tokenColorOf(match) });
    lastIndex = re.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push({ text: text.slice(lastIndex), color: baseColor });
  }

  return tokens;
}

export function JsonHighlighted({ json }: { json: string }) {
  const tokens = tokenize(json, JSON_TOKEN_RE.source, jsonColorOf, JSON_COLORS.base);
  return (
    <pre className="font-mono text-[13px] break-all whitespace-pre-wrap leading-5">
      {tokens.map((token, index) => (
        <span key={index} style={{ color: token.color }}>
          {token.text}
        </span>
      ))}
    </pre>
  );
}

export function statusColor(status: number | null): string {
  if (status === null) return "#8a8a8a";
  if (status >= 200 && status < 300) return "#98c379";
  if (status >= 400) return "#f87171";
  return "#fbbf24";
}
