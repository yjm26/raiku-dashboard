<img src="public/brand/raikustats-logo-ink.svg" alt="raikustats" height="40">

Who holds **rkuSOL**, the liquid staking token from [Raiku](https://raiku.com/stake) on Solana: balances, estimated points and where the supply sits.

**Live:** [raikustats.xyz](https://raikustats.xyz)

![token](https://img.shields.io/badge/token-rkuSOL-01ffd9)
![solana](https://img.shields.io/badge/chain-Solana-9945FF)
![stack](https://img.shields.io/badge/stack-React%2FVite-lightgrey)

---

## Features

- **Supply by protocol** — how much rkuSOL sits in Jupiter Lend, Exponent, Kamino, other programs and wallets, for every day since 19 Aug 2026
- **Wallet lookup** — balance, points, rank, and what the wallet has in Jupiter Lend, with a rank card to download as PNG
- **Holder data** — every holder, points leaderboard, former holders, YT stakers
- **Markets** — Jupiter Lend, Exponent and the live selling rate on Jupiter
- **History** — APY, TVL, supply and rate, one reading per day, kept for good
- **Stake pool and projection** — fees, validator, epoch countdown, what a stake earns

## Data & sources

| Data | Source | Method |
|---|---|---|
| Supply, holders, balances | Solana RPC (`getProgramAccounts` + `getMultipleAccounts`) | Public endpoints, no API key |
| Pool/PDA classification | Curve check + program owner check | Off-curve owner (PDA) or owner != System Program → pool/PDA |
| Balance history (all wallets since launch) | Every transaction touching the rkuSOL mint, plus each wallet token account's own history (some swaps never name the mint) | Rebuilt in `data/ledger.json`; checked daily against on-chain balances |
| TVL, rate, pool fees, validator | Stake pool account on-chain | Decoded in `src/stake_pool.mjs`; the Raiku API is the fallback for TVL and rate |
| APY, official holders | [Raiku staking API](https://staking-api.mainnet.raiku.sh/v1/lsts) | `/v1/lsts` filtered by mint. The 30-day APY is computed from the growth of the pool rate |
| Who deposited in Jupiter Lend | Every transaction on the vault's rkuSOL account | Credited to the wallet that made it, in `data/lend_ledger.json`; the credits must add up to the vault balance |
| Supply by protocol | The balances above, grouped by program | One entry per day in `data/protocol_history.json` |
| Selling rate on Jupiter | Jupiter quote for selling 10 rkuSOL | Compared with the pool rate. Jupiter's USD price for rkuSOL is not used: it is from the last trade, often hours old |
| YT-rkuSOL staked on Exponent | Exponent's deposit/withdraw events for each rkuSOL vault, from every transaction touching its YT escrow (each event carries the position's balance after) | One `data/yt_ledger*.json` per market. New markets are found on-chain and tracked on their own; checked daily against every live position. YT points = 3 per staked YT per day until maturity (Exponent's listed boost), an estimate |
| SOL price | CoinGecko API | `simple/price` for solana/usd |
| Points | Local calculation | 1 point per rkuSOL per day actually held (from the ledger) |

### When a source fails

- Balances that don't add up to the mint's supply (within 1%) stop the run; the last snapshot stays.
- TVL and rate fall back from the chain to the Raiku API, then to the last published value. APY and official holders keep their last value.
- Lending, trading and Exponent figures keep their last value for up to two days.
- Figures carried over are never written to the history as new readings, and nothing is stored as zero.

## Accuracy & limitations

This dashboard provides **estimates, not official Raiku figures**. Details:

- **Points = 1 per rkuSOL per day actually held**, from each wallet's balance history since launch. A wallet that sells out stops earning but keeps its points; it stays in the total and on the leaderboard ("left") and is listed under Former holders. If a wallet's rebuilt balance ever disagrees with the chain, that wallet falls back to `balance × days held` and the FAQ shows how many.
- **Days held** = total days the wallet held any rkuSOL (gaps with a zero balance don't count).
- **Ledger verification (2026-09-25 backfill)**: 22,513 transactions; every personal wallet's history chains with no gaps, all 952 current balances match the chain, and replaying the history reproduces the balances in all 38 daily snapshots since Aug 19 (one difference: a sale 7 s before a snapshot was stamped).
- **Real wallets vs Holders**: "Holders" counts every token-account owner (including pools/PDAs). "Real wallets" only counts personal wallets: on-curve, System-Program-owned addresses. Program-derived addresses (lending markets, vaults, multisigs) are excluded even when they hold SOL or have no account. Most of the supply sits in pool/program accounts (normal for an LST).
- **Solscan match**: dashboard total holders ≈ Solscan's holder count, since both count all token accounts.
- Data is public on-chain data; verify independently before making decisions.

## Development

```bash
npm install
npm run dev        # local dev server
```

Build & preview:

```bash
npm run build
npm run preview
```

Test:

```bash
npm test           # vitest (unit + component)
npm run test:snapshot
```

## Data pipeline

```
fetch_holders.mjs       → getProgramAccounts (dataSlice + dataSize + memcmp) → all rkuSOL token accounts
                          + getMultipleAccounts → PDA vs real wallet classification
                          + Raiku API /v1/lsts  → official stats (holders, TVL, APY, launchDate)
crawl_firstseen.mjs     → per real wallet: getTokenAccountsByOwner + getSignaturesForAddress(account)
                          → first acquisition (cached in data/firstseen.json — immutable)
classify_pda.mjs        → program owner per PDA → label (Sanctum etc.)
generate_dashboard3.mjs  → combine everything → public/data/dashboard.json
update_daily.mjs          → daily update: re-fetch balances + regenerate snapshot (reuse firstSeen)
npm run build            → separate Vite build → dist/
```

### Scheduled updates

`.github/workflows/daily-update.yml` refreshes the data and `pages.yml` publishes the site. GitHub often starts scheduled runs late or skips them, so the workflow asks twice an hour and only refreshes when the snapshot is about 3 hours old. For a dependable clock, run `scripts/trigger-update.sh` from a server's crontab; setup is in the file.

To refresh by hand: `npm run update:build`.

## Repo structure

```
├── README.md
├── .github/workflows/      ← scheduled data update, deploy to GitHub Pages
├── public/brand/           ← logo and mark (SVG), avatar (PNG)
├── scripts/                ← update schedule, loading skeleton in index.html
├── public/data/dashboard.json ← normalized snapshot for React
├── src/
│   ├── paths.mjs           ← repository-relative paths
│   ├── build_snapshot.mjs  ← pure deterministic snapshot calculations
│   ├── generate_dashboard3.mjs ← writes public/data/dashboard.json
│   ├── rpc.mjs             ← RPC helper (multi-endpoint, retry)
│   ├── fetch_holders.mjs   ← fetch all holders + classification + Raiku stats
│   ├── crawl_firstseen.mjs ← first acquisition per wallet (one-time)
│   ├── classify_pda.mjs    ← label program-owner PDAs
│   ├── update_daily.mjs    ← refresh data + regenerate snapshot
│   └── app/                ← React frontend (components, data layer)
└── data/
    ├── holders_full.json   ← latest holder snapshot
    ├── ledger.json         ← every wallet's balance history
    ├── lend_ledger.json    ← deposits in Jupiter Lend per wallet
    ├── yt_ledger*.json     ← staked YT per Exponent market
    ├── history.json, protocol_history.json ← daily records
    ├── firstseen.json      ← first-acquisition cache
    ├── pda_labels.json     ← PDA labels
    └── *.json              ← intermediate results
```

## Deployment (Vercel)

Ready to deploy directly to Vercel:

- **Build command:** `npm run build`
- **Output directory:** `dist`
- Cron is enabled via `vercel.json` (requires Hobby plan or above for cron)

## Disclaimer

This dashboard is **not affiliated with Raiku**. Data is public on-chain data; points are estimates, not official figures. Do not use as a basis for financial decisions.

---

Built by [@eunoiabluu](https://x.com/eunoiabluu) · X: [@eunoiabluu](https://x.com/eunoiabluu) · GitHub: [yjm26/raiku-dashboard](https://github.com/yjm26/raiku-dashboard)
