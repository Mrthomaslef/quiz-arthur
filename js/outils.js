// Construction sûre de l'écran : tout texte passe par textContent, jamais par du HTML.
const SVG = 'http://www.w3.org/2000/svg';
const ICONES = {
  fleche: 'M5 12h14M13 6l6 6-6 6', retour: 'M19 12H5M11 6l-6 6 6 6', fermer: 'M6 6l12 12M18 6L6 18', oui: 'M5 12.5l4.5 4.5L19 7.5', non: 'M7 7l10 10M17 7L7 17',
  points: 'M5 12h.01M12 12h.01M19 12h.01', copie: 'M8 3h8v3H8zM8 4.5H5.500V21h13V4.500H16M9 12h6M9 16h4', reprise: 'M4 12a8 8 0 1 0 2.600-5.900M4 4v4.500h4.500', reglages: 'M4 7h9M17 7h3M4 17h3M11 17h9M13 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M7 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  loupe: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l4.500 4.500', signet: 'M7 4h10v16l-5-4-5 4z', partage: 'M12 15V3.500M8 7l4-3.500L16 7M6 11H5v9.500h14V11h-1', ajout: 'M4 4h16v16H4zM12 8.500v7M8.500 12h7', bas: 'M12 5v14M6 13l6 6 6-6', alerte: 'M12 4l9 16H3zM12 10v4M12 17h.01',
};
export function icone(nom) {
  const s = document.createElementNS(SVG, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(SVG, 'path'); p.setAttribute('d', ICONES[nom]); if (nom === 'points') p.setAttribute('stroke-width', '3'); s.append(p); return s;
}
export function h(nom, props, ...enfants) {
  const e = document.createElement(nom);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'largeur') e.style.width = v; else e.setAttribute(k, v === true ? '' : v);
  }
  for (const x of enfants.flat(3)) if (x !== null && x !== undefined && x !== false) e.append(x.nodeType ? x : String(x));
  return e;
}
export function anneau(part) {
  const s = document.createElementNS(SVG, 'svg'); s.setAttribute('viewBox', '0 0 46 46'); s.setAttribute('class', 'anneau'); s.setAttribute('aria-hidden', 'true');
  for (const c of ['', 'fait']) { const o = document.createElementNS(SVG, 'circle'); o.setAttribute('cx', 23); o.setAttribute('cy', 23); o.setAttribute('r', 20); if (c) { o.setAttribute('class', c); o.setAttribute('stroke-dasharray', 125.7); o.setAttribute('stroke-dashoffset', 125.7 * (1 - Math.min(1, part))); if (!part) o.setAttribute('visibility', 'hidden'); } s.append(o); }
  return s;
}
export const pl = (n, mot, plur) => `${n} ${n > 1 ? plur || mot + 's' : mot}`;
export async function copier(texte, zone) {
  try { await navigator.clipboard.writeText(texte); return true; } catch { if (zone) { zone.focus(); zone.select(); try { return document.execCommand('copy'); } catch { return false; } } return false; }
}
