/**
 * Descifrado Blowfish CBC (estilo deemix)
 * Compatible con Hermes JS xd
 */

import { Buffer } from "buffer";
import { CryptoDigestAlgorithm, digestStringAsync } from "expo-crypto";
import { BLOCK_BYTES, STRIPE_BYTES, READ_BYTES } from "./http";
import { Progress } from "./types";

const Blowfish = require("./blowfish.cjs");

const SECRET = "g4el58wc0zvf9na1";
const IV = Buffer.from([0, 1, 2, 3, 4, 5, 6, 7]);

/**
 * Genera clave Blowfish desde track ID (algoritmo deemix)
 */
export async function generateBlowfishKey(
  trackId: string | number,
): Promise<string> {
  console.log(`🔑 [decrypt] Generando clave Blowfish para track ${trackId}...`);
  const hash = await digestStringAsync(
    CryptoDigestAlgorithm.MD5,
    String(trackId),
  );
  console.log(`🔑 [decrypt] MD5 hash: ${hash}`);
  let key = "";
  for (let i = 0; i < 16; i++) {
    key += String.fromCharCode(
      hash.charCodeAt(i) ^ hash.charCodeAt(i + 16) ^ SECRET.charCodeAt(i),
    );
  }
  console.log(
    `✅ [decrypt] Clave Blowfish generada (${key.length} chars): ${key.slice(0, 10)}...`,
  );
  return key;
}

/**
 * Crea la cipher una sola vez por canción.
 *
 * Antes se instanciaba un `new Blowfish(key, ...)` por bloque de 2 KB (~5000
 * veces para una MP3 de 30 MB). El constructor ejecuta el key-schedule completo
 * de Blowfish (~2050 block-encryptions + copias de los P/S arrays), lo cual era
 * el principal cuello de botella del pipeline de descifrado.
 *
 * Como `_decodeCBC` arranca siempre desde el IV fijo y el esquema
 * BF_CBC_STRIPE descifra cada bloque de 2 KB de forma independiente, reusar la
 * cipher (con `setIv` una vez) produce exactamente el mismo resultado.
 */
function createCipher(key: string): any {
  const cipher = new Blowfish(key, Blowfish.MODE.CBC, Blowfish.PADDING.NULL);
  cipher.setIv(IV);
  return cipher;
}

/**
 * Descifra un bloque de 2048 bytes con una cipher ya inicializada.
 */
function decryptBlock(block: Uint8Array, cipher: any): Buffer {
  return Buffer.from(cipher.decode(block, Blowfish.TYPE.UINT8_ARRAY));
}

/**
 * Arregla el header MP4/FLAC si viene con padding nulo inicial
 */
function fixHeader(
  chunk: Uint8Array,
  isStart: { current: boolean },
): Uint8Array {
  // Si ya es un Buffer, no volver a copiarlo.
  const view: Buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
  if (
    isStart.current &&
    view[0] === 0 &&
    view.subarray(4, 8).toString() !== "ftyp"
  ) {
    let i = 0;
    while (i < view.length && view[i] === 0) i++;
    if (i > 0) {
      console.log(
        `🔧 [decrypt] Header fix: eliminado ${i} bytes de padding nulo inicial`,
      );
    }
    isStart.current = false;
    return view.subarray(i);
  }
  isStart.current = false;
  return view;
}

/**
 * Generador asíncrono para descifrar chunks en streaming (estilo deemix)
 */
export async function* decryptStreamGenerator(
  source: AsyncIterable<Uint8Array>,
  key: string,
  signal?: AbortSignal,
): AsyncGenerator<Uint8Array, void, unknown> {
  // La clave es constante para toda la canción: el key-schedule se paga UNA sola vez.
  const cipher = createCipher(key);

  let modifiedStream = Buffer.alloc(0);
  const isStart = { current: true };

  // Acumulamos la salida descifrada y rendimos en lotes de ~READ_BYTES
  // (~384 KB) para minimizar las llamadas al bridge de escritura en el
  // consumidor (antes: ~5000 llamadas de 6 KB; ahora: ~80 llamadas de ~384 KB).
  const outParts: Buffer[] = [];
  let outLen = 0;
  const pushOut = (piece: Uint8Array | Buffer) => {
    const buf: Buffer = Buffer.isBuffer(piece) ? piece : Buffer.from(piece);
    outParts.push(buf);
    outLen += buf.length;
  };

  for await (const chunk of source) {
    if (signal?.aborted) throw new Error("Descarga cancelada");

    modifiedStream = Buffer.concat([modifiedStream, Buffer.from(chunk)]);

    while (modifiedStream.length >= STRIPE_BYTES) {
      if (signal?.aborted) throw new Error("Descarga cancelada");

      const decryptedChunk = Buffer.concat([
        decryptBlock(modifiedStream.subarray(0, BLOCK_BYTES), cipher),
        modifiedStream.subarray(BLOCK_BYTES, STRIPE_BYTES),
      ]);

      pushOut(fixHeader(decryptedChunk, isStart));
      // Copiar el resto (no ver view) para liberar el backing buffer grande.
      modifiedStream = Buffer.from(modifiedStream.subarray(STRIPE_BYTES));

      if (outLen >= READ_BYTES) {
        yield Buffer.concat(outParts, outLen);
        outParts.length = 0;
        outLen = 0;
      }
    }
  }

  // Tail final
  if (modifiedStream.length > 0) {
    let tail: Buffer;
    if (modifiedStream.length >= BLOCK_BYTES) {
      tail = Buffer.concat([
        decryptBlock(modifiedStream.subarray(0, BLOCK_BYTES), cipher),
        modifiedStream.subarray(BLOCK_BYTES),
      ]);
    } else {
      tail = modifiedStream;
    }
    pushOut(fixHeader(tail, isStart));
  }
  if (outLen > 0) {
    yield Buffer.concat(outParts, outLen);
  }
}
