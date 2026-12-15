import { Buffer } from "buffer";
import { CryptoDigestAlgorithm, digestStringAsync } from "expo-crypto";

const BLOWFISH_SECRET = "g4el58wc0zvf9na1";
const IV = Buffer.from([0, 1, 2, 3, 4, 5, 6, 7]);
const BLOCK_BYTES = 2048;
const STRIPE_BYTES = 6144; // 2048 * 3
const READ_BYTES = STRIPE_BYTES * 64; // ~384 KB

/**
 * Genera clave Blowfish para un trackId (deemix generateBlowfishKey)
 */
export async function generateBlowfishKey(trackId: string | number): Promise<string> {
  const hash = await digestStringAsync(CryptoDigestAlgorithm.MD5, String(trackId));
  let key = "";
  for (let i = 0; i < 16; i++) {
    key += String.fromCharCode(
      hash.charCodeAt(i) ^ hash.charCodeAt(i + 16) ^ BLOWFISH_SECRET.charCodeAt(i)
    );
  }
  return key;
}

/**
 * Descifra un chunk de 2048 bytes con Blowfish CBC (deemix decryptChunk)
 */
export function decryptChunk(chunk: Buffer, blowfishKey: string): Buffer {
  const cipher = createBlowfishDecipher(blowfishKey);
  return Buffer.concat([cipher.update(chunk), cipher.final()]);
}

/**
 * Crea un decipher Blowfish CBC con IV fijo
 */
function createBlowfishDecipher(key: string) {
  return new BlowfishDecipher(key);
}

/**
 * Blowfish CBC decipher implementación pura (basada en deemix blowfish.cjs)
 */
class BlowfishDecipher {
  private readonly P: number[] = new Array(18);
  private readonly S: number[][] = [new Array(256), new Array(256), new Array(256), new Array(256)];
  private readonly iv: Buffer;
  private buffer: Buffer = Buffer.alloc(0);

  constructor(key: string) {
    this.iv = IV;
    this.initKey(key);
  }

  private initKey(key: string) {
    const ORIG_P = [
      0x243f6a88, 0x85a308d3, 0x13198a2e, 0x03707344,
      0xa4093822, 0x299f31d0, 0x082efa98, 0xec4e6c89,
      0x452821e6, 0x38d01377, 0xbe5466cf, 0x34e90c6c,
      0xc0ac29b7, 0xc97c50dd, 0x3f84d5b5, 0xb5470917,
      0x9216d5d9, 0x8979fb1b,
    ];

    const ORIG_S = [
      [0xd1310ba6, 0x98dfb5ac, 0x2ffd72db, 0xd01adfb7, 0xb8e1afed, 0x6a267e96, 0xba7c9045, 0xf12c7f99,
       0x24a19947, 0xb3916cf7, 0x0801f2e2, 0x858efc16, 0x636920d8, 0x71574e69, 0xa458fea3, 0xf4933d7e],
      [0x0d95748f, 0x728eb658, 0x718bcd58, 0x82154aee, 0x7b54a41d, 0xc25a59b5, 0x9c30d539, 0x2af26013,
       0xc5d1b023, 0x286085f0, 0xca417918, 0xb8db38ef, 0x8e79dcb0, 0x603a180e, 0x6c9e0e8b, 0xb01e8a3e],
      [0xd71577c1, 0xbd314b27, 0x78af2fda, 0x55605c60, 0xe65525f3, 0xaa55ab94, 0x57489862, 0x63e81440,
       0x55ca396a, 0x2aab10b6, 0xb4cc5c34, 0x1141e8ce, 0xa15486af, 0x7c72e993, 0xb3ee1411, 0x636fbc2a],
      [0x2ba9c55d, 0x741831f6, 0xce5c3e16, 0x9b87931e, 0xafd6ba33, 0x6c24cf5c, 0x7a325381, 0x28958677,
       0x3b8f4898, 0x6b4bb9af, 0xc4bfe81b, 0x66282193, 0x61d809cc, 0xfb21a991, 0x487cac60, 0x5dec8032],
    ];

    for (let i = 0; i < 18; i++) this.P[i] = ORIG_P[i];
    for (let s = 0; s < 4; s++) {
      for (let i = 0; i < 256; i++) this.S[s][i] = ORIG_S[s][i];
    }

    const keyBytes = Buffer.from(key, "binary");
    let j = 0;
    for (let i = 0; i < 18; i++) {
      let data = 0;
      for (let k = 0; k < 4; k++) {
        data = (data << 8) | keyBytes[(j + k) % keyBytes.length];
      }
      this.P[i] ^= data;
      j = (j + 4) % keyBytes.length;
    }

    let datal = 0;
    let datar = 0;
    for (let i = 0; i < 18; i += 2) {
      [datal, datar] = this.encryptBlock(datal, datar);
      this.P[i] = datal;
      this.P[i + 1] = datar;
    }
    for (let s = 0; s < 4; s++) {
      for (let i = 0; i < 256; i += 2) {
        [datal, datar] = this.encryptBlock(datal, datar);
        this.S[s][i] = datal;
        this.S[s][i + 1] = datar;
      }
    }
  }

