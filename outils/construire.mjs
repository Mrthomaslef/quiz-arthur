// Contrôle les questions écrites dans cours/ et fabrique data/ et sw.js.   node outils/construire.mjs
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
const racine = new URL('../', import.meta.url).pathname, lire = (f) => readFileSync(racine + f, 'utf8');
const cat = JSON.parse(lire('cours/matieres.json')), erreurs = [], alertes = [], forces = process.argv.filter((a) => a.startsWith('--meme-reponse=')).flatMap((a) => a.slice(15).split(','));
const typo = (t) => t.trim().replace(/'/g, '’').replace(/ ([?!;:»%€])/g, ' $1').replace(/« /g, '« ').replace(/\b(art|p|L|R|D|n°)\. (?=[\dL])/g, '$1. ').replace(/(\d) (?=\d{3}\b)/g, '$1 ').replace(/\b(\d{1,2}|1er) (?=(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\b)/g, '$1\u00a0').replace(/(\d) (?=(h|ans?|mois|jours?|heures?|salariés|semaines?|minutes)\b)/g, '$1 ');
const graine = (s) => { let h = createHash('sha256').update(s).digest().readUInt32LE(0); return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; }; };
const TYPES = { C: 'connaissance', D: 'distinction', P: 'cas', M: 'plusieurs' };
const sortie = { version: '', partiel: cat.partiel, annonce: cat.annonce || '', matieres: [] }, fichiers = {};
for (const m of cat.matieres) {
  const questions = [], vus = new Set(); let lot = 1;
  for (const f of readdirSync(racine + 'cours').filter((x) => x.startsWith(m.id + '-') && x.endsWith('.txt')).sort()) {
    for (const bloc of lire('cours/' + f).split(/\n\s*\n/)) {
      const l = bloc.split('\n').map((x) => x.trim()).filter(Boolean); if (!l.length) continue;
      if (l[0].startsWith('@lot')) { lot = Number(l[0].slice(5)); continue; }
      const e = /^#(\d\d)-(\d\d+) ([123]) ([CDPM]) ([SN][\d,SN]*)(?: cle(\d+))?$/.exec(l[0]); if (!e) { erreurs.push(`${f} : en-tête illisible « ${l[0]} »`); continue; }
      const id = `${m.prefixe}-${e[1]}-${e[2]}`, dire = (t) => erreurs.push(`${id} : ${t}`);
      if (vus.has(id)) dire('identifiant en double'); vus.add(id);
      const bons = l.filter((x) => x.startsWith('+ ')).map((x) => typo(x.slice(2))), faux = l.filter((x) => x.startsWith('- ')).map((x) => typo(x.slice(2))), exp = typo(l.filter((x) => x.startsWith('> ')).map((x) => x.slice(2)).join(' '));
      if (bons.length + faux.length !== 4) dire('il faut 4 propositions');
      if (e[4] === 'M' ? bons.length < 2 || bons.length > 3 : bons.length !== 1) dire('nombre de bonnes réponses incorrect');
      if (l.length !== 2 + 4 + 1) dire('bloc incomplet ou ligne en trop');
      if (new Set([...bons, ...faux].map((x) => x.toLowerCase())).size !== 4) dire('proposition en double');
      const phrases = exp.replace(/(art|soc|L|R|D|p|n°|nov|sept|juill|déc|janv|févr|avr|oct|plén|ass)\./gi, '$1').split(/[.!?](?=\s|$)/).filter((x) => x.trim()).length;
      if (!exp || phrases > 4) dire('explication absente ou trop longue');
      if ([...bons, ...faux].some((x) => /toutes les réponses|aucune (de ces )?réponse|ci-dessus/i.test(x))) dire('proposition interdite');
      const th = String(Number(e[1])); if (!m.themes.some((t) => t.id === 't' + th)) dire('thème inconnu');
      if (e[4] !== 'M') { const L = bons[0].length, max = Math.max(...faux.map((x) => x.length)); if (L > 25 && L > max * 1.3) alertes.push(`${id} : bonne réponse nettement plus longue`); }
      const a = graine(id), mel = (t) => t.map((x) => [a(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
      let o; if (bons.length === 1) { o = mel(faux); o.splice((Number(e[1]) + Number(e[2])) % 4, 0, bons[0]); } else o = mel([...bons, ...faux]);
      const pages = e[5].split(',').map((x) => ({ d: x[0], p: x.slice(1) })), src = ['S', 'N'].map((d) => { const p = pages.filter((x) => x.d === d).map((x) => x.p); return p.length ? `${d === 'S' ? 'Support de cours' : 'Tes notes'}, p. ${p.join(' et ')}` : ''; }).filter(Boolean).join(' ; ');
      if (pages.some((x) => Number(x.p) < 1 || Number(x.p) > (x.d === 'S' ? 22 : 74))) dire('page impossible');
      questions.push({ id, th: 't' + th, niv: Number(e[3]), type: TYPES[e[4]], q: typo(l[1]), o, b: bons.map((x) => o.indexOf(x)).sort(), e: exp, src, lot, ...(e[6] ? { cle: Number(e[6]) } : {}) });
    }
  }
  const mots = (t) => new Set(t.toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((x) => x.length > 3));
  for (let i = 0; i < questions.length; i++) for (let j = i + 1; j < questions.length; j++) { const A = mots(questions[i].q), B = mots(questions[j].q), c = [...A].filter((x) => B.has(x)).length; if (c > 3 && c / Math.min(A.size, B.size) > 0.75) alertes.push(`${questions[i].id} et ${questions[j].id} : énoncés proches`); }
  // Une bonne réponse qui change doit être annoncée (cle2, cle3…), sinon la progression serait fausse.
  const f = m.id + '.json';
  if (existsSync(racine + 'data/' + f)) for (const v of JSON.parse(lire('data/' + f)).questions) {
    const n = questions.find((q) => q.id === v.id); if (!n) { alertes.push(`${v.id} : question retirée`); continue; }
    const r = (q) => q.b.map((k) => q.o[k]).sort().join('|');
    if (r(n) !== r(v) && (n.cle || 1) <= (v.cle || 1) && !forces.includes(n.id)) erreurs.push(`${n.id} : la bonne réponse a changé. Ajoute « cle${(v.cle || 1) + 1} » à l’en-tête (elle redevient à revoir), ou lance avec --meme-reponse=${n.id} si le sens est le même`);
    n.lot = Math.min(n.lot, v.lot);
  }
  const pos = [0, 0, 0, 0]; questions.filter((q) => q.b.length === 1).forEach((q) => pos[q.b[0]]++);
  const longue = questions.filter((q) => q.b.length === 1 && q.o[q.b[0]].length > Math.max(...q.o.filter((_, k) => k !== q.b[0]).map((x) => x.length)));
  console.log(`${m.nom} : ${questions.length} questions, positions A-D ${pos.join('/')}, bonne réponse la plus longue ${Math.round((100 * longue.length) / questions.length)} %, plusieurs réponses ${questions.filter((q) => q.b.length > 1).length}`);
  console.log('  par thème : ' + m.themes.map((t) => `${t.no}:${questions.filter((q) => q.th === t.id).length}`).join(' ') + ' | niveaux ' + [1, 2, 3].map((n) => questions.filter((q) => q.niv === n).length).join('/') + ' | ' + Object.values(TYPES).map((t) => `${t} ${questions.filter((q) => q.type === t).length}`).join(', '));
  fichiers['data/' + f] = JSON.stringify({ id: m.id, nom: m.nom, themes: m.themes.filter((t) => questions.some((q) => q.th === t.id)), questions }, null, 0).replace(/\{"id":"/g, '\n{"id":"') + '\n';
  sortie.matieres.push({ id: m.id, nom: m.nom, fichier: f });
}
alertes.forEach((a) => console.log('  à voir : ' + a));
if (erreurs.length) { erreurs.forEach((e) => console.error('ERREUR ' + e)); process.exit(1); }
const statiques = ['index.html', 'style.css', 'manifest.webmanifest', 'js/app.js', 'js/moteur.js', 'js/stockage.js', 'js/outils.js', 'polices/fraunces.woff2', 'polices/figtree.woff2', 'icones/logo.svg', 'icones/icone-180.png', 'icones/icone-192.png', 'icones/icone-512.png'];
const H = createHash('sha256'); statiques.forEach((s) => H.update(readFileSync(racine + s))); Object.values(fichiers).forEach((s) => H.update(s)); H.update(JSON.stringify(sortie)); H.update(lire('outils/sw.modele.js'));
sortie.version = H.digest('hex').slice(0, 8);
for (const [f, t] of Object.entries(fichiers)) writeFileSync(racine + f, t);
writeFileSync(racine + 'data/matieres.json', JSON.stringify(sortie, null, 1) + '\n');
writeFileSync(racine + 'sw.js', lire('outils/sw.modele.js').replaceAll('__VERSION__', sortie.version).replace('__FICHIERS__', JSON.stringify(['./', ...statiques.slice(1), 'data/matieres.json', ...Object.keys(fichiers)])));
console.log('Version ' + sortie.version);
