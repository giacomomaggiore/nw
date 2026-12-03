import { ASSET_CLASSES, type AssetExposure } from "@/types/workbook";
import { cellText } from "./parse";

/** Parse signed fractions, for example equities*0.9+bonds*0.6+cash*-0.5. */
export function parseExposure(value: unknown): AssetExposure[] {
  const text = cellText(value);
  if (!text) return [];

  const terms = text.split("+").map((part): AssetExposure => {
    const [name, weight, ...extra] = part.split("*").map((item) => item.trim());
    const assetClass = ASSET_CLASSES.find((item) => item === name.toLowerCase() && item !== "unclassified");
    if (!assetClass) {
      throw new Error(`Unknown asset class "${name}".`);
    }
    if (extra.length || (weight !== undefined && !/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(weight))) {
      throw new Error(`Invalid weight in "${part.trim()}"; use a signed decimal fraction.`);
    }
    const numeric = weight === undefined ? 1 : Number(weight);
    if (!Number.isFinite(numeric)) throw new Error(`Invalid weight in "${part.trim()}".`);
    return { assetClass, weight: numeric };
  });

  if (new Set(terms.map((term) => term.assetClass)).size !== terms.length) {
    throw new Error("An asset class cannot appear more than once.");
  }
  if (Math.abs(terms.reduce((total, term) => total + term.weight, 0) - 1) > 1e-9) {
    throw new Error("Exposure weights must sum to 1 (100%).");
  }
  return terms;
}
