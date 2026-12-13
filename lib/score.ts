// The value model. Every input is a snapshot figure; nothing is hardcoded
// per protocol.
//
//   implied launch value = TVL x category multiple x growth x maturity
//                          x reach x launch probability
//
// - category multiple: median mcap/TVL of token-bearing peers (classify.ts),
//   so a DEX dollar and a lending dollar price differently.
// - growth: the 7-day TVL change, damped (a week is noise) and clamped.
// - maturity: how long DefiLlama has tracked it with no token recorded.
//   Very young protocols are unproven; very old ones have had chances to
//   launch and passed, so the curve peaks in between.
// - reach: chains it runs on, log-damped; distribution is worth something.
// - launch probability: a transparent prior from size, age and category
//   norms, so the board ranks by expected value, not fantasy FDV. The raw
//   (unweighted) implied FDV is shown beside it in the detail view.

import type { CategoryMultiple, Protocol } from './classify.ts';

export interface Scored {
  impliedValueUsd: number;
  impliedFdvUsd: number;
  multiple: number;
  compCount: number;
  growthFactor: number;
  maturityFactor: number;
  reachFactor: number;
  launchProbability: number;
  ageDays: number | null;
  confidence: 'high' | 'medium' | 'low';
  signals: string[];
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function ageDays(p: Protocol, asOf: string): number | null {
  if (!p.listed_at) return null;
  const ms = Date.parse(asOf) - Date.parse(p.listed_at);
  return Number.isFinite(ms) ? Math.max(0, Math.round(ms / 86_400_000)) : null;
}

function growthFactor(change7d: number | null): number {
  if (change7d === null) return 1;
  // +10% in a week is worth +8% of value, -20% costs 16%: damped, clamped.
  return clamp(1 + change7d * 0.008, 0.72, 1.28);
}

function maturityFactor(age: number | null): number {
  if (age === null) return 0.92; // untracked age: small discount
  if (age < 90) return 0.78 + (age / 90) * 0.14; // unproven
  if (age < 540) return 0.92 + ((age - 90) / 450) * 0.16; // sweet spot
  return clamp(1.08 - ((age - 540) / 1460) * 0.18, 0.9, 1.08); // passed chances
}

function reachFactor(chains: string[]): number {
  return 1 + Math.min(0.12, Math.log2(1 + chains.length) * 0.03);
}

// Categories whose business model usually ends in a governance/points token
// versus ones that often stay tokenless (curators, RWA issuers, payments).
const CATEGORY_LAUNCH_BIAS: Record<string, number> = {
  Dexs: 0.16, Derivatives: 0.16, Lending: 0.12, Yield: 0.12,
  'Yield Aggregator': 0.1, CDP: 0.08, Restaking: 0.14, 'Basis Trading': 0.08,
  'Onchain Capital Allocator': 0.04, 'Risk Curators': -0.18, RWA: -0.08,
  Payments: -0.04, Chain: 0.1, CeDeFi: 0.02, Insurance: 0.02,
};

function launchProbability(p: Protocol, age: number | null): number {
  let prob = 0.34;
  prob += clamp(Math.log10(Math.max(p.tvl_usd, 1) / 5e7) * 0.09, -0.12, 0.2);
  if (age !== null) {
    if (age < 180) prob += 0.08; // fresh, points season plausible
    else if (age > 1095) prob -= 0.14; // three years, still nothing
    else if (age > 730) prob -= 0.07;
  }
  prob += CATEGORY_LAUNCH_BIAS[p.category ?? ''] ?? 0;
  if ((p.change_7d ?? 0) > 5) prob += 0.04;
  if ((p.change_7d ?? 0) < -10) prob -= 0.04;
  return clamp(prob, 0.05, 0.85);
}

export function scoreProtocol(
  p: Protocol, mult: CategoryMultiple, asOf: string, onWatchlist: boolean,
): Scored {
  const age = ageDays(p, asOf);
  const growth = growthFactor(p.change_7d);
  const maturity = maturityFactor(age);
  const reach = reachFactor(p.chains);
  const prob = launchProbability(p, age);
  const fdv = p.tvl_usd * mult.used * growth * maturity * reach;
  const signals: string[] = [];
  if (onWatchlist) signals.push('On the $50M watchlist: size without a recorded token');
  if (p.tvl_usd >= 5e8) signals.push('Half-billion TVL club: launch would be a headline event');
  if ((p.change_7d ?? 0) >= 5) signals.push(`TVL growing fast: +${p.change_7d!.toFixed(1)}% in 7 days`);
  if ((p.change_7d ?? 0) <= -10) signals.push(`TVL falling: ${p.change_7d!.toFixed(1)}% in 7 days, farm with care`);
  if (age !== null && age < 180) signals.push('Tracked under 6 months: early, points-season window');
  if (age !== null && age > 1095) signals.push('Tracked 3+ years with no token recorded: launch less likely');
  if (p.chains.length >= 5) signals.push(`Runs on ${p.chains.length} chains: wide distribution`);
  if (mult.comps >= 8) signals.push(`Priced off ${mult.comps} traded peers in ${p.category ?? 'its category'}`);
  const confidence = mult.comps >= 8 && age !== null ? 'high'
    : mult.comps >= 3 ? 'medium' : 'low';
  return {
    impliedValueUsd: Math.max(1, Math.round(fdv * prob)),
    impliedFdvUsd: Math.max(1, Math.round(fdv)),
    multiple: mult.used,
    compCount: mult.comps,
    growthFactor: growth,
    maturityFactor: maturity,
    reachFactor: reach,
    launchProbability: prob,
    ageDays: age,
    confidence,
    signals,
  };
}
