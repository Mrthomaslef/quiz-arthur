import * as M from './moteur.js';
import * as D from './stockage.js';
import { h, icone, anneau, pl, copier } from './outils.js';

const racine = document.getElementById('app'), annonce = document.getElementById('annonce');
let etat, CAT, MAT, Q = new Map(), P, minuterie = null, choix = new Set(), affiche = 0, repondLe = 0, recharge = false;
const maintenant = () => new Date();
const J = () => M.jourDe(maintenant());
const dire = (t) => { annonce.textContent = ''; setTimeout(() => { annonce.textContent = t; }, 30); };
const theme = (id) => MAT.themes.find((t) => t.id === id) || { nom: '', no: '' };
const installee = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const iPhone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const fr = (j, o = { day: 'numeric', month: 'long' }) => { const [a, m, d] = j.split('-').map(Number); return new Date(a, m - 1, d).toLocaleDateString('fr-FR', o); };
const note = (n) => String(n).replace('.', ',');

function relier() { P = etat.m[MAT.id] || (etat.m[MAT.id] = M.matiereVide(Math.max(...MAT.questions.map((q) => q.lot || 1)))); }
// Toute modification relit d'abord la dernière copie : deux onglets ne s'effacent pas.
function agir(fn) { if (!D.aJour()) { etat = D.charger(); relier(); M.mettreAJour(P, MAT.questions, J()); } const r = fn(); D.enregistrer(etat); return r; }
function aller(ou) { if (location.hash === ou) rendre(); else location.hash = ou; }
function monter(...n) { arreter(); racine.replaceChildren(...n.flat().filter(Boolean)); document.documentElement.dataset.taille = etat.reglages.taille; }
function arreter() { if (minuterie) { clearInterval(minuterie); minuterie = null; } }
const tete = (titre, vers = '#/') => h('header', { class: 'haut' }, h('button', { class: 'rond', 'aria-label': 'Retour', onclick: () => aller(vers) }, icone('retour')), h('span', { class: 'doux' }, titre));

function barre(e) {
  const p = (x) => `${e.total ? (100 * x) / e.total : 0}%`;
  return h('div', { class: 'barre' }, ['acquise', 'encours', 'revoir'].map((k) => e[k] > 0 && h('i', { class: 'b-' + k, largeur: p(e[k]) })));
}
function dialogue(titre, ...corps) {
  const d = h('dialog', { 'aria-label': titre, onclose: () => d.remove(), onclick: (e) => { if (e.target === d) d.close(); } }, h('h2', null, titre), ...corps);
  document.body.append(d); d.showModal(); return d;
}
function confirmer(titre, texte, action, fn, danger) {
  const d = dialogue(titre, h('p', null, texte), h('div', { class: 'pile' }, h('button', { class: 'btn' + (danger ? ' danger' : ''), onclick: () => { d.close(); fn(); } }, action), h('button', { class: 'btn clair', onclick: () => d.close() }, 'Annuler')));
}

// ---------- Séances ----------
function demarrer(options) {
  const go = () => {
    agir(() => {
      const partiel = options.mode === 'partiel';
      const items = partiel ? M.composerPartiel(P, MAT.questions, options.n) : M.composer(P, MAT.questions, { n: 20, ...options, J: J() });
      if (!items.length) return;
      P.seance = { id: Date.now(), mode: options.mode || 'entrainement', theme: options.theme || '', items, i: 0, limite: options.limite || 0, passe: 0 };
    });
    if (P.seance) aller('#/seance'); else aller('#/tout-vu');
  };
  const S = P.seance;
  if (S && S.mode === 'partiel') confirmer('Un partiel est en cours', `Tu en es à la question ${S.i + 1} sur ${S.items.length}. Si tu commences autre chose, ce partiel sera abandonné, sans note.`, 'Abandonner ce partiel', () => { agir(() => { quitterPartiel(P.seance); P.seance = null; }); go(); }, true);
  else go();
}
function quitterPartiel(S) { if (S) S.items.slice(0, S.i + 1).forEach((x) => { if (Q.has(x.id)) M.fiche(P, Q.get(x.id)).px++; }); }
function preparer(it, q) { if (!it.o || it.o.length !== q.o.length) agir(() => { const S = P.seance, c = S && S.items[S.i]; if (c && c.id === it.id) { c.o = M.ordre(M.fiche(P, q), q.o.length); } }); }

