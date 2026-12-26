// Pure helpers for MPC Autofill names, variants, and print-profile selection.
export const MPC_DEFAULTS = { minDPI: 800, language: 'EN' };

// Mirrors the frontend's processQuery: lowercase, strip punctuation, collapse whitespace (hyphens kept).
export const mpcNorm = (s) => String(s || '').toLowerCase().trim()
  .replace(/[~`!@#$%^&*(){}\[\];:"'’<,.>?/\\|_+=]/g, '')
  .replace(/\s+/g, ' ');

// Split a trailing parenthetical variant suffix off an MPC card name: "Faerie Guidemother (a)" -> base/suffix.
export function parseVariantName(raw) {
  let base = String(raw || '').trim();
  const parts = [];
  for (;;) {
    const m = base.match(/^(.*?)\s*[\(\[]([^()\[\]]*)[\)\]]\s*$/);
    if (!m) break;
    parts.unshift(m[2].trim());
    base = m[1].trim();
  }
  return { base, suffix: parts.join(' ') };
}

// Query text for mpcfill lines and API searches. MPC uses "//" as the front/back separator:
// Adventures are one image, so query only the front face; Split cards use a space instead of "//".
export function queryNameForRow(row, card) {
  const name = String(row.name || '').trim();
  if (card?.l === 'split') return name.replace(/\s*\/\/\s*/g, ' ').replace(/\s+/g, ' ').trim();
  if (name.includes('//')) return name.split('//')[0].trim();
  return name;
}

export const keyFromMpcName = (name) => mpcNorm(parseVariantName(name).base);
export const isMpcImageId = (s) => /^[A-Za-z0-9_-]{20,}$/.test(String(s || ''));

function suffixRank(suffix) {
  const s = String(suffix || '').trim();
  if (!s) return 0;
  if (/^[A-Za-z]$/.test(s)) return 1;
  return 2;
}

function compareSuffix(a, b) {
  const ra = suffixRank(a);
  const rb = suffixRank(b);
  if (ra !== rb) return ra - rb;
  return String(a || '').localeCompare(String(b || ''), undefined, { numeric: true, sensitivity: 'base' });
}

export function sortVariants(images) {
  return [...images].sort((a, b) =>
    compareSuffix(a.suffix, b.suffix) ||
    String(a.id || '').localeCompare(String(b.id || '')));
}

// Preference order: explicit per-card override (image ID, exact suffix, or regex), then ordered
// regex patterns from config, then heuristic (unsuffixed first, then natural suffix order, then image ID).
export function chooseVariant(images, { patterns, override } = {}) {
  if (!images || !images.length) return null;
  const ordered = sortVariants(images);

  if (override != null) {
    const ov = String(override).trim();
    if (isMpcImageId(ov)) {
      const hit = ordered.find((img) => img.id === ov);
      return hit || null;
    }
    if (ov === '') {
      const unsuffixed = ordered.find((img) => !String(img.suffix || '').trim());
      if (unsuffixed) return unsuffixed;
    } else {
      const exact = ordered.filter((img) => String(img.suffix || '').toLowerCase() === ov.toLowerCase());
      if (exact.length) return exact[0];
      let re = null;
      try { re = new RegExp(ov, 'i'); } catch { re = null; }
      if (re) {
        const matched = ordered.filter((img) => re.test(String(img.suffix || '')));
        if (matched.length) return matched[0];
      }
    }
    return null;
  }

  for (const pat of patterns || []) {
    let re;
    try { re = new RegExp(pat, 'i'); } catch { continue; }
    const matched = ordered.filter((img) => re.test(String(img.suffix || '')));
    if (matched.length) return matched[0];
  }
  return ordered[0];
}

