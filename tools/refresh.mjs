// Refresh the local compact caches from Cube Cobra and Scryfall bulk data.
import { mkdirSync, createWriteStream, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGunzip } from 'node:zlib';
import { createInterface } from 'node:readline';
import {
  ROOT, PATHS, loadConfig, loadOverrides, readCsv, writeJson, norm, tagGroupMap, tagConfigErrors, earlierPrinting,
  cubeIncludedInPopularity, cubeFilterNote,
} from './lib.mjs';
import { TAG_SIGNAL_GROUPS } from './rules.mjs';
import { classifyCubeForPopularity, extractCubeMetadata } from './battlebox.mjs';

const UA = 'staple-box-tool/1.0';
const CUBE = 'https://cubecobra-public.s3.amazonaws.com/export/';
const CUBE_METADATA = 'https://cubecobra.com/cube/api/cubemetadata/';
const SCRY = 'https://api.scryfall.com/bulk-data';
const RAW = join(ROOT, '.cache', 'raw');
const RAW_META = join(RAW, 'meta.json');

function readRawMeta() {
  try { return JSON.parse(readFileSync(RAW_META, 'utf8')); } catch { return {}; }
}

function writeRawMeta(meta) {
  mkdirSync(RAW, { recursive: true });
  writeFileSync(RAW_META, JSON.stringify(meta, null, 2) + '\n');
}

async function fetchBuffer(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return { buf: Buffer.from(await res.arrayBuffer()), headers: res.headers };
}

async function forEachJsonlGz(buf, cb) {
  const input = Readable.from(buf).pipe(createGunzip());
  const rl = createInterface({ input, crlfDelay: Infinity });
  for await (const line of rl) if (line.trim()) await cb(line);
}

async function downloadTo(url, dest) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(dest));
  return res.headers;
}

async function fetchCubeMetadata(cube) {
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(`${CUBE_METADATA}${encodeURIComponent(cube.id)}`, {
        method: 'POST',
        headers: { 'User-Agent': UA, 'Content-Type': 'application/json' },
        body: '{}',
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) {
        const err = new Error(`HTTP ${res.status}`);
        err.status = res.status;
        throw err;
      }
      const json = await res.json();
      if (!json?.cube) throw new Error('missing cube metadata');
      return extractCubeMetadata(json.cube);
    } catch (e) {
      lastErr = e;
      if (lastErr.status === 404) break;
      if (attempt < 2) await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
    }
  }
  throw lastErr;
}

async function mapLimit(items, limit, fn) {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      await fn(item);
    }
  });
  await Promise.all(workers);
}

