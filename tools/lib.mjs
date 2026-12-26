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
  printOverrides: `${ROOT}config/print-overrides.json`,
  mpcDir: `${ROOT}.cache/mpc`,
  staple: `${ROOT}.cache/staple-stats.json`,
  cards: `${ROOT}.cache/cards.json`,
  tags: `${ROOT}.cache/tags.json`,
  cubeMeta: `${ROOT}.cache/cube-meta.json`,
};

// Validate configured roots/slugs against Scryfall oracle tags and parent/child hierarchy links.
export function tagConfigErrors(groups, tagRecords) {
  const errs = [];
  const byId = new Map(tagRecords.map((r) => [r.id, r]));
  const bySlug = new Map(tagRecords.map((r) => [r.slug, r]));
  for (const group of groups) {
    for (const r of group.roots || []) {
      const rec = byId.get(r.id);
      if (!rec) errs.push(`${group.name}: missing root id ${r.id} (${r.slug})`);
      else if (rec.slug !== r.slug) errs.push(`${group.name}: root ${r.id} slug drifted: config ${r.slug}, Scryfall ${rec.slug}`);
    }
    for (const slug of group.slugs || []) {
      if (!bySlug.has(slug)) errs.push(`${group.name}: missing slug ${slug}`);
    }
  }
  for (const r of tagRecords) {
    for (const p of r.parent_ids || []) {
      const parent = byId.get(p);
      if (!parent) errs.push(`tag ${r.slug}: missing parent ${p}`);
      else if (!(parent.child_ids || []).includes(r.id)) errs.push(`tag ${r.slug}: parent ${parent.slug} missing child link`);
    }
    for (const c of r.child_ids || []) {
      const child = byId.get(c);
      if (!child) errs.push(`tag ${r.slug}: missing child ${c}`);
      else if (!(child.parent_ids || []).includes(r.id)) errs.push(`tag ${r.slug}: child ${child.slug} missing parent link`);
    }
  }
  return errs;
}

// Map oracle_id -> group names. `roots` expand through the tag hierarchy; `slugs` match only that exact tag. Weak taggings skipped.
export function tagGroupMap(groups, tagRecords, oracleIds) {
  const children = new Map();
  const byId = new Map();
  const bySlug = new Map();
  for (const t of tagRecords) {
    byId.set(t.id, t);
    bySlug.set(t.slug, t);
    for (const p of t.parent_ids || []) {
      if (!children.has(p)) children.set(p, []);
      children.get(p).push(t.id);
    }
  }
  const out = {};
  const addTaggings = (record, groupName) => {
    if (!record) return;
    for (const g of record.taggings || []) {
      if (!g.oracle_id || g.weight === 'weak' || !oracleIds.has(g.oracle_id)) continue;
      const list = (out[g.oracle_id] ??= []);
      if (!list.includes(groupName)) list.push(groupName);
    }
  };
  for (const group of groups) {
    const seen = new Set();
    const walk = (id, expand) => {
      if (!id || seen.has(id)) return;
      seen.add(id);
      const record = byId.get(id);
      addTaggings(record, group.name);
      if (expand) for (const k of children.get(id) || []) walk(k, true);
    };
    for (const r of group.roots || []) walk(r.id, true);
    for (const slug of group.slugs || []) walk(bySlug.get(slug)?.id, false);
  }
  return out;
}

export const norm = (s) => String(s || '').normalize('NFC').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();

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

const REQUIRED_CSV_COLUMNS = ['name', 'board', 'maybeboard', 'Color', 'Set', 'Collector Number', 'Rarity', 'CMC', 'Type'];

