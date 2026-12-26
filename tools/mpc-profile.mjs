// Build the optional print profile: coverage per mainboard card, station group overrides,
// coverage-filtered band re-plan, and missed/replacement mapping.
import {
  loadPrintOverrides, mainboardRows, fixedStationRows, sliceBands, sliceTagOf,
  norm, groupOfCard, stapleInfo, comparePopularity,
} from './lib.mjs';
import { chooseVariant, isMpcImageId, sortVariants } from './mpc-lib.mjs';
import { buildQueryContext, loadSourceImages, loadCoverage, fetchImageById } from './mpc-data.mjs';
import { fillBands } from './planner.mjs';

function profileDefaults(profile) {
  return {
    source: profile.source,
    fallbackSources: profile.fallbackSources || [],
    size: profile.size,
    minDPI: profile.minDPI ?? 800,
    language: String(profile.language ?? 'EN').toUpperCase(),
    patterns: profile.variantPreference,
    stationOverrides: profile.stationOverrides || {},
  };
}

function chooseForRow({ row, context, imagesBySource, overrides, overrideImages, sources, profile }) {
  const entry = context.byRow.get(row);
  if (!entry) throw new Error(`no query context for ${row.name}`);
  const imagesFor = (sourceName) => (imagesBySource.get(sourceName) || []).filter((img) => img.key === entry.key);
  const override = overrides.get(norm(row.name));
  if (override != null && isMpcImageId(override)) {
    const chosen = overrideImages.get(norm(row.name));
    if (!chosen) throw new Error(`print override for ${row.name}: image ID not resolved: ${override}`);
    const source = sources.includes(chosen.source) ? chosen.source : (chosen.source || sources[0]);
    const imgs = imagesFor(source);
    const variants = imgs.some((img) => img.id === chosen.id) ? imgs : [...imgs, chosen];
    return { chosen, variants: sortVariants(variants), source, fallback: source !== sources[0] };
  }
  for (const sourceName of sources) {
    const imgs = imagesFor(sourceName);
    const chosen = chooseVariant(imgs, { patterns: profile.patterns, override });
    if (chosen) {
      return { chosen, variants: sortVariants(imgs), source: sourceName, fallback: sourceName !== sources[0] };
    }
  }
  if (override != null) {
    throw new Error(`print override for ${row.name}: no ${sources.join('/')} variant matches "${override}"`);
  }
  return { chosen: null, variants: [], source: sources[0], fallback: false };
}

function variantList(variants, chosen) {
  return variants.map((v) => ({
    id: v.id,
    suffix: v.suffix,
    image: v.thumb,
    dpi: v.dpi,
    tags: v.tags,
    chosen: !!(chosen && v.id === chosen.id),
  }));
}

