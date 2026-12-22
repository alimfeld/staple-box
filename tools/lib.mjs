import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COLORS, PAIRS, cardMv, cardType, classify } from './rules.mjs';

export const BALANCE = { eloSpreadMax: 150, eloOutlierDelta: 200 };

export const ROOT = fileURLToPath(new URL('../', import.meta.url));
export const PATHS = {
  csv: `${ROOT}cube/cubecobra-import.csv`,
  primer: `${ROOT}cube/primer.md`,
  config: `${ROOT}config/config.json`,
  overrides: `${ROOT}config/overrides.json`,
  staple: `${ROOT}.cache/staple-stats.json`,
  cards: `${ROOT}.cache/cards.json`,
  tags: `${ROOT}.cache/tags.json`,
};

// Map oracle_id -> group names, expanding each group's roots through the tag hierarchy. Weak taggings skipped.
export function tagGroupMap(groups, tagRecords, oracleIds) {
  const children = new Map();
  const byId = new Map();
  for (const t of tagRecords) {
    byId.set(t.id, t);
    for (const p of t.parent_ids || []) {
      if (!children.has(p)) children.set(p, []);
      children.get(p).push(t.id);
    }
  }
  const out = {};
  for (const group of groups) {
    const stack = group.roots.map((r) => r.id);
    const seen = new Set();
    while (stack.length) {
      const id = stack.pop();
      if (seen.has(id)) continue;
      seen.add(id);
      for (const g of byId.get(id)?.taggings || []) {
        if (!g.oracle_id || g.weight === 'weak' || !oracleIds.has(g.oracle_id)) continue;
        const list = (out[g.oracle_id] ??= []);
        if (!list.includes(group.name)) list.push(group.name);
      }
      for (const k of children.get(id) || []) stack.push(k);
    }
  }
  return out;
}

// Map oracle_id -> configured root tag slugs, expanding roots through the tag hierarchy.
export function oracleTagMap(roots, tagRecords, oracleIds) {
  return tagGroupMap(roots.map((r) => ({ name: r.slug, roots: [r] })), tagRecords, oracleIds);
}

// Exact-tag map: grouped oracle_id -> configured slugs, no parent/child hierarchy expansion. Weak taggings skipped.
export function exactTagMap(tags, tagRecords, oracleIds) {
  const byId = new Map(tags.map((t) => [t.id, t.slug]));
  const out = {};
  for (const record of tagRecords) {
    const slug = byId.get(record.id);
    if (!slug) continue;
    for (const g of record.taggings || []) {
      if (!g.oracle_id || g.weight === 'weak' || !oracleIds.has(g.oracle_id)) continue;
      const list = (out[g.oracle_id] ??= []);
      if (!list.includes(slug)) list.push(slug);
    }
  }
  return out;
}

export const norm = (s) => String(s || '').trim().toLowerCase();

export const isCreature = (card) => /\bcreature\b/i.test(cardType(card));

export function structureCounts(cards) {
  const creatures = cards.filter(isCreature);
  const perColor = Object.fromEntries(COLORS.map((c) => [c, creatures.filter((x) => groupOfCard(x) === c).length]));
  return { total: cards.length, creatures: creatures.length, spells: cards.length - creatures.length, perColor };
}

export function eloSummary(cards) {
  const elos = cards.map((c) => c.elo).filter(Number.isFinite).sort((a, b) => a - b);
  const mid = Math.floor(elos.length / 2);
  const median = elos.length ? (elos.length % 2 ? elos[mid] : (elos[mid - 1] + elos[mid]) / 2) : null;
  const perColor = {};
  for (const c of COLORS) {
    const vals = cards.filter((x) => groupOfCard(x) === c).map((x) => x.elo).filter(Number.isFinite);
    if (vals.length) perColor[c] = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  }
  const vals = Object.values(perColor);
  const spread = vals.length ? Math.max(...vals) - Math.min(...vals) : 0;
  const outliers = median == null ? [] : cards.filter((c) => Number.isFinite(c.elo) && c.elo > median + BALANCE.eloOutlierDelta).sort((a, b) => b.elo - a.elo);
  return { median, perColor, spread, outliers };
}

export function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function writeJson(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((x) => x !== '')) rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field !== '' || row.length) { row.push(field); if (row.some((x) => x !== '')) rows.push(row); }
  return rows;
}

function csvField(v) {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function readCsv(path = PATHS.csv) {
  const table = parseCsv(readFileSync(path, 'utf8'));
  const header = table[0];
  const rows = table.slice(1).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])));
  return { header, rows };
}

export function writeCsv({ header, rows }, path = PATHS.csv) {
  const lines = [header.map(csvField).join(',')];
  for (const r of rows) lines.push(header.map((h) => csvField(r[h] ?? '')).join(','));
  writeFileSync(path, lines.join('\n') + '\n');
}

