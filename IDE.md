# Drodling: tag-filter i vurderingsoversikten

Startet 24.12.2026. Bare ideer – ingenting er bestemt eller bygget.

## Ideen
Lærerne skal enkelt kunne filtrere vurderingsoversikten på differensieringstagger
(🔷/🟦 i områdene 👀 Lesing, 📝 Skriving, 📚 Lærestoff, 💬 Muntlig).

## Spørsmål å drodle rundt

### 1. Hva mangler i Canvas' eget filter?
Læreren kan alt filtrere på difftagger der. Er det for mange klikk, for bare én tag om gangen,
eller for vanskelig å finne?

- Svar: Man må søke og velge én og én oppgave fra et nedtrekk, og nedtrekket blir høyt og plasskrevende.

### 2. Hva skal filtreres?
Elevene (radene), oppgavene (kolonnene) eller begge? Velger læreren 🔷 Lesing, kan det være
nyttig å se bare de elevene og bare de oppgavene.

- Svar: Først oppgavene (kolonnene): vis alle som starter med f.eks. «🔷👀». Elever senere.

### 3. Hvor skal det ligge?
Som knapper over tabellen (🔷👀 🟦👀 …), eller inne i Læringslupa-kolonnen?

- Svar: En egen boks i det ledige feltet mellom «Vurderingsoversikt ▾» og «Importer». Uten å bruke Canvas' søkefelt.

## Foreløpig forslag (ikke bestemt)
Knapper over tabellen som filtrerer både elever og oppgaver.

## Må sjekkes
- [ ] Hva klarer Canvas' eget filter i dag? Flere tagger samtidig? Elever og oppgaver i ett klikk?

## Det vi vet fra før
- Læringslupa (`lamur1/laeringslupa`) jobber alt i vurderingsoversikten. Funksjonen `hentSpor`
  i `content.js` henter områder, tagger og medlemmer, og viser elevens spor i hovervinduet.
  Den filtrerer ikke.
- Difftag setter spor- og områdeikon først i oppgavetitlene («🔷👀 …»), så oppgavene kan
  kjennes igjen på tittelen.
- I låste leksjoner kan en elev ha oppgaver fra et annet spor enn taggen han har nå. Et filter
  på nåværende tag kan derfor skjule arbeid han faktisk har levert.

## Notater

### 24.12.2026 – ønsker fra prosjektleder
1. Åtte knapper: 🔷/🟦 × 👀 📝 📚 💬. Dette først.
2. Deretter: leksjon 1–15 (høst) / 16–30 (vår).
3. Gjerne også: seksjon, og en knapp for elever med innleveringer som ikke er vurdert.

### Neste steg
- [x] Kan vi styre Canvas' egen tabell direkte? Ja (beta 571, 24.12.2026).

### Regel: bare de to hardkodede ikonene teller (prosjektleder 24.12.2026)
Oppgavetitlene har alltid to ikoner: spor + område («🔷👀»). Et eventuelt tredje ikon på skjermen
er «svevende» (lagt på av den gamle injeksjonen, en utgående funksjon) og skal ignoreres.
Filteret leser derfor den lagrede tittelen fra Canvas, aldri teksten som vises i kolonneoverskriften.

### Funn og prøveversjon 24.12.2026 (beta 571)
- `02_knapper.js` = prøveversjon med åtte knapper. Limes inn i konsollen. Virker for alle åtte merkene,
  flere kan velges samtidig, «Vis alle» nullstiller. Ingen skrivekall til Canvas.
- Metode: finn Canvas' tabellobjekt via React, og kall `onFilterToAssignments([oppgave-ID-er])` –
  samme funksjon som søkefeltet «Oppgavenavn» bruker. Tom liste = vis alle.
- Virker sammen med Canvas' egne filtre (seksjon osv.). Søkefeltet «Oppgavenavn» bruker samme plass:
  det som brukes sist, gjelder.
- Tabellobjektet er internt i Canvas og kan endres uten varsel. Da må knappene feile stille.
- I Chrome-utvidelse må denne delen kjøre i sidens egen verden (`"world": "MAIN"`); i tema-JS går det direkte.
- Beta-kurs 759 finnes ikke lenger. 726 finnes og kan brukes til test.

