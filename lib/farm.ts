// Farm plans: concrete steps per category, with cost and time. Plans are
// templates keyed by what the protocol does, filled with its own chains and
// size, because the snapshot carries no per-protocol points programme. Each
// plan says what to do, what it costs, how long to keep it up, and the risk
// that makes it not free money. Nothing here is financial advice.

import type { Protocol } from './classify.ts';

export interface FarmPlan {
  steps: string[];
  costTier: 'low' | 'medium' | 'high';
  weeklyMinutes: number;
}

function chainList(p: Protocol): string {
  const chains = p.chains.slice(0, 3);
  return chains.length ? chains.join(', ') : 'its home chain';
}

function sizeTier(p: Protocol): string {
  if (p.tvl_usd >= 5e8) return 'a headline-size protocol, so expect a crowded farm and snapshot-style criteria';
  if (p.tvl_usd >= 5e7) return 'a mid-size protocol, busy enough that early wallets usually matter';
  return 'a small protocol, where a modest early position can still rank';
}

const PLANS: Record<string, (p: Protocol) => string[]> = {
  Dexs: (p) => [
    `Provide liquidity on ${chainList(p)} in a top pair and leave it for at least 4-8 weeks; points programmes reward duration, not a weekend.`,
    'Swap through the router weekly in varied sizes (for example 5 swaps of $100-$1,000) so volume and distinct days both register.',
    'Use limit orders or advanced order types if offered; feature usage is a common airdrop criterion.',
    'Keep gas costs under 1% of capital by batching on the cheapest chain it supports.',
  ],
  Lending: (p) => [
    `Supply a blue-chip asset on ${chainList(p)} and borrow a small amount against it; both sides of the book usually count.`,
    'Keep health factor above 1.5 and check weekly; a liquidation erases the farm and the capital.',
    'Hold the position 6-12 weeks and add on dips rather than churning in and out.',
    'Vote or delegate if governance exists off-token; participation lists are reused at launch.',
  ],
  Derivatives: (p) => [
    `Trade small, real size on ${chainList(p)} across several weeks; volume tiers usually need distinct trading days.`,
    'Provide liquidity to the vault or insurance pool if one exists; LP points often outrank trader points.',
    'Avoid wash trading: self-matched volume is the first thing sybil filters remove.',
    'Cap total fees at a fixed budget (for example $50-$200) and stop when it is spent.',
  ],
  Yield: (p) => [
    `Deposit into a flagship vault on ${chainList(p)} and stay at least one full epoch or 30 days, whichever is longer.`,
    'Prefer vaults that show a points or multiplier badge; unbadged vaults may earn nothing.',
    'Compound rewards manually once a week to create a visible activity trail.',
    'Read the vault strategy first: yield that comes from leverage can unwind in a drawdown.',
  ],
  'Yield Aggregator': (p) => [
    `Route deposits through its aggregator vaults on ${chainList(p)} rather than the underlying protocol directly.`,
    'Spread across 2-3 vaults; breadth of usage is a common multiplier.',
    'Stay 30+ days and avoid withdrawing during announced snapshot windows.',
    'Track APY net of its performance fee; a negative-carry farm needs a bigger airdrop to break even.',
  ],
  'Onchain Capital Allocator': (p) => [
    `Deposit into its curated vaults on ${chainList(p)}; allocators reward sticky capital over hot money.`,
    'Hold through at least one rebalancing cycle (typically 2-4 weeks) to register as a real user.',
    'Use its native interface, not a third-party wrapper, so the deposit is attributed to your wallet.',
    'Check what the vault actually holds; curator risk is strategy risk, not just smart-contract risk.',
  ],
  'Risk Curators': (p) => [
    `Deposit into vaults it curates on ${chainList(p)}; curator tokens, if any, usually reward vault depositors first.`,
    'Note the honest odds: curators often stay tokenless, so only farm yield you would take anyway.',
    'Keep the position 4+ weeks and record which vaults, in case criteria name specific markets.',
    'Compare its vault APY with the same market uncurated; do not pay a curation fee for points alone.',
  ],
  RWA: (p) => [
    `Buy or mint its tokenised asset on ${chainList(p)} if your jurisdiction allows; RWA farms are often KYC-gated.`,
    'Hold through a full yield cycle (usually monthly) so distributions land in your wallet.',
    'Complete any identity or allowlist step early; retroactive KYC rarely counts.',
    'Expect securities-style restrictions at launch; a token may be equity-like or not exist at all.',
  ],
  CDP: (p) => [
    `Mint its stablecoin against collateral on ${chainList(p)} and keep the position open 4-8 weeks.`,
    'Use the stablecoin somewhere visible: a DEX pool or lending market, so usage is on record.',
    'Keep collateral ratio comfortably above liquidation; stablecoin depegs punish thin margins.',
    'Repay in part rather than closing fully if a snapshot is rumoured; open positions usually count.',
  ],
  Restaking: (p) => [
    `Restake through it on ${chainList(p)} and delegate to an operator; both layers may pay points.`,
    'Lock for the longest sensible term you can afford; multipliers reward commitment.',
    'Understand slashing: restaked capital secures other networks and can be cut.',
    'Withdrawals can take days to weeks; never farm with money you may need quickly.',
  ],
  'Basis Trading': (p) => [
    `Deposit into its delta-neutral vault on ${chainList(p)} and hold at least 30 days.`,
    'Yield here is funding-rate income; check it stays positive before adding more.',
    'Use its points dashboard if one exists and link the same wallet everywhere.',
    'Funding flips negative in bear markets; set a calendar check every two weeks.',
  ],
  Chain: (p) => [
    `Bridge a modest amount onto ${p.name} and use its top applications weekly for 6-10 weeks.`,
    'Deploy or interact with a contract, mint an NFT, and hold the native asset if one trades.',
    'Distinct active weeks beat one big day; spread transactions out.',
    'Keep a small balance for gas; running dry mid-campaign breaks the streak.',
  ],
};

function genericPlan(p: Protocol): string[] {
  return [
    `Use ${p.name} on ${chainList(p)} the way a real user would: deposit, trade or stake a modest amount and leave it working.`,
    'Come back weekly for 6-10 weeks; distinct active weeks are the most common airdrop criterion.',
    'Join its community channels and complete any quests or testnet tasks it announces.',
    'Keep total fees and gas under a fixed budget and write down what you spent.',
  ];
}

export function farmPlan(p: Protocol): FarmPlan {
  const make = PLANS[p.category ?? ''] ?? genericPlan;
  const steps = [...make(p)];
  steps.push(
    `Context: ${p.name} is ${sizeTier(p)}. Re-check monthly whether a token, points programme or snapshot has been announced, and stop if the yield no longer pays for the wait.`,
  );
  const costTier = p.tvl_usd >= 5e8 ? 'high' : p.tvl_usd >= 5e7 ? 'medium' : 'low';
  return { steps, costTier, weeklyMinutes: costTier === 'high' ? 30 : 15 };
}