export function loadConfig() {
  const config = readJson(PATHS.config);
  const errs = validateConfig(config);
  if (errs.length) throw new Error(`config/config.json: ${errs.join('; ')}`);
  return config;
}

export function validateConfig(c) {
  const errs = [];
  if (!Number.isInteger(c.total) || c.total < 1) errs.push('total must be a positive integer');
  if (!c.colors || COLORS.some((x) => !Number.isInteger(c.colors[x]) || c.colors[x] < 0)) errs.push('colors must have non-negative integer counts for W,U,B,R,G');
  if (!Number.isInteger(c.multicolor) || c.multicolor < 0) errs.push('multicolor must be a non-negative integer');
  if (!Number.isInteger(c.multicolorPerPairMax) || c.multicolorPerPairMax < 0) errs.push('multicolorPerPairMax must be a non-negative integer');
  if (!Number.isInteger(c.colorless) || c.colorless < 0) errs.push('colorless must be a non-negative integer');
  if (c.colors && Number.isInteger(c.multicolor) && Number.isInteger(c.colorless)) {
    const sum = COLORS.reduce((n, x) => n + (c.colors[x] || 0), 0) + c.multicolor + c.colorless;
    if (Number.isInteger(c.total) && sum !== c.total) errs.push(`quota sum ${sum} != total ${c.total}`);
  }
  if (Number.isInteger(c.multicolor) && Number.isInteger(c.multicolorPerPairMax) && c.multicolor > c.multicolorPerPairMax * PAIRS.length) {
    errs.push(`multicolor ${c.multicolor} exceeds multicolorPerPairMax ${c.multicolorPerPairMax} x ${PAIRS.length} pairs`);
  }
  if (!c.structure || !Number.isInteger(c.structure.creaturesMin) || !Number.isInteger(c.structure.creaturesMax) || c.structure.creaturesMin < 0 || c.structure.creaturesMax < c.structure.creaturesMin || (Number.isInteger(c.total) && c.structure.creaturesMax > c.total)) errs.push('structure creature range invalid');
  if (!c.structure || !Number.isInteger(c.structure.perColorCreatureMin) || !Number.isInteger(c.structure.perColorCreatureMax) || c.structure.perColorCreatureMin < 0 || c.structure.perColorCreatureMax < c.structure.perColorCreatureMin) errs.push('structure per-color creature range invalid');
  if (!(c.stapleThresholdPct > 0)) errs.push('stapleThresholdPct must be > 0');
  if (!c.cube || !(c.cube.minCards >= 1) || !(c.cube.maxCards >= c.cube.minCards) || !(c.cube.maxAgeYears > 0)) errs.push('cube filters invalid');
  if (!c.station || !Array.isArray(c.station.basics) || !Array.isArray(c.station.duals)) errs.push('station basics/duals arrays required');
  return errs;
}

export function pairKey(a, b) {
  const hit = PAIRS.find((p) => p.includes(a) && p.includes(b));
  return hit || [a, b].sort((x, y) => COLORS.indexOf(x) - COLORS.indexOf(y)).join('');
}

export function pairKeyFromList(cols) {
  if (cols.length === 2) return pairKey(cols[0], cols[1]);
  return [...cols].sort((x, y) => COLORS.indexOf(x) - COLORS.indexOf(y)).join('');
}

export function multicolorTargets(config) {
  const targets = Object.fromEntries(PAIRS.map((p) => [p, 0]));
  let left = config.multicolor;
  let progressed = true;
  while (left > 0 && progressed) {
    progressed = false;
    for (const p of PAIRS) {
      if (left <= 0) break;
      if (targets[p] < config.multicolorPerPairMax) { targets[p]++; left--; progressed = true; }
    }
  }
  return targets;
}

export function groupOfColors(cols) {
  if (!cols.length) return 'C';
  if (cols.length === 1) return cols[0];
  if (cols.length === 2) return `M:${pairKeyFromList(cols)}`;
  return `X:${pairKeyFromList(cols)}`;
}

export function groupOfCard(card) {
  const identity = Array.isArray(card.i) ? card.i : (card.c || []);
  return groupOfColors(COLORS.filter((c) => identity.includes(c)));
}

export function groupOfRow(row, cardIndex) {
  const card = cardIndex?.byName.get(norm(row.name));
  if (card) return groupOfCard(card);
  const raw = (row.Color || '').split('').filter((ch) => COLORS.includes(ch));
  return groupOfColors(raw);
}

export function groupLabel(g) {
  if (g === 'C') return 'colorless';
  if (g.startsWith('M:') || g.startsWith('X:')) return `multicolor ${g.slice(2)}`;
  return g;
}

export function expectedGroups(config) {
  const out = {};
  for (const c of COLORS) out[c] = config.colors[c];
  for (const [p, n] of Object.entries(multicolorTargets(config))) out[`M:${p}`] = n;
  out.C = config.colorless;
  return out;
}