### Åpent
- [ ] Skal knappene bo i Læringslupa eller i temaet (gs-difftag)?
- [ ] Skal elevene også filtreres på taggen (radene)?
- [ ] Leksjon 1–15 / 16–30, seksjon, «ikke vurdert».

### Tabellboks 24.12.2026 (`03_tabell.js`, testet i beta 571)
- To rader (🔷 / 🟦), fire kolonner (👀📝📚💬). Klikk på 🔷 eller 🟦 = hele raden.
- Leksjon: leses fra kursets moduler «Leksjon N» (1–15 eller 16–30 kommer av seg selv). En oppgaves
  leksjon = «L N» i tittelen, ellers modulen. Tittel og modul var enige i alle 98 oppgaver der begge fantes;
  12 av 158 oppgaver har ingen av delene og vises bare når ingen leksjon er valgt.
- Seksjon: slår Canvas' EGET seksjonsfilter av/på. A 33, B 25, C 45, D 30 elever, 0 feil og 0 manglende.
  Canvas lagrer valget som lærerens egen visningsinnstilling (PUT gradebook_settings), som ved vanlig bruk.
- Spor + leksjon gir ingen skrivekall.
- Smal skjerm (< 1200 px): boksen legger seg på egen linje under. Sett på 1100 og 800 px.
- Neste: «ikke vurdert»-knapp. Canvas har et eget innleveringsfilter som trolig kan brukes på samme måte.

### STATUS – her slapp vi 24.12.2026
- Fasit: `03_tabell.js` (spor, leksjon, seksjon). `01_sjekk.js` og `02_knapper.js` er tidligere steg.
- Testet i beta 571, bortsett fra den siste finpussen (tellerne oppdateres hvert 2. sekund) – ikke kjørt i Canvas ennå.
- Ikke testet: Chrome sammen med Læringslupa, kurs med leksjon 16–30, lærer uten adminrettigheter.
- Neste: knapp for «ikke vurdert». Forslag: vis bare elever OG oppgaver der noe venter (avventer svar).
- Åpent: Læringslupa eller temaet? Skal radene også filtreres på elevens tagg?

### Meny 24.12.2026 (`04_meny.js`) – NY FASIT, erstatter 03
- Rekkefølge (prosjektleders arbeidsflyt): Gruppe → Status → Spor → Leksjon. Sporikoner: 👀📝💬📚 (📚 sist, minst brukt).
- Egen ✕ per del i stedet for «Vis alle oppgaver».
- Tre utgaver etter plassen menyen faktisk har (trenger 678 px): ved siden av overskriften / egen linje / «Filter ▾» + valgene.
- «Ikke vurdert» = levert og ikke ferdig vurdert. Bruker Canvas' filter + egen kontroll, fordi Canvas alene tar med
  (1) oppgaver der noen i en annen gruppe venter og (2) «vurderte» felt uten karakter og uten innlevering (7 oppgaver, 6 elever i 571).
- Testet i beta 571 (oppgaver/elever): alle 18/15, A 11/5, B 4/2, C 9/8, D 0/0 – 0 mangler, 0 for mye.
- Den endelige filen er syntakskontrollert, men selve filen er ikke kjørt i Canvas etter siste retting av «Ikke vurdert»
  (regelen ble testet for seg i samme side).
- Neste: prøves av prosjektleder i Chrome sammen med Læringslupa. Avklare: Læringslupa eller tema?

**Presisering fra prosjektleder 24.12:** «Ikke vurdert» = levert, men læreren har ikke satt «Fullført» ennå.
571 har 59 leveringer med «Ikke fullført»; 3 av dem venter fortsatt i Canvas og vises, 56 regnes som besvart og skjules (avklares).
**Avklart 24.12:** «Ikke fullført» regnes som besvart og skjules til eleven leverer på nytt – samme praksis som Canvas' eget
filter «Har ikke-vurderte innleveringer» (31 elever i 571 har bare «Ikke fullført»; Canvas viste 21 elever totalt, så de er ikke med der).
Mulig senere: egen knapp «Ikke fullført» for å følge opp elever som skal levere på nytt.

