// Scans the generated art in assets/ and builds the game's asset index plus a public/ copy.
//  - sprites:   assets/sprites/final/<unit>_<realm>_<tag>.png   (tag = v3, v4, ... highest wins; tN = base tier)
//  - portraits: assets/portraits/<unit>_<realm>[_pN].png        (untagged wins, else highest pN)
// Outputs: src/data/assetIndex.json (gitignored) and public/{sprites,portraits}/ (gitignored).
import { readdirSync, mkdirSync, copyFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const spritesSrc = join(root, 'assets/sprites/final');
const portraitsSrc = join(root, 'assets/portraits');
const publicDir = join(root, 'public');

const REALMS = ['crown', 'horde', 'marsh'];
const index = { units: {}, tiers: {}, portraits: {} };

const list = (dir) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.png')) : []);

// Sprites
const best = {}; // `${unit}/${realm}` -> { n, file }
for (const file of list(spritesSrc)) {
  const m = /^([a-z_]+?)_(crown|horde|marsh)_(v\d+|t\d)\.png$/.exec(file);
  if (!m) continue; // skips experiments such as *_gritA and untagged round-1 files
  const [, unit, realm, tag] = m;
  if (tag.startsWith('t')) {
    ((index.tiers[realm] ??= {})[tag.slice(1)] = file);
    continue;
  }
  const n = Number(tag.slice(1));
  const key = `${unit}/${realm}`;
  if (!best[key] || n > best[key].n) best[key] = { n, file };
}
for (const [key, { file }] of Object.entries(best)) {
  const [unit, realm] = key.split('/');
  ((index.units[unit] ??= {})[realm] = file);
}
// The Siege Corps unit sprite is its Tier 1 (Outpost) art.
for (const realm of REALMS) {
  const t1 = index.tiers[realm]?.['1'];
  if (t1) ((index.units.siege_corps ??= {})[realm] = t1);
}

// Portraits
const bestPortrait = {};
for (const file of list(portraitsSrc)) {
  const m = /^([a-z_]+?)_(crown|horde|marsh)(?:_p(\d+))?\.png$/.exec(file);
  if (!m) continue;
  const [, unit, realm, p] = m;
  const rank = p === undefined ? Infinity : Number(p);
  const key = `${unit}/${realm}`;
  if (!bestPortrait[key] || rank > bestPortrait[key].rank) bestPortrait[key] = { rank, file };
}
for (const [key, { file }] of Object.entries(bestPortrait)) {
  const [unit, realm] = key.split('/');
  ((index.portraits[unit] ??= {})[realm] = file);
}

// Copy to public/
rmSync(join(publicDir, 'sprites'), { recursive: true, force: true });
rmSync(join(publicDir, 'portraits'), { recursive: true, force: true });
mkdirSync(join(publicDir, 'sprites'), { recursive: true });
mkdirSync(join(publicDir, 'portraits'), { recursive: true });
const copied = new Set();
for (const byRealm of [...Object.values(index.units), ...Object.values(index.tiers)]) {
  for (const file of Object.values(byRealm)) {
    if (copied.has(file)) continue;
    copyFileSync(join(spritesSrc, file), join(publicDir, 'sprites', file));
    copied.add(file);
  }
}
for (const byRealm of Object.values(index.portraits)) {
  for (const file of Object.values(byRealm)) copyFileSync(join(portraitsSrc, file), join(publicDir, 'portraits', file));
}

mkdirSync(join(root, 'src/data'), { recursive: true });
writeFileSync(join(root, 'src/data/assetIndex.json'), JSON.stringify(index, null, 2) + '\n');
const unitCount = Object.keys(index.units).length;
console.log(`assets: ${unitCount} units, ${Object.keys(index.tiers).length} realms of base tiers, ${copied.size} sprites, ${Object.keys(index.portraits).length} portrait units`);
