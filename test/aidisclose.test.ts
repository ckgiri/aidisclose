import { readFileSync } from "node:fs";
import exifr from "exifr";
import { describe, expect, it } from "vitest";
import { KINDS, apiField, discloseText, isAIGenerated, jsonLd, jsonLdScript, label, locales, markImage, rules, spokenDisclosure } from "../src/index";

const fixture = (name: string) => new Uint8Array(readFileSync(new URL(`./fixtures/${name}`, import.meta.url)));
const IMAGES = ["photo.jpg", "exif.jpg", "image.png", "lossy.webp", "lossless.webp", "alpha.webp", "simple-lossy.webp", "simple-lossless.webp"];

describe("label", () => {
  it("gives text and accessible HTML", () => {
    const l = label();
    expect(l).toMatchObject({ text: "AI-generated", locale: "en", kind: "generated" });
    expect(l.html).toBe('<span class="ai-disclosure" role="note" lang="en" dir="auto" data-ai-disclosure="generated">AI-generated</span>');
  });

  it("covers every kind in every language", () => {
    for (const locale of locales) {
      const texts = (["generated", "edited", "composite"] as const).map((kind) => label({ kind, locale }).text);
      expect(new Set(texts).size, locale).toBe(3);
      for (const t of texts) expect(t.length, locale).toBeGreaterThan(1);
    }
    expect(label({ locale: "zh" }).text).toBe("人工智能生成");
    expect(label({ kind: "edited", locale: "de" }).text).toBe("Mit KI bearbeitet");
    expect(label({ locale: "hi-IN" }).locale).toBe("hi");
    expect(label({ locale: "xx" }).text).toBe("AI-generated");
  });

  it("takes custom text and detail, escaped in HTML", () => {
    const l = label({ text: "Made with <AI>", detail: "model \"X\"", className: "badge" });
    expect(l.text).toBe('Made with <AI> (model "X")');
    expect(l.html).toContain('class="badge"');
    expect(l.html).toContain("Made with &lt;AI&gt; (model &quot;X&quot;)");
  });

  it("rejects unknown kinds", () => {
    expect(() => label({ kind: "mystery" as never })).toThrow(/unknown kind/);
  });
});

describe("discloseText and spokenDisclosure", () => {
  it("adds a disclosure line", () => {
    expect(discloseText("Hello")).toBe("Hello\n\n[AI-generated]");
    expect(discloseText("Hola", { locale: "es", position: "start" })).toBe("[Generado por IA]\n\nHola");
    expect(discloseText("")).toBe("[AI-generated]");
  });

  it("gives a spoken sentence", () => {
    expect(spokenDisclosure()).toBe("This audio was generated using AI.");
    expect(spokenDisclosure({ kind: "edited" })).toBe("This audio was edited using AI.");
    expect(spokenDisclosure({ text: "यह ऑडियो एआई से बना है।" })).toBe("यह ऑडियो एआई से बना है।");
  });
});

describe("structured data", () => {
  it("uses schema.org digitalSourceType", () => {
    expect(jsonLd({ type: "ImageObject", url: "https://example.com/a.png", generator: "Model X", date: "2026-12-01" })).toEqual({
      "@context": "https://schema.org",
      "@type": "ImageObject",
      digitalSourceType: "https://schema.org/TrainedAlgorithmicMediaDigitalSource",
      url: "https://example.com/a.png",
      creator: { "@type": "SoftwareApplication", name: "Model X" },
      dateCreated: "2026-12-01",
    });
    expect(jsonLd({ kind: "edited" }).digitalSourceType).toBe("https://schema.org/CompositeWithTrainedAlgorithmicMediaDigitalSource");
  });

  it("writes a safe script tag", () => {
    const s = jsonLdScript({ extra: { name: "</script><script>alert(1)</script>" } });
    expect(s.startsWith('<script type="application/ld+json">')).toBe(true);
    expect(s.match(/<\/script>/g)).toHaveLength(1);
    expect(JSON.parse(s.slice(s.indexOf(">") + 1, s.lastIndexOf("<"))).name).toBe("</script><script>alert(1)</script>");
  });

  it("gives an API field", () => {
    expect(apiField({ generator: "chat-model", date: "2026-12-01T00:00:00Z" })).toEqual({
      generated: true,
      kind: "generated",
      digitalSourceType: "http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia",
      generator: "chat-model",
      at: "2026-12-01T00:00:00Z",
    });
  });
});

