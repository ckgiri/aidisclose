/**
 * How AI was involved, mapped to the IPTC Digital Source Type vocabulary
 * (https://cv.iptc.org/newscodes/digitalsourcetype/) and the matching schema.org values.
 */
export type Kind = "generated" | "edited" | "composite";

export interface KindInfo {
  /** IPTC code, e.g. "trainedAlgorithmicMedia". */
  iptc: string;
  /** Full IPTC URI, as written in image metadata. */
  iptcUri: string;
  /** schema.org value for JSON-LD's digitalSourceType. */
  schemaOrg: string;
  /** IPTC's own name for it. */
  name: string;
}

const IPTC = "http://cv.iptc.org/newscodes/digitalsourcetype/";

export const KINDS: Record<Kind, KindInfo> = {
  generated: {
    iptc: "trainedAlgorithmicMedia",
    iptcUri: IPTC + "trainedAlgorithmicMedia",
    schemaOrg: "https://schema.org/TrainedAlgorithmicMediaDigitalSource",
    name: "Created using Generative AI",
  },
  edited: {
    iptc: "compositeWithTrainedAlgorithmicMedia",
    iptcUri: IPTC + "compositeWithTrainedAlgorithmicMedia",
    schemaOrg: "https://schema.org/CompositeWithTrainedAlgorithmicMediaDigitalSource",
    name: "Edited using Generative AI",
  },
  composite: {
    iptc: "compositeSynthetic",
    iptcUri: IPTC + "compositeSynthetic",
    schemaOrg: "https://schema.org/CompositeSyntheticDigitalSource",
    name: "Composite including generative AI elements",
  },
};

/** The IPTC codes that mean generative AI was involved. ("algorithmicMedia" is not one: it means no training data.) */
export const AI_CODES: Record<string, Kind> = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [v.iptc, k as Kind]));

export function kindInfo(kind: Kind = "generated"): KindInfo {
  const info = KINDS[kind];
  if (!info) throw new TypeError(`aidisclose: unknown kind "${String(kind)}". Use "generated", "edited" or "composite".`);
  return info;
}
