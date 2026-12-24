// One row a day of the market figures that are only published as "right now", so the page can say
// how they moved. A figure kept from an earlier run isn't today's, so it is left out.
export function marketDay(date, defiMarket) {
  const read = (key) => (defiMarket?.asOf?.[key] === defiMarket?.fetchedAt ? defiMarket?.[key] : null);
  const vault = read('jupiterLend');
  const live = (read('exponentMarkets') || []).filter((m) => m.status === 'active' && m.maturityMs > Date.parse(date));
  const exponent = live.sort((a, b) => a.maturityMs - b.maturityMs)[0];
  const market = read('market');
  const row = {
    date,
    borrowAprPct: vault?.borrowAprPct ?? null,
    ltvPct: vault?.ltvPct ?? null,
    fixedApyPct: exponent?.impliedApyPct ?? null,
    maturityMs: exponent?.maturityMs ?? null,
    // Only from a real sell quote: before 23 Dec 2026 this came from two prices read hours apart.
    spreadBps: market?.quoteSize ? market.pegSpreadBps ?? null : null,
  };
  return Object.values(row).some((value, i) => i > 0 && value != null) ? row : null;
}
