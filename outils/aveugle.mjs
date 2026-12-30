// Fabrique le questionnaire sans réponses pour la relecture à l'aveugle.   node outils/aveugle.mjs <lot> [thèmes]
import { readFileSync } from 'node:fs';
const [, , lot, th] = process.argv, D = JSON.parse(readFileSync(new URL('../data/droit-social.json', import.meta.url)));
for (const q of D.questions) if ((!lot || String(q.lot) === lot) && (!th || th.split(',').includes(q.th))) console.log(`${q.id}${q.b.length > 1 ? ' [plusieurs bonnes réponses]' : ''} (${q.src})\n${q.q}\n${q.o.map((o, i) => '  ' + 'ABCD'[i] + '. ' + o).join('\n')}\n`);
