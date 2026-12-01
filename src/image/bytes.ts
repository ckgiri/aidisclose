export type Bytes = Uint8Array;

export const toBytes = (input: Uint8Array | ArrayBuffer): Bytes => (input instanceof Uint8Array ? input : new Uint8Array(input));

const enc = new TextEncoder();
const dec = new TextDecoder("utf-8", { fatal: false });
const latin = new TextDecoder("latin1");

export const utf8 = (s: string): Bytes => enc.encode(s);
export const fromUtf8 = (b: Bytes): string => dec.decode(b);
export const fromLatin1 = (b: Bytes): string => latin.decode(b);
export const ascii = (b: Bytes, start: number, len: number) => String.fromCharCode(...b.subarray(start, start + len));

export function concat(parts: Bytes[]): Bytes {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

export const u32be = (b: Bytes, o: number) => ((b[o]! << 24) | (b[o + 1]! << 16) | (b[o + 2]! << 8) | b[o + 3]!) >>> 0;
export const u32le = (b: Bytes, o: number) => (b[o]! | (b[o + 1]! << 8) | (b[o + 2]! << 16) | (b[o + 3]! << 24)) >>> 0;
export const u16be = (b: Bytes, o: number) => (b[o]! << 8) | b[o + 1]!;

export function be32(n: number): Bytes {
  return new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
}
export function le32(n: number): Bytes {
  return new Uint8Array([n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]);
}
export function le24(n: number): Bytes {
  return new Uint8Array([n & 255, (n >>> 8) & 255, (n >>> 16) & 255]);
}

/** Index of `needle` (ASCII) in `hay`, or -1. */
export function indexOfAscii(hay: Bytes, needle: string, from = 0): number {
  const n = needle.length;
  const first = needle.charCodeAt(0);
  outer: for (let i = from; i <= hay.length - n; i++) {
    if (hay[i] !== first) continue;
    for (let j = 1; j < n; j++) if (hay[i + j] !== needle.charCodeAt(j)) continue outer;
    return i;
  }
  return -1;
}

let crcTable: Uint32Array | undefined;
/** CRC-32 as used by PNG. */
export function crc32(data: Bytes): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = crcTable[(c ^ data[i]!) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