### Utvidelsen «Tagfilter (beta)» 24.12.2026 (`utvidelse/`) – NY FASIT, erstatter 04
- Egen Chrome-utvidelse, adskilt fra Læringslupa (beslutning: teste i det stille først). Ved utrulling kan den flyttes inn dit.
- Bare `globalskolen.beta.instructure.com`. Live åpnes ved å legge til adressen i `manifest.json` (to steder) – kun etter prosjektleders ja.
- `meny.js` (menyen, world MAIN) · `bro.js` (vis/skjul-valget) · `vindu.html/js` (knappen i Chrome). Eneste tillatelse: `storage`. Sender ingenting ut.
- Skjules menyen, nullstilles spor og leksjon. Gruppe/status blir stående – de vises i Canvas' egne filtre.
- Ved tre feil gir den opp stille og fjerner menyen.
- `meny.js` testet i Chrome 159 mot en etterlignet side (20 kontroller). Installert i Chrome mot ekte Canvas: IKKE testet ennå.
- Installere: chrome://extensions → Utviklermodus → «Last inn upakket» → mappa `utvidelse`. Etter endring: ↻ på kortet + last Canvas på nytt.

### Plassering, versjon 0.2.0 (24.12.2026)
- Krav fra prosjektleder: menyen står ALLTID mellom «Vurderingsoversikt» og «Importer» og skyver aldri siden nedover.
- Løsning: flyter fritt (position:absolute) i verktøylinjen og bruker de 36 px ledige pikslene over den.
- Trinn etter plass (bredde menyen trenger): full 677 → tettere 616 → minst 563 (24 px knapper, grensen for å treffe) →
  leksjoner bak knapp 424 → «Filter ▾» + valgene. Aldri mindre enn 24 px.
- Prosjektleder har installert utvidelsen i Chrome (0.1.0 virket og viste menyen i beta).

### Versjon 0.2.1 (24.12.2026)
- 0.2.0 godkjent av prosjektleder i ekte Canvas (beta 571, Chrome): plassering, gruppe, status, spor og leksjon.
- Ny låst rekkefølge på sporikonene: 📝💬👀📚 – som i Læringslupas hovervindu (erstatter 👀📝💬📚).
- OBS: Læringslupa sorterer etter når områdene ble OPPRETTET i kurset (`hentSpor`: `a.id - b.id`), så rekkefølgen der kan
  være en annen i andre kurs. Menyen vår er fast. Forslag: fast rekkefølge også i Læringslupa.

### Versjonsnummer
- Fast form fra 24.12.2026: dato og klokkeslett, ÅÅÅÅ.MM.DD.TTMM (som Læringslupa). Settes på nytt ved hver endring i `utvidelse/`.
- 0.2.1 → 2026.12.24.0909 (samme innhold).

### 2026.12.24.0910 – fag uten difftag
- «Spor» vises bare når minst én oppgave har spor-ikon i tittelen (🔷/🟦 + område). Ellers: Gruppe, Status, Leksjon.
- «Leksjon» vises bare når kurset har moduler som heter «Leksjon N». «Gruppe» bare når kurset har flere seksjoner.
- Menyen styres av TITLENE, ikke av om taggene finnes i kurset: finnes taggene uten ikoner i titlene, vises ikke «Spor».

### 2026.12.24.0915 – flere grupper samtidig
- Hver gruppebokstav slås av og på for seg; ✕ nullstiller alle. Bruker Canvas' eget flervalg (ett seksjonsfilter per gruppe).
- Er flervalg slått av i Canvas, bytter klikket gruppe i stedet.
- Canvas-testen i 571: A+B = 57 elever, A+B+C = 101 (testeleven ligger i alle gruppene og telles én gang).

### 2026.12.24.0917 – svært smal skjerm
- Feil rettet: ved svært lite plass la «Filter ▾» seg oppå «Importer» (menyen hadde en minstebredde på 90 px).
- Nytt trinn «topp»: under 330 px ledig plass flyttes «Filter ▾» + valgene opp i den tomme stripen over linjen. Skyver fortsatt ingenting.
- Testet på etterlignet side i 15 bredder, 380–1320 px: ingen knapper overlapper, linjehøyden er lik.

