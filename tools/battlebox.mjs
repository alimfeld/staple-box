// Detect battle-box-format cubes: explicit "battle box" evidence in structured Cube Cobra metadata
// (overview category checkbox / categoryPrefixes, keywords, tags). No title, primer, or negative signals.

const BATTLE_BOX = /\bbattle\s?box\b/;

const normalize = (s) => String(s || '')
  .toLowerCase()
  .replace(/[\u2018\u2019]/g, "'")
  .replace(/[-_/]+/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

export function extractCubeMetadata(cube) {
  const list = (x) => Array.isArray(x) ? x.filter((v) => typeof v === 'string').map((v) => v.trim()).filter(Boolean) : [];
  return {
    keywords: list(cube?.keywords),
    tags: list(cube?.tags),
    categoryOverride: typeof cube?.categoryOverride === 'string' ? cube.categoryOverride.trim() : '',
    categoryPrefixes: list(cube?.categoryPrefixes),
  };
}

export function hasBattleBoxTag(meta) {
  if (!meta) return false;
  return BATTLE_BOX.test(normalize([
    ...(meta.keywords || []),
    ...(meta.tags || []),
    meta.categoryOverride || '',
    ...(meta.categoryPrefixes || []),
  ].join(' ')));
}


export function classifyCubeForPopularity({ nonbasicLands, meta, maxStationLands }) {
  const limit = Number.isInteger(maxStationLands) && maxStationLands >= 0 ? maxStationLands : 0;
  if (nonbasicLands > limit) return { include: false, reason: `${nonbasicLands} nonbasic lands > ${limit}` };
  if (hasBattleBoxTag(meta)) return { include: true, reason: 'tag: battle box' };
  return { include: false, reason: 'no battle-box tag' };
}
