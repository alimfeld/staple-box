// Explain one card: presence, staple share, rule flags, overrides, and candidate eligibility.
import {
  loadConfig, loadOverrides, loadCache, readCsv, overridesFor, resolveFlags,
  stapleInfo, norm, formatPct, mainboardRows, groupOfCard, groupLabel, expectedGroups, classifyCard,
} from './lib.mjs';
import { nearDuplicateClusters } from './rules.mjs';

const query = process.argv.slice(2).join(' ').trim();
if (!query) { console.error('usage: node tools/why.mjs <card name>'); process.exit(2); }
const config = loadConfig();
const overrides = loadOverrides();
const cache = loadCache();
const csv = readCsv();
const card = cache.byName.get(norm(query));
const row = csv.rows.find((r) => norm(r.name) === norm(query));
const cardOverrides = overridesFor(overrides, query);
const mainNames = new Set(mainboardRows(csv.rows).map((r) => norm(r.name)));
const cluster = card ? nearDuplicateClusters(cache.cards, cache.functionalTags).find((cs) => cs.some((c) => c.n === card.n)) : null;
const clusterMates = (cluster || []).filter((c) => c.n !== card?.n);

console.log(`Card: ${card?.n || query}`);
if (row) console.log(`CSV: ${row.board}${row.maybeboard === 'true' ? ' (maybeboard)' : ''} | Color=${row.Color || '—'} | Set=${row.Set} ${row['Collector Number']}`);
else console.log('CSV: not in the card list');
if (!row || row.board === 'mainboard') {
  if (!card) {
    console.log('Card data: not in the cached staple set (not currently in the list and not at the staple floor; run refresh after adding it).');
  } else {
    const cls = classifyCard(cache, card);
    console.log(`Type: ${card.t} | Mana: ${card.m || '—'} | MV ${cls.mv}${card.p || card.u ? ` | ${card.p}/${card.u}` : ''}`);
    console.log(`Color identity: ${(card.i || []).join('') || 'colorless'} | Group: ${groupLabel(groupOfCard(card))}`);
    if (card.x) console.log(`Text: ${card.x.replace(/\n/g, ' / ')}`);
    if (card.faces?.length) console.log(`Faces: ${card.faces.map((f) => f.x).join(' // ').replace(/\n/g, ' / ')}`);
    const si = stapleInfo(card, cache.stats);
    console.log(`Staple: ${formatPct(si.pct)} (${si.count}/${si.total} active cubes; floor ${si.threshold}% = ${si.minCount} cubes) ${si.ok ? 'OK' : 'BELOW FLOOR'}`);
    if (Number.isFinite(card.sets)) console.log(`Sets: ${card.sets} paper English sets`);
    const { active, waived } = resolveFlags(cls, cardOverrides);
    console.log(`Flags: ${cls.flags.length ? cls.flags.map((f) => `${f.id} [${f.rule}] ${f.label}`).join('; ') : 'none'}`);
    const tagHits = cache.tags[card.o] || [];
    console.log(`Oracle tags: ${tagHits.length ? tagHits.join(', ') : 'none'}`);
    const sigs = cache.tagsLoaded ? (cache.signals[card.o] || []) : null;
    console.log(`Signals: ${sigs === null ? 'tag cache missing (regex fallback)' : (sigs.join(', ') || 'none')}`);
    if (waived.length) console.log(`Waived by allow overrides: ${waived.map((f) => f.id).join(', ')}`);
    console.log(`Active flags: ${active.length ? active.map((f) => f.id).join(', ') : 'none'}`);
    const roles = cls.roles.filter((r) => !['creature', 'instant', 'sorcery', 'artifact', 'enchantment', 'land'].includes(r));
    console.log(`Roles/stats: ${roles.length ? roles.join(', ') : 'none'} | Options ${cls.options}/5 | MV ${cls.mv} | max pips ${cls.pips}`);
    console.log(`Near-duplicates: ${clusterMates.length ? clusterMates.map((c) => c.n).join(', ') : 'none'}`);
    if (row?.board === 'mainboard') {
      console.log(`Mainboard: present; quota target for ${groupLabel(groupOfCard(card))} is ${expectedGroups(config)[groupOfCard(card)] ?? 'n/a'}`);
    } else {
      const reasons = [];
      const excluded = cardOverrides.some((o) => o.action === 'exclude');
      if (excluded) reasons.push('exclude override');
      if (active.length) reasons.push(`rule flags: ${active.map((f) => f.id).join(', ')}`);
      const stapleAllowed = cardOverrides.some((o) => o.action === 'allow' && o.rule === 'staple');
      if (!si.ok && !stapleAllowed) reasons.push('below staple floor');
      if (!card.pr?.s || !card.pr?.c) reasons.push('no paper printing for CSV');
      if (groupOfCard(card).startsWith('X:')) reasons.push('more than two colors');
      const mainMates = clusterMates.filter((c) => mainNames.has(norm(c.n)));
      const dupAllowed = cardOverrides.some((o) => o.action === 'allow' && o.rule === 'duplicate');
      if (mainMates.length && !dupAllowed) reasons.push(`near-duplicate of mainboard: ${mainMates.map((c) => c.n).join(', ')}`);
      console.log(`Candidate: ${reasons.length ? `NO — ${reasons.join('; ')}` : `yes — legal staple candidate for ${groupLabel(groupOfCard(card))}`}`);
    }
  }
} else {
  console.log('Station entry: fixed outside the 180-card pool; not subject to card rules, quotas, or staple floor.');
}
if (cardOverrides.length) {
  console.log('Overrides:');
  for (const o of cardOverrides) console.log(`  ${o.action}${o.rule ? ` ${o.rule}` : ''}: ${o.reason}`);
} else {
  console.log('Overrides: none');
}