// ---------- Accueil ----------
function accueil() {
  const e = M.etatDesLieux(P, MAT.questions, J()), S = P.seance, auj = P.jours[J()] || { n: 0, b: 0 }, obj = etat.reglages.objectif, ser = M.serie(P, J());
  let titre = 'Continuer', sous, clic = () => demarrer({});
  if (S && Q.size) {
    titre = 'Reprendre';
    sous = `${S.mode === 'partiel' ? 'Partiel blanc' : S.mode === 'erreurs' ? 'Mes erreurs' : S.theme ? theme(S.theme).nom : 'Entraînement'}, question ${S.i + 1} sur ${S.items.length}`;
    clic = () => aller('#/seance');
  } else if (!e.neuves && !e.dues) { titre = 'Tout est vu'; sous = 'Choisis la suite'; clic = () => aller('#/tout-vu'); }
  else { const r = Math.min(e.dues, e.neuves ? 6 : 20); sous = e.vues ? `${Math.min(20, e.neuves + r)} questions${r ? `, dont ${r} à revoir` : ' nouvelles'}` : 'Tes 20 premières questions'; }
  const nouv = MAT.questions.filter((q) => M.estNouvelle(P, q)).length, r = M.rythme(P, MAT.questions, J(), etat.reglages.datePartiel);
  const themes = MAT.themes.map((t) => ({ t, e: M.etatDesLieux(P, MAT.questions, J(), t.id) }));
  const faible = themes.filter((x) => x.e.vues >= 5 && x.e.erreurs > 1).sort((a, b) => b.e.erreurs / b.e.vues - a.e.erreurs / a.e.vues)[0];
  monter(
    h('header', { class: 'haut' }, h('span', { class: 'marque' }, h('img', { src: 'icones/logo.svg', alt: '' }), MAT.nom),
      h('span', { class: 'pousse' }, h('button', { class: 'rond', 'aria-label': 'Chercher une question', onclick: () => aller('#/recherche') }, icone('loupe')), h('button', { class: 'rond', 'aria-label': 'Réglages', onclick: () => aller('#/reglages') }, icone('reglages')))),
    h('main', null,
      D.panne() && h('p', { class: 'alerte' }, 'Ton navigateur refuse d’enregistrer. Quitte la navigation privée pour garder ta progression.'),
      h('div', { class: 'bonjour' }, h('h1', null, e.vues ? ['On ', h('span', { class: 'surligne' }, 'continue'), ' ?'] : ['On ', h('span', { class: 'surligne' }, 'commence'), ' ?']),
        h('p', null, r ? `Il te reste ${pl(r.jours, 'jour')}. Vise ${r.parJour} questions par jour.` : e.vues ? `${pl(e.vues, 'question vue', 'questions vues')} sur ${e.total}${e.acquise ? `, ${pl(e.acquise, 'acquise')}` : ''}.` : CAT.annonce || `${e.total} questions tirées de tes cours.`)),
      h('button', { class: 'continuer', onclick: clic }, h('span', null, h('strong', null, titre), h('span', null, sous)), h('span', { class: 'fleche' }, icone('fleche'))),
      h('div', { class: CAT.partiel ? 'deux' : 'deux seule' },
        CAT.partiel && h('button', { class: 'tuile', onclick: () => aller('#/partiel') }, icone('copie'), h('b', null, 'Partiel blanc'), h('span', null, P.partiels.length ? `Dernière note : ${note(M.noteSur20(P.partiels.at(-1).b, P.partiels.at(-1).n))}/20` : 'Noté sur 20')),
        h('button', { class: 'tuile', onclick: () => (e.erreurs ? demarrer({ mode: 'erreurs' }) : dialogue('Aucune erreur à revoir', h('p', null, 'Les questions ratées viendront ici. Elles y restent jusqu’à deux bonnes réponses.'))) }, icone('reprise'), h('b', null, 'Mes erreurs'), h('span', null, e.erreurs ? `${e.erreurs} à revoir` : 'Rien à revoir'))),
      h('div', { class: 'jour' }, anneau(auj.n / obj), h('p', null, h('b', null, auj.n >= obj ? `Objectif atteint, ${auj.n} questions aujourd’hui` : `${auj.n} sur ${obj} aujourd’hui`), h('br'), h('span', { class: 'doux petit' }, auj.n ? `${pl(auj.b, 'bonne réponse', 'bonnes réponses')}${ser > 1 ? `, ${ser} jours de suite` : ''}` : ser ? `${pl(ser, 'jour')} de suite jusqu’ici` : 'Même cinq questions, ça compte'))),
      faible && h('button', { class: 'lien', onclick: () => demarrer({ theme: faible.t.id }) }, `À retravailler : ${faible.t.nom}`),
      h('div', { class: 'section' }, h('h2', null, 'Par thème'), h('button', { class: 'lien', onclick: () => aller('#/ou-j-en-suis') }, 'Où j’en suis')),
      themes.map(({ t, e: x }) => h('button', { class: 'theme', onclick: () => demarrer({ theme: t.id }) }, h('span', { class: 'no' }, `§ ${t.no}`), h('span', { class: 'nom' }, t.nom, nouv && MAT.questions.some((q) => q.th === t.id && M.estNouvelle(P, q)) ? h('span', { class: 'puce' }, 'nouvelles') : null), h('span', { class: 'cpt' }, `${x.vues}/${x.total}`), barre(x))),
      h('p', { class: 'pied' }, 'Quiz fait à partir de tes cours : en cas de doute, ton cours et ton professeur font foi.')));
}

