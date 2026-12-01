import { ascii, be32, concat, crc32, fromLatin1, fromUtf8, indexOfAscii, le24, le32, u16be, u32be, u32le, utf8, type Bytes } from "./bytes.js";

export type Format = "jpeg" | "png" | "webp";

export function detectFormat(b: Bytes): Format | undefined {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b.length > 8 && b[0] === 0x89 && ascii(b, 1, 3) === "PNG") return "png";
  if (b.length > 12 && ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") return "webp";
  return undefined;
}

/** What an image file holds that matters for disclosure. */
export interface ImageMeta {
  format: Format;
  xmp?: string;
  /** A C2PA manifest store (Content Credentials) is present. */
  c2pa: boolean;
  /** The raw C2PA bytes, decoded loosely, for searching. */
  c2paText?: string;
  /** PNG text chunks (tEXt, iTXt, uncompressed), by keyword. */
  text: Record<string, string>;
}

// ---------------------------------------------------------------- JPEG

const XMP_HEADER = "http://ns.adobe.com/xap/1.0/\0";

function jpegSegments(b: Bytes) {
  const segs: { marker: number; start: number; dataStart: number; end: number }[] = [];
  let o = 2;
  while (o + 4 <= b.length && b[o] === 0xff) {
    const marker = b[o + 1]!;
    if (marker === 0xd9 || marker === 0xda) break; // end of image, or start of scan: metadata comes before
    if (marker >= 0xd0 && marker <= 0xd7) {
      o += 2;
      continue;
    }
    const len = u16be(b, o + 2);
    if (len < 2) break;
    segs.push({ marker, start: o, dataStart: o + 4, end: o + 2 + len });
    o += 2 + len;
  }
  return segs;
}

function readJpeg(b: Bytes): ImageMeta {
  const meta: ImageMeta = { format: "jpeg", c2pa: false, text: {} };
  const c2pa: string[] = [];
  for (const s of jpegSegments(b)) {
    const data = b.subarray(s.dataStart, s.end);
    if (s.marker === 0xe1 && ascii(data, 0, XMP_HEADER.length) === XMP_HEADER) meta.xmp = fromUtf8(data.subarray(XMP_HEADER.length));
    // C2PA lives in APP11 JUMBF boxes, labelled "c2pa".
    if (s.marker === 0xeb && indexOfAscii(data, "jumb") >= 0) {
      const t = fromLatin1(data);
      if (t.includes("c2pa")) {
        meta.c2pa = true;
        c2pa.push(t);
      }
    }
  }
  if (c2pa.length) meta.c2paText = c2pa.join("");
  return meta;
}

function writeJpeg(b: Bytes, xmp: string): Bytes {
  const payload = concat([utf8(XMP_HEADER), utf8(xmp)]);
  if (payload.length + 2 > 0xffff) throw new RangeError("aidisclose: the XMP data is too large for a JPEG segment.");
  const segment = concat([new Uint8Array([0xff, 0xe1, ((payload.length + 2) >> 8) & 255, (payload.length + 2) & 255]), payload]);
  const segs = jpegSegments(b);
  const existing = segs.find((s) => s.marker === 0xe1 && ascii(b.subarray(s.dataStart, s.end), 0, XMP_HEADER.length) === XMP_HEADER);
  if (existing) return concat([b.subarray(0, existing.start), segment, b.subarray(existing.end)]);
  // Put it after the APP0 (JFIF) and APP1 (Exif) segments at the start, where readers expect it.
  let at = 2;
  for (const s of segs) {
    if (s.marker === 0xe0 || s.marker === 0xe1) at = s.end;
    else break;
  }
  return concat([b.subarray(0, at), segment, b.subarray(at)]);
}

// ---------------------------------------------------------------- PNG

const XMP_KEY = "XML:com.adobe.xmp";

function pngChunks(b: Bytes) {
  const chunks: { type: string; start: number; dataStart: number; end: number; len: number }[] = [];
  let o = 8;
  while (o + 12 <= b.length) {
    const len = u32be(b, o);
    const type = ascii(b, o + 4, 4);
    const end = o + 12 + len;
    if (end > b.length) break;
    chunks.push({ type, start: o, dataStart: o + 8, end, len });
    o = end;
    if (type === "IEND") break;
  }
  return chunks;
}

/** Reads an uncompressed tEXt or iTXt chunk as [keyword, text]. */
function pngText(type: string, data: Bytes): [string, string] | undefined {
  const z = data.indexOf(0);
  if (z < 1) return undefined;
  const key = fromLatin1(data.subarray(0, z));
  if (type === "tEXt") return [key, fromLatin1(data.subarray(z + 1))];
  if (type === "iTXt") {
    if (data[z + 1] !== 0) return undefined; // compressed: skipped
    const lang = data.indexOf(0, z + 3);
    const trans = lang < 0 ? -1 : data.indexOf(0, lang + 1);
    if (trans < 0) return undefined;
    return [key, fromUtf8(data.subarray(trans + 1))];
  }
  return undefined;
}

function readPng(b: Bytes): ImageMeta {
  const meta: ImageMeta = { format: "png", c2pa: false, text: {} };
  for (const c of pngChunks(b)) {
    const data = b.subarray(c.dataStart, c.dataStart + c.len);
    if (c.type === "caBX") {
      meta.c2pa = true;
      meta.c2paText = (meta.c2paText ?? "") + fromLatin1(data);
    } else if (c.type === "tEXt" || c.type === "iTXt") {
      const t = pngText(c.type, data);
      if (!t) continue;
      if (t[0] === XMP_KEY) meta.xmp = t[1];
      else meta.text[t[0]] = t[1];
    }
  }
  return meta;
}

