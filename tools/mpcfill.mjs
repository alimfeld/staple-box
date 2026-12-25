// Write cube/mpcfill.txt for mpcfill.com: mainboard once, two station sets (one per player).
import { writeFileSync } from 'node:fs';
import { ROOT, readCsv, mainboardRows } from './lib.mjs';

const { rows } = readCsv();
const line = (r, n) => `${n} ${r.name} (${r.Set.toLowerCase()}) ${r['Collector Number']}`;
const out = [
  ...mainboardRows(rows).map((r) => line(r, 1)),
  ...rows.filter((r) => r.board !== 'mainboard').map((r) => line(r, 2)),
].join('\n');
writeFileSync(`${ROOT}cube/mpcfill.txt`, `${out}\n`);
console.log(`wrote ${ROOT}cube/mpcfill.txt (${mainboardRows(rows).length} mainboard + ${rows.length - mainboardRows(rows).length} station rows x2)`);
