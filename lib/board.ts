// Assembles the ranked board from the snapshot: every pre-token protocol,
// scored, sorted by probability-weighted implied launch value, ranks 1..N.
// The same rows feed board.json (the gate) and data.js (the dashboard), so
// the page and the board can never disagree.

import {
  categoryMultiples, multipleFor, preTokenUniverse,
  type Protocol, type Snapshot,
} from './classify.ts';
import { farmPlan } from './farm.ts';
import { scoreProtocol } from './score.ts';

export interface BoardRow {
  slug: string;
  name: string;
  rank: number;
  implied_value_usd: number;
  implied_fdv_usd: number;
  farm_steps: string[];
  category: string;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_days: number | null;
  on_watchlist: boolean;
  multiple: number;
  comp_count: number;
  growth_factor: number;
  maturity_factor: number;
  reach_factor: number;
  launch_probability: number;
  confidence: string;
  signals: string[];
  cost_tier: string;
  weekly_minutes: number;
}

export interface Radar {
  asOf: string;
  source: string;
  floorUsd: number;
  protocolCount: number;
  watchlistCount: number;
  rows: BoardRow[];
  categories: { name: string; count: number; multiple: number; comps: number }[];
}

export function buildRadar(snapshot: Snapshot): Radar {
  const multiples = categoryMultiples(snapshot);
  const watchlist = new Set(snapshot.watchlist);
  const scored = preTokenUniverse(snapshot).map((p: Protocol) => {
    const mult = multipleFor(multiples, p.category);
    const s = scoreProtocol(p, mult, snapshot.as_of, watchlist.has(p.slug));
    const farm = farmPlan(p);
    return { p, s, farm };
  });
  scored.sort((a, b) => b.s.impliedValueUsd - a.s.impliedValueUsd
    || b.p.tvl_usd - a.p.tvl_usd || a.p.slug.localeCompare(b.p.slug));
  // Implied values must not rise as rank ascends; enforce monotonicity after
  // rounding so equal-value neighbours cannot invert.
  let ceiling = Number.POSITIVE_INFINITY;
  const rows: BoardRow[] = scored.map(({ p, s, farm }, i) => {
    const value = Math.min(s.impliedValueUsd, ceiling);
    ceiling = value;
    return {
      slug: p.slug, name: p.name, rank: i + 1,
      implied_value_usd: Math.max(1, value),
      implied_fdv_usd: s.impliedFdvUsd,
      farm_steps: farm.steps,
      category: p.category ?? 'Other',
      chains: p.chains, tvl_usd: p.tvl_usd, change_7d: p.change_7d,
      listed_at: p.listed_at, age_days: s.ageDays,
      on_watchlist: watchlist.has(p.slug),
      multiple: Number(s.multiple.toFixed(4)), comp_count: s.compCount,
      growth_factor: Number(s.growthFactor.toFixed(3)),
      maturity_factor: Number(s.maturityFactor.toFixed(3)),
      reach_factor: Number(s.reachFactor.toFixed(3)),
      launch_probability: Number(s.launchProbability.toFixed(3)),
      confidence: s.confidence, signals: s.signals,
      cost_tier: farm.costTier, weekly_minutes: farm.weeklyMinutes,
    };
  });
  const catCounts = new Map<string, number>();
  for (const r of rows) catCounts.set(r.category, (catCounts.get(r.category) ?? 0) + 1);
  const categories = [...catCounts.entries()]
    .map(([name, count]) => {
      const m = multipleFor(multiples, name);
      return { name, count, multiple: Number(m.used.toFixed(3)), comps: m.comps };
    })
    .sort((a, b) => b.count - a.count);
  return {
    asOf: snapshot.as_of, source: snapshot.source, floorUsd: snapshot.floor_usd,
    protocolCount: snapshot.protocols.length,
    watchlistCount: snapshot.watchlist.length, rows, categories,
  };
}

/** The gate's shape, checked locally so a bad board fails before submission. */
export function boardIssue(radar: Radar, snapshot: Snapshot): string | null {
  const rows = radar.rows;
  if (rows.length < 100 || rows.length > 4000) return `rows ${rows.length} outside 100..4000`;
  const slugs = new Set(snapshot.protocols.map((p) => p.slug));
  const seen = new Set<string>();
  let prev = Number.POSITIVE_INFINITY;
  for (const [i, r] of rows.entries()) {
    if (r.rank !== i + 1) return `rank ${r.rank} at position ${i + 1}`;
    if (!slugs.has(r.slug)) return `unknown slug ${r.slug}`;
    if (seen.has(r.slug)) return `duplicate slug ${r.slug}`;
    seen.add(r.slug);
    if (!Number.isInteger(r.implied_value_usd) || r.implied_value_usd <= 0) {
      return `bad implied value for ${r.slug}`;
    }
    if (r.implied_value_usd > prev) return `implied value rises at rank ${r.rank}`;
    prev = r.implied_value_usd;
    if (r.farm_steps.length < 3 || r.farm_steps.length > 12) {
      return `farm steps count for ${r.slug}`;
    }
    for (const step of r.farm_steps) {
      const len = step.trim().length;
      if (len < 20 || len > 600) return `farm step length ${len} for ${r.slug}`;
    }
  }
  for (const slug of snapshot.watchlist) {
    if (!seen.has(slug)) return `watchlist slug missing: ${slug}`;
  }
  return null;
}
