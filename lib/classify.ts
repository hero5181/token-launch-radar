// Snapshot types and the pre-token filter.
//
// A protocol belongs on the radar when DefiLlama records no token for it
// (both gecko_id and symbol null) and it is not a wrapped, staked or bridged
// product of a token that already trades. The same rule the house used for
// its $50M watchlist is applied at every size, so the board also catches the
// early protocols below the floor. "Records no token" is the claim, never
// "has no token": DefiLlama's record is evidence, not proof.

export interface Protocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: Protocol[];
  watchlist: string[];
}

const PRODUCT_CATEGORIES = new Set([
  'Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking',
  'Restaked BTC', 'CEX',
]);
const PRODUCT_WORD = /\b(wrapped|staked|staking)\b/i;
const EXCHANGE_PREFIX = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/;

export function recordsNoToken(p: Protocol): boolean {
  return p.gecko_id === null && p.symbol === null;
}

const VERSION_SUFFIX = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

export function isProductOfTradedToken(p: Protocol): boolean {
  return (p.category !== null && PRODUCT_CATEGORIES.has(p.category))
    || PRODUCT_WORD.test(p.name)
    || EXCHANGE_PREFIX.test(p.name)
    || VERSION_SUFFIX.test(p.name);
}

/** Every pre-token protocol in the snapshot, watchlist and early alike. */
export function preTokenUniverse(snapshot: Snapshot): Protocol[] {
  return snapshot.protocols.filter(
    (p) => recordsNoToken(p) && !isProductOfTradedToken(p),
  );
}

export interface CategoryMultiple {
  category: string;
  comps: number;
  /** Median market-cap / TVL of token-bearing protocols in the category. */
  median: number;
  /** The median shrunk toward the global median when comps are few. */
  used: number;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/**
 * What a launched token is worth per dollar of TVL, learned from the
 * snapshot itself: for each category, the median mcap/TVL of protocols whose
 * token already trades. Categories with few comps shrink toward the global
 * median (weight n/(n+4)) so one outlier cannot price a whole category.
 */
export function categoryMultiples(snapshot: Snapshot): Map<string, CategoryMultiple> {
  const byCategory = new Map<string, number[]>();
  const all: number[] = [];
  for (const p of snapshot.protocols) {
    if (p.mcap_usd === null || p.tvl_usd <= 0) continue;
    const ratio = p.mcap_usd / p.tvl_usd;
    if (!Number.isFinite(ratio) || ratio <= 0 || ratio > 20) continue;
    all.push(ratio);
    const key = p.category ?? 'Other';
    byCategory.set(key, [...(byCategory.get(key) ?? []), ratio]);
  }
  const global = median(all);
  const out = new Map<string, CategoryMultiple>();
  for (const [category, ratios] of byCategory) {
    const med = median(ratios);
    const w = ratios.length / (ratios.length + 8);
    out.set(category, {
      category, comps: ratios.length, median: med,
      // Cap at 0.65x TVL: a pre-token protocol priced richer than most
      // traded peers is a model artefact, not a launch estimate.
      used: Math.min(0.65, med * w + global * (1 - w)),
    });
  }
  out.set('Other', { category: 'Other', comps: all.length, median: global, used: global });
  return out;
}

export function multipleFor(
  multiples: Map<string, CategoryMultiple>, category: string | null,
): CategoryMultiple {
  return multiples.get(category ?? 'Other') ?? multiples.get('Other')!;
}
