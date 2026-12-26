// Prefix-cumulative band fill: each band takes the best remaining pool entries up to its size,
// then lowest-cost swaps inside that band satisfy the structure bounds while earlier bands stay frozen.
import { structureChecks } from './lib.mjs';

export function fillBands({ pool, bands, structure, cmp, keyOf }) {
  const selected = [];
  const chosen = new Set();
  const cutReasons = new Map();
  const planErrors = [];
  const take = (e) => { selected.push(e); chosen.add(keyOf(e)); };
  const cutCmp = (a, b) => cmp(b, a);

  for (const band of bands) {
    const bandStart = selected.length;
    const target = band.end;
    for (const e of pool) {
      if (selected.length >= target) break;
      if (chosen.has(keyOf(e))) continue;
      take(e);
    }
    if (selected.length < target) {
      planErrors.push(`pool: need ${target - selected.length} more legal staple candidate(s) for size ${target}`);
      break;
    }

    const checks = structureChecks(structure, target);
    const countAll = () => checks.map((ch) => selected.filter((e) => ch.match(e.card, e.group)).length);
    const violations = (counts) => {
      const out = [];
      counts.forEach((n, i) => {
        const { min, max, label } = checks[i];
        if (n < min) out.push({ i, dir: 'min', amount: min - n, label, min, max });
        else if (n > max) out.push({ i, dir: 'max', amount: n - max, label, min, max });
      });
      return out;
    };
    const violationTotal = (counts) => violations(counts).reduce((sum, v) => sum + v.amount, 0);

    let counts = countAll();
    for (let repairSteps = 0; ; repairSteps++) {
      const viols = violations(counts);
      if (!viols.length) break;
      if (repairSteps > 500) { planErrors.push(`structure: too many swaps at size ${target}`); break; }
      const beforeScore = violationTotal(counts);
      let best = null;
      for (const v of viols) {
        const ch = checks[v.i];
        const addCandidates = pool.filter((e) => !chosen.has(keyOf(e)) && (v.dir === 'min' ? ch.match(e.card, e.group) : true));
        const victimCandidates = selected
          .slice(bandStart)
          .filter((e) => (v.dir === 'min' ? !ch.match(e.card, e.group) : ch.match(e.card, e.group)))
          .sort(cutCmp);
        for (const add of addCandidates) {
          for (const victim of victimCandidates) {
            if (keyOf(add) === keyOf(victim)) continue;
            const next = counts.map((n, i) =>
              n - (checks[i].match(victim.card, victim.group) ? 1 : 0) + (checks[i].match(add.card, add.group) ? 1 : 0));
            const score = violationTotal(next);
            if (score >= beforeScore) continue;
            const loss = (victim.si?.count ?? 0) - (add.si?.count ?? 0);
            if (!best || score < best.score || (score === best.score && loss < best.loss)) {
              best = { score, loss, add, victim, index: v.i, dir: v.dir, next };
            }
          }
        }
      }
      if (!best) {
        planErrors.push(`structure at size ${target}: unable to satisfy ${viols.map((v) => `${v.label} ${counts[v.i]} ${v.dir === 'min' ? '<' : '>'} ${v.dir === 'min' ? v.min : v.max}`).join('; ')}`);
        break;
      }
      const ch = checks[best.index];
      const reason = `structure at ${target}: ${ch.label} ${best.dir === 'min' ? '<' : '>'} ${best.dir === 'min' ? ch.min : ch.max}`;
      selected.splice(selected.indexOf(best.victim), 1);
      chosen.delete(keyOf(best.victim));
      cutReasons.set(keyOf(best.victim), reason);
      take(best.add);
      counts = best.next;
    }
  }
  return { selected, chosen, cutReasons, planErrors };
}
