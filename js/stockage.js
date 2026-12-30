// Mémoire de l'appareil : deux copies alternées avec somme de contrôle, plus une copie par jour.
import { etatVide, nettoyer, jourDe } from './moteur.js';
const CLE = 'quiz-arthur:', COPIES = ['a', 'b'];
let dernierNo = 0, enPanne = false;
export const panne = () => enPanne;
function somme(t) { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(36); }
const emballer = (no, etat) => { const t = JSON.stringify(etat); return `${no}|${somme(t)}|${t}`; };
function lire(nom) {
  try {
    const brut = localStorage.getItem(CLE + nom); if (!brut) return null;
    const i = brut.indexOf('|'), k = brut.indexOf('|', i + 1), t = brut.slice(k + 1);
    if (i < 1 || somme(t) !== brut.slice(i + 1, k)) return null;
    const etat = nettoyer(JSON.parse(t));
    return etat && { no: Number(brut.slice(0, i)), etat };
  } catch { return null; }
}
export function charger() {
  const c = COPIES.map(lire).filter(Boolean).sort((a, b) => b.no - a.no)[0] || lire('jour');
  if (c) { dernierNo = c.no; return c.etat; }
  return etatVide();
}
export function numeroStocke() { return Math.max(0, ...COPIES.map((n) => { try { return parseInt(localStorage.getItem(CLE + n), 10) || 0; } catch { return 0; } })); }
export const aJour = () => numeroStocke() <= dernierNo;
export function enregistrer(etat) {
  const no = Math.max(dernierNo, numeroStocke()) + 1;
  try {
    localStorage.setItem(CLE + COPIES[no % 2], emballer(no, etat));
    const J = jourDe(new Date());
    if (localStorage.getItem(CLE + 'jour-date') !== J) { localStorage.setItem(CLE + 'jour', emballer(no, etat)); localStorage.setItem(CLE + 'jour-date', J); }
    dernierNo = no; enPanne = false;
  } catch { enPanne = true; }
}
export function copieAvantImport(etat) { try { localStorage.setItem(CLE + 'avant-import', emballer(dernierNo, etat)); } catch { /* place insuffisante : l'import ne retire rien de toute façon */ } }
export const surveiller = (fn) => addEventListener('storage', (e) => { if (e.key && e.key.startsWith(CLE) && !aJour()) fn(); });
export async function demanderDurable() { try { if (navigator.storage && navigator.storage.persist) return (await navigator.storage.persisted()) || (await navigator.storage.persist()); } catch { /* non proposé */ } return false; }

async function flux(donnees, F) { return new Uint8Array(await new Response(new Blob([donnees]).stream().pipeThrough(F)).arrayBuffer()); }
const b64 = (u) => { let s = ''; for (const o of u) s += String.fromCharCode(o); return btoa(s); };
export async function versCode(etat) {
  const t = new TextEncoder().encode(JSON.stringify(etat));
  if (typeof CompressionStream === 'undefined') return 'QA0.' + b64(t);
  return 'QA1.' + b64(await flux(t, new CompressionStream('deflate-raw')));
}
export async function depuisCode(texte) {
  try {
    const t = texte.trim(); if (t.length > 3e6) return null;
    if (t.startsWith('{')) return nettoyer(JSON.parse(t));
    const m = /QA([01])\.([A-Za-z0-9+/=\s]+)/.exec(t); if (!m) return null;
    let u = Uint8Array.from(atob(m[2].replace(/\s/g, '')), (c) => c.charCodeAt(0));
    if (m[1] === '1') u = await flux(u, new DecompressionStream('deflate-raw'));
    return nettoyer(JSON.parse(new TextDecoder().decode(u)));
  } catch { return null; }
}