export function readCsv(path = PATHS.csv) {
  const table = parseCsv(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
  const header = table[0] || [];
  const missing = REQUIRED_CSV_COLUMNS.filter((h) => !header.includes(h));
  if (missing.length) throw new Error(`${path}: missing CSV column(s): ${missing.join(', ')}`);
  const rows = table.slice(1).map((r) => {
    const row = Object.fromEntries(header.map((h, i) => [h, r[i] ?? '']));
    row.board = row.board.trim().toLowerCase();
    row.maybeboard = row.maybeboard.trim().toLowerCase();
    return row;
  });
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

// Popularity population filter: active-card-count and follower bounds.
export function cubeIncludedInPopularity(filter, oids, following = 0) {
  if (!filter) return true;
  if (filter.minCards !== undefined && oids.size < filter.minCards) return false;
  if (filter.maxCards !== undefined && oids.size > filter.maxCards) return false;
  if (filter.minFollowing !== undefined && following < filter.minFollowing) return false;
  return true;
}

export function cubeFilterNote(f) {
  const parts = [];
  if (f.stationLandsMax !== undefined) parts.push(`≤${f.stationLandsMax} station lands`);
  if (f.minCards !== undefined || f.maxCards !== undefined) {
    const lo = f.minCards ?? 0;
    parts.push(f.maxCards !== undefined ? `${lo}–${f.maxCards} cards` : `≥${lo} cards`);
  }
  if (f.minFollowing > 0) parts.push(`≥${f.minFollowing} followers`);
  if (f.stationLandsMax !== undefined) parts.push('battle-box tag/keyword');
  return parts.length ? parts.join(', ') + ', ' : '';
}

// Percentage structure bounds for a cube size: counts are rounded per size.
export function percentBounds(range, size) {
  return { min: Math.round(range.min * size), max: Math.round(range.max * size) };
}

// Consecutive slices derived from the configured cube sizes; the tag carries the range.
export function sliceBands(sizes) {
  let prev = 0;
  return sizes.map((end) => {
    const start = prev + 1;
    prev = end;
    return { start, end, count: end - start + 1, tag: `slice-${start}-${end}` };
  });
}

// All structure constraints for a checkpoint size, each with integer count bounds.
export function structureChecks(structure, size) {
  const checks = [];
  const add = (label, match, lim) => {
    if (!lim) return;
    const { min, max } = percentBounds(lim, size);
    checks.push({ label, match, min, max });
  };
  add('creatures', (card) => isCreature(card), structure.creatures);
  for (const [c, lim] of Object.entries(structure.colors || {})) add(`color ${c}`, (card, group) => group === c, lim);
  add('colorless', (card, group) => group === 'C', structure.colorless);
  add('multicolor', (card, group) => group.startsWith('M:') || group.startsWith('X:'), structure.multicolor);
  for (const [key, lim] of Object.entries(structure.guilds || {})) {
    const pair = normalizeGuildKey(key) || key;
    add(`guild ${pair}`, (card, group) => group === `M:${pair}`, lim);
  }
  for (const [key, lim] of Object.entries(structure.triples || {})) {
    const triple = normalizeTripleKey(key) || key;
    add(`triple ${triple}`, (card, group) => group === `X:${triple}`, lim);
  }
  return checks;
}

// Cube Cobra tags are comma/space separated; find the slice tag on a CSV row.
export function sliceTagOf(row, bands) {
  const tags = String(row.tags || '').split(/[\s,]+/).filter(Boolean);
  return bands.find((b) => tags.includes(b.tag))?.tag || null;
}

export function validateConfig(c) {
  const errs = [];
  if (!Array.isArray(c.sizes) || !c.sizes.length) errs.push('sizes must be a non-empty array of positive integers');
  else {
    for (let i = 0; i < c.sizes.length; i++) {
      const n = c.sizes[i];
      if (!Number.isInteger(n) || n < 1) errs.push('sizes must contain positive integers');
      else if (i && n <= c.sizes[i - 1]) errs.push('sizes must be strictly increasing');
    }
  }
  if (!c.structure || typeof c.structure !== 'object') errs.push('structure required');
  const pctOk = (v) => v && Number.isFinite(v.min) && Number.isFinite(v.max) && v.min >= 0 && v.max <= 1 && v.min <= v.max;
  if (!pctOk(c.structure?.creatures)) errs.push('structure.creatures requires percentage min <= max in 0..1');
  if (c.structure?.colors !== undefined) {
    if (!c.structure.colors || typeof c.structure.colors !== 'object' || Array.isArray(c.structure.colors)) errs.push('structure.colors must be an object');
    else for (const [k, v] of Object.entries(c.structure.colors)) {
      if (!COLORS.includes(k)) errs.push(`structure.colors invalid color: ${k}`);
      else if (!pctOk(v)) errs.push(`structure.colors.${k} requires percentage min <= max in 0..1`);
    }
  }
  if (c.structure?.colorless !== undefined && !pctOk(c.structure.colorless)) errs.push('structure.colorless requires percentage min <= max in 0..1');
  if (c.structure?.multicolor !== undefined && !pctOk(c.structure.multicolor)) errs.push('structure.multicolor requires percentage min <= max in 0..1');
  for (const [field, normalize, noun] of [['guilds', normalizeGuildKey, 'guild'], ['triples', normalizeTripleKey, 'triple']]) {
    if (c.structure?.[field] === undefined) continue;
    const map = c.structure[field];
    if (!map || typeof map !== 'object' || Array.isArray(map)) { errs.push(`structure.${field} must be an object`); continue; }
    const seen = new Set();
    for (const [k, v] of Object.entries(map)) {
      const normKey = normalize(k);
      if (!normKey) errs.push(`structure.${field} invalid ${noun}: ${k}`);
      else if (seen.has(normKey)) errs.push(`structure.${field} duplicate ${noun}: ${normKey}`);
      else if (!pctOk(v)) errs.push(`structure.${field}.${k} requires percentage min <= max in 0..1`);
      if (normKey) seen.add(normKey);
    }
  }
  if (!errs.length) {
    for (const size of c.sizes) {
      for (const ch of structureChecks(c.structure, size)) {
        if (ch.min > ch.max) errs.push(`structure.${ch.label} rounds to ${ch.min}-${ch.max} at size ${size}`);
      }
    }
  }
  if (!c.cube || !(c.cube.maxAgeYears > 0)) errs.push('cube filters invalid');
  if (c.cube && c.cube.stationLandsMax !== undefined && (!Number.isInteger(c.cube.stationLandsMax) || c.cube.stationLandsMax < 0)) errs.push('cube stationLandsMax must be a non-negative integer');
  if (c.cube && c.cube.minCards !== undefined && (!Number.isInteger(c.cube.minCards) || c.cube.minCards < 1)) errs.push('cube minCards must be a positive integer');
  if (c.cube && c.cube.maxCards !== undefined && (!Number.isInteger(c.cube.maxCards) || c.cube.maxCards < 1)) errs.push('cube maxCards must be a positive integer');
  if (c.cube && Number.isInteger(c.cube.minCards) && Number.isInteger(c.cube.maxCards) && c.cube.maxCards < c.cube.minCards) errs.push('cube maxCards must be >= minCards');
  if (c.cube && c.cube.minFollowing !== undefined && (!Number.isInteger(c.cube.minFollowing) || c.cube.minFollowing < 0)) errs.push('cube minFollowing must be a non-negative integer');
  if (!c.station || !Array.isArray(c.station.basics) || !Array.isArray(c.station.duals)) errs.push('station basics/duals arrays required');
  if (c.printProfile !== undefined) {
    const p = c.printProfile;
    if (!p || typeof p !== 'object' || Array.isArray(p)) errs.push('printProfile must be an object');
    else {
      if (typeof p.source !== 'string' || !p.source.trim()) errs.push('printProfile.source requires a source name');
      if (p.fallbackSources !== undefined &&
          (!Array.isArray(p.fallbackSources) || !p.fallbackSources.every((x) => typeof x === 'string' && x.trim()))) {
        errs.push('printProfile.fallbackSources must be an array of source names');
      }
      if (!Array.isArray(c.sizes) || !c.sizes.includes(p.size)) errs.push(`printProfile.size must be one of configured sizes (${(c.sizes || []).join(', ')})`);
      if (p.minDPI !== undefined && (!Number.isInteger(p.minDPI) || p.minDPI < 0)) errs.push('printProfile.minDPI must be a non-negative integer');
      if (p.language !== undefined && (typeof p.language !== 'string' || !/^[A-Za-z]{2}$/.test(p.language))) errs.push('printProfile.language must be a 2-letter code');
      if (p.variantPreference !== undefined) {
        if (!Array.isArray(p.variantPreference) || !p.variantPreference.every((x) => typeof x === 'string')) errs.push('printProfile.variantPreference must be an array of regex strings');
        else for (const pat of p.variantPreference) {
          try { new RegExp(pat); } catch { errs.push(`printProfile.variantPreference invalid regex: ${pat}`); }
        }
      }
      if (p.stationOverrides !== undefined) {
        if (!p.stationOverrides || typeof p.stationOverrides !== 'object' || Array.isArray(p.stationOverrides)) errs.push('printProfile.stationOverrides must be an object');
        else for (const [k, v] of Object.entries(p.stationOverrides)) {
          if (!['basics', 'duals'].includes(k)) errs.push(`printProfile.stationOverrides invalid key: ${k}`);
          else if (typeof v !== 'string' || !v.trim()) errs.push(`printProfile.stationOverrides.${k} requires a source name`);
        }
      }
    }
  }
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

export function normalizeGuildKey(key) {
  const s = String(key || '').toUpperCase();
  if (s.length !== 2 || s[0] === s[1] || ![...s].every((ch) => COLORS.includes(ch))) return null;
  return pairKeyFromList([...s]);
}

export function normalizeTripleKey(key) {
  const s = String(key || '').toUpperCase();
  if (s.length !== 3 || new Set(s).size !== 3 || ![...s].every((ch) => COLORS.includes(ch))) return null;
  return pairKeyFromList([...s]);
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

export const COLOR_NAMES = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };
export const GUILD_MAP = { WU: 'Azorius', UB: 'Dimir', BR: 'Rakdos', RG: 'Gruul', WG: 'Selesnya', WB: 'Orzhov', UR: 'Izzet', BG: 'Golgari', WR: 'Boros', UG: 'Simic' };
export const SHARD_MAP = { WUG: 'Bant', WUB: 'Esper', UBR: 'Grixis', BRG: 'Jund', WRG: 'Naya', WBG: 'Abzan', WUR: 'Jeskai', UBG: 'Sultai', WBR: 'Mardu', URG: 'Temur' };
export const CATEGORIES = ['White', 'Blue', 'Black', 'Red', 'Green', 'Multicolored', 'Colorless'];
export const CARD_TYPES = ['Creature', 'Planeswalker', 'Instant', 'Sorcery', 'Artifact', 'Enchantment', 'Conspiracy', 'Contraption', 'Phenomenon', 'Plane', 'Scheme', 'Vanguard', 'Land', 'Battle'];
const SUPERTYPES = ['Snow', 'Legendary', 'Kindred', 'Tribal', 'Basic', 'Elite', 'Host', 'Ongoing', 'World'];

export function cardSubgroup(type, colors) {
  if (colors.length > 1) {
    const ordered = COLORS.filter((c) => colors.includes(c)).join('');
    if (colors.length === 2) return GUILD_MAP[ordered] || 'Unknown';
    if (colors.length === 3) return SHARD_MAP[ordered] || 'Unknown';
    if (colors.length === 4) return COLORS.filter((c) => !colors.includes(c)).map((c) => `Non-${COLOR_NAMES[c]}`).join('/');
    return 'Five Color';
  }
  const left = String(type).split('//')[0].split(/\s*[—–]\s*/)[0] || '';
  const types = left.trim().split(/\s+/).map((t) => t.trim()).filter((t) => t && !SUPERTYPES.includes(t));
  return types[types.length - 1] || 'Unknown';
}

export function cardCategory(type, colors) {
  return /\bLand\b/i.test(type) ? 'Lands'
    : !colors.length ? 'Colorless'
    : colors.length === 1 ? COLOR_NAMES[colors[0]]
    : 'Multicolored';
}

export function subgroupRank(category, subgroup) {
  if (category === 'Multicolored') {
    const i = Object.values(GUILD_MAP).indexOf(subgroup);
    if (i >= 0) return i;
    const s = Object.values(SHARD_MAP).indexOf(subgroup);
    if (s >= 0) return Object.values(GUILD_MAP).length + s;
    return 100;
  }
  const i = CARD_TYPES.indexOf(subgroup);
  return i >= 0 ? i : 50;
}

export function groupLabel(g) {
  if (g === 'C') return 'colorless';
  if (g.startsWith('M:') || g.startsWith('X:')) return `multicolor ${g.slice(2)}`;
  return g;
}

export function loadPrintOverrides() {
  if (!existsSync(PATHS.printOverrides)) return new Map();
  const raw = readJson(PATHS.printOverrides);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('config/print-overrides.json must be a JSON object mapping card name to suffix or image ID');
  const out = new Map();
  for (const [card, val] of Object.entries(raw)) {
    if (typeof val !== 'string' || !val.trim()) throw new Error(`config/print-overrides.json: ${card} requires a non-empty suffix or image ID string`);
    out.set(norm(card), val.trim());
  }
  return out;
}

export function loadOverrides() {
  const raw = readJson(PATHS.overrides);
  if (!Array.isArray(raw)) throw new Error('config/overrides.json must be a JSON array');
  const out = [];
  raw.forEach((o, i) => {
    if (!o || typeof o.card !== 'string' || !['include', 'exclude'].includes(o.action) || typeof o.reason !== 'string' || !o.reason.trim()) {
      throw new Error(`config/overrides.json entry ${i + 1}: requires card, action include|exclude, reason`);
    }
    out.push({ ...o, card: o.card.trim() });
  });
  return out;
}

export function overridesFor(overrides, name) {
  return overrides.filter((o) => norm(o.card) === norm(name));
}

// include pins a card into Mainboard and waives its rule flags; exclude bans it.
export function resolveFlags(cls, overrides) {
  const included = overridesFor(overrides, cls.name).some((o) => o.action === 'include');
  const active = [];
  const waived = [];
  for (const f of cls.flags) (included ? waived : active).push(f);
  return { active, waived };
}

// Selection order: raw staple count descending, elo descending, name ascending for exact ties.
export function comparePopularity(a, b, stats) {
  const ac = stats.counts?.[a.o] ?? 0;
  const bc = stats.counts?.[b.o] ?? 0;
  const ae = Number.isFinite(a.elo) ? a.elo : -Infinity;
  const be = Number.isFinite(b.elo) ? b.elo : -Infinity;
  return bc - ac || be - ae || String(a.n).localeCompare(String(b.n));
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
    signals: tagsFile?.signals || {},
    tags: tagsFile?.tags || {},
    tagsLoaded: !!tagsFile, generatedAt: cardsFile.generatedAt,
  };
}

// Signal group names for a card, or null when the tag cache is unavailable (hard tag rules do not fire).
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
  return { count, total, pct: total ? (count / total) * 100 : 0 };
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
