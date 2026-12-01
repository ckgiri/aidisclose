<div align="center">

<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/ckgiri/aidisclose/main/docs/aidisclose-logo-dark.png">
    <img src="https://raw.githubusercontent.com/ckgiri/aidisclose/main/docs/aidisclose-logo.png" alt="aidisclose" width="300">
  </picture>
</h1>

<h3>Say clearly when content is AI-generated: to people, and to machines.</h3>

<p>
  <a href="https://www.npmjs.com/package/aidisclose"><img src="https://img.shields.io/npm/v/aidisclose?color=blue" alt="npm version"></a>
  <a href="https://github.com/ckgiri/aidisclose/actions/workflows/ci.yml"><img src="https://github.com/ckgiri/aidisclose/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://www.npmjs.com/package/aidisclose?activeTab=dependencies"><img src="https://img.shields.io/badge/dependencies-0-brightgreen" alt="zero dependencies"></a>
  <a href="https://www.npmjs.com/package/aidisclose"><img src="https://img.shields.io/npm/types/aidisclose" alt="TypeScript types included"></a>
  <a href="LICENSE"><img src="https://img.shields.io/npm/l/aidisclose" alt="MIT license"></a>
</p>

<p>
  <a href="https://ckgiri.github.io/aidisclose/"><b>Try it live</b></a> ·
  <a href="#installation">Installation</a> ·
  <a href="#visible-labels">Visible labels</a> ·
  <a href="#mark-images">Mark images</a> ·
  <a href="#pages-and-apis">Pages and APIs</a> ·
  <a href="#is-it-ai-generated">Is it AI-generated?</a> ·
  <a href="#the-rules">The rules</a> ·
  <a href="#api">API</a> ·
  <a href="#contributing">Contributing</a>
</p>

</div>

**aidisclose** helps you disclose AI-generated content the way new laws expect: a **visible label** people can see, a **machine-readable mark** platforms and search engines can read, and a **reader** that tells whether an image says it was made with AI. It uses the industry standards (the IPTC digital source type and schema.org) and works alongside C2PA Content Credentials.

Labelling AI content is now required in several big markets: **China** (since September 2025), **India** (February 2026), the **European Union** and **California** (both August 2026).

```js
import { label, markImage, isAIGenerated } from "aidisclose";

label().html;                    // <span class="ai-disclosure" role="note" …>AI-generated</span>
label({ locale: "zh" }).text;    // "人工智能生成"

const marked = markImage(png);   // writes "Created using Generative AI" into the image's metadata
isAIGenerated(marked);           // { ai: true, kind: "generated", source: "iptc", confidence: "high", … }
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/ckgiri/aidisclose/main/docs/aidisclose-preview-dark.png">
  <img src="https://raw.githubusercontent.com/ckgiri/aidisclose/main/docs/aidisclose-preview.png" alt="aidisclose: labels in six languages, and isAIGenerated() results on real files">
</picture>

**[Try it live →](https://ckgiri.github.io/aidisclose/)** labels in 11 languages, and check or mark your own images, right in your browser.

## ✨ Features

- 🏷️ **Visible labels** in 11 languages (English, Chinese, Hindi, Spanish, French, German, Portuguese, Italian, Japanese, Korean, Arabic), as text or accessible HTML
- 🖼️ **Image marking**: writes the IPTC digital source type into JPEG, PNG and WebP metadata. No certificates, no change to the pixels (checked in Chrome), existing metadata kept
- 🔍 **Detection**: reads C2PA Content Credentials, the IPTC digital source type, and the traces common image generators leave (ComfyUI, AUTOMATIC1111 and Forge, InvokeAI, NovelAI)
- 🧾 **Structured data**: schema.org `digitalSourceType` JSON-LD for pages, and a consistent disclosure field for JSON APIs
- 🛡️ **Protects Content Credentials**: refuses to modify a C2PA-signed image, because any change would break its signature
- 🌍 **The rules in plain English**: what China, India, the EU and California ask for, with links to the official texts
- 📦 **Zero dependencies**: 6.3 KB minified and gzipped. Node.js 18+, browsers, Deno, Bun and edge runtimes, ESM and CommonJS, with TypeScript types

## Installation

```bash
npm install aidisclose
```

## Visible labels

```js
import { label, discloseText, spokenDisclosure } from "aidisclose";

