import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { NetWorthPortfolio } from "@/components/net-worth/net-worth-portfolio";
import { LeverageChart } from "@/components/net-worth/leverage-chart";
import { ExposureTooltip } from "@/components/net-worth/net-worth-by-asset-class";
import { buildHallOfFame } from "@/lib/analytics/hall-of-fame";
import { netWorthFixture } from "./support/net-worth-fixture";

const { report, benchmarkInputs, growthSeries } = netWorthFixture();
const hallOfFame = buildHallOfFame(report, { CHF: [], EUR: [] }, report.periods.at(-1)!);

function render(props: Partial<Parameters<typeof NetWorthPortfolio>[0]> = {}) {
  return renderToStaticMarkup(
    <NetWorthPortfolio report={report} benchmarkInputs={benchmarkInputs} growthSeries={growthSeries} hallOfFame={hallOfFame} {...props} />,
  );
}

describe("NetWorthPortfolio", () => {
  const html = render();

  it("headlines the current net worth in the first currency", () => {
    assert.match(html, /<h1[^>]*>93,400 CHF<\/h1>/);
  });

  it("splits the asset table into financial, cash and other sections with group totals", () => {
    for (const heading of ["Financial instruments", "Cash assets", "Other assets", "Net Worth"]) assert.match(html, new RegExp(`>${heading}<`));
    assert.match(html, /<th[^>]*>Financial instruments<\/th>(<td[^>]*>[\d,—]+<\/td>)+/);
    assert.match(html, />1,300<\/td>/);
  });

  it("shows January to December of the selected year plus the current period, whatever data exists", () => {
    const year = report.periods.at(-1)!.slice(2, 4);
    const header = html.match(/<thead[\s\S]*?<\/thead>/)![0];
    const months = [...header.matchAll(/<th[^>]*>([A-Z][a-z]{2,3})-(\d{2})<\/th>/g)];
    assert.equal(months.length, 12);
    assert.ok(months.every((match) => match[2] === year));
    assert.match(months[0][1], /^Jan/);
    assert.match(months[11][1], /^Dec/);
    assert.match(header, /<th[^>]*>Current<\/th>\s*<\/tr>/);
  });

  it("totals every currency and the first currency's changes, with plain numbers", () => {
    assert.equal((html.match(/>Total<\/th>/g) ?? []).length, 2);
    for (const label of ["Abs. change", "% change"]) assert.match(html, new RegExp(`>${label}<`));
    assert.match(html, />93,400</);
    assert.match(html, />87,100</);
    assert.match(html, />2477\.1%</);
    assert.doesNotMatch(html, /[$€£]/);
  });

  it("shows missing values as a dash", () => {
    assert.match(html, /<td[^>]*>—<\/td>/);
    assert.doesNotMatch(html, /NaN|undefined|Infinity/);
  });

  it("links instruments to their quote page by display name and prints other assets plain", () => {
    assert.match(html, /<a href="https:\/\/finance\.yahoo\.com\/quote\/VT"[^>]*>Vanguard World<\/a>/);
    assert.match(html, /<th[^>]*>Savings<\/th>/);
    assert.match(html, /<td[^>]*>VT<\/td>/);
  });

  it("colours year-to-date performance by sign", () => {
    assert.match(html, /bg-celadon text-black">8\.4%</);
    assert.match(html, /text-black">0\.0%</);
    assert.match(html, /text-black">—</);
  });

  it("offers the benchmark comparison, growth sources, rankings and per-currency chart", () => {
    assert.match(html, />Benchmark comparison</);
    assert.match(html, /<select aria-label="Rebalancing interval"/);
    assert.match(html, />Net-worth growth sources</);
    assert.match(html, />Hall of fame</);
    assert.match(html, />Net worth by currency</);
    assert.match(html, />Net Worth by asset class</);
    assert.ok(html.indexOf(">Net Worth by asset class<") > html.indexOf(">Net worth by currency<"));
    assert.ok(html.indexOf(">Leverage ratio<") > html.indexOf(">Net Worth by asset class<"));
    const exposureSection = html.split('aria-label="Net worth by asset class"')[1].split("</section>")[0];
    assert.doesNotMatch(exposureSection, /Leverage|1\.00×/);
    assert.doesNotMatch(exposureSection, /Estimated exposure in/);
    assert.match(html, />1\.00×</);
  });

  describe("ExposureTooltip", () => {
    it("shows positive and negative shares of net worth alongside amounts", () => {
      const base = report.exposures[0][0];
      const point = {
        ...base, label: "Current", period: "2026-01-01", netWorth: 100, grossExposure: 150,
        positive: { ...base.positive, equities: 150 },
        negative: { ...base.negative, cash: -50 },
        shares: { positive: { ...base.positive, equities: 1.5 }, negative: { ...base.negative, cash: -0.5 } },
      };
      const html = renderToStaticMarkup(<ExposureTooltip active payload={[{ payload: point }]} currency="EUR" />).replaceAll("<!-- -->", "");
      assert.match(html, /Equities: 150 EUR \(150% of net worth\)/);
      assert.match(html, /Cash \(negative\): -50 EUR \(-50% of net worth\)/);
    });

    it("shows unavailable percentages when net worth is zero", () => {
      const point = { ...report.exposures[0][0], label: "Current", period: "2026-01-01", netWorth: 0, shares: null };
      const html = renderToStaticMarkup(<ExposureTooltip active payload={[{ payload: point }]} currency="CHF" />).replaceAll("<!-- -->", "");
      assert.match(html, /— of net worth/);
      assert.doesNotMatch(html, /NaN|Infinity/);
    });
  });

  describe("LeverageChart", () => {
    it("uses the selected currency and date range", () => {
      const exposures = report.exposures.map((series, currencyIndex) => series.map((point, index) => ({
        ...point, leverage: currencyIndex === 1 ? 2 + index : 1 + index,
      })));
      const html = renderToStaticMarkup(<LeverageChart report={{ ...report, exposures }} currencyIndex={1} startDate={report.periods[0]} endDate={report.periods[1]} />);
      assert.match(html, />3\.00×</);
      assert.doesNotMatch(html, />5\.00×</);
    });

    it("explains when no leverage ratios are available", () => {
      const exposures = report.exposures.map((series) => series.map((point) => ({ ...point, leverage: null })));
      const html = renderToStaticMarkup(<LeverageChart report={{ ...report, exposures }} currencyIndex={0} startDate={report.periods[0]} endDate={report.periods.at(-1)!} />);
      assert.match(html, /No leverage ratio is available in the selected range/);
      assert.doesNotMatch(html, /NaN|Infinity/);
    });
  });

  it("explains unavailable sections instead of hiding them", () => {
    const degraded = render({ benchmarkInputs: null, growthSeries: null, hallOfFame: null });
    assert.doesNotMatch(degraded, />Benchmark comparison</);
    assert.match(degraded, /Growth data is unavailable because cashflow data could not be loaded\./);
    assert.match(degraded, /Rankings are unavailable because cashflow data could not be loaded\./);
  });

  it("lists data-quality warnings only when there are any", () => {
    assert.doesNotMatch(html, /Data quality/);
    const warned = render({ report: { ...report, warnings: ["Download market data for XYZ with npm run download:market-data."] } });
    assert.match(warned, /Data quality/);
    assert.match(warned, /<li>Download market data for XYZ with npm run download:market-data\.<\/li>/);
  });

  it("links every aria-labelledby to an existing id, and ids are unique", () => {
    for (const match of html.matchAll(/aria-labelledby="([^"]+)"/g)) {
      for (const id of match[1].split(" ")) assert.ok(html.includes(`id="${id}"`), `Missing label target: ${id}`);
    }
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(new Set(ids).size, ids.length);
  });
});
