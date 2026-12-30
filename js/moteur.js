// Règles de progression. Fonctions pures : ni écran, ni mémoire de l'appareil. Essais : essais/moteur.test.mjs
export const FORMAT = 1;
export const INTERVALLES = [1, 3, 7, 21, 60]; // jours avant le prochain passage
export const PART_REVISION = 0.3;             // part maximale de révisions dans une séance d'entraînement
const ECART_REPRISE = 4;                      // questions entre une ratée et son retour dans la séance

const p2 = (n) => String(n).padStart(2, '0');
export const jourDe = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const enUTC = (j) => { const [a, m, d] = j.split('-').map(Number); return Date.UTC(a, m - 1, d); };
export const ecart = (de, a) => Math.round((enUTC(a) - enUTC(de)) / 864e5);
export const plus = (j, n) => new Date(enUTC(j) + n * 864e5).toISOString().slice(0, 10);

export const etatVide = () => ({ format: FORMAT, m: {}, reglages: { objectif: 20, datePartiel: '', taille: 1 }, accueilVu: false });
export const matiereVide = (lot) => ({ q: {}, tour: 1, lot, partiels: [], jours: {}, seance: null });
const ficheVide = (cle) => ({ v: 0, b: 0, j: [], pal: 0, du: '', err: 0, t: 0, l: 0, px: 0, c: cle || 1 });
export function fiche(P, q) { return P.q[q.id] || (P.q[q.id] = ficheVide(q.cle)); }

export function statut(f) {
  if (!f || !f.v) return 'jamais';
  if (f.j.length >= 2) return 'acquise';
  return f.err > 0 ? 'revoir' : 'encours';
}

export function noter(P, q, juste, maintenant) {
  const J = jourDe(maintenant), f = fiche(P, q), premiere = f.v === 0;
  f.v++; f.l = maintenant.getTime(); f.t = P.tour; f.c = q.cle || 1;
  if (juste) {
    f.b++;
    if (!f.j.includes(J)) f.j = [...f.j, J].slice(-6);
    if (premiere) { f.pal = 1; f.du = plus(J, INTERVALLES[1]); }
    else if (!f.du || f.du <= J) { f.pal = Math.min(f.pal + 1, INTERVALLES.length - 1); f.du = plus(J, INTERVALLES[f.pal]); }
    f.err = Math.max(0, f.err - 1);
  } else { f.j = []; f.pal = 0; f.du = plus(J, 1); f.err = 2; }
  const d = P.jours[J] || (P.jours[J] = { n: 0, b: 0 });
  d.n++; if (juste) d.b++;
  return f;
}

// Après une mise à jour des questions ou un changement d'horloge.
export function mettreAJour(P, questions, J) {
  for (const q of questions) {
    const f = P.q[q.id];
    if (!f || !f.v) continue;
    if ((q.cle || 1) !== (f.c || 1)) { f.j = []; f.pal = 0; f.du = J; f.err = 2; f.c = q.cle || 1; }
    if (f.du && ecart(J, f.du) > INTERVALLES[f.pal]) f.du = plus(J, INTERVALLES[f.pal]);
  }
  const ids = new Set(questions.map((q) => q.id)), S = P.seance;
  if (S) {
    const avant = S.items.length, faits = S.items.slice(0, S.i).filter((x) => ids.has(x.id)).length;
    S.items = S.items.filter((x) => ids.has(x.id));
    if (S.items.length !== avant) S.i = Math.min(faits, Math.max(0, S.items.length - 1));
    if (!S.items.length) P.seance = null;
  }
}
export const estNouvelle = (P, q) => (q.lot || 1) > (P.lot || 1) && !(P.q[q.id] && P.q[q.id].v);

export function melanger(liste, alea = Math.random) {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(alea() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; }
  return a;
}
// Ordre des réponses, toujours différent de celui du passage précédent.
export function ordre(f, n, alea = Math.random) {
  let o; do { o = melanger([...Array(n).keys()], alea); } while (n > 1 && o.join('') === (f && f.o));
  if (f) f.o = o.join('');
  return o;
}
// Alterne les thèmes, en gardant leurs proportions.
function alterner(questions, alea) {
  const par = new Map();
  for (const q of questions) (par.get(q.th) || par.set(q.th, []).get(q.th)).push(q);
  const files = [...par.values()].map((l) => ({
    l: l.map((q) => [q.niv * 0.6 + alea() * 1.5, q]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), n: l.length, d: alea() * 0.01 }));
  const sortie = []; let dernier = null;
  while (files.some((f) => f.l.length)) {
    const ok = files.filter((f) => f.l.length);
    const choix = ok.length > 1 ? ok.filter((f) => f !== dernier) : ok;
    choix.sort((a, b) => b.l.length / b.n + b.d - a.l.length / a.n - a.d);
    dernier = choix[0]; sortie.push(dernier.l.shift());
  }
  return sortie;
}
const visibles = (P, qs, theme) => qs.filter((q) => (!theme || q.th === theme) && !(P.q[q.id] && P.q[q.id].cache));

