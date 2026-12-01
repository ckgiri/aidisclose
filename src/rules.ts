/**
 * Plain-English summaries of AI-content labelling rules. Not legal advice: summaries can't capture every detail,
 * and rules change. Always check the official text, linked from each rule.
 */
export type Region = "eu" | "cn" | "in" | "us-ca";

export interface Rule {
  region: Region;
  name: string;
  law: string;
  /** When the labelling duties started to apply (ISO date). */
  since: string;
  /** Who has to act. */
  appliesTo: string[];
  /** What they have to do. */
  requires: string[];
  /** What aidisclose offers for it. */
  aidisclose: string[];
  sources: { title: string; url: string }[];
  /** As of when this summary was written. */
  checked: string;
}

const CHECKED = "2026-12";

export const RULES: Record<Region, Rule> = {
  eu: {
    region: "eu",
    name: "European Union",
    law: "AI Act (Regulation (EU) 2024/1689), Article 50, with the Commission's Code of Practice on marking and labelling AI-generated content (June 2026, voluntary)",
    since: "2026-08-02",
    appliesTo: ["Providers of generative AI systems (Article 50(2))", "Deployers who publish deepfakes, or AI-generated text on matters of public interest (Article 50(4))"],
    requires: [
      "Providers: mark AI output in a machine-readable format so it can be detected as AI-generated",
      "Deployers: disclose that deepfakes and such public-interest text were artificially generated or manipulated",
      "Content made before 2 August 2026 doesn't need marking retroactively",
    ],
    aidisclose: ["markImage() for machine-readable image marks", "jsonLd() for pages", "label() and discloseText() for visible disclosure"],
    sources: [
      { title: "AI Act, official text (EUR-Lex)", url: "https://eur-lex.europa.eu/eli/reg/2024/1689/oj" },
      { title: "Code of Practice on marking and labelling AI-generated content", url: "https://digital-strategy.ec.europa.eu/en/news/commission-publishes-code-practice-marking-and-labelling-ai-generated-content" },
    ],
    checked: CHECKED,
  },
  cn: {
    region: "cn",
    name: "China",
    law: "Measures for Labeling AI-Generated Synthetic Content, with the mandatory national standard GB 45438-2025",
    since: "2025-09-01",
    appliesTo: ["Providers of AI generation services", "Platforms that distribute content"],
    requires: [
      "Explicit labels: visible markers (text, sound or graphics) telling people the content is AI-generated",
      "Implicit labels: metadata identifying the content as AI-generated, with details such as the provider",
      "Platforms: check for labels, and flag content that appears AI-generated",
    ],
    aidisclose: ["label({ locale: \"zh\" }) for explicit labels", "markImage() for metadata (the standard's exact fields are planned for a later version)", "isAIGenerated() for platform checks"],
    sources: [
      { title: "Summary (Loeb & Loeb)", url: "https://www.loeb.com/en/insights/publications/2025/03/chinas-ai-labeling-measures-and-mandatory-national-standards-take-effect-september-1" },
      { title: "Summary (Herbert Smith Freehills Kramer)", url: "https://www.hsfkramer.com/notes/tmt/2025-posts/China-Releases-Laws-to-Mandate-Labelling-of-AIGC" },
    ],
    checked: CHECKED,
  },
  in: {
    region: "in",
    name: "India",
    law: "Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Amendment Rules, 2026",
    since: "2026-02-20",
    appliesTo: ["Intermediaries that offer tools to create or modify synthetically generated information"],
    requires: ["Ask users to declare whether content is synthetically generated", "Label such content prominently: visibly for images and video, and as a disclosure in audio"],
    aidisclose: ["label() in Hindi, English and other languages", "spokenDisclosure() for audio", "apiField() to carry the user's declaration"],
    sources: [
      { title: "Summary (DSCI)", url: "https://www.dsci.in/resource/content/it-amendment-rules-2026" },
      { title: "Summary (Legal500)", url: "https://www.legal500.com/intelligence/india/media-telecoms-it-entertainment/government-notifies-information-technology-amendment-rules-2026" },
    ],
    checked: CHECKED,
  },
  "us-ca": {
    region: "us-ca",
    name: "California, United States",
    law: "California AI Transparency Act (SB 942, as amended by AB 853)",
    since: "2026-08-02",
    appliesTo: ["Generative AI services with over one million monthly users, publicly accessible in California (hosting platforms and device makers follow in later years)"],
    requires: ["Latent (hidden) disclosures in AI-generated images, video and audio", "A visible (manifest) disclosure option", "A free public tool to detect their AI content"],
    aidisclose: ["markImage() for latent image disclosures", "label() for visible disclosure", "isAIGenerated() as a building block for a detection tool"],
    sources: [
      { title: "SB 942 (California Legislative Information)", url: "https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202320240SB942" },
      { title: "AB 853 (California Legislative Information)", url: "https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260AB853" },
    ],
    checked: CHECKED,
  },
};

export const regions = Object.keys(RULES) as Region[];

/** The summary for one region, or all of them. */
export function rules(region?: Region): Rule | Rule[] {
  if (region === undefined) return regions.map((r) => RULES[r]);
  const r = RULES[region];
  if (!r) throw new TypeError(`aidisclose: unknown region "${String(region)}". Use ${regions.join(", ")}.`);
  return r;
}