label().text;                                   // "AI-generated"
label({ kind: "edited" }).text;                 // "Edited with AI"
label({ kind: "composite", locale: "es" }).text; // "Contiene elementos generados por IA"
label({ locale: "hi" }).text;                   // "एआई द्वारा बनाया गया"
label({ detail: "Image model X" }).text;        // "AI-generated (Image model X)"

label({ locale: "de" }).html;
// <span class="ai-disclosure" role="note" lang="de" dir="auto" data-ai-disclosure="generated">KI-generiert</span>

discloseText("Our summer sale starts Monday…");
// "Our summer sale starts Monday…\n\n[AI-generated]"

spokenDisclosure();  // "This audio was generated using AI." (for voice and audio)
```

There are three kinds, matching the IPTC vocabulary:

| `kind` | Meaning | IPTC code |
|---|---|---|
| `generated` (default) | Created using generative AI | `trainedAlgorithmicMedia` |
| `edited` | A real image or text edited with generative AI, such as inpainting | `compositeWithTrainedAlgorithmicMedia` |
| `composite` | A mix that includes AI-generated elements | `compositeSynthetic` |

Pass `text` for your own wording, and `className` for your own styling. The built-in translations are short and plain; improvements from native speakers are welcome.

## Mark images

```js
import { readFile, writeFile } from "node:fs/promises";
import { markImage } from "aidisclose";

const marked = markImage(await readFile("hero.png"));
await writeFile("hero.png", marked);
```

`markImage()` writes the [IPTC digital source type](https://cv.iptc.org/newscodes/digitalsourcetype/) into the image's XMP metadata: the field photo sites, news organisations, search engines and social platforms read to tell AI images apart. It works with JPEG, PNG and WebP, keeps existing metadata (like camera data), replaces an earlier mark instead of adding a second, and leaves the pixels untouched. It adds about 420 bytes.

**Images with Content Credentials (C2PA).** If an image already has Content Credentials, any change to the file breaks their signature, so `markImage()` refuses and tells you why. Record the AI use with your C2PA tools instead, or pass `{ force: true }` if you accept losing the credentials.

**Processing removes marks.** Resizing, compressing or converting an image usually drops its metadata, marks included. Mark images **after** the last processing step.

## Pages and APIs

```js
import { jsonLd, jsonLdScript, apiField } from "aidisclose";

jsonLdScript({ type: "ImageObject", url: "https://example.com/hero.png", generator: "Image model X" });
// <script type="application/ld+json">{"@context":"https://schema.org","@type":"ImageObject",
//   "digitalSourceType":"https://schema.org/TrainedAlgorithmicMediaDigitalSource",…}</script>

res.json({ text: reply, ai: apiField({ generator: "chat-model-y" }) });
// ai: { generated: true, kind: "generated", digitalSourceType: "http://cv.iptc.org/…/trainedAlgorithmicMedia",
//       generator: "chat-model-y", at: "2026-12-02T…" }
```

`jsonLd()` uses schema.org's standard [`digitalSourceType`](https://schema.org/digitalSourceType) property. `apiField()` gives client apps one consistent field to show a label from.

## Is it AI-generated?

```js
import { isAIGenerated } from "aidisclose";

isAIGenerated(await readFile("upload.png"));
// { ai: true, kind: "generated", source: "generator", tool: "ComfyUI", confidence: "medium", contentCredentials: false, format: "png" }
```

It checks, in order:

| Evidence | `source` | `confidence` |
|---|---|---|
| A C2PA manifest whose actions name a generative AI source type | `"c2pa"` | `"high"` |
| The IPTC digital source type in XMP metadata | `"iptc"` | `"high"` |
| Metadata that image generators write into PNG files (ComfyUI, AUTOMATIC1111 and Forge, InvokeAI, NovelAI) | `"generator"` | `"medium"` |

It also reports `contentCredentials` (whether any C2PA manifest is present) and the `digitalSourceType` it found, even when it isn't AI (for example `digitalCapture` for a camera photo, or `algorithmicMedia`, which IPTC defines as made **without** training data). Use it to label uploads, or to flag content for review.

**A "false" doesn't prove a person made it.** Metadata is easy to remove, and many AI tools don't add any. `isAIGenerated()` reports what a file says about itself; it doesn't analyse the pixels, and it doesn't check C2PA signatures (use the official C2PA tools for that).

## The rules

```js
import { rules } from "aidisclose";

