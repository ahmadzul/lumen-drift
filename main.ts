// Lumen Drift — the hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/: index.html and its ES
// modules, playable offline in a desktop browser. This program is what
// hands it in. It copies game/ and screenshots/ into the output directory
// (MAKEFUN_OUTPUT_DIR where set, otherwise /output) and writes the
// dossier the judge reads, using buildDossier from the vendored make.fun
// library so the bytes are exactly the ones the gate rebuilds and compares.
//
// Run it locally before submitting:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps for this competition, handed to the dossier builder so a
// local run refuses anything the sealed scorer would refuse.
const CAPS = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1_000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outDir, CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`main.ts: wrote dossier.json (${dossier.length} bytes) and copied game/ + screenshots/ to ${outDir}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: the dossier builder refused this entry: ${err.message}`);
  for (const line of myOwnFindings(outDir)) console.error(`  - ${line}`);
  process.exitCode = 1;
}

// A short second opinion of my own, so a refusal is never just one opaque
// line: walk the copied tree and name the plain facts (counts, sizes, image
// headers) behind the caps above. buildDossier stays the authority; this
// only explains.
function myOwnFindings(root) {
  const notes = [];
  const gameDir = join(root, 'game');
  let entries = 0;
  let bytes = 0;
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      entries++;
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile()) bytes += lstatSync(p).size;
      else notes.push(`${p}: not a plain file or directory`);
    }
  };
  if (existsSync(gameDir)) walk(gameDir);
  else notes.push('game/ is missing');
  notes.push(`game/ holds ${entries} entries, ${bytes} bytes in all`);

  const shotsDir = join(root, 'screenshots');
  if (!existsSync(shotsDir)) {
    notes.push('screenshots/ is missing');
    return notes;
  }
  const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
  notes.push(`screenshots/ holds ${shots.length} file(s): ${shots.join(', ') || 'none'}`);
  for (const name of shots) {
    const size = lstatSync(join(shotsDir, name)).size;
    if (size > CAPS.screenshots.max_bytes) notes.push(`screenshots/${name} is ${size} bytes, over the 262144 cap`);
  }
  return notes;
}
