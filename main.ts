// Token Launch Radar — entrypoint (Node 22, standard library only).
//
// Reads the sealed DefiLlama snapshot (/input/snapshot.json, or --input),
// ranks every protocol that records no token by probability-weighted implied
// launch value (lib/score.ts), and writes:
//   /output/board.json          the ranked board with a farm plan per row
//   /output/dashboard/          the static dashboard plus data.js beside it
//   /output/screenshots/        board, detail and filtered views
//   /output/dossier.json        buildDossier from vendor/makefun-board.ts
// The dashboard renders offline: no network request, data baked into data.js
// from the same rows as board.json, so page and board always agree.
//
// Local run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>

import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar } from './lib/board.ts';
import type { Snapshot } from './lib/classify.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const eq = process.argv.find((a) => a.startsWith(`--${name}=`));
  return eq === undefined ? fallback : eq.slice(name.length + 3);
}

const inputArg = arg('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) {
  process.stderr.write(`token radar: no snapshot at ${inputFile}\n`);
  process.exit(2);
}
const out = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = JSON.parse(readFileSync(inputFile, 'utf8')) as Snapshot;
const radar = buildRadar(snapshot);
const issue = boardIssue(radar, snapshot);
if (issue !== null) {
  process.stderr.write(`token radar: board refused locally: ${issue}\n`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'board.json'), `${JSON.stringify({
  as_of: radar.asOf,
  source: radar.source,
  model: 'implied value = TVL x category mcap/TVL multiple x growth x maturity x reach x launch probability',
  rows: radar.rows,
}, null, 1)}\n`);

cpSync(join(here, 'dashboard'), join(out, 'dashboard'), { recursive: true });
writeFileSync(
  join(out, 'dashboard', 'data.js'),
  `window.RADAR = ${JSON.stringify(radar)};\n`,
);
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

writeFileSync(join(out, 'dossier.json'), buildDossier(out, {
  text_max_bytes: 65_536,
  screenshots: { max: 4, max_bytes: 524_288 },
}));
console.log(`token radar: ${radar.rows.length} rows, watchlist ${radar.watchlistCount} covered, dossier written to ${out}`);