rules("eu");
// { name: "European Union", law: "AI Act (Regulation (EU) 2024/1689), Article 50 …", since: "2026-08-02",
//   appliesTo: […], requires: […], aidisclose: […], sources: [{ title, url }, …], checked: "2026-12" }
```

| Region | In force | In short | aidisclose |
|---|---|---|---|
| **China** | 1 Sep 2025 | Visible labels on AI content, plus metadata marks; platforms check for labels | `label({ locale: "zh" })`, `markImage()`, `isAIGenerated()` |
| **India** | 20 Feb 2026 | Services with AI creation tools ask users to declare synthetic content, and label it prominently (visibly, and in audio) | `label({ locale: "hi" })`, `spokenDisclosure()`, `apiField()` |
| **European Union** | 2 Aug 2026 | Generative AI providers mark output machine-readably; deepfakes and some public-interest AI text must be disclosed | `markImage()`, `jsonLd()`, `label()`, `discloseText()` |
| **California** | 2 Aug 2026 | Large generative AI services add hidden disclosures to images, video and audio, offer a visible one, and provide a free detection tool | `markImage()`, `label()`, `isAIGenerated()` |

Each entry links to its official text or a reputable summary. **These summaries are not legal advice.** Rules have details these summaries can't capture, they change, and whether they apply to you depends on your service and where it operates. Check the official text, and ask a lawyer for your situation.

## API

| Export | What it does |
|---|---|
| `label(options?)` | `{ text, html, locale, kind }`: a visible label. Options: `kind`, `locale`, `text`, `detail`, `className` |
| `discloseText(text, options?)` | Adds a disclosure line to AI-written text. Extra option: `position` (`"start"` or `"end"`) |
| `spokenDisclosure(options?)` | A sentence to say at the start of AI audio |
| `markImage(image, options?)` | Marks a JPEG, PNG or WebP (`Uint8Array` or `ArrayBuffer`) and returns the new bytes. Options: `kind`, `force` |
| `isAIGenerated(image)` | `{ ai, kind?, source?, tool?, confidence?, digitalSourceType?, contentCredentials, format? }`. Never throws |
| `jsonLd(options?)` / `jsonLdScript(options?)` | schema.org structured data, as an object or a safe `<script>` tag |
| `apiField(options?)` | A disclosure object for JSON APIs |
| `rules(region?)` | Summaries for `"eu"`, `"cn"`, `"in"` and `"us-ca"`, or all of them |
| `KINDS`, `locales`, `regions` | The kinds with their IPTC and schema.org values, and the supported languages and regions |

## Related

- [noaibot](https://www.npmjs.com/package/noaibot): the other side of responsible AI on the web. Keep AI crawlers off your content, and send the legal opt-out.
- [shrinkr](https://www.npmjs.com/package/shrinkr): resize and compress images in the browser. Mark images with aidisclose after shrinkr, because processing removes metadata.

## Contributing

**aidisclose is open source and contributions are welcome**, especially:

- **Translations** checked by native speakers.
- **Generator traces**: other tools' metadata that reliably shows an image is AI-generated, with sample files.
- **Rule updates**, with links to the official sources.

```bash
git clone https://github.com/ckgiri/aidisclose.git
cd aidisclose
npm install
npm test
```

See [CONTRIBUTING.md](CONTRIBUTING.md). Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## Sponsors

**Free and open source, MIT-licensed.** If this project saves you or your team time, sponsoring is the best way to give back. It funds maintenance, security fixes and new features across all my open-source packages, so they stay reliable, independent and free for everyone.

<p>
  <a href="https://github.com/sponsors/ckgiri"><img src="https://img.shields.io/badge/Sponsor-ckgiri-ea4aaa?logo=githubsponsors&logoColor=white" alt="Sponsor ckgiri on GitHub"></a>
</p>

| Sponsor as | You get |
|---|---|
| **A company** | Your logo here, with a link to your site, and early answers on issues that affect you |
| **An individual** | Your name here, and my thanks |

Thank you to everyone who supports this work. Your logo or name could be the first one here: [become a sponsor](https://github.com/sponsors/ckgiri).

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE) © CK Giri. Test images in `test/fixtures/c2pa-*` come from the [C2PA Rust SDK](https://github.com/contentauth/c2pa-rs) test files.
