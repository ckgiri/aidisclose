import { kindInfo, type Kind } from "./kinds.js";

/** Languages with built-in label text. Translations are kept short; native speakers are welcome to improve them. */
export type Locale = "en" | "zh" | "hi" | "es" | "fr" | "de" | "pt" | "it" | "ja" | "ko" | "ar";

const TEXT: Record<Locale, Record<Kind, string>> = {
  en: { generated: "AI-generated", edited: "Edited with AI", composite: "Contains AI-generated elements" },
  zh: { generated: "人工智能生成", edited: "由人工智能编辑", composite: "包含人工智能生成内容" },
  hi: { generated: "एआई द्वारा बनाया गया", edited: "एआई से संपादित", composite: "एआई द्वारा बनाए गए अंश शामिल" },
  es: { generated: "Generado por IA", edited: "Editado con IA", composite: "Contiene elementos generados por IA" },
  fr: { generated: "Généré par l'IA", edited: "Modifié avec l'IA", composite: "Contient des éléments générés par l'IA" },
  de: { generated: "KI-generiert", edited: "Mit KI bearbeitet", composite: "Enthält KI-generierte Elemente" },
  pt: { generated: "Gerado por IA", edited: "Editado com IA", composite: "Contém elementos gerados por IA" },
  it: { generated: "Generato dall'IA", edited: "Modificato con l'IA", composite: "Contiene elementi generati dall'IA" },
  ja: { generated: "AI生成", edited: "AIで編集", composite: "AI生成の要素を含む" },
  ko: { generated: "AI 생성", edited: "AI로 편집", composite: "AI 생성 요소 포함" },
  ar: { generated: "مُنشأ بالذكاء الاصطناعي", edited: "معدّل بالذكاء الاصطناعي", composite: "يحتوي على عناصر مُنشأة بالذكاء الاصطناعي" },
};

export const locales = Object.keys(TEXT) as Locale[];

export interface LabelOptions {
  /** How AI was involved. Default: "generated". */
  kind?: Kind;
  /** Language of the label. Default: "en". Unknown languages fall back to English. */
  locale?: Locale | (string & {});
  /** Your own wording instead of the built-in text. */
  text?: string;
  /** Extra detail after the label, e.g. the model: "AI-generated (Image model X)". */
  detail?: string;
  /** CSS class on the HTML label. Default: "ai-disclosure". */
  className?: string;
}

export interface Label {
  /** The label as plain text. */
  text: string;
  /** An accessible HTML label: <span role="note" …>. */
  html: string;
  /** The label's language. */
  locale: string;
  kind: Kind;
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function pickLocale(locale: string | undefined): Locale {
  if (!locale) return "en";
  const base = locale.toLowerCase().split(/[-_]/)[0] as Locale;
  return TEXT[base] ? base : "en";
}

/**
 * A visible "AI-generated" label, as text and accessible HTML.
 *
 * ```js
 * label().text                                 // "AI-generated"
 * label({ kind: "edited", locale: "de" }).text // "Mit KI bearbeitet"
 * label({ locale: "zh" }).html                 // <span class="ai-disclosure" role="note" lang="zh" …>人工智能生成</span>
 * ```
 */
export function label(options: LabelOptions = {}): Label {
  const kind = options.kind ?? "generated";
  kindInfo(kind);
  const loc = pickLocale(options.locale);
  const base = options.text ?? TEXT[loc][kind];
  const text = options.detail ? `${base} (${options.detail})` : base;
  const html = `<span class="${escapeHtml(options.className ?? "ai-disclosure")}" role="note" lang="${loc}" dir="auto" data-ai-disclosure="${kind}">${escapeHtml(text)}</span>`;
  return { text, html, locale: loc, kind };
}

export interface DiscloseTextOptions extends LabelOptions {
  /** Where to put the label. Default: "end". */
  position?: "start" | "end";
}

/**
 * Adds a visible disclosure line to AI-written text, such as an article, email or post.
 *
 * ```js
 * discloseText("Our summer sale starts Monday…")
 * // "Our summer sale starts Monday…\n\n[AI-generated]"
 * ```
 */
export function discloseText(text: string, options: DiscloseTextOptions = {}): string {
  const line = `[${label(options).text}]`;
  const body = String(text ?? "").trim();
  if (!body) return line;
  return options.position === "start" ? `${line}\n\n${body}` : `${body}\n\n${line}`;
}

/** A short sentence to say at the start of AI-generated audio or voice, in English. Pass `text` for other languages. */
export function spokenDisclosure(options: Pick<LabelOptions, "kind" | "text"> = {}): string {
  if (options.text) return options.text;
  const kind = options.kind ?? "generated";
  return kind === "generated" ? "This audio was generated using AI." : kind === "edited" ? "This audio was edited using AI." : "This audio contains AI-generated parts.";
}
