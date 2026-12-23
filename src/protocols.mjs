// Where rkuSOL sits: names for the program accounts that hold it, and the protocol each belongs to.
import { isProgramDerived } from './solana_address.mjs';

// Known program addresses (mainnet) → human label
const PROGRAM_LABELS = {
  'SP12tWFxD9oJsVWNavTTBZvMbA6gkAmxtVgxdqvyvhY': 'Sanctum Pool',
  'SPMBzsVUuoHA4Jm6KunbsotaahvVikZs1JyTW6iJvbn': 'Sanctum Pool',
  'SPMBzsVUuoHB4Nb2nTvM5RDNpLwG4P7f3fFfLqVjQqo': 'Sanctum Validator',
  // Jupiter Lend (Fluid liquidity protocol on Solana)
  'jupeiUmn818Jg1ekPURTpr4mFo29p46vygyykFJ3wZC': 'Jupiter Lend',
  // Exponent Finance: SY wrapper, PT/YT market, vaults (security.txt / shared upgrade authority)
  'XP1BRLn8eCYSygrd8er5P4GKdzqKbC3DLoSsS5UYVZy': 'Exponent',
  'XPC1MM4dYACDfykNuXYZ5una2DsMDWL24CrYubCvarC': 'Exponent',
  'sVau1tXvayVWfotzm9Ahcv2qfnnfRWttt78BCnNC6dD': 'Exponent vault',
  '5ocnV1qiCgaQR8Jb8xWnVbApfaygJ8tNoZfgPwsgx9kx': 'Sanctum',
  // Loopscale (named in the program's security.txt)
  '1oopBoJG58DgkUVKkEzKgyG9dvRmpgeEm1AVjoHkF78': 'Loopscale',
  'T1TANpTeScyeqVzzgNViGDNrkQ6qHz9KrSBS4aNXvGT': 'Titan',
  'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4': 'Jupiter',
  'CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK': 'Raydium CLMM',
  'whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc': 'Whirlpool (DEX)',
  TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA: 'Token Program',
  '11111111111111111111111111111111': 'System Program',
};

// Individual accounts identified on-chain (PDA re-derived from its seeds) → human label
const ACCOUNT_LABELS = {
  '7s1da8DduuBFqGra5bJBjpnvL5E9mGzCuMk1Qkh4or2Z': 'Jupiter Lend (rkuSOL/USDC)',
  '2NhLJRL9AeooN1DYv5b2LrcyCqZZbvrPp16N4gAjQEWk': 'Kamino (Raiku Market)',
  'BFvJqKjuWT6CcvRKE4A4ZvbqZFmu1uxYJpcZ5ko8nkgR': 'Exponent vault',
  'puiRBGikahXM4C7weFtNRFcs7bSUx8wVn1m5v6RA91o': 'Exponent (Ecosystem Vault)',
  '5zcERAjxHZo689pUNTw1rVSqFtcwy2Q58TUeE8muo1CM': 'Exponent CLMM',
  'H3T2vjWyDKG25JfgpggQrrkCivDa3iFQ7ueS5ifqaT8s': 'Kamino Farms',
  '8JS6XsMPo2u3EyeeY3p2jvzHEhdUtCKgarHpJ3PAonyv': 'Stake pool manager',
  'EngNMbabvVgioqmxtU2VdSZhTEBX431Lf7UC4Q32SYJj': 'Squads multisig',
  '9nBb3ovsUsDcNxdJ3sSFCEAgwTTbuwTiqYe5JUEu3uuN': 'Squads multisig',
  'DheMp3RPekY4sfym67RrvHoCnyS1sMv8D23AR8tqweW7': 'Squads multisig',
  '7fXDVWu2VaD51ipnm1N7C2U19bzWzuxb3Mz9fYEdQnmn': 'Squads multisig',
};

export function protocolGroupOf(label) {
  if (!label) return 'Other programs';
  if (label.startsWith('Jupiter Lend')) return 'Jupiter Lend';
  if (label.startsWith('Exponent')) return 'Exponent';
  if (label.startsWith('Kamino')) return 'Kamino';
  if (label.startsWith('Squads')) return 'Squads multisig';
  if (label.startsWith('Loopscale')) return 'Loopscale';
  if (label.startsWith('Sanctum')) return 'Sanctum';
  if (label === 'Stake pool manager') return 'Stake pool';
  return 'Other programs';
}

export function labelPda(holder, pdaLabels, programDerived) {
  // 1. Identified account
  if (ACCOUNT_LABELS[holder.owner]) return ACCOUNT_LABELS[holder.owner];
  // 2. Known from pda_labels.json
  const known = pdaLabels?.[holder.owner]?.known;
  if (known && known !== 'Unknown program' && known !== 'no-account (uninitialized/PDA)') return known;
  // 3. Program address we captured during classification
  if (holder.pdaProgram && PROGRAM_LABELS[holder.pdaProgram]) return PROGRAM_LABELS[holder.pdaProgram];
  // 4. Unknown program → generic
  if (holder.pdaProgram || programDerived) return 'Program account';
  // 5. No account on chain → closed/uninitialized
  return 'Closed account';
}

/**
 * Supply split into personal wallets and each protocol, for one day's balances.
 * holders: [{ owner, amountUi, pdaProgram?, isPda? }]. Off-curve owners are always programs.
 */
export function supplyByProtocol(holders, pdaLabels = {}, isProgram = (h) => Boolean(h.isPda) || isProgramDerived(h.owner)) {
  let wallets = 0;
  const protocols = {};
  for (const h of holders) {
    const amount = Number(h.amountUi) || 0;
    if (amount <= 0) continue;
    if (!isProgram(h)) { wallets += amount; continue; }
    const name = protocolGroupOf(labelPda(h, pdaLabels, isProgramDerived(h.owner)));
    protocols[name] = (protocols[name] ?? 0) + amount;
  }
  return { wallets, protocols };
}
