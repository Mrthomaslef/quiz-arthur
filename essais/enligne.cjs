// Mise à jour sur le vrai site, avec une progression déjà commencée. Lancer « avant » puis publier puis « apres ».
// node enligne.cjs avant|apres <dossier du profil> [nombre de questions attendu]
const { chromium } = require('playwright'), fs = require('fs'), assert = require('assert');
const [, , QUAND, PROFIL, NB] = process.argv, U = 'https://mrthomaslef.github.io/quiz-arthur/', TEMOIN = PROFIL + '-temoin.json';
(async () => {
  const c = await chromium.launchPersistentContext(PROFIL, { args: ['--disable-gpu'], locale: 'fr-FR', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await c.newPage(), erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
  const etat = () => p.evaluate(() => { const t = ['a', 'b'].map((k) => localStorage.getItem('quiz-arthur:' + k)).filter(Boolean).sort((x, y) => parseInt(y) - parseInt(x))[0]; return JSON.parse(t.slice(t.indexOf('|', t.indexOf('|') + 1) + 1)).m['droit-social']; });
  const info = () => p.evaluate(async () => ({ version: (await (await fetch('data/matieres.json')).json()).version, n: (await (await fetch('data/droit-social.json')).json()).questions.length, caches: await caches.keys() }));
  await p.goto(U);
  if (QUAND === 'avant') {
    await p.getByRole('button', { name: /Commencer/ }).click(); await p.locator('.continuer').click();
    for (let i = 0; i < 6; i++) { await p.locator('.question').waitFor(); await p.waitForTimeout(450); await p.locator('.rep').first().click(); if (!(await p.locator('.explication').count())) await p.getByRole('button', { name: 'Valider' }).click(); await p.locator('.explication').waitFor(); await p.waitForTimeout(450); if (i < 5) await p.locator('.bas .principal').click(); }
    await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(1500);
    const t = { etat: await etat(), titre: await p.locator('.question h1').innerText(), ...(await info()) }; fs.writeFileSync(TEMOIN, JSON.stringify(t)); console.log('avant :', t.version, t.n, 'questions,', Object.keys(t.etat.q).length, 'vues');
  } else {
    const t = JSON.parse(fs.readFileSync(TEMOIN)); let i;
    for (let k = 0; k < 10; k++) { await p.waitForTimeout(3000); await p.goto(U + '#/'); await p.reload(); await p.locator('.continuer').waitFor(); i = await info(); if (i.n === +NB && i.version !== t.version) break; }
    assert.equal(i.n, +NB); assert.notEqual(i.version, t.version); await p.waitForTimeout(1500); assert.equal((await info()).caches.length, 1);
    const e = await etat(); assert.deepEqual(e.q, t.etat.q); assert.deepEqual(e.seance, t.etat.seance);
    await p.locator('.continuer').click(); assert.equal(await p.locator('.question h1').innerText(), t.titre);
    await c.setOffline(true); await p.goto(U + '#/'); await p.reload(); await p.locator('.continuer').waitFor(); assert.match(await p.locator('body').innerText(), new RegExp('sur ' + NB)); await p.getByRole('button', { name: /Partiel blanc/ }).click(); await p.getByText('Comme le jour J').waitFor();
    assert.deepEqual(erreurs, []); console.log('après :', i.version, i.n, 'questions ; progression identique, même question, un seul cache, hors connexion et partiel blanc : TOUT EST BON');
  }
  await c.close();
})().catch((e) => { console.error('ÉCHEC', e.stack.slice(0, 1500)); process.exit(1); });