// ---------- Question ----------
function seance() {
  const S = P.seance; if (!S || !S.items.length) return aller('#/');
  const it = S.items[S.i], q = it && Q.get(it.id); if (!q) { agir(() => { P.seance = null; }); return aller('#/'); }
  preparer(it, q);
  const X = P.seance.items[P.seance.i], partiel = S.mode === 'partiel', multi = q.b.length > 1, fait = !partiel && (X.r !== undefined);
  const ok = fait && M.juste(q, X.r), ouvert = Date.now(); affiche = ouvert;
  choix = new Set(X.r || []);
  const libre = () => affiche === ouvert && Date.now() - ouvert > 350; // écarte le second appui d'un double toucher
  const reps = X.o.map((k, pos) => {
    const bon = q.b.includes(k), pris = choix.has(k); let cl = 'rep', mot = null, signe = 'ABCD'[pos] || pos + 1;
    if (fait) { if (bon) { cl += ' juste'; signe = icone('oui'); mot = pris ? 'Bonne réponse' : X.r.length ? 'La bonne réponse' + (multi ? ', oubliée' : '') : 'La bonne réponse'; } else if (pris) { cl += ' faux'; signe = icone('non'); mot = 'Ta réponse'; } else cl += ' calme'; } else if (pris) cl += ' choisi';
    return h('button', { class: cl, 'aria-disabled': fait, 'aria-pressed': fait ? null : String(pris), onclick: () => { if (!fait && libre()) toucher(k); } }, h('span', { class: 'l' }, signe), h('span', { class: 't' }, q.o[k], mot && h('em', null, mot)));
  });
  function toucher(k) {
    if (multi) { choix.has(k) ? choix.delete(k) : choix.add(k); } else choix = new Set(partiel && choix.has(k) ? [] : [k]);
    if (partiel) { agir(() => { const y = P.seance && P.seance.items[P.seance.i]; if (y && y.id === X.id) { if (choix.size) y.r = [...choix]; else delete y.r; } }); }
    else if (!multi) return valider();
    reps.forEach((b, p) => { const oui = choix.has(X.o[p]); b.classList.toggle('choisi', oui); b.setAttribute('aria-pressed', oui); });
    if (principal.dataset.valide) principal.disabled = !choix.size;
  }
  function valider(vide) {
    if (Date.now() - repondLe < 250) return; repondLe = Date.now();
    const rep = vide ? [] : [...choix];
    agir(() => {
      const T = P.seance, y = T && T.items[T.i]; if (!y || T.id !== S.id || y.id !== X.id || y.r !== undefined) return;
      y.r = rep; const bien = M.juste(q, rep); M.noter(P, q, bien, maintenant()); if (!bien) M.reprogrammer(T, T.i);
    });
    const y0 = scrollY; seance(); scrollTo(0, y0); racine.querySelector('.question').style.animation = 'none';
    dire(M.juste(q, rep) ? 'Bonne réponse.' : 'Ce n’est pas la bonne réponse. ' + q.b.map((b) => q.o[b]).join(' ; '));
  }
  function suivante() {
    if (!libre()) return;
    const fin = P.seance && P.seance.i >= P.seance.items.length - 1;
    if (partiel && fin) return terminerPartiel();
    agir(() => { const T = P.seance; if (!T || T.id !== S.id || T.items[T.i] !== P.seance.items[T.i] || T.items[T.i].id !== X.id) return; if (T.i >= T.items.length - 1) { bilanSeance = resume(T); P.seance = null; } else T.i++; });
    if (!P.seance) return aller('#/bilan'); seance(); scrollTo(0, 0);
  }
  const dernier = S.i >= S.items.length - 1;
  const principal = fait ? h('button', { class: 'btn principal', onclick: suivante }, dernier ? 'Terminer' : 'Suivante', icone('fleche'))
    : partiel ? h('button', { class: 'btn principal', onclick: suivante }, dernier ? 'Rendre' : 'Suivante', icone('fleche'))
      : multi ? h('button', { class: 'btn principal', 'data-valide': '1', disabled: !choix.size, onclick: () => libre() && valider() }, 'Valider') : h('button', { class: 'btn principal', disabled: true }, 'Suivante', icone('fleche'));
  const gauche = fait ? h('span', { class: 'verdict ' + (ok ? 'ok' : 'non') }, icone(ok ? 'oui' : 'non'), ok ? 'Bonne réponse' : X.r.length ? 'À revoir' : 'On la reverra')
    : partiel ? h('button', { class: 'sais', disabled: !S.i, onclick: () => { agir(() => { if (P.seance.i > 0) P.seance.i--; }); seance(); scrollTo(0, 0); } }, S.i ? 'Précédente' : '')
      : h('button', { class: 'sais', onclick: () => libre() && valider(true) }, 'Je ne sais pas');
  const horloge = h('span', { class: 'compte' }), t = theme(q.th), f = P.q[q.id];
  const exp = fait && h('section', { class: 'explication' }, h('h2', null, 'Explication'), h('p', null, q.e), h('p', { class: 'source' }, q.src));
  monter(
    h('header', { class: 'haut' }, h('button', { class: 'rond', 'aria-label': 'Quitter, ta place est gardée', onclick: () => aller('#/') }, icone('fermer')),
      h('div', { class: 'avance' }, h('i', { largeur: `${(100 * (S.i + (fait ? 1 : 0))) / S.items.length}%` })), horloge, h('span', { class: 'compte' }, `${S.i + 1}/${P.seance.items.length}`),
      h('button', { class: 'rond', 'aria-label': 'Marquer ou signaler', onclick: () => menuQuestion(q) }, icone('points'))),
    h('main', { class: 'question' }, h('p', { class: 'rubrique' }, `§ ${t.no}  ${t.nom}`, X.re ? h('span', { class: 'puce' }, 'on la reprend') : M.estNouvelle(P, q) ? h('span', { class: 'puce' }, 'nouvelle') : null, f && f.m ? h('span', { class: 'puce' }, 'marquée') : null),
      h('h1', null, q.q), multi && h('p', { class: 'plusieurs' }, h('span', { class: 'surligne' }, 'Plusieurs bonnes réponses')), h('div', { role: 'group', 'aria-label': 'Réponses' }, reps), exp),
    h('footer', { class: 'bas' }, h('div', { class: 'gauche' }, gauche), principal));
  clavier = (e) => {
    if (e.key >= '1' && e.key <= '4' && reps[+e.key - 1]) { e.preventDefault(); reps[+e.key - 1].click(); }
    else if (e.key === 'Enter' && !(document.activeElement && document.activeElement.closest('header,.sais'))) { e.preventDefault(); if (!e.repeat) principal.click(); }
  };
  if (partiel && S.limite) {
    let vu = Date.now();
    const tic = () => { const n = Date.now(); if (!document.hidden && P.seance) P.seance.passe += Math.min(2, (n - vu) / 1000); vu = n; const T = P.seance; if (!T) return arreter(); const reste = Math.max(0, Math.round(T.limite - T.passe)); horloge.textContent = `${Math.floor(reste / 60)}:${String(reste % 60).padStart(2, '0')}`; if (!reste) terminerPartiel(true); };
    tic(); if (P.seance && P.seance.mode === 'partiel') minuterie = setInterval(tic, 1000);
  }
}
let clavier = null, bilanSeance = null;
addEventListener('keydown', (e) => { if (clavier && location.hash === '#/seance' && !document.querySelector('dialog') && !e.metaKey && !e.ctrlKey && !e.altKey) clavier(e); });
addEventListener('pagehide', () => { if (P && P.seance && P.seance.limite && D.aJour()) D.enregistrer(etat); });

