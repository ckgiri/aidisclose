import { AI_CODES, type Kind } from "../kinds.js";

const NS = "http://iptc.org/std/Iptc4xmpExt/2008-02-29/";
const BOM = String.fromCharCode(0xfeff);

/** The rdf:Description that carries the IPTC digital source type. */
const description = (uri: string) => `<rdf:Description rdf:about="" xmlns:Iptc4xmpExt="${NS}" Iptc4xmpExt:DigitalSourceType="${uri}"/>`;

/** A complete XMP packet holding only the digital source type. */
export function xmpPacket(uri: string): string {
  return (
    `<?xpacket begin="${BOM}" id="W5M0MpCehiHzreSzNTczkc9d"?>` +
    `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">` +
    description(uri) +
    `</rdf:RDF></x:xmpmeta><?xpacket end="w"?>`
  );
}

const SOURCE_URI = /http:\/\/cv\.iptc\.org\/newscodes\/digitalsourcetype\/[A-Za-z]+/;

/**
 * Sets the digital source type in an existing XMP packet, keeping everything else.
 * Replaces an existing value, adds a description before </rdf:RDF>, or starts a new packet.
 */
export function mergeXmp(existing: string | undefined, uri: string): string {
  if (!existing || !existing.includes("</rdf:RDF>")) return xmpPacket(uri);
  if (SOURCE_URI.test(existing)) return existing.replace(new RegExp(SOURCE_URI.source, "g"), uri);
  return existing.replace("</rdf:RDF>", description(uri) + "</rdf:RDF>");
}

/** The digital source type found in XMP text: its IPTC code, and the AI kind when it is a generative AI code. */
export function readSourceType(xmp: string): { code: string; kind?: Kind } | undefined {
  const m = /digitalsourcetype\/([A-Za-z]+)/.exec(xmp);
  if (!m) return undefined;
  const code = m[1]!;
  return { code, ...(AI_CODES[code] ? { kind: AI_CODES[code] } : {}) };
}
