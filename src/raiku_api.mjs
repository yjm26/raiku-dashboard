// Raiku staking API: official holders, APY, TVL and the pool's exchange rate.
const LSTS_URL = 'https://staking-api.mainnet.raiku.sh/v1/lsts';
const VALIDATOR_URL = 'https://staking-api.mainnet.raiku.sh/v1/validator';

async function fetchJson(url, attempts = 3) {
  let last;
  for (let i = 0; i < attempts; i++) {
    try {
      const r = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) {
      last = e;
      if (i < attempts - 1) await new Promise((resolve) => setTimeout(resolve, 2000 * (i + 1)));
    }
  }
  throw last;
}

export async function fetchRaikuStats(mint) {
  try {
    const data = await fetchJson(LSTS_URL);
    for (const lst of data.lsts || []) {
      if (lst.mint === mint) {
        const pd = lst.provider_data || {};
        return {
          officialHolders: pd.holders,
          tvlLamports: lst.tvl_lamports,
          solValueLamports: lst.sol_value_lamports,
          latestApy: lst.latest_apy,
          avgApy: lst.avg_apy,
          launchDate: pd.launchDate,
          poolAddress: pd.pool?.pool,
        };
      }
    }
  } catch (e) { console.log('raiku stats ERR', e.message); }
  return {};
}

// Raiku's own validator ({ votePubkey, name }), used to name the pool's validator.
export async function fetchRaikuValidator() {
  try {
    const data = await fetchJson(VALIDATOR_URL);
    return data?.vote_pubkey && data?.name ? { votePubkey: data.vote_pubkey, name: data.name } : null;
  } catch (e) {
    console.log('raiku validator ERR', e.message);
    return null;
  }
}

const positive = (value) => (Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : null);

/**
 * Pool figures for this run. TVL and rate come from the stake pool account on chain, then the Raiku
 * API; APY and the official holder count exist only in the API. When every source for a figure fails,
 * the last published value is kept and named in `stale`, so an outage never shows as a drop to zero.
 */
export function resolvePoolStats({ api = {}, pool = null, previous = null }) {
  const stale = [];
  const pick = (name, ...sources) => {
    for (const value of sources) if (positive(value)) return Number(value);
    const last = positive(previous?.[name]);
    if (last) stale.push(name);
    return last;
  };
  return {
    ...api,
    tvlLamports: pick('tvlLamports', pool?.tvlLamports, api.tvlLamports),
    solValueLamports: pick('solValueLamports', pool?.rate ? pool.rate * 1e9 : null, api.solValueLamports),
    latestApy: pick('latestApy', api.latestApy),
    avgApy: pick('avgApy', api.avgApy),
    officialHolders: pick('officialHolders', api.officialHolders),
    launchDate: api.launchDate ?? previous?.launchDate,
    poolAddress: api.poolAddress ?? previous?.poolAddress,
    stale,
  };
}

// SOL per rkuSOL. The pool's own rate (sol_value) is exact; TVL ÷ supply is only a
// fallback, because the two are sampled at different moments and drift apart.
export function exchangeRate(stats, supplyUi) {
  const solValue = Number(stats?.solValueLamports) / 1e9;
  if (Number.isFinite(solValue) && solValue > 0) return solValue;
  const tvlSol = Number(stats?.tvlLamports) / 1e9;
  return supplyUi && Number.isFinite(tvlSol) && tvlSol > 0 ? tvlSol / supplyUi : null;
}
