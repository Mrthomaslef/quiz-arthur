// Élève simulé sur 14 jours et règles de progression.   node --test essais/
import test from 'node:test'; import assert from 'node:assert/strict';
import * as M from '../js/moteur.js';
const alea = (g) => () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
const POIDS = [22, 24, 24, 26, 34, 40, 46, 24, 30, 16, 14];
const banque = (n = 300, lot = 1) => { const q = []; for (let i = 0, k = 0; q.length < n; i++) { const t = i % 11; if (q.filter((x) => x.th === 't' + (t + 1)).length < Math.ceil((POIDS[t] * n) / 300)) q.push({ id: `ds-${t + 1}-${++k}`, th: 't' + (t + 1), niv: 1 + (k % 3), o: ['a', 'b', 'c', 'd'], b: [k % 4], lot }); } return q; };
const midi = (j, h = 12) => new Date(2026, 11, 30 + j, h, 0, 0);
const parId = (qs) => new Map(qs.map((q) => [q.id, q]));

test('14 jours : aucune répétition inutile, aucune perte', () => {
  for (const g of [1, 2, 3, 4, 5]) {
    const r = alea(g), qs = banque(), Q = parId(qs); let e = M.etatVide(); let P = e.m.x = M.matiereVide(1); const prevus = new Map(); let rep = 0; const premiers = new Set();
    for (let j = 0; j < 14; j++) for (let s = 0; s < 2; s++) {
      const J = M.jourDe(midi(j)), avant = M.etatDesLieux(P, qs, J), S = { items: M.composer(P, qs, { J, alea: r }), i: 0 };
      assert.equal(new Set(S.items.map((x) => x.id)).size, S.items.length, 'pas de doublon à la composition');
      const nouvelles = S.items.filter((x) => !P.q[x.id]).length, revisions = S.items.length - nouvelles;
      if (avant.jamais >= 20) { assert.ok(revisions <= 6, 'révisions limitées'); assert.ok(nouvelles >= 14, 'on avance toujours'); }
      for (const x of S.items) if (P.q[x.id] && P.q[x.id].v) assert.ok(P.q[x.id].du <= J, 'une question vue ne revient que le jour prévu');
      let derniereRatee = null;
      for (; S.i < S.items.length; S.i++) {
        const x = S.items[S.i], q = Q.get(x.id), f0 = P.q[x.id];
        assert.notEqual(derniereRatee, x.id, 'jamais juste après'); derniereRatee = null;
        if (x.re) { rep++; assert.ok(f0.err > 0); }
        if (!premiers.has(x.id)) { assert.ok(!f0); premiers.add(x.id); }
        const o1 = f0 && f0.o, o = M.ordre(M.fiche(P, q), 4, r); if (o1) assert.notEqual(o.join(''), o1, 'ordre des réponses changé');
        const ok = r() < 0.65; M.noter(P, q, ok, midi(j, 12 + s)); if (!ok) { M.reprogrammer(S, S.i, r); derniereRatee = x.id; assert.equal(P.q[x.id].du, M.plus(J, 1)); }
        prevus.set(x.id, P.q[x.id].v);
        if (S.i % 7 === 0) { e = M.nettoyer(JSON.parse(JSON.stringify(e))); P = e.m.x; } // fermeture et réouverture
      }
    }
    assert.equal(Object.keys(P.q).length, premiers.size); for (const [id, v] of prevus) assert.equal(P.q[id].v, v, 'aucune perte');
    assert.equal(M.serie(P, M.jourDe(midi(13))), 14); assert.ok(rep > 0);
    if (g === 1) console.log('élève 1 :', M.etatDesLieux(P, qs, M.jourDe(midi(13))));
  }
});
test('calendrier : ratée, lendemain, 3 jours, une semaine ; acquise en deux jours différents', () => {
  const P = M.matiereVide(1), q = { id: 'a', b: [0] }, d = [];
  M.noter(P, q, false, midi(0)); d.push(P.q.a.du); M.noter(P, q, true, midi(0, 13)); d.push(P.q.a.du); assert.notEqual(M.statut(P.q.a), 'acquise');
  M.noter(P, q, true, midi(1)); d.push(P.q.a.du); assert.equal(M.statut(P.q.a), 'acquise'); M.noter(P, q, true, midi(4)); d.push(P.q.a.du);
  assert.deepEqual(d, ['2026-12-31', '2026-12-31', '2027-01-03', '2027-01-10']); assert.equal(P.q.a.err, 0);
  M.noter(P, q, false, midi(11)); assert.equal(M.statut(P.q.a), 'revoir');
  const b = { id: 'b' }; M.noter(P, b, true, midi(0)); M.noter(P, b, true, midi(0, 15)); assert.equal(M.statut(P.q.b), 'encours');
});
test('partiels : aucune répétition tant qu’il en reste, thèmes comme dans le cours', () => {
  const qs = banque(), Q = parId(qs), P = M.matiereVide(1), vus = new Set(), r = alea(9);
  for (let k = 0; k < 5; k++) { const it = M.composerPartiel(P, qs, 60, r); assert.equal(it.length, 60); for (const x of it) { assert.ok(!vus.has(x.id)); vus.add(x.id); M.fiche(P, Q.get(x.id)).px++; }
    if (k < 3) for (let t = 1; t <= 11; t++) { const n = it.filter((x) => Q.get(x.id).th === 't' + t).length, v = (60 * qs.filter((q) => q.th === 't' + t).length) / 300; assert.ok(Math.abs(n - v) <= 2, `thème ${t} : ${n} pour ${v}`); } }
  assert.equal(vus.size, 300); const it = M.composerPartiel(P, qs, 40, r); assert.equal(new Set(it.map((x) => x.id)).size, 40);
});
test('mise à jour 30 -> 60 et 300 -> 350 avec séance en cours', () => {
  for (const [n1, n2] of [[30, 60], [300, 350]]) {
    const v1 = banque(n1), P = M.matiereVide(1), J = M.jourDe(midi(0)), r = alea(4);
    P.seance = { id: 1, mode: 'entrainement', items: M.composer(P, v1, { J, alea: r }), i: 0 };
    for (let i = 0; i < 12; i++) { M.noter(P, parId(v1).get(P.seance.items[i].id), i % 3 !== 0, midi(0)); P.seance.i = i + 1; }
    const avant = structuredClone(P), v2 = [...v1, ...Array.from({ length: n2 - n1 }, (_, i) => ({ id: `ds-new-${i}`, th: 't1', niv: 1, o: ['a', 'b'], b: [0], lot: 2 }))];
    M.mettreAJour(P, v2, J); assert.deepEqual(P, avant); assert.equal(v2.filter((q) => M.estNouvelle(P, q)).length, n2 - n1);
    const change = P.seance.items[1].id, retire = P.seance.items[0].id; assert.ok(P.q[change].err === 0);
    M.mettreAJour(P, v2.filter((q) => q.id !== retire).map((q) => (q.id === change ? { ...q, cle: 2 } : q)), J);
    assert.equal(M.statut(P.q[change]), 'revoir'); assert.equal(P.q[change].du, J); assert.equal(P.seance.items[P.seance.i].id, avant.seance.items[12].id, 'même question en cours'); assert.ok(P.q[retire]);
  }
});
test('tout vu, nouveau tour sans rien effacer', () => {
  const qs = banque(30), P = M.matiereVide(1), J = M.jourDe(midi(0)); qs.forEach((q) => M.noter(P, q, true, midi(0)));
  assert.equal(M.composer(P, qs, { J }).length, 0); assert.equal(M.composer(P, qs, { J, mode: 'revision' }).length, 20);
  P.tour++; const l = M.composer(P, qs, { J }); assert.equal(l.length, 20); assert.equal(new Set(l.map((x) => x.id)).size, 20); assert.equal(P.q[l[0].id].v, 1);
});
test('fusion : le plus avancé gagne, rien ne disparaît, deux fois = une fois', () => {
  const qs = banque(30), mk = (de, a, j) => { const e = M.etatVide(), P = e.m.x = M.matiereVide(1); qs.slice(de, a).forEach((q) => M.noter(P, q, true, midi(j))); return e; };
  const A = mk(0, 20, 0), B = mk(10, 30, 1); M.noter(B.m.x, qs[15], false, midi(2)); A.m.x.q[qs[0].id].m = 1; A.m.x.partiels.push({ d: 1, n: 20, b: 10, s: 0, items: [] }); B.m.x.partiels.push({ d: 1, n: 20, b: 10, s: 0, items: [] }, { d: 2, n: 20, b: 11, s: 0, items: [] });
  const R = M.fusionner(A, B); assert.equal(Object.keys(R.m.x.q).length, 30); assert.equal(R.m.x.q[qs[15].id].v, 2); assert.equal(R.m.x.partiels.length, 2); assert.equal(R.m.x.q[qs[0].id].m, 1); assert.deepEqual(M.fusionner(R, B), R);
});
test('horloge : heure d’été, minuit, horloge faussée, données abîmées', () => {
  assert.equal(M.plus('2027-03-27', 1), '2027-03-28'); assert.equal(M.plus('2027-03-28', 1), '2027-03-29'); assert.equal(M.ecart('2027-03-27', '2027-03-29'), 2); assert.equal(M.plus('2026-10-24', 2), '2026-10-26');
  const P = M.matiereVide(1), q = { id: 'a' }; M.noter(P, q, true, new Date(2030, 0, 1)); M.mettreAJour(P, [q], '2026-12-30'); assert.equal(P.q.a.du, '2027-01-02');
  for (const x of [null, 3, {}, { format: 9, m: {} }, { format: 1, m: 4 }]) assert.equal(M.nettoyer(x), null);
  const n = M.nettoyer({ format: 1, m: { x: { q: { a: { v: 'zz', j: 3 }, '<b>': {} }, seance: { items: [{ id: '../' }] } } } }); assert.equal(n.m.x.q.a.v, 0); assert.equal(n.m.x.seance, null); assert.ok(!n.m.x.q['<b>']);
});