export function etatDesLieux(P, qs, J, theme) {
  const r = { total: 0, vues: 0, acquise: 0, revoir: 0, encours: 0, jamais: 0, dues: 0, erreurs: 0, neuves: 0, marquees: 0 };
  for (const q of visibles(P, qs, theme)) {
    const f = P.q[q.id], s = statut(f);
    r.total++; r[s]++;
    if (s !== 'jamais') { r.vues++; if (f.du <= J) r.dues++; if (f.err > 0) r.erreurs++; }
    if (!f || !f.v || f.t < P.tour) r.neuves++;
    if (f && f.m) r.marquees++;
  }
  return r;
}

export function composer(P, qs, { mode = 'entrainement', n = 20, theme = '', J, alea = Math.random }) {
  const dispo = visibles(P, qs, theme), F = (q) => P.q[q.id];
  let liste;
  if (mode === 'erreurs') liste = dispo.filter((q) => F(q) && F(q).err > 0).sort((a, b) => F(a).l - F(b).l).slice(0, n);
  else if (mode === 'marquees') liste = dispo.filter((q) => F(q) && F(q).m).slice(0, n);
  else if (mode === 'revision') liste = dispo.filter((q) => F(q) && F(q).v).sort((a, b) => (F(a).du < F(b).du ? -1 : F(a).du > F(b).du ? 1 : F(a).l - F(b).l)).slice(0, n);
  else {
    const neuves = alterner(dispo.filter((q) => !F(q) || !F(q).v || F(q).t < P.tour), alea);
    const prises = new Set(neuves.map((q) => q.id));
    const dues = dispo.filter((q) => !prises.has(q.id) && F(q).du <= J)
      .sort((a, b) => (statut(F(a)) === 'acquise') - (statut(F(b)) === 'acquise') || (F(a).du < F(b).du ? -1 : F(a).du > F(b).du ? 1 : 0));
    const nbDues = Math.min(dues.length, Math.max(Math.floor(n * PART_REVISION), n - neuves.length));
    const rev = dues.slice(0, nbDues), neu = neuves.slice(0, n - rev.length);
    liste = [];
    const pas = rev.length ? (neu.length + rev.length) / rev.length : 0;
    for (let i = 0, a = 0, b = 0; i < neu.length + rev.length; i++) {
      if (b < rev.length && (a >= neu.length || i >= Math.floor(pas * (b + 0.5)))) liste.push(rev[b++]); else liste.push(neu[a++]);
    }
  }
  return liste.map((q) => ({ id: q.id }));
}
// Une ratée revient plus tard dans la séance ; jamais juste après, deux retours au plus.
export function reprogrammer(S, i, alea = Math.random) {
  const { id } = S.items[i];
  if (S.items.length - i - 1 < 2 || S.items.slice(i + 1).some((x) => x.id === id) || S.items.filter((x) => x.id === id).length > 2) return false;
  S.items.splice(Math.min(i + 1 + ECART_REPRISE + Math.floor(alea() * 3), S.items.length), 0, { id, re: 1 });
  return true;
}

export function composerPartiel(P, qs, n, alea = Math.random) {
  const dispo = visibles(P, qs), N = Math.min(n, dispo.length), px = (q) => (P.q[q.id] ? P.q[q.id].px : 0);
  const themes = [...new Set(qs.map((q) => q.th))];
  const parts = themes.map((th) => { const x = (N * dispo.filter((q) => q.th === th).length) / dispo.length; return { th, n: Math.floor(x), r: x % 1 }; });
  let reste = N - parts.reduce((s, p) => s + p.n, 0);
  for (const p of [...parts].sort((a, b) => b.r - a.r)) if (reste > 0) { p.n++; reste--; }
  const mini = Math.min(...dispo.map(px)), pris = [];
  const rang = (l) => melanger(l, alea).sort((a, b) => px(a) - px(b));
  for (const p of parts) pris.push(...rang(dispo.filter((q) => q.th === p.th && px(q) === mini)).slice(0, p.n));
  if (pris.length < N) { const deja = new Set(pris); pris.push(...rang(dispo.filter((q) => !deja.has(q))).slice(0, N - pris.length)); }
  return melanger(pris, alea).map((q) => ({ id: q.id }));
}
export const juste = (q, rep) => Array.isArray(rep) && rep.length === q.b.length && q.b.every((x) => rep.includes(x));
export const noteSur20 = (bonnes, total) => (total ? Math.round((bonnes / total) * 40) / 2 : 0);

export function serie(P, J) {
  let n = 0, j = P.jours[J] ? J : plus(J, -1);
  while (P.jours[j]) { n++; j = plus(j, -1); }
  return n;
}
export function rythme(P, qs, J, date) {
  if (!date || ecart(J, date) < 1) return null;
  const e = etatDesLieux(P, qs, J), jours = ecart(J, date);
  return { jours, parJour: Math.max(5, Math.ceil((e.jamais + e.revoir) / jours)) };
}