async function main() {
  const config = loadConfig();
  let overrides = [];
  try { overrides = loadOverrides(); } catch { /* refresh can still run before overrides are fixed */ }
  const csv = readCsv();
  const currentNames = new Set(csv.rows.map((r) => norm(r.name)));
  for (const o of overrides) currentNames.add(norm(o.card));

  const rawMeta = readRawMeta();
  const recordRaw = (name, entry) => { rawMeta[name] = entry; writeRawMeta(rawMeta); };
  // Raw upstream files stay in .cache/raw and are reused until their upstream version changes.
  const cachedBuffer = async (name, url, version) => {
    const file = join(RAW, name);
    if (rawMeta[name]?.version === version && existsSync(file)) {
      console.log(`using cached ${name}`);
      return readFileSync(file);
    }
    const r = await fetchBuffer(url);
    mkdirSync(RAW, { recursive: true });
    writeFileSync(file, r.buf);
    recordRaw(name, { version });
    return r.buf;
  };
  const cachedCubeFile = async (url, version) => {
    const file = join(RAW, 'cubes.json');
    if (rawMeta.cubes?.version === version && existsSync(file)) {
      console.log('using cached cubes.json');
      return rawMeta.cubes.lastModified || null;
    }
    mkdirSync(RAW, { recursive: true });
    const headers = await downloadTo(url, file);
    const lastModified = headers.get('last-modified') || null;
    recordRaw('cubes', { version, lastModified });
    return lastModified;
  };

  console.log('checking Cube Cobra + Scryfall exports...');
  const [manifest, bulk] = await Promise.all([
    fetchBuffer(`${CUBE}manifest.json`).then((r) => JSON.parse(r.buf.toString('utf8'))),
    fetchBuffer(SCRY).then((r) => JSON.parse(r.buf.toString('utf8')).data),
  ]);
if (!manifest.exportedAt) throw new Error('Cube Cobra manifest missing exportedAt');
const cubeVersion = String(manifest.exportedAt);
const oracleItem = bulk.find((x) => x.type === 'oracle_cards');
const defItem = bulk.find((x) => x.type === 'default_cards');
const tagItem = bulk.find((x) => x.type === 'oracle_tags');
if (!oracleItem?.jsonl_download_uri || !defItem?.jsonl_download_uri || !tagItem?.jsonl_download_uri) throw new Error('Scryfall bulk metadata missing oracle_cards/default_cards/oracle_tags');
const [idxMap, simpleDict, cubeLastModified, oracleBuf, defBuf, tagBuf] = await Promise.all([
  cachedBuffer('indexToOracleMap.json', `${CUBE}indexToOracleMap.json`, cubeVersion).then((b) => JSON.parse(b.toString('utf8'))),
  cachedBuffer('simpleCardDict.json', `${CUBE}simpleCardDict.json`, cubeVersion).then((b) => JSON.parse(b.toString('utf8'))),
  cachedCubeFile(`${CUBE}cubes.json`, cubeVersion),
  cachedBuffer('oracle_cards.jsonl.gz', oracleItem.jsonl_download_uri, oracleItem.updated_at || oracleItem.jsonl_download_uri),
  cachedBuffer('default_cards.jsonl.gz', defItem.jsonl_download_uri, defItem.updated_at || defItem.jsonl_download_uri),
  cachedBuffer('oracle_tags.jsonl.gz', tagItem.jsonl_download_uri, tagItem.updated_at || tagItem.jsonl_download_uri),
]);

  const cubes = JSON.parse(readFileSync(join(RAW, 'cubes.json'), 'utf8'));
  const now = Date.now();
  const maxAgeMs = config.cube.maxAgeYears * 365.25 * 24 * 3600 * 1000;
  const cutoff = now - maxAgeMs;
  const stationLandsMax = config.cube.stationLandsMax ?? 0;
  const landIds = new Set(Object.entries(simpleDict).filter(([, v]) => /\bland\b/i.test(v.type || '')).map(([id]) => id));
  const nonbasicLandIds = new Set(Object.entries(simpleDict)
    .filter(([, v]) => /\bland\b/i.test(v.type || '') && !/\bbasic\s+land\b/i.test(v.type || ''))
    .map(([id]) => id));
  let baseMatchedCubes = 0;
  let landExcludedCubes = 0;
  const candidates = [];
  for (const cube of cubes) {
    const updated = Number(cube.date_last_updated);
    if (!Number.isFinite(updated) || updated < cutoff) continue;
    const seen = new Set();
    for (const idx of cube.cards || []) {
      const oid = idxMap[idx];
      if (oid) seen.add(oid);
    }
    if (!cubeIncludedInPopularity(config.cube, seen, Array.isArray(cube.following) ? cube.following.length : 0)) continue;
    baseMatchedCubes++;
    let nonbasicLands = 0;
    for (const oid of seen) if (nonbasicLandIds.has(oid)) nonbasicLands++;
    if (nonbasicLands > stationLandsMax) { landExcludedCubes++; continue; }
    candidates.push({ cube, seen, nonbasicLands });
  }
  if (!candidates.length) throw new Error('no active cubes matched the config filters');

  // Cube metadata is cached per cube and only refreshed when the public export says it changed.
  let metaEntries = {};
  if (existsSync(PATHS.cubeMeta)) {
    try {
      const cached = JSON.parse(readFileSync(PATHS.cubeMeta, 'utf8'));
      if (cached?.entries && typeof cached.entries === 'object' && !Array.isArray(cached.entries)) metaEntries = cached.entries;
    } catch { /* rebuild below */ }
  }
  const toFetch = candidates.filter(({ cube }) => metaEntries[cube.id]?.date !== cube.date_last_updated);
  if (toFetch.length) console.log(`fetching Cube Cobra metadata for ${toFetch.length} candidate cubes (${candidates.length - toFetch.length} cached)...`);
  let fetchedMeta = 0;
  let staleMeta = 0;
  const metaFailures = [];
  const saveMeta = () => writeJson(PATHS.cubeMeta, { generatedAt: new Date().toISOString(), entries: metaEntries });
  await mapLimit(toFetch, 10, async ({ cube }) => {
    try {
      metaEntries[cube.id] = { date: cube.date_last_updated, meta: await fetchCubeMetadata(cube) };
      fetchedMeta++;
      if (fetchedMeta % 100 === 0) saveMeta();
    } catch (e) {
      if (e.status === 404) {
        metaEntries[cube.id] = { date: cube.date_last_updated, unavailable: true };
        fetchedMeta++;
        if (fetchedMeta % 100 === 0) saveMeta();
        return;
      }
      if (metaEntries[cube.id]?.meta) {
        staleMeta++;
        console.warn(`metadata refresh failed for ${cube.name} (${cube.id}); using cached metadata: ${e.message}`);
      } else metaFailures.push(`${cube.name} (${cube.id}): ${e.message}`);
    }
  });
  if (fetchedMeta) saveMeta();
  if (metaFailures.length) {
    throw new Error(`cube metadata fetch failed for ${metaFailures.length} cube(s):\n  ${metaFailures.slice(0, 10).join('\n  ')}${metaFailures.length > 10 ? '\n  ...' : ''}`);
  }

  const counts = {};
  let activeCubes = 0;
  let landlessCubes = 0;
  let stationCubes = 0;
  const excluded = { noSignal: 0, unavailable: 0 };
  for (const { cube, seen, nonbasicLands } of candidates) {
    if (metaEntries[cube.id]?.unavailable) { excluded.unavailable++; continue; }
    const meta = metaEntries[cube.id]?.meta || null;
    const decision = classifyCubeForPopularity({ nonbasicLands, meta, maxStationLands: stationLandsMax });
    if (!decision.include) { excluded.noSignal++; continue; }
    activeCubes++;
    if (nonbasicLands === 0) landlessCubes++; else stationCubes++;
    for (const oid of seen) {
      if (landIds.has(oid)) continue; // lands are station/outside the shared spell library
      counts[oid] = (counts[oid] || 0) + 1;
    }
  }
  if (!activeCubes) throw new Error('no active battle-box cubes matched the config filters + metadata signals');

  // Cache cutoff scales with the largest cube we build: keep the top 6x its size, plus current/override names.
  const candidateLimit = Math.max(...config.sizes) * 6;
  const qualified = new Set(Object.entries(counts)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, candidateLimit)
    .map(([id]) => id));
  const popNote = ` (${cubeFilterNote(config.cube).replace(/, $/, '')})`;
  console.log(`active public battle-box cubes${popNote}: ${activeCubes} (${landlessCubes} landless + ${stationCubes} station-land) from ${baseMatchedCubes} base-matched / ${landExcludedCubes} over-land-limit; ${excluded.noSignal} no battle-box tag, ${excluded.unavailable} unavailable`);
  console.log(`cached top ${qualified.size} candidates (limit ${candidateLimit})`);

  const kept = [];
  const foundNames = new Set();
  await forEachJsonlGz(oracleBuf, (line) => {
    const c = JSON.parse(line);
    if (c.object !== 'card' || !c.oracle_id || c.layout === 'token' || c.layout === 'double_faced_token' || c.set_type === 'token') return;
    const nameN = norm(c.name);
    if (!currentNames.has(nameN) && !qualified.has(c.oracle_id)) return;
    foundNames.add(nameN);
    const faces = (c.card_faces || []).length > 1
      ? c.card_faces.map((f) => ({ m: f.mana_cost || '', x: f.oracle_text || '', t: f.type_line || '' }))
      : undefined;
    kept.push({
      o: c.oracle_id,
      n: c.name,
      m: c.mana_cost || '',
      v: Number(c.cmc) || 0,
      t: c.type_line || '',
      x: c.oracle_text || '',
      p: c.power ?? '',
      u: c.toughness ?? '',
      k: c.keywords || [],
      l: c.layout || '',
      i: c.color_identity || [],
      c: c.colors || [],
      r: c.rarity || '',
      ...(faces ? { faces } : {}),
    });
  });
  if (!kept.length) throw new Error('no cards matched the Scryfall oracle data');
  const missingCurrent = [...currentNames].filter((n) => !foundNames.has(n));
  if (missingCurrent.length) console.warn(`current CSV/override names not found in Scryfall oracle data: ${missingCurrent.join(', ')}`);

  // Cube Cobra pick-derived Elo (oracle id keyed in simpleCardDict.json).
  let eloCount = 0;
  for (const c of kept) {
    const e = simpleDict[c.o]?.elo;
    if (Number.isFinite(e)) { c.elo = Math.round(e * 100) / 100; eloCount++; }
  }
  if (!eloCount) throw new Error('Cube Cobra Elo data missing from simpleCardDict.json');

  // First paper English non-foil printing for cards we cache.
  const neededIds = new Set(kept.map((c) => c.o));
  const best = new Map();
  const setsByOracle = new Map();
  await forEachJsonlGz(defBuf, (line) => {
    const c = JSON.parse(line);
    if (!neededIds.has(c.oracle_id)) return;
    if (!c.digital && c.lang === 'en' && c.set && (c.games || []).includes('paper')) {
      let s = setsByOracle.get(c.oracle_id);
      if (!s) setsByOracle.set(c.oracle_id, (s = { all: new Set(), regular: new Set() }));
      s.all.add(c.set);
      if (c.set_type !== 'promo') s.regular.add(c.set);
    }
    if (c.digital || c.lang !== 'en' || !(c.games || []).includes('paper')) return;
    const nonfoil = Array.isArray(c.finishes) ? c.finishes.includes('nonfoil') : c.nonfoil !== false;
    if (!nonfoil) return;
    const cand = {
      set: c.set || '',
      collector_number: c.collector_number || '',
      rarity: c.rarity || '',
      artist: c.artist || '',
      released_at: c.released_at || '',
      promo: !!c.promo,
      variation: !!c.variation,
      border_color: c.border_color || '',
      frame_effects: c.frame_effects || [],
      full_art: !!c.full_art,
    };
    const prev = best.get(c.oracle_id);
    if (!prev || earlierPrinting(cand, prev)) best.set(c.oracle_id, cand);
  });
  for (const c of kept) {
    const p = best.get(c.o);
    if (p) c.pr = { s: p.set, c: p.collector_number, r: p.rarity, a: p.artist };
    const s = setsByOracle.get(c.o);
    // Promo sets (e.g. pdsk) are the same set as their parent; fall back to promo-only cards.
    if (s) c.sets = (s.regular.size ? s.regular : s.all).size;
  }

  const sortedCounts = Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
  const generatedAt = new Date().toISOString();
  const stats = {
    generatedAt,
    exportAt: manifest.exportedAt ? new Date(manifest.exportedAt).toISOString() : null,
    cubeDataLastModified: cubeLastModified,
    activeCubes,
    candidateCubes: candidates.length,
    baseMatchedCubes,
    landExcludedCubes,
    landlessCubes,
    stationCubes,
    excludedNoSignalCubes: excluded.noSignal,
    excludedUnavailableCubes: excluded.unavailable,
    candidateLimit,
    filters: config.cube,
    counts: sortedCounts,
  };
  writeJson(PATHS.staple, stats);
  writeJson(PATHS.cards, { generatedAt, cards: kept });
  const tagRecords = [];
  await forEachJsonlGz(tagBuf, (line) => tagRecords.push(JSON.parse(line)));
  const tagErrors = tagConfigErrors(TAG_SIGNAL_GROUPS, tagRecords);
  if (tagErrors.length) throw new Error(`tag config/hierarchy inconsistent:\n${tagErrors.join('\n')}`);
  const signalCards = tagGroupMap(TAG_SIGNAL_GROUPS, tagRecords, neededIds);
  const tagCards = {};
  for (const rec of tagRecords) {
    for (const t of rec.taggings || []) {
      if (t.weight === 'weak' || !neededIds.has(t.oracle_id)) continue;
      (tagCards[t.oracle_id] ??= new Set()).add(rec.slug);
    }
  }
  for (const id of Object.keys(tagCards)) tagCards[id] = [...tagCards[id]].sort();
  writeJson(PATHS.tags, { generatedAt, sourceUpdatedAt: tagItem.updated_at || null, signals: signalCards, tags: tagCards });
  console.log(`cache: ${PATHS.staple}`);
  console.log(`cache: ${PATHS.cards} (${kept.length} cards, ${eloCount} with Elo)`);
  console.log(`cache: ${PATHS.tags} (${Object.keys(signalCards).length} cards with tag signals, ${Object.keys(tagCards).length} with Scryfall tags)`);
  console.log(`cube export: ${stats.exportAt || stats.cubeDataLastModified}`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
