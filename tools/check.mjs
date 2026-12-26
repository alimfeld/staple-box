// Audit cube/cubecobra-import.csv against the rules (documented in cube/primer.md, implemented in rules.mjs).
import { COLORS, PAIRS } from './rules.mjs';
import { cubeFilterNote } from './lib.mjs';

const TRIPLES = ['WUB','WUR','WUG','WBR','WBG','WRG','UBR','UBG','URG','BRG'];
import { runAudit } from './audit.mjs';

const strict = process.argv.includes('--strict');
const audit = runAudit();
const { errors, warnings, waivedLog, summary: s } = audit;

console.log('=== Staple Box audit ===');
console.log(`mainboard: ${s.mainCount} / ${s.target} (sizes ${s.sizes.join('/')}) | ${s.breakdown} | avg MV ${s.avgMv}`);
const pop = cubeFilterNote(s.staple.filters);
console.log(`staple snapshot: ${s.staple.activeCubes} active public battle-box cubes (${s.staple.landlessCubes} landless + ${s.staple.stationCubes} station-land) (${pop}updated within ${s.staple.filters.maxAgeYears}y), export ${s.staple.exportAt || '?'}`);
console.log(`population: ${s.staple.baseMatchedCubes} base-matched → ${s.staple.candidateCubes} candidates; ${s.staple.landExcludedCubes} over land limit, ${s.staple.excludedNoSignalCubes} no battle-box tag, ${s.staple.excludedUnavailableCubes} unavailable`);
console.log(`stats: removal ${s.roles.removal} | sweepers ${s.roles.sweepers} | counterspells ${s.roles.counterspells} | modal ${s.roles.modal} | multirole ${s.roles.multirole} | flex ${s.roles.flex} | draw2+ ${s.roles.draw2} | engines ${s.roles.engines} | 3-pip ${s.roles.pips3} | 4+ pips ${s.roles.pips4}`);
console.log(`curve: ${s.curve.map((x) => `${x.mv}:${x.count}`).join(' ')}`);
console.log(`structure: ${s.structure.creatures} creatures / ${s.structure.spells} spells | per-color creatures ${COLORS.map((c) => `${c} ${s.structure.perColor[c]}`).join(' ')}`);
console.log(`guilds: ${PAIRS.map((p) => `${p} ${s.guilds[p] ?? 0}`).join(' | ')}`);
console.log(`triples: ${TRIPLES.map((t) => `${t} ${s.triples[t] ?? 0}`).join(' | ')}`);
console.log(`power: median Elo ${Math.round(s.power.median)} | per-color avg ${Object.entries(s.power.perColor).map(([c, v]) => `${c} ${v}`).join(' ')} | spread ${s.power.spread}`);
console.log(`themes: ${s.themes.map((t) => `${t.label} ${t.enablers} enablers / ${t.specific} specific + ${t.generic == null ? 'n/a' : t.generic} generic`).join(' | ')}`);
console.log(`include overrides waived: ${waivedLog.length}`);
for (const line of waivedLog) console.log(`  included: ${line}`);
if (warnings.length) {
  console.log(`\nWARNINGS (${warnings.length}):`);
  for (const w of warnings) console.log(`  WARN: ${w.text}`);
  if (strict) process.exitCode = 1;
}
if (errors.length) {
  console.log(`\nERRORS (${errors.length}):`);
  for (const e of errors) console.log(`  ${e}`);
  process.exitCode = 1;
} else {
  console.log('\nOK: no rule, structure, or station errors.');
}
