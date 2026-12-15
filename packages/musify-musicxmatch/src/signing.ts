/**
 * Request signing for Musixmatch's web API.
 *
 * The public website does not use an API key: every call to
 * `https://www.musixmatch.com/ws/1.1/*` is signed with an HMAC-SHA256 of the
 * full URL plus the current UTC date (`YYYYMMDD`). The client key is embedded
 * (obfuscated) in the website bundle.
 *
 * This module implements SHA-256, HMAC-SHA256, UTF-8 encoding and base64 in
 * plain JavaScript so it works in React Native/Hermes without `node:crypto`.
 */

/** Client key used by the musixmatch.com web client. */
export const DEFAULT_CLIENT_KEY = "f27d192cc41faa61080eed882c261089";

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

/** UTF-8 encodes a string (surrogate pairs handled, lone surrogates replaced). */
export function utf8Encode(input: string): Uint8Array {
  const bytes: number[] = [];

  for (let index = 0; index < input.length; index += 1) {
    let code = input.charCodeAt(index);

    if (code >= 0xd800 && code <= 0xdbff) {
      const next = input.charCodeAt(index + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
        index += 1;
      } else {
        code = 0xfffd;
      }
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      code = 0xfffd;
    }

    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0x10000) {
      bytes.push(
        0xe0 | (code >> 12),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    } else {
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    }
  }

  return new Uint8Array(bytes);
}

/** SHA-256 digest of a byte array. */
export function sha256(data: Uint8Array): Uint8Array {
  const hash = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
    0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLength = data.length * 8;
  const paddedLength = Math.ceil((data.length + 9) / 64) * 64;
  const buffer = new Uint8Array(paddedLength);
  buffer.set(data);
  buffer[data.length] = 0x80;

  const view = new DataView(buffer.buffer);
  view.setUint32(paddedLength - 8, Math.floor(bitLength / 0x100000000));
  view.setUint32(paddedLength - 4, bitLength >>> 0);

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let t = 0; t < 16; t += 1) {
      w[t] = view.getUint32(offset + t * 4);
    }
    for (let t = 16; t < 64; t += 1) {
      const prev15 = w[t - 15] ?? 0;
      const prev2 = w[t - 2] ?? 0;
      const s0 = rotr(prev15, 7) ^ rotr(prev15, 18) ^ (prev15 >>> 3);
      const s1 = rotr(prev2, 17) ^ rotr(prev2, 19) ^ (prev2 >>> 10);
      w[t] = ((w[t - 16] ?? 0) + s0 + (w[t - 7] ?? 0) + s1) >>> 0;
    }

    let a = hash[0] ?? 0;
    let b = hash[1] ?? 0;
    let c = hash[2] ?? 0;
    let d = hash[3] ?? 0;
    let e = hash[4] ?? 0;
    let f = hash[5] ?? 0;
    let g = hash[6] ?? 0;
    let h = hash[7] ?? 0;

    for (let t = 0; t < 64; t += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + (K[t] ?? 0) + (w[t] ?? 0)) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    hash[0] = ((hash[0] ?? 0) + a) >>> 0;
    hash[1] = ((hash[1] ?? 0) + b) >>> 0;
    hash[2] = ((hash[2] ?? 0) + c) >>> 0;
    hash[3] = ((hash[3] ?? 0) + d) >>> 0;
    hash[4] = ((hash[4] ?? 0) + e) >>> 0;
    hash[5] = ((hash[5] ?? 0) + f) >>> 0;
    hash[6] = ((hash[6] ?? 0) + g) >>> 0;
    hash[7] = ((hash[7] ?? 0) + h) >>> 0;
  }

  const digest = new Uint8Array(32);
  const digestView = new DataView(digest.buffer);
  for (let index = 0; index < 8; index += 1) {
    digestView.setUint32(index * 4, hash[index] ?? 0);
  }
  return digest;
}

/** HMAC-SHA256 of a message with the given key. */
export function hmacSha256(
  key: string | Uint8Array,
  message: string | Uint8Array,
): Uint8Array {
  const keyBytes = typeof key === "string" ? utf8Encode(key) : key;
  const messageBytes = typeof message === "string" ? utf8Encode(message) : message;

  const blockSize = 64;
  const keyBlock = new Uint8Array(blockSize);
  if (keyBytes.length > blockSize) {
    keyBlock.set(sha256(keyBytes));
  } else {
    keyBlock.set(keyBytes);
  }

  const inner = new Uint8Array(blockSize + messageBytes.length);
  for (let index = 0; index < blockSize; index += 1) {
    inner[index] = (keyBlock[index] ?? 0) ^ 0x36;
  }
  inner.set(messageBytes, blockSize);

  const innerHash = sha256(inner);
  const outer = new Uint8Array(blockSize + innerHash.length);
  for (let index = 0; index < blockSize; index += 1) {
    outer[index] = (keyBlock[index] ?? 0) ^ 0x5c;
  }
  outer.set(innerHash, blockSize);

  return sha256(outer);
}

const BASE64_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** Standard base64 encoding (with padding) of a byte array. */
export function base64Encode(data: Uint8Array): string {
  let output = "";

  for (let index = 0; index < data.length; index += 3) {
    const byte0 = data[index] ?? 0;
    const byte1 = data[index + 1];
    const byte2 = data[index + 2];

    output += BASE64_ALPHABET.charAt(byte0 >> 2);
    output += BASE64_ALPHABET.charAt(
      ((byte0 & 0x03) << 4) | ((byte1 ?? 0) >> 4),
    );
    output +=
      byte1 === undefined
        ? "="
        : BASE64_ALPHABET.charAt(
            ((byte1 & 0x0f) << 2) | ((byte2 ?? 0) >> 6),
          );
    output +=
      byte2 === undefined ? "=" : BASE64_ALPHABET.charAt(byte2 & 0x3f);
  }

  return output;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * Signs a Musixmatch web API URL.
 *
 * Mirrors the website implementation:
 *   signature = base64(HMAC-SHA256(clientKey, normalizedUrl + YYYYMMDD))
 * The `signature` / `signature_protocol` params are removed before signing and
 * appended afterwards.
 */
export function signUrl(
  input: string,
  clientKey: string = DEFAULT_CLIENT_KEY,
  now: Date = new Date(),
): string {
  const url = new URL(input);

  // Same normalization the web client applies before signing: spaces become
  // `+` and the query is rebuilt from URLSearchParams.
  url.search = `?${url.searchParams.toString()}`;
  url.searchParams.delete("signature");
  url.searchParams.delete("signature_protocol");

  const date = `${now.getUTCFullYear()}${pad2(now.getUTCMonth() + 1)}${pad2(
    now.getUTCDate(),
  )}`;
  const signature = base64Encode(
    hmacSha256(clientKey, `${url.toString()}${date}`),
  );

  url.searchParams.set("signature", signature);
  url.searchParams.set("signature_protocol", "sha256");

  return url.toString();
}