function pngChunk(type: string, data: Bytes): Bytes {
  const typed = concat([utf8(type), data]);
  return concat([be32(data.length), typed, be32(crc32(typed))]);
}

function writePng(b: Bytes, xmp: string): Bytes {
  // iTXt: keyword, 0, compression flag 0, method 0, empty language, 0, empty translated keyword, 0, text
  const data = concat([utf8(XMP_KEY), new Uint8Array([0, 0, 0, 0, 0]), utf8(xmp)]);
  const chunk = pngChunk("iTXt", data);
  const chunks = pngChunks(b);
  const existing = chunks.find((c) => c.type === "iTXt" && pngText("iTXt", b.subarray(c.dataStart, c.dataStart + c.len))?.[0] === XMP_KEY);
  if (existing) return concat([b.subarray(0, existing.start), chunk, b.subarray(existing.end)]);
  const ihdr = chunks.find((c) => c.type === "IHDR");
  if (!ihdr) throw new TypeError("aidisclose: this PNG has no IHDR chunk.");
  return concat([b.subarray(0, ihdr.end), chunk, b.subarray(ihdr.end)]);
}

// ---------------------------------------------------------------- WebP

function webpChunks(b: Bytes) {
  const chunks: { type: string; start: number; dataStart: number; len: number; end: number }[] = [];
  let o = 12;
  while (o + 8 <= b.length) {
    const type = ascii(b, o, 4);
    const len = u32le(b, o + 4);
    const end = o + 8 + len + (len & 1);
    if (o + 8 + len > b.length) break;
    chunks.push({ type, start: o, dataStart: o + 8, len, end: Math.min(end, b.length) });
    o = end;
  }
  return chunks;
}

function readWebp(b: Bytes): ImageMeta {
  const meta: ImageMeta = { format: "webp", c2pa: false, text: {} };
  for (const c of webpChunks(b)) {
    const data = b.subarray(c.dataStart, c.dataStart + c.len);
    if (c.type === "XMP ") meta.xmp = fromUtf8(data);
    if (c.type === "C2PA") {
      meta.c2pa = true;
      meta.c2paText = fromLatin1(data);
    }
  }
  return meta;
}

function riffChunk(type: string, data: Bytes): Bytes {
  return concat([utf8(type), le32(data.length), data, data.length & 1 ? new Uint8Array([0]) : new Uint8Array(0)]);
}

/** Canvas size and alpha of a simple (non-extended) WebP, needed to create a VP8X header. */
function simpleWebpInfo(b: Bytes, first: { type: string; dataStart: number }) {
  const d = first.dataStart;
  if (first.type === "VP8L") {
    const bits = u32le(b, d + 1);
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1, alpha: ((bits >>> 28) & 1) === 1 };
  }
  if (first.type === "VP8 ") {
    // 3-byte frame tag, 3-byte start code 9d 01 2a, then 14-bit width and height.
    return { width: (b[d + 6]! | (b[d + 7]! << 8)) & 0x3fff, height: (b[d + 8]! | (b[d + 9]! << 8)) & 0x3fff, alpha: false };
  }
  throw new TypeError(`aidisclose: unsupported WebP layout (${first.type.trim()}).`);
}

function writeWebp(b: Bytes, xmp: string): Bytes {
  const chunks = webpChunks(b);
  const first = chunks[0];
  if (!first) throw new TypeError("aidisclose: this WebP has no image data.");
  let vp8x: Bytes;
  let rest: Bytes[];
  if (first.type === "VP8X") {
    vp8x = b.slice(first.start, first.end);
    vp8x[8] = vp8x[8]! | 0x04; // the XMP flag
    rest = chunks.slice(1).filter((c) => c.type !== "XMP ").map((c) => b.subarray(c.start, c.end));
  } else {
    const info = simpleWebpInfo(b, first);
    const data = concat([new Uint8Array([0x04 | (info.alpha ? 0x10 : 0), 0, 0, 0]), le24(info.width - 1), le24(info.height - 1)]);
    vp8x = riffChunk("VP8X", data);
    rest = chunks.filter((c) => c.type !== "XMP ").map((c) => b.subarray(c.start, c.end));
  }
  const body = concat([utf8("WEBP"), vp8x, ...rest, riffChunk("XMP ", utf8(xmp))]);
  return concat([utf8("RIFF"), le32(body.length), body]);
}

// ---------------------------------------------------------------- dispatch

export function readImage(b: Bytes): ImageMeta | undefined {
  const f = detectFormat(b);
  if (f === "jpeg") return readJpeg(b);
  if (f === "png") return readPng(b);
  if (f === "webp") return readWebp(b);
  return undefined;
}

export function writeXmp(b: Bytes, xmp: string): Bytes {
  const f = detectFormat(b);
  if (f === "jpeg") return writeJpeg(b, xmp);
  if (f === "png") return writePng(b, xmp);
  if (f === "webp") return writeWebp(b, xmp);
  throw new TypeError("aidisclose: unsupported image format. Use JPEG, PNG or WebP.");
}