function menuQuestion(q) {
  const f = M.fiche(P, q);
  const d = dialogue('Cette question', h('div', { class: 'pile' },
    h('button', { class: 'btn clair', onclick: () => { agir(() => { const g = M.fiche(P, q); if (g.m) delete g.m; else g.m = 1; }); d.close(); rendre(); } }, icone('signet'), f.m ? 'Ne plus marquer' : 'Marquer pour plus tard'),
    h('button', { class: 'btn clair', onclick: () => { d.close(); signaler(q); } }, icone('alerte'), 'Signaler une question'), h('button', { class: 'btn', onclick: () => d.close() }, 'Fermer')));
}
function signaler(q) {
  const zone = h('textarea', { 'aria-label': 'Texte à copier', rows: 6 });
  zone.value = `Question à vérifier : ${q.id} (${MAT.nom})\n${q.q}\nRéponse du quiz : ${q.b.map((b) => q.o[b]).join(' ; ')}\n${q.src}\nCe qui me gêne : `;
  const b = h('button', { class: 'btn', onclick: async () => { b.textContent = (await copier(zone.value, zone)) ? 'Copié, colle-le dans un message' : 'Sélectionne le texte pour le copier'; } }, 'Copier le texte');
  const f = M.fiche(P, q);
  const d = dialogue('Signaler une question', h('p', { class: 'doux' }, 'Rien n’est envoyé. Copie ce texte et envoie-le à qui tu veux.'), h('div', { class: 'pile' }, zone, b,
    h('button', { class: 'btn clair', onclick: () => { const cacher = !f.cache; agir(() => { const g = M.fiche(P, q); if (cacher) g.cache = 1; else delete g.cache; const S = P.seance; if (cacher && S && S.mode !== 'partiel') { S.items = S.items.filter((x, i) => i <= S.i || x.id !== q.id); } }); d.close(); rendre(); } }, f.cache ? 'La remettre dans le quiz' : 'Ne plus me la poser'), h('button', { class: 'btn clair', onclick: () => d.close() }, 'Fermer')));
}

