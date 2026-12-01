import { kindInfo, type Kind } from "../kinds.js";
import { toBytes } from "./bytes.js";
import { readImage, writeXmp, type Format } from "./formats.js";
import { mergeXmp, readSourceType } from "./xmp.js";

export interface MarkImageOptions {
  /** How AI was involved. Default: "generated". */
  kind?: Kind;
  /**
   * Mark an image that has Content Credentials (C2PA) anyway. Any change to such a file breaks its C2PA signature,
   * so by default markImage() refuses. Default: false.
   */
  force?: boolean;
}

/**
 * Writes the IPTC digital source type ("Created using Generative AI") into a JPEG, PNG or WebP image's XMP metadata.
 * No certificates needed. Existing metadata is kept; an existing digital source type is replaced. The pixels are untouched.
 *
 * ```js
 * const marked = markImage(await readFile("hero.png"));
 * ```
 */
export function markImage(image: Uint8Array | ArrayBuffer, options: MarkImageOptions = {}): Uint8Array {
  const bytes = toBytes(image);
  const meta = readImage(bytes);
  if (!meta) throw new TypeError("aidisclose: unsupported image format. Use JPEG, PNG or WebP.");
  if (meta.c2pa && !options.force) {
    throw new Error(
      "aidisclose: this image has Content Credentials (C2PA). Changing the file would break their signature. Record the AI use with your C2PA tools instead, or pass { force: true } to mark it anyway.",
    );
  }
  return writeXmp(bytes, mergeXmp(meta.xmp, kindInfo(options.kind).iptcUri));
}

export interface Detection {
  /** True when the file says it was made or edited with generative AI. */
  ai: boolean;
  kind?: Kind;
  /** Where the evidence came from. */
  source?: "c2pa" | "iptc" | "generator";
  /** The tool that left the evidence, when known, e.g. "ComfyUI". */
  tool?: string;
  /** How sure: "high" for a standard AI mark, "medium" for generator traces. */
  confidence?: "high" | "medium";
  /** The IPTC digital source type found, even when it isn't AI (e.g. "digitalCapture"). */
  digitalSourceType?: string;
  /** A C2PA manifest (Content Credentials) is present, whatever it says. */
  contentCredentials: boolean;
  format?: Format;
}

/** Text chunks that image generators write into PNG files. */
const GENERATORS: { tool: string; test: (t: Record<string, string>) => boolean }[] = [
  { tool: "ComfyUI", test: (t) => "workflow" in t || /"class_type"/.test(t.prompt ?? "") },
  { tool: "Stable Diffusion (AUTOMATIC1111 / Forge)", test: (t) => /Steps:\s*\d+.*Sampler:/s.test(t.parameters ?? "") },
  { tool: "InvokeAI", test: (t) => "invokeai_metadata" in t || "sd-metadata" in t },
  { tool: "NovelAI", test: (t) => /novelai/i.test(t.Software ?? "") },
];

const C2PA_AI: [string, "generated" | "edited" | "composite"][] = [
  ["compositeWithTrainedAlgorithmicMedia", "edited"],
  ["compositeSynthetic", "composite"],
  ["trainedAlgorithmicMedia", "generated"],
];

/**
 * Checks whether an image says it was made with generative AI: C2PA Content Credentials, the IPTC digital source type,
 * or the metadata that common image generators leave behind. Never throws; unknown formats give { ai: false }.
 *
 * ```js
 * isAIGenerated(await readFile("upload.png"))
 * // { ai: true, kind: "generated", source: "iptc", confidence: "high", … }
 * ```
 * A "false" doesn't prove a human made it: metadata is easily removed.
 */
export function isAIGenerated(image: Uint8Array | ArrayBuffer): Detection {
  let meta;
  try {
    meta = readImage(toBytes(image));
  } catch {
    meta = undefined;
  }
  if (!meta) return { ai: false, contentCredentials: false };
  const base = { contentCredentials: meta.c2pa, format: meta.format };

  if (meta.c2paText) {
    for (const [code, kind] of C2PA_AI) {
      if (meta.c2paText.includes("digitalsourcetype/" + code)) return { ai: true, kind, source: "c2pa", confidence: "high", digitalSourceType: code, ...base };
    }
  }
  const st = (meta.xmp ? readSourceType(meta.xmp) : undefined) ?? (meta.c2paText ? readSourceType(meta.c2paText) : undefined);
  if (st?.kind) return { ai: true, kind: st.kind, source: "iptc", confidence: "high", digitalSourceType: st.code, ...base };
  for (const g of GENERATORS) {
    if (g.test(meta.text)) return { ai: true, kind: "generated", source: "generator", tool: g.tool, confidence: "medium", ...(st ? { digitalSourceType: st.code } : {}), ...base };
  }
  return { ai: false, ...(st ? { digitalSourceType: st.code } : {}), ...base };
}
