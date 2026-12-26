// Fetch and cache MPC Autofill sources/images for the cube's card names.
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { PATHS, readJson, writeJson, norm, sliceTagOf } from './lib.mjs';
import { mpcNorm, queryNameForRow, keyFromMpcName, parseVariantName } from './mpc-lib.mjs';

const API = 'https://mpcfill.com';
const UA = 'staple-box-tool/1.0';

const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);
const slug = (s) => `${String(s).replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 50)}-${hash(String(s)).slice(0, 8)}`;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let lastRequestAt = 0;

async function request(path, body) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const wait = 200 - (Date.now() - lastRequestAt);
    if (wait > 0) await sleep(wait);
    lastRequestAt = Date.now();
    const res = await fetch(`${API}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { 'User-Agent': UA, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.ok) return res.json();
    const text = (await res.text()).slice(0, 200);
    if ([429, 500, 502, 503, 504].includes(res.status) && attempt < 5) {
      const retryAfter = Number(res.headers.get('retry-after'));
      await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : Math.min(15000, 1000 * (attempt + 1) * 2));
      continue;
    }
    throw new Error(`MPC API ${path}: HTTP ${res.status} ${text}`);
  }
  throw new Error(`MPC API ${path}: retries exhausted`);
}

let sourcesPromise = null;
async function getSources() {
  if (!sourcesPromise) {
    sourcesPromise = request('/2/sources/').then((j) => Object.values(j.results || {}).sort((a, b) => a.pk - b.pk));
  }
  return sourcesPromise;
}

let cardCache = new Map();
async function fetchCardsByIds(ids) {
  const missing = ids.filter((id) => !cardCache.has(id));
  for (let i = 0; i < missing.length; i += 500) {
    const chunk = missing.slice(i, i + 500);
    const j = await request('/2/cards/', { cardIdentifiers: chunk });
    const results = j.results || {};
    for (const id of chunk) cardCache.set(id, results[id] || null);
  }
  const out = {};
  for (const id of ids) { const c = cardCache.get(id); if (c) out[id] = c; }
  return out;
}

function compactCard(c) {
  const { suffix } = parseVariantName(c.name);
  return {
    id: c.identifier,
    name: c.name,
    key: keyFromMpcName(c.name),
    suffix,
    dpi: Number(c.dpi) || 0,
    language: String(c.language || '').toUpperCase(),
    source: c.sourceName || '',
    tags: Array.isArray(c.tags) ? c.tags : [],
    thumb: c.mediumThumbnailUrl || c.smallThumbnailUrl || '',
  };
}

export function buildQueryContext(rows, cache, bands) {
  const entries = [];
  const byKey = new Map();
  for (const row of rows) {
    const card = cache.byName.get(norm(row.name));
    const query = mpcNorm(queryNameForRow(row, card));
    const band = bands.find((b) => b.tag === sliceTagOf(row, bands));
    const isStation = row.board !== 'mainboard';
    const entry = {
      row,
      card,
      query,
      key: query,
      isStation,
      bandEnd: band?.end ?? null,
      stationGroup: isStation ? (row.board === 'basics' ? 'basics' : row.board === 'station' ? 'duals' : null) : null,
    };
    if (byKey.has(query)) throw new Error(`duplicate MPC query key "${query}" for ${byKey.get(query).row.name} and ${row.name}`);
    byKey.set(query, entry);
    entries.push(entry);
  }
  const queries = [...byKey.keys()].sort();
  const signature = hash(JSON.stringify(queries));
  const coverageSignature = hash(JSON.stringify({
    queries,
    meta: entries.map((e) => [e.key, e.isStation, e.bandEnd, e.stationGroup]),
  }));
  return { entries, byKey, byRow: new Map(entries.map((e) => [e.row, e])), keys: new Set(byKey.keys()), queries, signature, coverageSignature };
}

function searchSettings(sources) {
  return {
    // Filter DPI/language client-side so source caches stay reusable and can explain missed cards generically.
    filterSettings: { excludesTags: [], includesTags: [], languages: [], maximumDPI: 100000, maximumSize: 1000, minimumDPI: 0 },
    searchTypeSettings: { filterCardbacks: false, fuzzySearch: false },
    sourceSettings: { sources: sources.map((s) => [s.pk, true]) },
  };
}

async function searchIds(sources, queries) {
  const settings = searchSettings(sources);
  const ids = new Set();
  for (let i = 0; i < queries.length; i += 300) {
    const batch = queries.slice(i, i + 300);
    const j = await request('/2/editorSearch/', {
      searchSettings: settings,
      queries: batch.map((q) => ({ cardType: 'CARD', query: q })),
    });
    for (const byType of Object.values(j.results || {})) {
      for (const list of Object.values(byType || {})) for (const id of list) ids.add(id);
    }
  }
  return [...ids];
}

function sourceCachePath(sourceName) {
  return join(PATHS.mpcDir, `source-${slug(sourceName)}.json`);
}

export async function loadSourceImages({ sourceName, context, minDPI = 800, language = 'EN', refresh = false }) {
  const lang = String(language).toUpperCase();
  const file = sourceCachePath(sourceName);
  if (!refresh && existsSync(file)) {
    try {
      const cache = readJson(file);
      if (cache.source === sourceName && cache.minDPI === minDPI && cache.language === lang && cache.querySignature === context.signature) {
        return cache.images;
      }
    } catch { /* rebuild corrupt cache */ }
  }
  const sources = await getSources();
  const source = sources.find((s) => s.name === sourceName);
  if (!source) throw new Error(`MPC source not found: ${sourceName}`);
  const ids = await searchIds([source], context.queries);
  const cards = await fetchCardsByIds(ids);
  const seen = new Set();
  const images = [];
  for (const c of Object.values(cards)) {
    if (c.cardType !== 'CARD' || c.sourceName !== sourceName) continue;
    if (Number(c.dpi) < minDPI || String(c.language || '').toUpperCase() !== lang) continue;
    const img = compactCard(c);
    if (!context.keys.has(img.key) || seen.has(img.id)) continue;
    seen.add(img.id);
    images.push(img);
  }
  images.sort((a, b) => a.key.localeCompare(b.key) || String(a.suffix).localeCompare(String(b.suffix)) || a.id.localeCompare(b.id));
  const cache = {
    source: sourceName,
    minDPI,
    language: lang,
    querySignature: context.signature,
    generatedAt: new Date().toISOString(),
    images,
  };
  writeJson(file, cache);
  return images;
}

export async function fetchImageById(id) {
  const cards = await fetchCardsByIds([id]);
  const c = cards[id];
  if (!c || c.cardType !== 'CARD') return null;
  return compactCard(c);
}

function coveragePath() {
  return join(PATHS.mpcDir, 'coverage.json');
}

function coverageKey({ context, sizes, minDPI, language }) {
  return {
    minDPI,
    language: String(language).toUpperCase(),
    sizes,
    signature: hash(JSON.stringify({ coverageSignature: context.coverageSignature, sizes })),
  };
}

export function readCoverage({ context, sizes, minDPI, language }) {
  const file = coveragePath();
  if (!existsSync(file)) return null;
  try {
    const cache = readJson(file);
    const want = coverageKey({ context, sizes, minDPI, language });
    if (cache.minDPI === want.minDPI && cache.language === want.language && cache.signature === want.signature &&
        JSON.stringify(cache.sizes) === JSON.stringify(want.sizes)) return cache;
  } catch { /* ignore corrupt */ }
  return null;
}

export async function loadCoverage({ context, sizes, minDPI = 800, language = 'EN', refresh = false }) {
  if (!refresh) {
    const hit = readCoverage({ context, sizes, minDPI, language });
    if (hit) return hit;
  }
  const lang = String(language).toUpperCase();
  const sources = await getSources();
  const ids = await searchIds(sources, context.queries);
  const cards = await fetchCardsByIds(ids);
  const bySource = new Map();
  for (const c of Object.values(cards)) {
    if (c.cardType !== 'CARD') continue;
    if (Number(c.dpi) < minDPI || String(c.language || '').toUpperCase() !== lang) continue;
    const key = keyFromMpcName(c.name);
    if (!context.keys.has(key)) continue;
    if (!bySource.has(c.sourceName)) bySource.set(c.sourceName, new Set());
    bySource.get(c.sourceName).add(key);
  }
  const main = context.entries.filter((e) => !e.isStation);
  const stations = context.entries.filter((e) => e.isStation);
  const rows = sources.map((s) => {
    const covered = bySource.get(s.name) || new Set();
    return {
      name: s.name,
      pk: s.pk,
      covs: sizes.map((size) => new Set(main.filter((e) => e.bandEnd <= size && covered.has(e.key)).map((e) => e.key)).size),
      stations: new Set(stations.filter((e) => covered.has(e.key)).map((e) => e.key)).size,
    };
  });
  const key = coverageKey({ context, sizes, minDPI, language });
  const cache = { ...key, generatedAt: new Date().toISOString(), rows };
  writeJson(coveragePath(), cache);
  return cache;
}