// ---------- Fins ----------
const resume = (S) => { const vus = new Map(); S.items.forEach((x) => { if (Q.has(x.id) && !vus.has(x.id)) vus.set(x.id, M.juste(Q.get(x.id), x.r)); }); return { n: vus.size, b: [...vus.values()].filter(Boolean).length, mode: S.mode, theme: S.theme }; };
function bilan() {
  const R = bilanSeance; if (!R) return aller('#/');
  const e = M.etatDesLieux(P, MAT.questions, J());
  const rat = R.n - R.b;
  monter(tete('Séance terminée'), h('main', { class: 'page' }, h('p', { class: 'note' }, R.b, h('small', null, ` bonnes sur ${R.n}`)),
    h('p', null, rat ? `${pl(rat, 'question')} à consolider : ${rat > 1 ? 'elles reviendront' : 'elle reviendra'} demain.` : 'Sans faute.'),
    h('div', { class: 'pile' }, h('button', { class: 'btn', onclick: () => demarrer({}) }, e.neuves || e.dues ? 'Continuer' : 'Choisir la suite', icone('fleche')), e.erreurs > 0 && h('button', { class: 'btn clair', onclick: () => demarrer({ mode: 'erreurs' }) }, 'Revoir mes erreurs'), h('button', { class: 'btn clair', onclick: () => aller('#/') }, 'M’arrêter là'))));
}
function pagePartiel() {
  let n = 20, chrono = false; const e = M.etatDesLieux(P, MAT.questions, J());
  const groupe = (l, v, fn) => { const g = h('div', { class: 'choix' }, l.map(([x, t]) => h('button', { 'aria-pressed': String(x === v), onclick: (ev) => { fn(x); [...g.children].forEach((b) => b.setAttribute('aria-pressed', String(b === ev.currentTarget))); } }, t))); return g; };
  monter(tete('Partiel blanc'), h('main', { class: 'page' }, h('h1', null, 'Comme le jour J'), h('p', { class: 'doux' }, 'Pas de correction avant la fin. Tu peux revenir en arrière et reprendre plus tard.'),
    h('h2', null, 'Combien de questions ?'), groupe([[20, '20'], [40, '40'], [60, '60']].filter(([x]) => x <= Math.max(20, e.total)), 20, (x) => { n = x; }),
    h('h2', null, 'Minuterie'), groupe([[false, 'Sans'], [true, '1 min par question']], false, (x) => { chrono = x; }),
    h('div', { class: 'pile' }, P.seance && P.seance.mode === 'partiel' ? h('button', { class: 'btn', onclick: () => aller('#/seance') }, 'Reprendre le partiel en cours') : null, h('button', { class: 'btn' + (P.seance && P.seance.mode === 'partiel' ? ' clair' : ''), onclick: () => demarrer({ mode: 'partiel', n, limite: chrono ? n * 60 : 0 }) }, 'Commencer', icone('fleche'))),
    P.partiels.length > 0 && [h('h2', null, 'Tes notes'), [...P.partiels].reverse().slice(0, 30).map((p) => h(p.items.length ? 'button' : 'div', { class: 'ligne', onclick: p.items.length ? () => aller('#/resultat/' + p.d) : null }, h('span', null, h('b', null, `${note(M.noteSur20(p.b, p.n))}/20`), h('span', { class: 'doux petit' }, `${p.n} questions, ${fr(M.jourDe(new Date(p.d)))}`)), p.items.length > 0 && h('span', { class: 'd' }, icone('fleche'))))]));
}
function terminerPartiel(tempsFini) {
  const S0 = P.seance; if (!S0) return;
  const rendreCopie = () => {
    let cle = 0;
    agir(() => {
      const S = P.seance; if (!S || S.id !== S0.id) { cle = S0.id; return; }
      let b = 0;
      for (const x of S.items) { const q = Q.get(x.id); if (!q) continue; const ok = M.juste(q, x.r); if (ok) b++; M.noter(P, q, ok, maintenant()); M.fiche(P, q).px++; }
      cle = S.id; P.partiels.push({ d: S.id, n: S.items.length, b, s: Math.round(S.passe), items: S.items.map((x) => ({ id: x.id, ...(x.r ? { r: x.r } : {}) })) });
      P.partiels.slice(0, -8).forEach((p) => { p.items = []; }); P.seance = null;
    });
    aller('#/resultat/' + cle);
  };
  const vides = S0.items.filter((x) => !x.r || !x.r.length).length;
  if (vides && !tempsFini) confirmer('Rendre ta copie ?', `${pl(vides, 'question')} sans réponse. ${vides > 1 ? 'Elles compteront' : 'Elle comptera'} comme à revoir.`, 'Rendre ma copie', rendreCopie); else rendreCopie();
}
function resultat(d) {
  const R = P.partiels.find((p) => String(p.d) === d); if (!R) return aller('#/partiel');
  const n20 = M.noteSur20(R.b, R.n), lignes = R.items.filter((x) => Q.has(x.id)).map((x) => ({ x, q: Q.get(x.id), ok: M.juste(Q.get(x.id), x.r) }));
  const par = MAT.themes.map((t) => { const l = lignes.filter((y) => y.q.th === t.id); return { t, n: l.length, b: l.filter((y) => y.ok).length }; }).filter((y) => y.n);
  const tri = [...par].sort((a, b) => b.b / b.n - a.b / a.n || b.n - a.n), forts = tri.filter((y) => y.b / y.n >= 0.7).slice(0, 3), faibles = tri.filter((y) => y.b / y.n < 0.6).reverse().slice(0, 3);
  const L = (y, c, i) => h('div', { class: 'bilan ' + c }, h('span', { class: 's' }, icone(i), y.t.nom), h('b', null, `${y.b} sur ${y.n}`));
  const rates = lignes.filter((y) => !y.ok);
  monter(tete('Partiel blanc', '#/partiel'), h('main', { class: 'page' }, h('p', { class: 'note' }, note(n20), h('small', null, ' /20')),
    h('p', null, n20 >= 16 ? 'Très solide. Garde ce rythme.' : n20 >= 12 ? 'De bonnes bases. Quelques points à consolider.' : n20 >= 10 ? 'La moyenne est là. Tes erreurs te disent où gagner des points.' : 'C’est fait pour ça : tu sais maintenant quoi revoir.', ` ${pl(R.b, 'bonne réponse', 'bonnes réponses')} sur ${R.n}.`),
    h('div', { class: 'pile' }, rates.length > 0 ? h('button', { class: 'btn', onclick: () => demarrer({ mode: 'erreurs' }) }, 'Revoir mes erreurs', icone('fleche')) : h('button', { class: 'btn', onclick: () => demarrer({}) }, 'Continuer', icone('fleche'))),
    forts.length > 0 && [h('h2', null, 'Tes points forts'), forts.map((y) => L(y, 'fort', 'oui'))], faibles.length > 0 && [h('h2', null, 'À retravailler'), faibles.map((y) => L(y, 'faible', 'reprise'))],
    lignes.length > 0 && [h('h2', null, 'La correction'), lignes.map((y, i) => h('details', { class: 'resultat' }, h('summary', null, `${i + 1}. `, h('span', { class: y.ok ? 'verdict-ok' : '' }, y.ok ? 'Juste. ' : y.x.r ? 'Faux. ' : 'Sans réponse. '), y.q.q), detail(y.q, y.x.r)))]));
}
const detail = (q, r) => h('div', null, r && !M.juste(q, r) ? h('p', null, h('b', null, 'Ta réponse : '), r.map((k) => q.o[k]).join(' ; ')) : null, h('p', null, h('b', null, q.b.length > 1 ? 'Bonnes réponses : ' : 'Bonne réponse : '), q.b.map((k) => q.o[k]).join(' ; ')), h('p', null, q.e), h('p', { class: 'doux petit' }, q.src), h('button', { class: 'lien', onclick: () => menuQuestion(q) }, 'Marquer ou signaler'));