describe("markImage", () => {
  it("marks every format, and the mark reads back", () => {
    for (const name of IMAGES) {
      const marked = markImage(fixture(name));
      expect(isAIGenerated(marked), name).toMatchObject({ ai: true, kind: "generated", source: "iptc", confidence: "high", digitalSourceType: "trainedAlgorithmicMedia" });
      expect(isAIGenerated(fixture(name)).ai, name).toBe(false);
    }
  });

  it("is read by an independent metadata library (exifr)", async () => {
    for (const name of ["photo.jpg", "exif.jpg", "image.png"]) {
      const out = await exifr.parse(Buffer.from(markImage(fixture(name), { kind: "edited" })), { xmp: true, iptc: true });
      expect(JSON.stringify(out), name).toContain("compositeWithTrainedAlgorithmicMedia");
    }
  });

  it("keeps existing metadata and the image data", async () => {
    const original = fixture("exif.jpg");
    const marked = markImage(original);
    const exif = await exifr.parse(Buffer.from(marked));
    expect(exif).toMatchObject({ Make: "TestCam", Model: "Model 1" });
    // The compressed image data after the metadata is unchanged.
    const tail = (b: Uint8Array) => Buffer.from(b.subarray(b.length - 600)).toString("hex");
    expect(tail(marked)).toBe(tail(original));
  });

  it("replaces an earlier mark instead of adding a second one", () => {
    const twice = markImage(markImage(fixture("image.png")), { kind: "composite" });
    const text = Buffer.from(twice).toString("latin1");
    expect(text.match(/digitalsourcetype\//g)).toHaveLength(1);
    expect(isAIGenerated(twice).kind).toBe("composite");
    expect(text.match(/XML:com\.adobe\.xmp/g)).toHaveLength(1);
  });

  it("writes valid WebP containers", () => {
    for (const name of ["simple-lossy.webp", "simple-lossless.webp", "alpha.webp"]) {
      const b = Buffer.from(markImage(fixture(name)));
      expect(b.toString("latin1", 0, 4)).toBe("RIFF");
      expect(b.readUInt32LE(4), name).toBe(b.length - 8);
      expect(b.toString("latin1", 12, 16), name).toBe("VP8X");
      expect(b[20]! & 0x04, name).toBe(0x04);
    }
    // The canvas size written into a new VP8X header matches the image (48 x 32).
    const b = Buffer.from(markImage(fixture("simple-lossy.webp")));
    expect(b.readUIntLE(24, 3) + 1).toBe(48);
    expect(b.readUIntLE(27, 3) + 1).toBe(32);
  });

  it("won't break Content Credentials unless forced", () => {
    expect(() => markImage(fixture("c2pa-C.jpg"))).toThrow(/Content Credentials \(C2PA\)/);
    const forced = markImage(fixture("c2pa-C.jpg"), { force: true });
    expect(isAIGenerated(forced)).toMatchObject({ contentCredentials: true });
  });

  it("rejects other formats", () => {
    expect(() => markImage(new TextEncoder().encode("GIF89a…"))).toThrow(/unsupported image format/);
  });
});

describe("isAIGenerated", () => {
  it("reads real Content Credentials without calling them AI", () => {
    // The C2PA SDK's own test image: Content Credentials with source type "algorithmicMedia" (no training data).
    expect(isAIGenerated(fixture("c2pa-C.jpg"))).toMatchObject({ ai: false, contentCredentials: true, digitalSourceType: "algorithmicMedia", format: "jpeg" });
    expect(isAIGenerated(fixture("c2pa-CA.jpg"))).toMatchObject({ ai: false, contentCredentials: true });
    // Contains the text "c2pa" but no manifest.
    expect(isAIGenerated(fixture("c2pa-no_manifest.jpg"))).toMatchObject({ ai: false, contentCredentials: false });
  });

  it("finds AI marks in C2PA manifests", () => {
    // A JPEG APP11 segment holding a JUMBF box labelled c2pa, with an AI source type in its actions.
    const jpeg = fixture("photo.jpg");
    const box = new TextEncoder().encode("JP\0\x01\0\0\0\x01\0\0\0\x30jumb\0\0\0\x28jumdc2pa\0\0digitalSourceType http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia");
    const seg = new Uint8Array([0xff, 0xeb, ((box.length + 2) >> 8) & 255, (box.length + 2) & 255, ...box]);
    const withC2pa = new Uint8Array([...jpeg.subarray(0, 2), ...seg, ...jpeg.subarray(2)]);
    expect(isAIGenerated(withC2pa)).toMatchObject({ ai: true, kind: "generated", source: "c2pa", confidence: "high", contentCredentials: true });
  });

  it("recognises image generators' metadata in PNG files", () => {
    const png = fixture("image.png");
    const crcTable = Array.from({ length: 256 }, (_, n) => {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      return c >>> 0;
    });
    const crc = (b: Uint8Array) => {
      let c = 0xffffffff;
      for (const x of b) c = crcTable[(c ^ x) & 255]! ^ (c >>> 8);
      return (c ^ 0xffffffff) >>> 0;
    };
    const withText = (key: string, value: string) => {
      const typed = new TextEncoder().encode(`tEXt${key}\0${value}`);
      const chunk = Buffer.alloc(typed.length + 8);
      chunk.writeUInt32BE(typed.length - 4, 0);
      Buffer.from(typed).copy(chunk, 4);
      chunk.writeUInt32BE(crc(typed), typed.length + 4);
      return new Uint8Array([...png.subarray(0, 33), ...chunk, ...png.subarray(33)]);
    };
    expect(isAIGenerated(withText("parameters", "a cat\nSteps: 20, Sampler: Euler a, CFG scale: 7"))).toMatchObject({ ai: true, source: "generator", tool: "Stable Diffusion (AUTOMATIC1111 / Forge)", confidence: "medium" });
    expect(isAIGenerated(withText("workflow", '{"nodes":[]}')).tool).toBe("ComfyUI");
    expect(isAIGenerated(withText("Software", "NovelAI")).tool).toBe("NovelAI");
    expect(isAIGenerated(withText("Comment", "Steps: none here")).ai).toBe(false);
  });

  it("never throws", () => {
    for (const bad of [new Uint8Array(0), new Uint8Array([0xff, 0xd8, 0xff]), new TextEncoder().encode("hello"), new ArrayBuffer(10)]) {
      expect(() => isAIGenerated(bad)).not.toThrow();
      expect(isAIGenerated(bad).ai).toBe(false);
    }
  });
});

describe("rules", () => {
  it("summarises four regions with official sources", () => {
    const all = rules() as ReturnType<typeof rules> & unknown[];
    expect(all.map((r) => (r as { region: string }).region)).toEqual(["eu", "cn", "in", "us-ca"]);
    for (const r of all as { since: string; sources: { url: string }[]; requires: string[] }[]) {
      expect(r.since).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(r.sources.length).toBeGreaterThan(0);
      for (const s of r.sources) expect(s.url).toMatch(/^https:\/\//);
      expect(r.requires.length).toBeGreaterThan(0);
    }
    expect(rules("eu")).toMatchObject({ since: "2026-08-02" });
    expect(rules("cn")).toMatchObject({ since: "2025-09-01" });
    expect(rules("in")).toMatchObject({ since: "2026-02-20" });
    expect(() => rules("mars" as never)).toThrow(/unknown region/);
  });

  it("maps kinds to the verified IPTC and schema.org values", () => {
    expect(KINDS.generated.iptcUri).toBe("http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia");
    expect(KINDS.edited.iptc).toBe("compositeWithTrainedAlgorithmicMedia");
    expect(KINDS.composite.iptc).toBe("compositeSynthetic");
  });
});
