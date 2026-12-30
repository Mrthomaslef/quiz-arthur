# Quiz d’Arthur : guide pour les agents

> **Depuis le 30/12/2026, ce site est géré par Arthur et son propre agent** (décision de Thomas). Ici : ne rien ajouter, corriger ni publier sans une demande d'Arthur ou de Thomas. Garder ce site en ligne tel quel jusqu'à ce qu'Arthur ait sa propre adresse et y ait transféré sa progression ; ne jamais supprimer le dépôt ni changer l'adresse avant.

Site public : https://mrthomaslef.github.io/quiz-arthur/ (GitHub Pages, branche `main`, racine).

## Interdits
- Ne jamais publier les cours : ni PDF, ni texte extrait, ni nom du professeur ou du preneur de notes. `sources/`, `prive/` et `CONTROLE.md` sont ignorés par Git ; vérifier avec `git ls-files` avant chaque envoi.
- Jamais `--no-verify`. Aucun nom de famille dans le site.
- Aucune ressource externe, aucun `innerHTML` : le texte passe par `h()` (`js/outils.js`).

## Ajouter des questions
1. Créer `cours/<matière>-lotN.txt` (N suivant). Première ligne `@lot N`, puis des blocs séparés par une ligne vide :
```
#07-15 2 P S11,N53
Énoncé ?
+ Bonne réponse
- Mauvaise
- Mauvaise
- Mauvaise
> Explication en 1 à 3 phrases, qui dit pourquoi le piège est faux.
```
En-tête : thème-numéro, niveau 1 à 3, type (C connaissance, D distinction, P cas pratique, M plusieurs bonnes réponses), sources (S = support, N = notes, avec la page).

2. `node outils/construire.mjs` contrôle tout, fabrique `data/` et `sw.js`, et calcule la version. Ne pas modifier ces fichiers à la main.
3. Relecture à l’aveugle : `node outils/aveugle.mjs N > /tmp/aveugle.txt`, faire répondre un agent neuf avec le cours seul, puis `node outils/comparer.mjs reponses.txt`. Corriger chaque désaccord.
4. `node --test essais/*.test.mjs` puis `essais/lancer.sh` (navigateur sur le Mac Studio), puis envoi sur GitHub.

## Règles qui protègent la progression
- **Un identifiant ne change jamais et n’est jamais réutilisé.** Question retirée : supprimer son bloc, son numéro reste mort.
- Bonne réponse qui change de sens : ajouter `cle2` (puis `cle3`) à la fin de l’en-tête ; la question redevient à revoir. Simple reformulation : `--meme-reponse=ds-07-15`. L’outil refuse de continuer sans ce choix.
- `FORMAT` (`js/moteur.js`) numérote les sauvegardes. Pour le changer, ajouter une conversion dans `nettoyer` : les anciennes sauvegardes doivent rester lisibles.
- Les clés `quiz-arthur:*` de la mémoire de l’appareil sont définitives.

## Ajouter une matière
Ajouter une entrée dans `cours/matieres.json` (`id`, `prefixe`, `nom`, `themes`) et ses fichiers `cours/<id>-lotN.txt`. La progression est déjà séparée par matière. Le choix de la matière à l’écran n’existe pas encore : `js/app.js` ouvre la première.

## Repères
- `js/moteur.js` : choix des questions, révisions espacées, partiel, fusion (fonctions pures). `js/stockage.js` : deux copies contrôlées et codes de sauvegarde. `js/app.js` : écrans.
- `cours/matieres.json` : `partiel` affiche ou masque le partiel blanc ; `annonce` est la phrase d’accueil provisoire.
