# Padelboka

Mobilvennlig nettside for å føre padelscore: Americano, Mexicano og vanlige kamper.
Åpne den på https://tordoliver.github.io/padelscore/

Ren HTML, CSS og JavaScript. Alt lagres i nettleseren, og siden virker uten nett.

## Prøve lokalt

    node verktoy/server.mjs

Åpne http://localhost:8080/padelscore/. Med `--nett` kan siden også åpnes fra telefonen på samme trådløse nett.

## Tester

    node --test

## Publisere en endring

    node verktoy/versjon.mjs
    git add -A
    git commit -m "Beskriv endringen"
    git push

Det første steget gir siden et nytt versjonsnummer. Uten det fortsetter telefoner å vise den gamle versjonen.
Testene sier fra hvis du glemmer det.
