// What the market figures mean for someone holding rkuSOL. Everything here is worked out from the
// snapshot; amounts are in SOL unless the name says otherwise.
const DAY = 86_400_000;
const num = (value) => (value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value));
const known = (...values) => values.every((value) => value != null);

// Growth over `days` at a yearly rate that compounds, as a fraction.
export const growth = (apyPct, days) => (1 + apyPct / 100) ** (days / 365) - 1;

// Exponent's fees, read from the Jan 14 market's own accounts on 24 Dec 2026: 5.5% of what YT collects
// (interest_bps_fee), and a swap fee of 0.2% for a year to maturity that shrinks to nothing on the way
// (ln_fee_rate_root = ln 1.002).
export const YT_YIELD_FEE = 0.055;
export const swapFee = (daysLeft) => 1.002 ** (Math.max(0, daysLeft) / 365) - 1;
// The yield YT keeps over `days`, per SOL.
const ytYield = (apyPct, days) => growth(apyPct, days) * (1 - YT_YIELD_FEE);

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

export const MAX_DAYS = 1095;

/**
 * The same `amount` of rkuSOL put to four uses for `days`; without `days`, until the next Exponent
 * maturity, or 30 days when there is none. `net` is what a use adds in SOL, `points` the estimate at
 * 1 per rkuSOL per day. Every rate is taken to stay where it is, and Exponent's fees are counted.
 */
export function compareUses(snapshot, amount, days = null) {
  const rate = num(snapshot?.stats?.rateSolPerRkuSol); const apy = expectedApy(snapshot); const size = num(amount);
  if (!known(rate, apy, size) || size <= 0) return null;
  const market = nextMarket(snapshot); const at = snapshotTime(snapshot);
  const left = market ? (market.maturityMs - at) / DAY : null;
  const span = days == null ? left ?? 30 : num(days);
  if (span == null || span <= 0 || (days != null && span > MAX_DAYS)) return null;
  const stage = left == null ? null : span < left ? 'before' : span > left ? 'after' : 'at';
  const sol = size * rate; const solUsd = num(snapshot?.defi?.market?.solUsd) ?? num(snapshot?.stats?.solPriceUsd);
  const earned = sol * growth(apy, span); const points = size * span;
  const uses = [{ key: 'hold', net: earned, points }];

  if (market) {
    const price = Number(market.ptPrice);
    // One PT costs `price` SOL and pays out 1 SOL of rkuSOL at maturity. Sold before that, it has gained
    // its share of the discount; kept longer, the payout goes on earning and collecting points as rkuSOL.
    const kept = Math.min(span, left); const after = span - kept;
    const worth = price ** ((left - kept) / left);
    const bought = (1 - swapFee(left)) / price; const sold = 1 - swapFee(left - kept);
    uses.push({ key: 'pt', net: sol * (bought * worth * sold * (1 + growth(apy, after)) - 1), points: after > 0 ? size * bought / (1 + growth(apy, left)) * after : 0 });
    const ytPrice = num(market.ytPrice); const perDay = num(snapshot?.yt?.pointsPerYtDay) ?? num(market.ytMultiplier);
    // YT on the same amount: it collects the yield of that much SOL, and is worth nothing at maturity.
    // Sold before that, it returns what the same market rate still puts on the days left.
    if (known(ytPrice, perDay)) {
      const cost = ytPrice * (1 + swapFee(left)); const back = price < 1 ? ytPrice * (1 - worth) / (1 - price) * sold : 0; const ytPoints = sol * perDay * kept;
      uses.push({ key: 'yt', cost: sol * cost, back: sol * back, net: earned + sol * (ytYield(apy, kept) - cost + back), points: points + ytPoints, ytPoints });
    }
  }

  const vault = snapshot?.defi?.jupiterLend; const [ltv, apr] = [vault?.ltvPct, vault?.borrowAprPct].map(num);
  // The vault's average loan, with SOL staying at today's price.
  if (known(ltv, apr, solUsd) && ltv > 0) uses.push({ key: 'lend', net: earned - sol * ltv / 100 * apr / 100 * span / 365, points: null, loanUsd: sol * solUsd * ltv / 100, ltvPct: ltv, liquidation: liquidation(vault, solUsd) });

  return { amount: size, sol, solUsd, apy, days: span, endMs: at + span * DAY, market, stage, uses, best: uses.reduce((a, b) => (b.net > a.net ? b : a)).key };
}

// The first whole day from which PT, bought and sold again with both fees, gains more than holding.
// Null when it never does before the maturity.
export function ptPaysFrom(snapshot) {
  const net = (plan, key) => plan.uses.find((use) => use.key === key)?.net;
  const left = compareUses(snapshot, 1); if (!left?.market) return null;
  for (let days = 1; days < left.days; days++) { const plan = compareUses(snapshot, 1, days); if (net(plan, 'pt') > net(plan, 'hold')) return days; }
  return net(left, 'pt') > net(left, 'hold') ? Math.ceil(left.days) : null;
}

// What the price of one YT is made of, in SOL: the yield it should collect, and the rest, a bet on points.
export function ytPriceParts(snapshot) {
  const market = nextMarket(snapshot); const apy = expectedApy(snapshot); const price = num(market?.ytPrice);
  if (!known(price, apy) || price <= 0) return null;
  const collects = Math.min(price, ytYield(apy, (market.maturityMs - snapshotTime(snapshot)) / DAY));
  return { price, yield: collects, points: price - collects };
}

// What a YT buyer pays for points: its price less the yield it should collect, per 1,000 points.
export function pointsPrice(snapshot) {
  const market = nextMarket(snapshot); const apy = expectedApy(snapshot);
  const perDay = num(snapshot?.yt?.pointsPerYtDay) ?? num(market?.ytMultiplier); const solUsd = num(snapshot?.defi?.market?.solUsd);
  if (!market || !known(apy, perDay, solUsd, num(market.ytPrice)) || perDay <= 0) return null;
  const days = (market.maturityMs - snapshotTime(snapshot)) / DAY;
  return (market.ytPrice - ytYield(apy, days)) / (perDay * days) * 1000 * solUsd;
}

// The average APY at which YT's yield just pays back its price.
export function ytBreakEven(snapshot) {
  const market = nextMarket(snapshot); const price = num(market?.ytPrice);
  if (price == null) return null;
  return ((1 + price / (1 - YT_YIELD_FEE)) ** (365 / ((market.maturityMs - snapshotTime(snapshot)) / DAY)) - 1) * 100;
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
