// Refresh the local compact caches from Cube Cobra and Scryfall bulk data.
import { mkdtempSync, createWriteStream, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGunzip } from 'node:zlib';
import { createInterface } from 'node:readline';
import {
  PATHS, loadConfig, loadOverrides, readCsv, writeJson, norm, oracleTagMap, tagGroupMap, exactTagMap, earlierPrinting,
} from './lib.mjs';
import { ORACLE_TAG_CHECKS, FUNCTIONAL_TAG_FAMILIES, TAG_SIGNAL_GROUPS } from './rules.mjs';

const UA = 'staple-box-tool/1.0';
const CUBE = 'https://cubecobra-public.s3.amazonaws.com/export/';
const SCRY = 'https://api.scryfall.com/bulk-data';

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

async function main() {
  const config = loadConfig();
  let overrides = [];
  try { overrides = loadOverrides(); } catch { /* refresh can still run before overrides are fixed */ }
  const csv = readCsv();
  const currentNames = new Set(csv.rows.map((r) => norm(r.name)));
  for (const o of overrides) currentNames.add(norm(o.card));

  const tmp = mkdtempSync(join(tmpdir(), 'staple-box-'));
  try {
    console.log('downloading Cube Cobra export + Scryfall bulk data...');
    const manifestReq = fetchBuffer(`${CUBE}manifest.json`).then((r) => JSON.parse(r.buf.toString('utf8')));
    const bulkIndexReq = fetchBuffer(SCRY).then((r) => JSON.parse(r.buf.toString('utf8')).data);
    const idxMapReq = fetchBuffer(`${CUBE}indexToOracleMap.json`).then((r) => JSON.parse(r.buf.toString('utf8')));
    const simpleDictReq = fetchBuffer(`${CUBE}simpleCardDict.json`).then((r) => JSON.parse(r.buf.toString('utf8')));
    const cubeReq = downloadTo(`${CUBE}cubes.json`, join(tmp, 'cubes.json'));
    const [manifest, bulk, idxMap, cubeHeaders, simpleDict] = await Promise.all([manifestReq, bulkIndexReq, idxMapReq, cubeReq, simpleDictReq]);
    const oracleUri = bulk.find((x) => x.type === 'oracle_cards')?.jsonl_download_uri;
    const defUri = bulk.find((x) => x.type === 'default_cards')?.jsonl_download_uri;
    const tagBulk = bulk.find((x) => x.type === 'oracle_tags');
    if (!oracleUri || !defUri || !tagBulk?.jsonl_download_uri) throw new Error('Scryfall bulk metadata missing oracle_cards/default_cards/oracle_tags');
    const [oracle, def, tagsBufRes] = await Promise.all([fetchBuffer(oracleUri), fetchBuffer(defUri), fetchBuffer(tagBulk.jsonl_download_uri)]);
    const oracleBuf = oracle.buf;
    const defBuf = def.buf;
    const tagBuf = tagsBufRes.buf;

    const cubes = JSON.parse(readFileSync(join(tmp, 'cubes.json'), 'utf8'));
    const now = Date.now();
    const maxAgeMs = config.cube.maxAgeYears * 365.25 * 24 * 3600 * 1000;
    const cutoff = now - maxAgeMs;
    const counts = {};
    let activeCubes = 0;
    for (const cube of cubes) {
      const cardCount = Number(cube.card_count) || (cube.cards?.length || 0);
      if (cardCount < config.cube.minCards || cardCount > config.cube.maxCards) continue;
      const updated = Number(cube.date_last_updated);
      if (!Number.isFinite(updated) || updated < cutoff) continue;
      activeCubes++;
      const seen = new Set();
      for (const idx of cube.cards || []) {
        const oid = idxMap[idx];
        if (oid) seen.add(oid);
      }
      for (const oid of seen) counts[oid] = (counts[oid] || 0) + 1;
    }
    if (!activeCubes) throw new Error('no active cubes matched the config filters');

    const thresholdPct = config.stapleThresholdPct;
    const qualified = new Set(Object.entries(counts).filter(([, n]) => (n / activeCubes) * 100 + 1e-9 >= thresholdPct).map(([id]) => id));
    console.log(`active public cubes: ${activeCubes}; staple candidates (>=${thresholdPct}%): ${qualified.size}`);

    const kept = [];
    const foundNames = new Set();
    await forEachJsonlGz(oracleBuf, (line) => {
      const c = JSON.parse(line);
      if (c.object !== 'card' || !c.oracle_id) return;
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
    const missingCurrent = [...currentNames].filter((n) => !foundNames.has(n));
    if (missingCurrent.length) console.warn(`current CSV/override names not found in Scryfall oracle data: ${missingCurrent.join(', ')}`);

    // Cube Cobra pick-derived Elo (oracle id keyed in simpleCardDict.json).
    let eloCount = 0;
    for (const c of kept) {
      const e = simpleDict[c.o]?.elo;
      if (Number.isFinite(e)) { c.elo = Math.round(e * 100) / 100; eloCount++; }
    }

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
      cubeDataLastModified: cubeHeaders.get('last-modified') || null,
      activeCubes,
      thresholdPct,
      minCubeCount: Math.ceil((activeCubes * thresholdPct) / 100),
      filters: config.cube,
      counts: sortedCounts,
    };
    writeJson(PATHS.staple, stats);
    writeJson(PATHS.cards, { generatedAt, cards: kept });
    const tagRecords = [];
    await forEachJsonlGz(tagBuf, (line) => tagRecords.push(JSON.parse(line)));
    const tagCards = oracleTagMap(ORACLE_TAG_CHECKS, tagRecords, neededIds);
    const functionalCards = exactTagMap(FUNCTIONAL_TAG_FAMILIES, tagRecords, neededIds);
    const signalCards = tagGroupMap(TAG_SIGNAL_GROUPS, tagRecords, neededIds);
    writeJson(PATHS.tags, {
      generatedAt,
      sourceUpdatedAt: tagBulk.updated_at || null,
      roots: ORACLE_TAG_CHECKS.map(({ id, slug, rule, label }) => ({ id, slug, rule, label })),
      cards: tagCards,
      functionalRoots: FUNCTIONAL_TAG_FAMILIES,
      functional: functionalCards,
      signals: signalCards,
    });
    console.log(`cache: ${PATHS.staple}`);
    console.log(`cache: ${PATHS.cards} (${kept.length} cards, ${eloCount} with Elo)`);
    console.log(`cache: ${PATHS.tags} (${Object.keys(tagCards).length} tagged cards)`);
    console.log(`cube export: ${stats.exportAt || stats.cubeDataLastModified}`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

main().catch((e) => { console.error(e.message); process.exit(1); });
