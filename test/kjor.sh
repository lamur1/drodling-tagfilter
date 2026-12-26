#!/bin/bash
# Kontroller menyen mot en etterlignet vurderingsoversikt (oppdiktede elever, ingen kontakt med Canvas).
# Bruk: test/kjor.sh [mappe for skjermbilder]. Alt kjører samtidig, hver i sin egen Chrome-profil.
cd "$(dirname "$0")" || exit 1
UT=${1:-$(mktemp -d)}; mkdir -p "$UT"
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
P=$(mktemp -d)
node --check ../utvidelse/meny.js || exit 1
chrome() { "$C" --headless=new --user-data-dir="$P/$1" --no-first-run --virtual-time-budget=250000 "${@:2}" 2>/dev/null; }
chrome k --window-size=1600,700 --dump-dom "file://$PWD/side.html" > "$UT/ut.txt" &
for b in 1450 1220 1150 541; do chrome "b$b" --window-size=1500,250 --screenshot="$UT/b$b.png" "file://$PWD/side.html#$b" >/dev/null & done
wait; rm -rf "$P"
sed -n '/id="ut"/,/<\/pre>/p' "$UT/ut.txt" | grep -E '^OK|FEIL|KRASJ|SLUTT|OVERLAPPER|^[0-9]+:|MED OPPG' | awk '/^OK/{n++;next}{print}END{print n+0" OK"}'
