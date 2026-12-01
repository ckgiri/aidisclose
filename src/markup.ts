import { kindInfo, type Kind } from "./kinds.js";

export interface JsonLdOptions {
  /** How AI was involved. Default: "generated". */
  kind?: Kind;
  /** schema.org type of the content. Default: "CreativeWork". Use "ImageObject", "VideoObject", "Article"… */
  type?: string;
  /** The content's URL, e.g. the image or page. */
  url?: string;
  /** The tool or model that made it, as a schema.org SoftwareApplication name. */
  generator?: string;
  /** When it was made (Date or ISO string). */
  date?: Date | string;
  /** Any other schema.org properties to include. */
  extra?: Record<string, unknown>;
}

/**
 * schema.org structured data saying how the content was made, using the standard digitalSourceType property.
 *
 * ```js
 * jsonLd({ type: "ImageObject", url: "https://example.com/hero.png" })
 * // { "@context": "https://schema.org", "@type": "ImageObject",
 * //   "digitalSourceType": "https://schema.org/TrainedAlgorithmicMediaDigitalSource", … }
 * ```
 */
export function jsonLd(options: JsonLdOptions = {}): Record<string, unknown> {
  const info = kindInfo(options.kind);
  const out: Record<string, unknown> = { "@context": "https://schema.org", "@type": options.type ?? "CreativeWork", digitalSourceType: info.schemaOrg };
  if (options.url) out.url = options.url;
  if (options.generator) out.creator = { "@type": "SoftwareApplication", name: options.generator };
  if (options.date) out.dateCreated = typeof options.date === "string" ? options.date : options.date.toISOString();
  return { ...out, ...options.extra };
}

/** The same structured data as a <script type="application/ld+json"> tag, safe to put in a page. */
export function jsonLdScript(options: JsonLdOptions = {}): string {
  // Escaping "<" keeps "</script>" inside a value from closing the tag.
  return `<script type="application/ld+json">${JSON.stringify(jsonLd(options)).replace(/</g, "\\u003c")}</script>`;
}

export interface ApiFieldOptions {
  kind?: Kind;
  /** The model or tool, e.g. "image-model-x". */
  generator?: string;
  /** When it was made. Default: now. */
  date?: Date | string;
}

/**
 * A consistent disclosure object for JSON APIs, so clients can label AI content they display.
 *
 * ```js
 * { text: reply, ai: apiField({ generator: "chat-model-y" }) }
 * // ai: { generated: true, kind: "generated", digitalSourceType: "http://cv.iptc.org/…/trainedAlgorithmicMedia", generator: "chat-model-y", at: "…" }
 * ```
 */
export function apiField(options: ApiFieldOptions = {}) {
  const kind = options.kind ?? "generated";
  const info = kindInfo(kind);
  const at = options.date === undefined ? new Date().toISOString() : typeof options.date === "string" ? options.date : options.date.toISOString();
  return { generated: true as const, kind, digitalSourceType: info.iptcUri, ...(options.generator ? { generator: options.generator } : {}), at };
}