function toutVu() {
  const e = M.etatDesLieux(P, MAT.questions, J()), prochaine = Object.values(P.q).filter((f) => f.v && f.du > J()).map((f) => f.du).sort()[0];
  monter(tete('Entraînement'), h('main', { class: 'page' }, h('h1', null, `Tu as vu les ${e.total} questions`), h('p', { class: 'doux' }, `${pl(e.acquise, 'est acquise', 'sont acquises')}. ${prochaine ? `La prochaine révision prévue est le ${fr(prochaine)}.` : ''} Rien n’est effacé, quel que soit ton choix.`), CAT.annonce && h('p', null, 'D’autres questions arrivent aujourd’hui. Elles s’ajouteront toutes seules.'),
    h('div', { class: 'pile' }, h('button', { class: 'btn', onclick: () => demarrer({ mode: 'revision' }) }, 'Réviser 20 questions'), e.erreurs > 0 && h('button', { class: 'btn clair', onclick: () => demarrer({ mode: 'erreurs' }) }, `Mes erreurs (${e.erreurs})`), h('button', { class: 'btn clair', onclick: () => { agir(() => { P.tour++; }); demarrer({}); } }, 'Refaire un tour complet'))));
}
function ouJenSuis() {
  const e = M.etatDesLieux(P, MAT.questions, J());
  const phrase = !e.vues ? 'Tu n’as pas encore commencé. Vingt questions suffisent pour démarrer.' : `Tu as vu ${e.vues} questions sur ${e.total} et ${e.acquise} ${e.acquise > 1 ? 'sont acquises' : 'est acquise'}.${e.erreurs ? ` ${pl(e.erreurs, 'erreur')} à reprendre.` : ''}`;
  monter(tete('Où j’en suis'), h('main', { class: 'page' }, h('h1', null, phrase), barre(e),
    h('div', { class: 'legende' }, [['acquise', 'Acquises, réussies deux jours différents'], ['encours', 'En bonne voie, réussies une fois'], ['revoir', 'À revoir'], ['jamais', 'Jamais vues']].map(([k, t]) => h('p', null, h('i', { class: 'b-' + k }), t, h('b', null, e[k])))),
    e.marquees > 0 && h('button', { class: 'btn clair large', onclick: () => demarrer({ mode: 'marquees' }) }, icone('signet'), `Questions marquées (${e.marquees})`),
    h('h2', null, 'Par thème'), MAT.themes.map((t) => { const x = M.etatDesLieux(P, MAT.questions, J(), t.id); return h('button', { class: 'theme', onclick: () => demarrer({ theme: t.id }) }, h('span', { class: 'no' }, `§ ${t.no}`), h('span', { class: 'nom' }, t.nom), h('span', { class: 'cpt' }, `${x.acquise} acquises, ${x.jamais} jamais vues`), barre(x)); })));
}
const simple = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ');
function recherche() {
  const liste = h('div'), champ = h('input', { type: 'search', placeholder: 'Un mot, un arrêt, une date', 'aria-label': 'Chercher', autocomplete: 'off', oninput: () => {
    const mots = simple(champ.value).split(/\s+/).filter((m) => m.length > 1);
    const l = mots.length ? MAT.questions.filter((q) => { const t = simple([q.q, ...q.o, q.e].join(' ')); return mots.every((m) => t.includes(m)); }) : [];
    liste.replaceChildren(...(mots.length ? [h('p', { class: 'doux' }, l.length ? pl(l.length, 'question') : 'Aucune question avec ces mots.')] : []), ...l.slice(0, 60).map((q) => h('details', { class: 'resultat' }, h('summary', null, q.q), detail(q))));
  } });
  monter(tete('Chercher'), h('main', { class: 'page pile' }, champ, liste)); champ.focus();
}

