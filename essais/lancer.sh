#!/bin/zsh
# Envoie le site sur le Mac Studio et lance le parcours réel, priorité basse.   essais/lancer.sh [dossier de la version suivante]
set -e; cd "${0:h}/.."; D=quiz-arthur-essais
rsync -a --delete index.html style.css manifest.webmanifest sw.js js data polices icones macstudio:$D/site/
if [[ -n "$1" ]]; then rsync -a --delete "$1/" macstudio:$D/suite/; else ssh macstudio "[ ! -d $D/suite ] || mv $D/suite $D/ancienne-suite-$(date +%s)"; fi
scp -q essais/navigateur.cjs macstudio:$D/
ssh macstudio "cd $D && nice -n 15 ~/jeu-perf/bin/node navigateur.cjs \$PWD/site \$PWD/captures \$PWD/suite"
mkdir -p essais/captures; rsync -a macstudio:$D/captures/ essais/captures/