export function loadOverrides() {
  const raw = readJson(PATHS.overrides);
  if (!Array.isArray(raw)) throw new Error('config/overrides.json must be a JSON array');
  const out = [];
  raw.forEach((o, i) => {
    if (!o || typeof o.card !== 'string' || !['allow', 'include', 'exclude'].includes(o.action) || typeof o.reason !== 'string' || !o.reason.trim()) {
      throw new Error(`config/overrides.json entry ${i + 1}: requires card, action allow|include|exclude, reason`);
    }
    if (o.action === 'allow' && !o.rule) throw new Error(`config/overrides.json entry ${i + 1}: allow needs rule`);
    out.push({ ...o, card: o.card.trim() });
  });
  return out;
}

export function overridesFor(overrides, name) {
  return overrides.filter((o) => norm(o.card) === norm(name));
}

export function resolveFlags(cls, overrides) {
  const allow = new Set(overridesFor(overrides, cls.name).filter((o) => o.action === 'allow').map((o) => o.rule));
  const active = [];
  const waived = [];
  for (const f of cls.flags) (allow.has(f.id) || allow.has(f.rule) ? waived : active).push(f);
  return { active, waived };
}

export function loadCache() {
  if (!existsSync(PATHS.staple) || !existsSync(PATHS.cards)) {
    throw new Error('cache missing: run `node tools/refresh.mjs` first');
  }
  const stats = readJson(PATHS.staple);
  const cardsFile = readJson(PATHS.cards);
  const tagsFile = existsSync(PATHS.tags) ? readJson(PATHS.tags) : null;
  const cards = cardsFile.cards || [];
  const byName = new Map();
  const byId = new Map();
  for (const c of cards) { byName.set(norm(c.n), c); byId.set(c.o, c); }
  return {
    stats, cards, byName, byId,
    tags: tagsFile?.cards || {}, functionalTags: tagsFile?.functional || {}, signals: tagsFile?.signals || {},
    tagsLoaded: !!tagsFile, generatedAt: cardsFile.generatedAt,
  };
}

// Signal group names for a card, or null when the tag cache is unavailable (triggers regex fallbacks).
export function cardSignals(cache, card) {
  return cache.tagsLoaded ? (cache.signals[card.o] || []) : null;
}

export function classifyCard(cache, card) {
  return classify(card, cardSignals(cache, card));
}

// Canonical first printing wins: regular art before promo/alternate art, then release date, collector number, set.
export function earlierPrinting(a, b) {
  const fancy = (x) => !!x.promo || !!x.variation || x.border_color === 'borderless' || !!x.full_art ||
    (x.frame_effects || []).some((f) => ['showcase', 'extendedart', 'inverted'].includes(f));
  if (fancy(a) !== fancy(b)) return !fancy(a);
  const da = a.released_at || '9999';
  const db = b.released_at || '9999';
  if (da !== db) return da < db;
  const na = Number(a.collector_number);
  const nb = Number(b.collector_number);
  if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na < nb;
  if ((a.collector_number || '') !== (b.collector_number || '')) return (a.collector_number || '') < (b.collector_number || '');
  return (a.set || '') < (b.set || '');
}

export function stapleInfo(card, stats) {
  const count = stats.counts?.[card.o] ?? 0;
  const total = stats.activeCubes || 0;
  const pct = total ? (count / total) * 100 : 0;
  const threshold = stats.thresholdPct ?? 2;
  return { count, total, pct, ok: total > 0 && pct + 1e-9 >= threshold, threshold, minCount: stats.minCubeCount ?? Math.ceil((total * threshold) / 100) };
}

export function formatPct(pct) {
  return `${pct.toFixed(2)}%`;
}

export function mainboardRows(rows) {
  return rows.filter((r) => r.board === 'mainboard');
}

export function fixedStationRows(rows) {
  return rows.filter((r) => r.board !== 'mainboard');
}

export function newRowFromCard(card, header) {
  const base = Object.fromEntries(header.map((h) => [h, '']));
  const pr = card.pr || {};
  return {
    ...base,
    name: card.n,
    CMC: String(cardMv(card)),
    Type: card.t || '',
    Color: (card.i || card.c || []).join(''),
    Set: pr.s || '',
    'Collector Number': pr.c || '',
    Rarity: pr.r || '',
    'Color Category': (card.i || card.c || []).length ? '' : 'Colorless',
    status: 'Not Owned',
    Finish: 'Non-foil',
    board: 'mainboard',
    maybeboard: 'false',
    'image URL': '',
    'image Back URL': '',
    tags: '',
    Notes: '',
    'MTGO ID': '',
    Custom: 'false',
    Voucher: 'false',
    Artist: pr.a || '',
    'Voucher Cards': '',
  };
}