// ---------- Réglages et sauvegarde ----------
function reglages() {
  const G = etat.reglages, regler = (k, v) => { agir(() => { etat.reglages[k] = v; }); reglages(); };
  const groupe = (k, l) => h('div', { class: 'choix' }, l.map(([v, t]) => h('button', { 'aria-pressed': String(G[k] === v), onclick: () => regler(k, v) }, t)));
  const date = h('input', { type: 'date', 'aria-label': 'Date du partiel', min: J(), onchange: () => { agir(() => { etat.reglages.datePartiel = /^\d{4}-\d\d-\d\d$/.test(date.value) ? date.value : ''; }); reglages(); } }); date.value = G.datePartiel;
  const r = M.rythme(P, MAT.questions, J(), G.datePartiel), caches = MAT.questions.filter((q) => P.q[q.id] && P.q[q.id].cache);
  const y = scrollY;
  monter(tete('Réglages'), h('main', { class: 'page' }, h('h1', null, 'À ta main'),
    h('h2', null, 'Date du partiel'), date, h('p', { class: 'doux petit' }, r ? `Il te reste ${pl(r.jours, 'jour')}, ${r.parJour} questions par jour.` : 'Facultatif. Le quiz te proposera un rythme.'), G.datePartiel && h('button', { class: 'lien', onclick: () => regler('datePartiel', '') }, 'Enlever la date'),
    h('h2', null, 'Objectif du jour'), groupe('objectif', [[10, '10'], [20, '20'], [30, '30'], [40, '40']]), h('h2', null, 'Taille du texte'), groupe('taille', [[0, 'Petit'], [1, 'Normal'], [2, 'Grand']]),
    h('h2', null, 'Ta progression'), h('button', { class: 'ligne', onclick: sauvegarder }, h('span', null, h('b', null, 'Sauvegarder'), h('span', { class: 'doux petit' }, 'Un fichier ou un code à garder')), h('span', { class: 'd' }, icone('partage'))),
    h('button', { class: 'ligne', onclick: recharger }, h('span', null, h('b', null, 'Recharger une sauvegarde'), h('span', { class: 'doux petit' }, 'Depuis un autre appareil')), h('span', { class: 'd' }, icone('bas'))),
    !installee() && h('button', { class: 'ligne', onclick: () => installer(true) }, h('span', null, h('b', null, 'Mettre sur l’écran d’accueil'), h('span', { class: 'doux petit' }, 'Pour ne pas perdre ta progression')), h('span', { class: 'd' }, icone('ajout'))),
    caches.length > 0 && h('button', { class: 'ligne', onclick: () => confirmer('Questions masquées', `${pl(caches.length, 'question masquée', 'questions masquées')}.`, 'Les remettre dans le quiz', () => { agir(() => caches.forEach((q) => { delete P.q[q.id].cache; })); reglages(); }) }, h('span', null, h('b', null, 'Questions masquées')), h('span', { class: 'd' }, caches.length)),
    h('button', { class: 'ligne', onclick: effacer }, h('span', null, h('b', null, 'Remettre à zéro'), h('span', { class: 'doux petit' }, 'Un thème ou toute la matière')), h('span', { class: 'd' }, icone('reprise'))),
    h('p', { class: 'pied' }, 'Ta progression reste sur cet appareil : pas de compte, rien n’est envoyé. ', `Version ${VERSION}.`))); scrollTo(0, y);
}
const nomFichier = () => `quiz-arthur-${J()}.txt`;
async function sauvegarder() {
  const code = await D.versCode(etat), fichier = new File([code], nomFichier(), { type: 'text/plain' }), zone = h('textarea', { readonly: true, rows: 3, 'aria-label': 'Code de sauvegarde' }); zone.value = code;
  const c = h('button', { class: 'btn clair', onclick: async () => { c.textContent = (await copier(code, zone)) ? 'Code copié' : 'Sélectionne le code pour le copier'; } }, 'Copier le code');
  const partage = navigator.canShare && navigator.canShare({ files: [fichier] });
  dialogue('Sauvegarder', h('p', { class: 'doux' }, 'Garde ce fichier ou ce code. Sur l’autre appareil : Réglages, puis Recharger une sauvegarde.'), h('div', { class: 'pile' },
    h('button', { class: 'btn', onclick: async () => { if (partage) { try { await navigator.share({ files: [fichier] }); } catch { /* partage annulé */ } } else { const u = URL.createObjectURL(fichier), a = h('a', { href: u, download: nomFichier() }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); } } }, icone('partage'), partage ? 'Partager le fichier' : 'Télécharger le fichier'), c, zone));
}
function recharger() {
  const zone = h('textarea', { rows: 4, placeholder: 'Colle ton code ici', 'aria-label': 'Code de sauvegarde' }), err = h('p', { class: 'verdict non', role: 'alert' });
  const fich = h('input', { type: 'file', accept: '.txt,.json,text/plain', class: 'invisible', tabindex: '-1', 'aria-hidden': 'true', onchange: async () => { if (fich.files[0]) { zone.value = await fich.files[0].text(); lire(); } } });
  async function lire() {
    const B = await D.depuisCode(zone.value); if (!B || !Object.keys(B.m).length) { err.textContent = 'Ce code n’est pas lisible. Copie-le en entier, puis réessaie.'; return; }
    const compte = (e) => { const p = e.m[MAT.id]; return p ? Object.values(p.q).filter((f) => f.v).length : 0; };
    d.close();
    confirmer('Réunir les deux progressions ?', `Sur cet appareil : ${pl(compte(etat), 'question vue', 'questions vues')}. Dans la sauvegarde : ${compte(B)}. Pour chaque question, on garde la plus avancée. Rien n’est perdu.`, 'Réunir', () => { agir(() => { D.copieAvantImport(etat); etat = M.fusionner(etat, B); relier(); M.mettreAJour(P, MAT.questions, J()); etat.accueilVu = true; }); aller('#/'); });
  }
  const d = dialogue('Recharger une sauvegarde', h('div', { class: 'pile' }, h('button', { class: 'btn', onclick: () => fich.click() }, 'Choisir le fichier'), fich, zone, err, h('button', { class: 'btn clair', onclick: lire }, 'Lire ce code')));
}
function effacer() {
  const zero = (t) => confirmer(t ? `Remettre à zéro « ${t.nom} » ?` : 'Tout remettre à zéro ?', t ? 'Tes réponses de ce thème seront effacées. Les autres thèmes ne changent pas.' : 'Toutes tes réponses et tes notes de cette matière seront effacées de cet appareil.', 'Effacer', () => {
    agir(() => { D.copieAvantImport(etat); if (t) { MAT.questions.filter((q) => q.th === t.id).forEach((q) => { delete P.q[q.id]; }); P.seance = null; } else { delete etat.m[MAT.id]; relier(); } }); aller('#/');
  }, true);
  const d = dialogue('Remettre à zéro', h('p', { class: 'doux' }, 'Choisis ce que tu veux reprendre du début.'), MAT.themes.map((t) => h('button', { class: 'ligne', onclick: () => { d.close(); zero(t); } }, `§ ${t.no}  ${t.nom}`)), h('div', { class: 'pile' }, h('button', { class: 'btn danger', onclick: () => { d.close(); zero(null); } }, 'Toute la matière'), h('button', { class: 'btn clair', onclick: () => d.close() }, 'Annuler')));
}
let invite = null; addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invite = e; });
const gestes = () => (iPhone() ? h('ol', { class: 'gestes' }, h('li', null, h('span', { class: 'rd' }, icone('partage')), h('span', null, h('b', null, 'Touche Partager'), ' dans la barre de Safari')), h('li', null, h('span', { class: 'rd' }, icone('ajout')), h('span', null, h('b', null, 'Choisis « Sur l’écran d’accueil »'), ', puis Ajouter')))
  : h('ol', { class: 'gestes' }, h('li', null, h('span', { class: 'rd' }, icone('points')), h('span', null, h('b', null, 'Ouvre le menu'), ' de ton navigateur')), h('li', null, h('span', { class: 'rd' }, icone('ajout')), h('span', null, h('b', null, 'Choisis « Installer »'), ' ou « Ajouter à l’écran d’accueil »'))));
