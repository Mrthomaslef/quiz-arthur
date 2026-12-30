// Compare des réponses à l'aveugle au corrigé.   node outils/comparer.mjs reponses.txt
import { readFileSync } from 'node:fs';
const D = JSON.parse(readFileSync(new URL('../data/droit-social.json', import.meta.url))), M = new Map(D.questions.map((q) => [q.id, q])); let n = 0, ec = 0;
for (const l of readFileSync(process.argv[2], 'utf8').split('\n')) { const m = /^\s*(ds-\d\d-\d+)\s*:?\s+([A-D][A-D, ]*)\s*$/.exec(l); if (!m) continue; const q = M.get(m[1]); if (!q) { console.log('inconnue', m[1]); continue; } n++; const r = [...m[2].replace(/[^A-D]/g, '')].sort().join(''), b = q.b.map((i) => 'ABCD'[i]).sort().join(''); if (r !== b) { ec++; console.log(`DÉSACCORD ${q.id} : relecteur ${r}, corrigé ${b}\n  ${q.q}\n  ${q.o.join(' | ')}`); } }
console.log(`${n} réponses comparées, ${ec} désaccord(s)`);