export function buildPrintProfile({ config, cache, rows, context, imagesBySource, overrideImages = new Map(), overrides = new Map() }) {
  const p = profileDefaults(config.printProfile);
  const fullBands = sliceBands(config.sizes);
  const mainRows = mainboardRows(rows);
  const fixedRows = fixedStationRows(rows);

  const cardProfiles = new Map();
  const coveredPool = [];
  const sources = [p.source, ...p.fallbackSources];

  for (const row of mainRows) {
    const key = norm(row.name);
    const card = cache.byName.get(key);
    if (!card) throw new Error(`${row.name}: missing from card cache (run refresh)`);
    const picked = chooseForRow({ row, context, imagesBySource, overrides, overrideImages, sources, profile: p });
    const entry = {
      name: row.name,
      key,
      row,
      card,
      covered: !!picked.chosen,
      chosen: picked.chosen,
      source: picked.source,
      fallback: !!picked.chosen && picked.fallback,
      variants: picked.variants,
      override: overrides.get(key) || null,
      status: 'outside',
      reason: picked.chosen
        ? (picked.fallback ? `no ${p.language} image ≥${p.minDPI} DPI in ${p.source}; fallback ${picked.source}` : null)
        : `no ${p.language} image ≥${p.minDPI} DPI in ${sources.join(' / ')}`,
      replacedBy: null,
      replaces: null,
    };
    cardProfiles.set(key, entry);
    if (entry.covered) {
      coveredPool.push({
        key,
        row,
        card,
        group: groupOfCard(card),
        si: stapleInfo(card, cache.stats),
      });
    }
  }

  const stationProfiles = new Map();
  const basics = new Set((config.station?.basics || []).map(norm));
  const duals = new Set((config.station?.duals || []).map(norm));
  for (const row of fixedRows) {
    const key = norm(row.name);
    const group = basics.has(key) ? 'basics' : duals.has(key) ? 'duals' : (row.board === 'basics' ? 'basics' : 'duals');
    const sourceName = p.stationOverrides[group];
    if (!sourceName) {
      stationProfiles.set(key, { name: row.name, key, group, source: null, covered: false, chosen: null, variants: [], override: null });
      continue;
    }
    const picked = chooseForRow({ row, context, imagesBySource, overrides, overrideImages, sources: [sourceName], profile: { ...p, source: sourceName } });
    if (!picked.chosen) throw new Error(`station override ${group} (${sourceName}): no eligible image for ${row.name} (${p.language}, ≥${p.minDPI} DPI)`);
    stationProfiles.set(key, {
      name: row.name,
      key,
      group,
      source: sourceName,
      covered: true,
      chosen: picked.chosen,
      variants: picked.variants,
      override: overrides.get(key) || null,
    });
  }

  const bands = fullBands.filter((b) => b.end <= p.size);
  const cmp = (a, b) => comparePopularity(a.card, b.card, cache.stats);
  const pool = coveredPool.slice().sort(cmp);
  const keyOf = (e) => e.key;
  const { selected, cutReasons, planErrors } = fillBands({ pool, bands, structure: config.structure, cmp, keyOf });

  const selectedByKey = new Map(selected.map((e) => [e.key, e]));
  const prefixKeys = new Set(
    mainRows.filter((row) => {
      const band = fullBands.find((b) => b.tag === sliceTagOf(row, fullBands));
      return band && band.end <= p.size;
    }).map((row) => norm(row.name)),
  );

  const missedEntries = [...prefixKeys]
    .filter((key) => !selectedByKey.has(key))
    .map((key) => cardProfiles.get(key))
    .sort((a, b) => comparePopularity(a.card, b.card, cache.stats));
  const incomingEntries = selected
    .filter((e) => !prefixKeys.has(e.key))
    .map((e) => cardProfiles.get(e.key))
    .sort((a, b) => comparePopularity(a.card, b.card, cache.stats));
  for (let i = 0; i < missedEntries.length; i++) {
    missedEntries[i].replacedBy = incomingEntries[i]?.name || null;
    if (incomingEntries[i]) incomingEntries[i].replaces = missedEntries[i].name;
  }

  for (const [key, entry] of cardProfiles) {
    const isSelected = selectedByKey.has(key);
    const inPrefix = prefixKeys.has(key);
    if (isSelected && inPrefix) entry.status = 'printed';
    else if (isSelected && !inPrefix) entry.status = 'replacement';
    else if (!isSelected && inPrefix) {
      entry.status = 'missed';
      if (entry.covered) entry.reason = cutReasons.get(key) || 'not selected by the coverage-filtered plan';
    } else entry.status = 'outside';
  }

  return {
    source: p.source,
    fallbackSources: p.fallbackSources,
    size: p.size,
    minDPI: p.minDPI,
    language: p.language,
    variantPreference: p.patterns || null,
    stationOverrides: p.stationOverrides,
    errors: planErrors,
    cardProfiles,
    stationProfiles,
    selectedKeys: [...selectedByKey.keys()],
    missed: missedEntries.map((e) => ({ key: e.key, name: e.name, reason: e.reason, replacedBy: e.replacedBy })),
    replacements: incomingEntries.map((e) => ({ key: e.key, name: e.name, replaces: e.replaces })),
  };
}

export function profileCardView(entry) {
  if (!entry) return null;
  return {
    covered: entry.covered,
    status: entry.status,
    reason: entry.reason,
    replacedBy: entry.replacedBy,
    replaces: entry.replaces,
    override: entry.override,
    fallback: !!entry.fallback,
    image: entry.chosen ? entry.chosen.thumb : null,
    imageId: entry.chosen ? entry.chosen.id : null,
    source: entry.chosen ? (entry.source || entry.chosen.source) : null,
    variant: entry.chosen ? entry.chosen.suffix : null,
    dpi: entry.chosen ? entry.chosen.dpi : null,
    variants: variantList(entry.variants, entry.chosen),
  };
}

export function stationCardView(entry) {
  if (!entry) return null;
  return {
    group: entry.group,
    source: entry.source,
    covered: entry.covered,
    image: entry.chosen ? entry.chosen.thumb : null,
    imageId: entry.chosen ? entry.chosen.id : null,
    variant: entry.chosen ? entry.chosen.suffix : null,
    dpi: entry.chosen ? entry.chosen.dpi : null,
    override: entry.override,
    variants: variantList(entry.variants, entry.chosen),
  };
}

export async function resolvePrintProfile({ config, cache, rows, refresh = false, refreshCoverage = false }) {
  if (!config.printProfile) return null;
  const p = profileDefaults(config.printProfile);
  const bands = sliceBands(config.sizes);
  const context = buildQueryContext(rows, cache, bands);
  const sourceNames = new Set([p.source, ...p.fallbackSources, ...Object.values(p.stationOverrides)]);
  const imagesBySource = new Map();
  for (const name of sourceNames) {
    imagesBySource.set(name, await loadSourceImages({
      sourceName: name, context, minDPI: p.minDPI, language: p.language, refresh,
    }));
  }
  const overrides = loadPrintOverrides();
  const overrideImages = new Map();
  for (const [cardKey, val] of overrides) {
    if (!isMpcImageId(val)) continue;
    const image = await fetchImageById(val);
    if (!image) throw new Error(`print override for ${cardKey}: image ID not found: ${val}`);
    overrideImages.set(cardKey, image);
  }
  const data = buildPrintProfile({ config, cache, rows, context, imagesBySource, overrideImages, overrides });
  if (refreshCoverage) {
    await loadCoverage({ context, sizes: config.sizes, minDPI: p.minDPI, language: p.language, refresh: true });
  }
  return { data, context, minDPI: p.minDPI, language: p.language };
}
