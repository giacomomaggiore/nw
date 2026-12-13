import type { ValuedNetWorth } from "@/types/net-worth";
import type { AssetClass, AssetExposure } from "@/types/workbook";

export type ExposurePoint = {
  positive: Record<AssetClass, number>;
  negative: Record<AssetClass, number>;
  netWorth: number | null;
  shares: { positive: Record<AssetClass, number>; negative: Record<AssetClass, number> } | null;
  grossExposure: number | null;
  leverage: number | null;
};

function emptyClasses(): Record<AssetClass, number> {
  return { equities: 0, bonds: 0, cash: 0, commodities: 0, alternatives: 0, unclassified: 0 };
}

function sharesOfNetWorth(values: Record<AssetClass, number>, netWorth: number): Record<AssetClass, number> {
  return {
    equities: values.equities / netWorth,
    bonds: values.bonds / netWorth,
    cash: values.cash / netWorth,
    commodities: values.commodities / netWorth,
    alternatives: values.alternatives / netWorth,
    unclassified: values.unclassified / netWorth,
  };
}

/** Signed exposures are kept separate before aggregation so financing never cancels positive cash. */
export function buildNetWorthExposures({ currencies, periods, assets }: ValuedNetWorth): ExposurePoint[][] {
  return currencies.map((_currency, currencyIndex) => periods.map((_period, periodIndex) => {
    const positive = emptyClasses();
    const negative = emptyClasses();
    let netWorth = 0;
    let grossExposure = 0;
    let hasValue = false;

    for (const asset of assets) {
      const value = asset.convertedValues[currencyIndex][periodIndex];
      if (value === null) continue;
      hasValue = true;
      netWorth += value;
      const terms: AssetExposure[] = asset.datatype === "cash"
        ? [{ assetClass: "cash", weight: 1 }]
        : asset.datatype === "quantity" && asset.exposure.length > 0
          ? asset.exposure
          : [{ assetClass: "unclassified", weight: 1 }];
      for (const { assetClass, weight } of terms) {
        const amount = value * weight;
        if (amount < 0) negative[assetClass] += amount;
        else positive[assetClass] += amount;
        grossExposure += assetClass === "cash" ? Math.max(amount, 0) : Math.abs(amount);
      }
    }

    return {
      positive,
      negative,
      netWorth: hasValue ? netWorth : null,
      shares: hasValue && netWorth !== 0 ? {
        positive: sharesOfNetWorth(positive, netWorth),
        negative: sharesOfNetWorth(negative, netWorth),
      } : null,
      grossExposure: hasValue ? grossExposure : null,
      leverage: hasValue && netWorth > 0 ? grossExposure / netWorth : null,
    };
  }));
}