### 2026.12.24.0927 – fire forbedringer (prosjektleder sa ja til alle)
1. «Laster …» til Canvas har hentet alle elever og innleveringer (målt i 571: 18 elever etter 1 s, 25 etter 4 s, ferdig etter 12 s).
2. «Ikke vurdert · N» = antall LEVERINGER som venter i valgte grupper (571: A 14, B 3, C 12, D 0 = 29). Følger ikke spor/leksjon.
3. Spor og leksjoner uten treff dempes ut fra det som ellers er valgt. Med «Ikke vurdert» på: bare der noe venter står tydelig. De kan fortsatt klikkes.
4. Menyen løftet 5 px fra «Elevnavn».
- Bare oppgaver Canvas viser teller med (`filterAssignments`): 95 av 158 i 571.
- 39 kontroller på etterlignet side; tellingen kontrollert i beta 571.

### 2026.12.24.0935 – tydeligere tekster
- «Ikke vurdert · N» → **«Å vurdere · N»** (N ble lest som «ikke levert»). Regelen er uendret: levert, men læreren har ikke satt Fullført.
- «N oppg. · M elever» → **«Viser N av 95 oppg.»** / «Viser alle 95 oppg.». Antall elever er tatt bort. Ingen treff: «Ingenting å vurdere».
- «av 95» = oppgavene Canvas viser uten menyens utvalg og uten statusfilteret (kontrollert i beta 571).
- Læringslupa kobler cellene til elev-ID i raden, ikke radnummer (lest i koden). Kontroll: hover over cellen → SAMME rad blir lysegrønn.

### 2026.12.24.0937 – også i LIVE
- Prosjektleder ba 24.12.2026 om at utvidelsen skal gjelde generelt: globalskolen.instructure.com + beta. Navnet er nå «Tagfilter».
- Fortsatt bare installert hos prosjektleder. SpeedGrader er unntatt.

### 2026.12.25.0913 – oppgavegruppe
- Ny del til høyre for Leksjon: nedtrekk med lærernes egne oppgavegrupper (siden «Oppgaver»). Flere kan velges, tallet viser antall oppgaver.
- Spor-ikonet foran gruppenavnet tas bort, og like navn slås sammen: 12 grupper i 571 → 5 (Innleveringsoppgave 49, Selvrettende 27, Høytlesing 12, Oppgaver 5, Imported Assignments 2 = 95).
- Tomme grupper og grupper med bare upubliserte oppgaver vises ikke. Bare én gruppe i faget → delen vises ikke.
- Breddene er nå 825/743/688/549 px; under det «Filter ▾».
- Testsiden ligger nå i `test/` (oppdiktede elever): `test/kjor.sh`. 51 kontroller.

### 2026.12.25.0933 – Gruppe og Status kunne mangle
- Sett 25.12.2026 i live og beta: bare Spor, Leksjon og Oppgavegruppe ble vist. Begge delene avhenger av Canvas' filterfunksjon (`finnSettFiltre`), som ble søkt etter bare én gang.
- Rettet: leter videre i ca. ett minutt og bygger menyen på nytt når den finnes, leser Reacts «current»-tre, og godtar flere skrivemåter av funksjonen.
- Årsaken er IKKE bekreftet i ekte Canvas (var logget ut av beta). Mangler delene fortsatt, har Canvas trolig endret funksjonen.
- Målt i beta 571 samme dag: Canvas' filterfunksjon er UENDRET, og både gammel og ny regel finner den – med og uten filtre valgt, og fra første øyeblikk tabellen er klar (2 innlastinger). Feilen lot seg ikke gjenskape; årsaken er fortsatt ukjent (forbigående). Ny versjon leter videre og skal hente seg inn. Skjer det igjen: noter fag, nettadresse og om det retter seg etter ny lasting.

### 2026.12.25.2129 – lyse felt
- Prosjektleder valgte utgave 3 av 5: hver del ligger på en svak grå flate (#f3f5f7). Ikke ulike farger per del: blått betyr bare «valgt».
- Vraket: rammer (dobbelt opp med knapperammene), skillelinjer, blå overskrifter.
- Breddene er nå 857/781/724/585 px.

### 2026.12.25.2136 – plass på 13 tommer
- Målt i beta 571 ved 1440 px vindu og full Canvas-meny: 734 px mellom «Vurderingsoversikt» og knappene til høyre. Menyen trengte 724 + 36 luft, så Leksjon ble nedtrekk.
- Status smalere når det er trangt: «Viser» skjules («17 av 95 oppg.», hele teksten ved hover). Luften rundt menyen 36 → 26, 2 px mellom knappene. Trenger nå 689 (557 med Leksjon som nedtrekk).
- «Ingenting å vurdere» → «Ingen å vurdere».
