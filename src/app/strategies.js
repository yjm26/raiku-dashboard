// What the market figures mean for someone holding rkuSOL. Everything here is worked out from the
// snapshot; amounts are in SOL unless the name says otherwise.
const DAY = 86_400_000;
const num = (value) => (value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value));
const known = (...values) => values.every((value) => value != null);

// Growth over `days` at a yearly rate that compounds, as a fraction.
export const growth = (apyPct, days) => (1 + apyPct / 100) ** (days / 365) - 1;

// The live Exponent market that matures first.
export function nextMarket(snapshot, at = snapshotTime(snapshot)) {
  return (snapshot?.defi?.exponentMarkets || [])
    .filter((m) => m.status === 'active' && m.maturityMs > at && num(m.ptPrice) > 0)
    .sort((a, b) => a.maturityMs - b.maturityMs)[0] ?? null;
}

// Prices belong to the moment they were read, so days are counted from there, not from now.
export function snapshotTime(snapshot) {
  const read = Date.parse(snapshot?.defi?.asOf?.exponentMarkets ?? snapshot?.ts ?? '');
  return Number.isFinite(read) ? read : Date.now();
}

// The yield to expect: the pool's own last 30 days, as in the calculator.
export const expectedApy = (snapshot) => [snapshot?.stats?.apy30dPct, snapshot?.stats?.apyPct].map(num).find((value) => value > 0) ?? null;

// The SOL price at which a loan of `ltvPct` reaches the liquidation threshold.
export function liquidation(vault, solUsd) {
  const [ltv, limit, price] = [vault?.ltvPct, vault?.liquidationThresholdPct, solUsd].map(num);
  if (!known(ltv, limit, price) || ltv <= 0 || limit <= ltv) return null;
  return { solUsd: price * ltv / limit, dropPct: (1 - ltv / limit) * 100 };
}

/**
 * The same `amount` of rkuSOL put to four uses until the next Exponent maturity (or 30 days when there
 * is none): `net` is what it adds in SOL, `points` the estimate at 1 per rkuSOL per day.
 */
export function compareUses(snapshot, amount) {
  const rate = num(snapshot?.stats?.rateSolPerRkuSol); const apy = expectedApy(snapshot); const size = num(amount);
  if (!known(rate, apy, size) || size <= 0) return null;
  const market = nextMarket(snapshot); const at = snapshotTime(snapshot);
  const days = market ? (market.maturityMs - at) / DAY : 30;
  const sol = size * rate; const solUsd = num(snapshot?.defi?.market?.solUsd) ?? num(snapshot?.stats?.solPriceUsd);
  const earned = sol * growth(apy, days); const points = size * days;
  const uses = [{ key: 'hold', net: earned, points }];

  if (market) {
    // One PT costs ptPrice SOL and pays out 1 SOL of rkuSOL at maturity.
    uses.push({ key: 'pt', net: sol * (1 / market.ptPrice - 1), points: 0 });
    const ytPrice = num(market.ytPrice); const perDay = num(snapshot?.yt?.pointsPerYtDay) ?? num(market.ytMultiplier);
    // YT on the same amount: it collects the yield of that much SOL, then is worth nothing.
    if (known(ytPrice, perDay)) uses.push({ key: 'yt', cost: sol * ytPrice, net: earned + sol * (growth(apy, days) - ytPrice), points: points + sol * perDay * days, ytPoints: sol * perDay * days });
  }

  const vault = snapshot?.defi?.jupiterLend; const [ltv, apr] = [vault?.ltvPct, vault?.borrowAprPct].map(num);
  // The vault's average loan, with SOL staying at today's price.
  if (known(ltv, apr, solUsd) && ltv > 0) uses.push({ key: 'lend', net: earned - sol * ltv / 100 * apr / 100 * days / 365, points: null, loanUsd: sol * solUsd * ltv / 100, ltvPct: ltv, liquidation: liquidation(vault, solUsd) });

  return { amount: size, sol, solUsd, apy, days, endMs: at + days * DAY, market, uses, best: uses.reduce((a, b) => (b.net > a.net ? b : a)).key };
}

// What the price of one YT is made of, in SOL: the yield it should collect, and the rest, a bet on points.
export function ytPriceParts(snapshot) {
  const market = nextMarket(snapshot); const apy = expectedApy(snapshot); const price = num(market?.ytPrice);
  if (!known(price, apy) || price <= 0) return null;
  const collects = Math.min(price, growth(apy, (market.maturityMs - snapshotTime(snapshot)) / DAY));
  return { price, yield: collects, points: price - collects };
}

// What a YT buyer pays for points: its price less the yield it should collect, per 1,000 points.
export function pointsPrice(snapshot) {
  const market = nextMarket(snapshot); const apy = expectedApy(snapshot);
  const perDay = num(snapshot?.yt?.pointsPerYtDay) ?? num(market?.ytMultiplier); const solUsd = num(snapshot?.defi?.market?.solUsd);
  if (!market || !known(apy, perDay, solUsd, num(market.ytPrice)) || perDay <= 0) return null;
  const days = (market.maturityMs - snapshotTime(snapshot)) / DAY;
  return (market.ytPrice - growth(apy, days)) / (perDay * days) * 1000 * solUsd;
}

// The average APY at which YT's yield just pays back its price.
export function ytBreakEven(snapshot) {
  const market = nextMarket(snapshot); const price = num(market?.ytPrice);
  if (price == null) return null;
  return ((1 + price) ** (365 / ((market.maturityMs - snapshotTime(snapshot)) / DAY)) - 1) * 100;
}

// Selling on the market now against handing rkuSOL back to the pool, for the size that was quoted.
export function sellOrUnstake(snapshot) {
  const market = snapshot?.defi?.market; const fees = snapshot?.stakePool?.fees;
  const [sell, pool, size] = [market?.marketRateSol, market?.poolRateSol, market?.quoteSize].map(num);
  const fee = num(fees?.stakeWithdrawalPct);
  if (!known(sell, pool, size, fee)) return null;
  const unstake = pool * (1 - fee / 100); const apy = expectedApy(snapshot); const pct = (sell / unstake - 1) * 100;
  return { size, worth: pool * size, sell: sell * size, unstake: unstake * size, feePct: fee, pct, days: apy ? Math.abs(pct) / (apy / 365) : null };
}

// A figure from `days` days before the latest record, or the closest earlier one within a few days.
export function earlier(history = [], key, days = 7) {
  const rows = history.filter((row) => num(row?.[key]) != null).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (rows.length < 2) return null;
  const target = Date.parse(rows.at(-1).date) - days * DAY;
  const row = rows.filter((r) => Date.parse(r.date) <= target).at(-1);
  return row && target - Date.parse(row.date) <= 3 * DAY ? { date: row.date, value: num(row[key]) } : null;
}

// How much rkuSOL moved into (or out of) a protocol over the last `days` days on record.
export function protocolChange(history = [], name, days = 90) {
  const rows = [...history].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (rows.length < 2) return null;
  const last = rows.at(-1); const target = Date.parse(last.date) - days * DAY;
  const first = rows.find((row) => Date.parse(row.date) >= target);
  const of = (row) => num(row.protocols?.[name]) ?? 0;
  return { days: Math.round((Date.parse(last.date) - Date.parse(first.date)) / DAY), from: of(first), to: of(last), change: of(last) - of(first) };
}