// --- Sauvegarde : contrôle et fusion ---
const RE_ID = /^[a-z0-9-]{1,40}$/, RE_J = /^\d{4}-\d\d-\d\d$/;
const ent = (x, max = 1e5) => (Number.isFinite(x) && x >= 0 ? Math.min(Math.floor(x), max) : 0);
export function nettoyer(x) {
  if (!x || typeof x !== 'object' || !x.m || typeof x.m !== 'object' || !(x.format >= 1)) return null;
  if (x.format > FORMAT) return null;
  const e = etatVide(), r = x.reglages || {};
  e.reglages = { objectif: Math.min(100, Math.max(5, ent(r.objectif) || 20)), datePartiel: RE_J.test(r.datePartiel) ? r.datePartiel : '', taille: Math.min(2, ent(r.taille ?? 1)) };
  e.accueilVu = !!x.accueilVu;
  for (const [mat, P0] of Object.entries(x.m)) {
    if (!RE_ID.test(mat) || !P0 || typeof P0 !== 'object') continue;
    const P = matiereVide(ent(P0.lot) || 1); P.tour = ent(P0.tour) || 1;
    for (const [id, f] of Object.entries(P0.q || {})) {
      if (!RE_ID.test(id) || !f || typeof f !== 'object') continue;
      const g = ficheVide(ent(f.c) || 1);
      for (const k of ['v', 'b', 'err', 't', 'px']) g[k] = ent(f[k]);
      g.l = ent(f.l, 9e15); g.pal = Math.min(ent(f.pal), INTERVALLES.length - 1);
      g.j = Array.isArray(f.j) ? f.j.filter((j) => RE_J.test(j)).slice(-6) : [];
      g.du = RE_J.test(f.du) ? f.du : '';
      if (f.m) g.m = 1; if (f.cache) g.cache = 1; if (/^\d{1,8}$/.test(f.o)) g.o = f.o;
      P.q[id] = g;
    }
    for (const [j, d] of Object.entries(P0.jours || {})) if (RE_J.test(j) && d) P.jours[j] = { n: ent(d.n), b: ent(d.b) };
    const items = (l) => (Array.isArray(l) ? l : []).filter((i) => i && RE_ID.test(i.id)).slice(0, 200).map((i) => {
      const o = { id: i.id };
      if (i.re) o.re = 1; if (i.sais === 0) o.sais = 0;
      for (const k of ['o', 'r']) if (Array.isArray(i[k])) o[k] = i[k].map((n) => ent(n, 9)).slice(0, 8);
      return o;
    });
    P.partiels = (Array.isArray(P0.partiels) ? P0.partiels : []).filter((p) => p && p.d).slice(-200)
      .map((p) => ({ d: ent(p.d, 9e15), n: ent(p.n), b: ent(p.b), s: ent(p.s, 1e6), items: items(p.items) }));
    const S = P0.seance;
    if (S && Array.isArray(S.items) && S.items.length) {
      const it = items(S.items);
      if (it.length) P.seance = { id: ent(S.id, 9e15), mode: ['entrainement', 'erreurs', 'marquees', 'revision', 'partiel'].includes(S.mode) ? S.mode : 'entrainement', theme: RE_ID.test(S.theme) ? S.theme : '', items: it, i: Math.min(ent(S.i), it.length - 1), limite: ent(S.limite, 1e6), passe: ent(S.passe, 1e6) };
    }
    e.m[mat] = P;
  }
  return e;
}
const avance = (a, b) => (!a ? b : !b ? a : b.v !== a.v ? (b.v > a.v ? b : a) : b.l > a.l ? b : a);
// Garde le plus avancé des deux, question par question. Ne retire jamais rien.
export function fusionner(A, B) {
  const R = structuredClone(A);
  R.accueilVu = A.accueilVu || B.accueilVu;
  if (!R.reglages.datePartiel) R.reglages.datePartiel = B.reglages.datePartiel;
  for (const [mat, Q0] of Object.entries(B.m)) {
    const Q = structuredClone(Q0), P = R.m[mat];
    if (!P) { R.m[mat] = Q; continue; }
    for (const [id, g] of Object.entries(Q.q)) {
      const f = P.q[id], x = { ...avance(f, g) };
      if (f) { x.px = Math.max(f.px, g.px); if (f.m || g.m) x.m = 1; if (f.cache || g.cache) x.cache = 1; }
      P.q[id] = x;
    }
    for (const [j, d] of Object.entries(Q.jours)) if (!P.jours[j] || d.n > P.jours[j].n) P.jours[j] = d;
    const vus = new Set(P.partiels.map((p) => p.d));
    P.partiels = [...P.partiels, ...Q.partiels.filter((p) => !vus.has(p.d))].sort((a, b) => a.d - b.d);
    P.tour = Math.max(P.tour, Q.tour); P.lot = Math.max(P.lot, Q.lot);
    if (!P.seance) P.seance = Q.seance;
  }
  return R;
}