  private encryptBlock(l: number, r: number): [number, number] {
    for (let i = 0; i < 16; i++) {
      l ^= this.P[i];
      r ^= this.F(l);
      [l, r] = [r, l];
    }
    [l, r] = [r, l];
    r ^= this.P[16];
    l ^= this.P[17];
    return [l, r];
  }

  private F(x: number): number {
    const a = (x >>> 24) & 0xff;
    const b = (x >>> 16) & 0xff;
    const c = (x >>> 8) & 0xff;
    const d = x & 0xff;
    let y = this.S[0][a] + this.S[1][b];
    y ^= this.S[2][c];
    y += this.S[3][d];
    return y >>> 0;
  }

  private decryptBlock(l: number, r: number): [number, number] {
    for (let i = 17; i > 1; i--) {
      l ^= this.P[i];
      r ^= this.F(l);
      [l, r] = [r, l];
    }
    [l, r] = [r, l];
    r ^= this.P[1];
    l ^= this.P[0];
    return [l, r];
  }

  update(data: Buffer): Buffer {
    this.buffer = Buffer.concat([this.buffer, data]);
    const output: Buffer[] = [];

    while (this.buffer.length >= 8) {
      const block = this.buffer.subarray(0, 8);
      this.buffer = this.buffer.subarray(8);

      const l = block.readUInt32BE(0);
      const r = block.readUInt32BE(4);
      const [dl, dr] = this.decryptBlock(l, r);

      const out = Buffer.alloc(8);
      out.writeUInt32BE(dl, 0);
      out.writeUInt32BE(dr, 4);
      output.push(out);
    }

    return Buffer.concat(output);
  }

  final(): Buffer {
    return this.buffer;
  }
}

/**
 * MD5 hash usando expo-crypto
 */
export async function md5Async(data: string): Promise<string> {
  return digestStringAsync(CryptoDigestAlgorithm.MD5, data);
}

/**
 * Descifra archivo completo stripe a stripe (deemix streamTrack logic)
 */
export async function decryptFile(
  source: { readBytes: (size: number) => Uint8Array },
  destination: { writeBytes: (data: Uint8Array) => void },
  sourceSize: number,
  key: string,
  onProgress?: (progress: number) => void
): Promise<void> {
  let pending = Buffer.alloc(0);
  let processed = 0;
  let isStart = true;

  const fix = (chunk: Buffer): Buffer => {
    if (isStart && chunk[0] === 0 && chunk.subarray(4, 8).toString() !== "ftyp") {
      let i = 0;
      while (i < chunk.length && chunk[i] === 0) i++;
      isStart = false;
      return chunk.subarray(i);
    }
    isStart = false;
    return chunk;
  };

  while (true) {
    const raw = source.readBytes(READ_BYTES);
    if (!raw.length) break;

    const buffer = pending.length
      ? Buffer.concat([pending, Buffer.from(raw)])
      : Buffer.from(raw);

    const parts: Buffer[] = [];
    let offset = 0;

    for (; buffer.length - offset >= STRIPE_BYTES; offset += STRIPE_BYTES) {
      const encryptedBlock = buffer.subarray(offset, offset + BLOCK_BYTES);
      const plainBlock = buffer.subarray(offset + BLOCK_BYTES, offset + STRIPE_BYTES);

      const decrypted = decryptChunk(Buffer.from(encryptedBlock), key);
      parts.push(decrypted, plainBlock);

      processed += STRIPE_BYTES;

      if (onProgress) {
        onProgress(Math.min(100, (processed / sourceSize) * 100));
      }
    }

    pending = Buffer.from(buffer.subarray(offset));

    if (parts.length) {
      destination.writeBytes(fix(Buffer.concat(parts)));
    }
  }

  if (pending.length) {
    const tail =
      pending.length >= BLOCK_BYTES
        ? Buffer.concat([
            decryptChunk(Buffer.from(pending.subarray(0, BLOCK_BYTES)), key),
            pending.subarray(BLOCK_BYTES),
          ])
        : pending;
    destination.writeBytes(fix(tail));
    processed += pending.length;
  }

  onProgress?.(100);
}