function installer(depuisReglages) {
  if (invite) { invite.prompt(); invite = null; return; }
  dialogue('Mettre sur l’écran d’accueil', gestes(), depuisReglages && iPhone() && M.etatDesLieux(P, MAT.questions, J()).vues ? h('p', { class: 'doux' }, 'Sur iPhone, l’application installée a sa propre mémoire. Sauvegarde d’abord ta progression ici, puis recharge-la dedans.') : null);
}
function premier() {
  const go = () => { agir(() => { etat.accueilVu = true; }); D.demanderDurable(); aller('#/'); rendre(); }, mobile = matchMedia('(max-width: 800px)').matches, aInstaller = !installee() && mobile;
  monter(h('main', { class: 'page accueil1' }, h('img', { src: 'icones/logo.svg', alt: '' }), h('h1', null, 'Ton droit social, ', h('span', { class: 'surligne' }, 'en questions')),
    aInstaller ? [h('p', null, 'Avant de commencer, mets le quiz sur ton écran d’accueil. Sans ça, ton téléphone peut effacer ta progression après une semaine sans visite.'), gestes(), h('p', { class: 'doux' }, 'Ensuite, ouvre-le depuis sa nouvelle icône et commence là-bas.')]
      : h('p', { class: 'doux' }, `${CAT.annonce ? CAT.annonce : MAT.questions.length + ' questions tirées de tes cours.'} Tu réponds, tu lis l’explication, et ce que tu rates revient au bon moment.`),
    h('div', { class: 'pile' }, aInstaller && invite && h('button', { class: 'btn', onclick: () => installer() }, 'Installer'), h('button', { class: 'btn' + (aInstaller ? ' clair' : ''), onclick: go }, aInstaller ? 'Commencer ici quand même' : 'Commencer'), h('button', { class: 'lien', onclick: recharger }, 'J’ai déjà une sauvegarde'))));
}

// ---------- Navigation ----------
function rendre() {
  if (!MAT) return; clavier = null;
  const r = location.hash.replace(/^#\/?/, '');
  document.querySelectorAll('dialog').forEach((d) => d.close());
  if (recharge && r !== 'seance') return location.reload();
  if (!etat.accueilVu) return premier();
  if (r === 'seance') seance(); else if (r === 'partiel' && CAT.partiel) pagePartiel(); else if (r.startsWith('resultat/')) resultat(r.slice(9)); else if (r === 'bilan') bilan(); else if (r === 'tout-vu') toutVu(); else if (r === 'ou-j-en-suis') ouJenSuis(); else if (r === 'recherche') recherche(); else if (r === 'reglages') reglages(); else accueil();
}
addEventListener('hashchange', () => { scrollTo(0, 0); rendre(); });
let jourAffiche = '';
document.addEventListener('visibilitychange', () => { if (document.hidden || !MAT) return; if (sw) sw.update().catch(() => {}); if (!D.aJour() || jourAffiche !== J()) { jourAffiche = J(); etat = D.charger(); relier(); if (location.hash !== '#/seance') rendre(); } });

let sw = null, VERSION = '1';
async function travailHorsLigne() {
  if (!('serviceWorker' in navigator)) return;
  const avait = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!avait) return; recharge = true; if (location.hash !== '#/seance' && !document.querySelector('dialog')) location.reload(); });
  try { sw = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); sw.update().catch(() => {}); } catch { /* le quiz marche aussi sans */ }
}
async function lancer() {
  try {
    const lire = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.json(); };
    const cat = CAT = await lire('data/matieres.json'); VERSION = cat.version;
    MAT = await lire('data/' + cat.matieres[0].fichier); MAT.questions.forEach((q) => Q.set(q.id, q));
    etat = D.charger(); relier(); jourAffiche = J();
    agir(() => M.mettreAJour(P, MAT.questions, J()));
    D.surveiller(() => { etat = D.charger(); relier(); if (!document.querySelector('dialog')) rendre(); });
    if (etat.accueilVu) D.demanderDurable();
    rendre();
  } catch (e) { console.error(e); racine.replaceChildren(h('main', { class: 'page' }, h('h1', null, 'Le quiz ne s’ouvre pas'), h('p', null, 'Vérifie ta connexion, puis réessaie. Ta progression est intacte.'), h('div', { class: 'pile' }, h('button', { class: 'btn', onclick: () => location.reload() }, 'Réessayer')))); }
  travailHorsLigne();
}
lancer();
