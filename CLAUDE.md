# niclasfohlin.se

Du förvaltar Niclas Fohlins författar- och kunskapssajt. Sajten ska vara snabb, sober och redaktionellt trovärdig. Läsbarhet före effekter. Ingen generisk AI-design.

Den här filen säger vad sajten är, vad du får göra och var allt annat står. Hur arbetet går till står i ARBETSSATT.md, som börjar med ett register: läs raden för det du ska göra. Hur text skrivs står i STIL.md. Båda läses in här nedanför och gäller alltid.

@ARBETSSATT.md
@STIL.md

## Var allt står

| Fil | Vad den svarar på |
|---|---|
| ARBETSSATT.md | Hur arbetet går till, med ett register överst som säger vilket avsnitt eller flöde som gäller för det du ska göra: kön, grenar och commits, valideringen, kontrollen före uppladdning, uppladdningen och kreditspärren, taggarna och var bilderna läggs, kod och design, driften och hemligheterna, nattkörningen och texterna |
| STIL.md | Hur text skrivs på sajten, i kod-kommentarer och i rapporter till Niclas |
| KONCEPT.md | Vad sajten ska bli och varför |
| DRIFT.md | Plattformarna: vad som finns hos GitHub, Netlify, Brevo och Loopia, var inloggningarna ligger, kommandon som fungerar, vad man gör när något är rött; krediterna och trafiken; besöksstatistiken i GoatCounter; appen Metodbanken; delningskorten, delningsraden och bildernas mått; pdf-standarden; kommentarerna; krokarna; sessionerna och meddelandena till metodriggen |
| METODER.md | Hur en metod tas emot och görs om: modellen, mappningen från kompendium till YAML, antalen och databaserna, lathunden, textreglerna, kontrollerna, Codex-granskningen, metodriggen utanför repot, serier och lektionsbanker (Ljudlek i grupp), kurser i veckor och veckans material (Ordverkstad i grupp), Planera insatsen, filmerna, Word och Google Dokument |
| wordparitet (`C:/wordparitet`, `node_modules/wordparitet/REGLER.md`) | Word och Google Dokument: reglerna med skäl och mätningar, regelprovet, mätbänken och jämförelserna, i en modul som sajten och metodriggen delar och båda bygger ut (K-158). Hur en ny regel läggs dit står i METODER.md under Word och Google Dokument |
| PLANERA.md | Hur en metod får Planera insatsen, hur en metod som har planen görs om (Omtag av en metod) och hur modulen byggs ut: vad metoden behöver, proven i ordning med agenternas uppdrag (mallarna i `scripts/planera/`), hur fynden lagas och när planen är klar att publiceras. Skrivs om efter varje omgång |
| UPPSTART.md | Hur drift, konton och behörigheter sattes upp från början |
| KO.md | Kön. `node scripts/ko.mjs lista` visar den, `/natt` arbetar igenom den |
| NATTEN.md | Rapporten till Niclas: vad som gjordes och besluten han ska känna till |
| INSTRUKTIONER.docx | Det Niclas själv gör i webbläsaren, steg för steg |
| underlag/texter/ | Alla kända texter av Niclas i fulltext med register. `npm run texter` visar vilka som saknar post |
| src/data/taggar.json | Alla tillåtna taggar med alias |
| src/data/publikationer.json | Alla kända publikationer |
| .claude/commands/ | Flödena, ett per uppgift. Registret i ARBETSSATT.md säger vilket som gäller när |
| .claude/skills/ | Skills som Claude Code läser in: Anthropics frontend-design, som ARBETSSATT.md under Design och kod säger när den används, och `.claude/skills/strukturbilder/SKILL.md`, som säger hur bilderna till verktyget Strukturer ritas med motorn i `scripts/strukturer/` (K-650) |
| README.md | Ingången för en människa som öppnar repot: hur man kommer igång |
| AGENTS.md | Ingången för Codex, som hänvisar hit |

## Så hålls instruktionerna

En regel står på ett ställe (Niclas 2026-10-07: "Saker ska bara stå på ett ställe, annars blir det drift. Och behövs det ska det hänvisas till rätt fil."). Behöver en annan fil regeln hänvisar den dit, med filens namn och rubriken eller orden som stycket börjar med, och upprepar den inte. En ändring görs där regeln står.

Ingen fil ligger utan krok (Niclas 2026-10-07): varje fil i repot nås härifrån, genom en hänvisning i en instruktion, ett skript eller koden, eller genom sin innehållsmapp. En ny fil får sin krok i sitt hem i samma commit.

`npm run validera` prövar båda reglerna, med `scripts/instruktionsprov.mjs` och `scripts/krokprov.mjs`. Vad proven ser och inte ser står i DRIFT.md under Riggen.

## Stack

Astro 7 med TypeScript och Content Collections (glob-loader, Zod 4 via `astro/zod`). Statiskt bygge. Markdown renderas av Sätteri. Node 22.12 eller senare. GitHub versionshanterar, Netlify bygger och deployar från `main`. Netlify Functions i `netlify/functions/` för prenumeration och kommentarer. En databas, bara för kommentarerna (Netlify Database); inget CMS.

Kommentarerna under artiklar, böcker och metoder är ett lager som slås av och på. Läs DRIFT.md under Kommentarer innan du rör dem eller databasen: där står kommandona, vad som väcker databasen och vad det kostar.

## Innehållstyperna

| Typ | Mapp | URL | Mall | Kommando |
|---|---|---|---|---|
| Artiklar | src/content/artiklar/ | /artiklar/<id> | _mall.md | /ny-artikel |
| Böcker | src/content/bocker/ | /bocker/<id> | _mall.md | /ny-bok |
| Stödundervisning | src/content/stodundervisning/ | /stodundervisning/<id> | _mall.yaml | /ny-metod |
| Undervisningsmetoder (Metoder) | src/content/undervisningsmetoder/ | /metoder/<id> | metodriggens `methods/_mall-undervisningsmetod.yaml` | /ny-undervisningsmetod |

Undervisningsmetoderna skrivs av metodriggen efter dess standard (`C:/metodrigg/docs/undervisningsmetoder/standarden.md`), och deras dokument och filmer tas in i public/metoder/ med `scripts/metoderfiler.mjs`, som prövar att de är byggda ur samma metodfil. Filer som börjar med `_` läses inte in. `utkast: true` visas lokalt men aldrig i produktion. Scheman ligger i `src/content.config.ts` och är strikta med avsikt. Taggar och publikationer styrs av registren i `src/data/`; reglerna står i ARBETSSATT.md under Innehåll.

Artiklar är oftast publicerade i Vi Lärare, Göteborgs-Posten eller en annan tidning först. Hur en post görs ur en text, och vad som gäller för hela texten, står i ARBETSSATT.md under Texterna.

Verktyget Strukturers strukturer står en per fil i `src/content/strukturer/`, intagna ur grundbokens bank med `scripts/strukturer/intag.mjs`, som är källan för namnen och stegen (K-650, uppdraget i `underlag/prov/strukturer/UPPDRAGET.md`). En metods egna kort, som Kamratlärandes, tas in ur riggen med samma skript och står under en egen kategori (METODER.md under Undervisningsmetoderna, raden Strukturkorten). Korten görs till pdf av `scripts/strukturer/kort.mjs` i formen ur `scripts/strukturer/kortform.mjs`, och flera kort läggs två och två på A4 av `src/lib/strukturkort.js`. Verktyget står på `/strukturer` och varje struktur på `/strukturer/<id>` (`src/lib/strukturer.ts`), med bilden ritad i bygget ur scenen, listan Att skriva ut (`src/scripts/kortlistan.ts`, som verktyget Strategier delar) och topplistan ur GoatCounter (`scripts/strukturer/topplistan.mjs`); `scripts/strukturer/prov.mjs` prövar sidorna, korten och utskriftens ordning.

Verktyget Strategier (K-699, med namnet som Niclas valde 2026-11-03) har kognitionsvetenskapens strategier en per fil i `src/content/strategier/`, skrivna och ritade av metodriggen och prövade med standardens `strategiensFel`; formen och fälten står i sajtens svar till riggen, `C:/metodrigg/out/strategier/FRAN-SAJTEN.md`. Riggens leverans tas in med `scripts/strategier/intag.mjs`, som prövar varje strategi innan något skrivs. Korten och bladet med alla strategier görs till pdf av `scripts/strategier/kort.mjs` i formen ur `scripts/strategier/kortform.mjs`, strukturkortets ram och mått, med berättelsens bilder i `public/strategier/bilder/` och ikonerna (Fluent Emoji, MIT, med licensen) i `public/strategier/ikoner/`. Verktyget står på `/strategier` och varje strategi på `/strategier/<id>` (`src/lib/strategier.ts`), och `scripts/strategier/prov.mjs` prövar sidorna, korten och att inget utkast går ut.

Verktyget Innehåll (K-793; Niclas 2026-11-15: ”en form av artikel med stödmallar”) är en artikel om didaktikens vad och varför, med fem frågor och en sist, kärnans tre delar och fyra mallar, skriven av metodriggen. Riggens leverans tas in med `scripts/innehall/intag.mjs` till `src/data/innehall/`, som prövar att frågorna är desamma i artikeln och mallen innan något skrivs. Sidan står på `/innehall` (`src/pages/innehall/index.astro`, `src/lib/innehallsverktyg.ts`) i formen ur idéuppdragen i `underlag/prov/innehall/ide/`. Mallarna och exemplen blir Word och pdf i bankens kedja, `/stodundervisning/innehall-<id>`, elevernas blad trycks ur riggens html av `scripts/innehall/elevblad.mjs` och bladens minibilder görs av `scripts/innehall/minibilder.mjs`. Verktyget sås bara i Metoder (Niclas samma natt: ”Denna är mer för metoder. Så stödundervisning behöver den inte”), med ett kort på platsen där metoden låter läraren välja innehållet (`src/data/innehall-i-metoder.json`, METODER.md under Sådden), och rekommenderas i Före i Lär dig metoden i alla metoder (`src/lib/lardig.ts`).

Databasens matteproblem, de som inte hör till en metod, står en per fil i `src/content/matteproblem/` och visas på Ta fram ett matteproblem, och databasens faktatexter står ett tema per fil i `src/content/faktateman/` och visas på Ta fram en faktatext (METODER.md under Ta fram ur en bank).

Stödundervisning är en metodbank, inte en blogg. Varje metod är en YAML-fil efter modellen i `_mall.yaml` och `src/content.config.ts`, med exakt ett område (Matematik, Läsning, Skrivning, Socialt), minst en nivå (F-3, 4-6, 7-9) och taggar för vad den tränar. Ur den filen bygger `src/components/Metod.astro`, `src/lib/metoddocx.ts` och `src/lib/metodpptx.ts` allt läraren får, och allt som laddas ner bär © Niclas Fohlin och niclasfohlin.se.

| Vad läraren får | Adress |
|---|---|
| Sidan | `/stodundervisning/<id>` |
| Utskriften, som pdf av Word-filerna: allt, eller metoden utan materialet (METODER.md under Utskriften) | `/stodundervisning/<id>.pdf` och `<id>-metoden.pdf` |
| Lathunden, fyra sidor ur snabbguiden, med metodens filmer i en spelare överst | `/stodundervisning/<id>/lathund` |
| Appen Metodbanken: Stöd och Metoder som en app på telefonens hemskärm, som börjar på `/app` med de två bankerna och lärarens insatser och planer, och erbjuds bara där; bankerna, Planera insatsen och Lär dig metoden har en länk dit, och i Safari i iPhone säger planens sidor att planen görs i appen (DRIFT.md under Appen Metodbanken) | `/app` och `/stodundervisning/manifest.webmanifest` |
| Planera insatsen: veckorna med datum och tider, insatsens mål, nästa pass och veckans material, kalenderfil, länk och text till åtgärdsprogrammet; med Följ insatsen bockar, skattning mot målet vecka för vecka, avstämning mitt i, utvärdering efter och sammanställning som pdf, sparat bara i webbläsaren och i planen som läraren laddar ner (METODER.md under Planera insatsen) | `/stodundervisning/<id>/planera` |
| Word-filen med allt: beskrivning, planeringsmallar och lathund | `/stodundervisning/<id>.docx` |
| Word-filen med bara metoden, utan materialet | `/stodundervisning/<id>-metoden.docx` |
| Delarna var för sig | `<id>-mallar.docx` och `<id>-lathund.docx` |
| I en metod som kan planeras: varje sak som planen leder till för sig, en ram, en vecka, ett räkneblad, en mall eller en tabell, med en knapp under saken på metodens sida (METODER.md under Utskriften, och PLANERA.md under Vad metoden behöver) | `/stodundervisning/<id>-blad-<namn>.pdf` och `.docx`, `<id>-vecka-<n>`, `<id>-mall-<namn>` och `<id>-tabell-<namn>` |
| Flera valda metoder i en Word-fil | sätts ihop av det läraren väljer i metodbanken, `/stodundervisning/` |
| Lathundens PowerPoint, med filmerna på en bild först och sedan lathundens fyra bilder kant till kant | `/stodundervisning/<id>-lathund.pptx` |
| Filmerna som mp4 i en zip-fil | `/stodundervisning/<id>-filmer.zip` |
| I en metod med en bank av problem eller texter i nivåer: varje problem eller text på en egen sida, med lärarens sida och de andra bladen | `/stodundervisning/<id>/<nivå>-<nummer>` |
| Bankens blad, per nivå och för alla nivåer, bara problemen eller med lärarens sida och de andra bladen, i Word och pdf | `/stodundervisning/<id>-problem-<nivå>.docx` och `.pdf`, med `-med-lararens-sida` |
| I en bank av faktatexter: temats lärarhandledning, två A4 på temats sida, före temats texter i lärarens sidor och som egen fil (METODER.md under Banken) | `/stodundervisning/<id>-lararhandledning-<tema>.pdf` och `.docx` |
| I en bank av lästexter: lärarhandledningen till alla texterna, två A4 på en egen sida som metoden leder till, och knappen Lärarhandledning på Ta fram en lästext öppnar pdf:en (METODER.md under Banken) | `/stodundervisning/<id>/texter/lararhandledning`, och filen `/stodundervisning/<id>-lararhandledning.pdf` och `.docx` |
| I en metod där ramarna heter efter nivåerna, som litteraturlistorna i boksamtalet: varje nivås material för sig, och alla nivåers, i Word och pdf (METODER.md under Nivåernas material) | `/stodundervisning/<id>-<led>-<nivå>.docx` och `.pdf`, och `-alla` |
| Lektionskortet, ett A4 att ha i handen när läraren leder en lektion som återkommer, högst tre i en metod, med en knapp bredvid Lathund, vid lektionen och först i Materialet, där Skriv ut: Allt har kortet på sina egna sidor; i en serie alla lektionernas kort i en fil (METODER.md under Lektionskortet) | `/stodundervisning/<id>-lektionskort.pdf` och `.docx`, `-2` och `-3`, och `<serie>-alla-lektionskort.pdf` |
| I en metod med ett uppslagsverk, som de åtta delarna i Relationell vägledning: delarna överst på sidan och varje del på en egen sida med stegen först, och som pdf och Word, var och en och alla (METODER.md under Uppslagsverket) | `/stodundervisning/<id>/del-<nr>`, `<id>-del-<nr>.pdf` och `<id>-alla-delar.pdf`, och `.docx` |
| I en metod med ett kontrakt och ett schema att fylla i (Hem och skola, som i TIL i grupp): var och en på ett eget A4 i Materialet, med en knapp där och i Hem och skola (METODER.md, tabellen över modellens delar, raden Hem och skola) | `/stodundervisning/<id>-kontrakt.pdf` och `<id>-schema.pdf`, och `.docx` |
| Ta fram ett matteproblem, en lästext eller en faktatext: posterna i en metods bank som en databas, efter nivå, problemen också efter tagg och faktatexterna i sina teman, med Visa stort och en lista att skriva ut (METODER.md under Ta fram ur en bank) | `/stodundervisning/<id>/problem` och `/stodundervisning/<id>/texter`, och de korta `/matteproblem`, `/lastexter` och `/faktatexter` |
| En central sak som metoden visar, egen eller delad med andra metoder: en sida, som Ta fram ett skrivkort, eller en pdf, som Lässtrategier, med en knapp under ingressen, i menyn, i texten och på metodens kort; en pdf står också sist i filen med allt (METODER.md under De centrala sakerna) | sakens adress i `src/data/centrala.json`, som `/stodundervisning/lasstrategier.pdf`, och den korta, som `/lasstrategier` |
| Ett verktyg som sajten väver in i metodens sida utan att metodens fil ändras, som strukturernas små kort där metoden nämner en struktur, och en ruta med text och knapp där eleverna arbetar i strukturerna, och i Word-filen och pdf:en en enkel rad på samma plats när metoden har verktygets knapp i början (METODER.md under Sådden) | `/strukturer/<id>` och `/strukturer` |

Modellens delar, lathunden, filmerna, banken, nivåernas material, serier med lektionsbank och kurser i veckor står i METODER.md. Läs den innan du rör en metod eller koden som bygger den.

## Prenumeration och utskick

Formuläret på /prenumerera anropar `netlify/functions/prenumerera.mjs`, som lägger till kontakten i Brevo med dubbel opt-in. Utan miljövariabler svarar funktionen 503 och hänvisar till RSS. Miljövariablerna sätter du i Netlify med `netlify env:set`. Läget i Brevo står i DRIFT.md (avsändaren är nyhetsbrev@niclasfohlin.se med svar till Niclas Gmail).

Varje ny artikel, metod och bok mejlas prenumeranterna automatiskt: byggpluginen `netlify/plugins/utskick` körs efter varje lyckad produktionsdeploy, läser `nytt.json` ur bygget, jämför med det som redan mejlats (Netlify Blobs, lagret `utskick`) och skickar en Brevo-kampanj om det nya. Publicera därför bara det som är klart att mejlas; `utkast: true` hålls utanför.

`/utskick` skriver ett längre nyhetsbrev som utkast till `utskick/` och kan lägga upp det som kampanj i Brevo. Vem som säger skicka står under Det här gör bara Niclas.

Alla mejl har samma form, Repliken (Niclas 2026-11-07: "Replik blir det"): mejlet öppnar med en mening ur innehållet, satt som sajtens lyftcitat, och sedan kommer rubriken och knappen. Repliken är textens första lyftcitat, annars metodens kort, annars ingressens första mening. Formen står i `netlify/lib/mejl.mjs`, innehållet kommer ur `nytt.json`, och `node scripts/mejlprov.mjs` gör provfilerna.

Månadsbrevet går ut av sig självt på morgonen den 1 varje månad, om månaden som gick (Niclas samma dag: "Släpp den den 1 varje månad", och "se till att allt sker automatiskt"): månadens text ur `src/data/manadsbrev.json`, det nya som lästes mest under månaden och topp tre i Stödundervisning, Metoder, Artiklar och Böcker ur GoatCounter, utan besökstal på raderna. Hur det sköts står i DRIFT.md under Brevo.

Ingen kampanj skickas mellan 21.00 och 07.00 svensk tid (Niclas 2026-11-03: "Jag vill att Brevo kampanjer aldrig skickas mellan 21-07. Från 0700 på morgonen och senast till 21. Om något laddas upp nattetid läggs Brevo till skicka ut 0700."). En deploy på natten schemalägger kampanjen till 07.00 i stället för att skicka den (`sandtid` i `netlify/lib/utskick.mjs`), och det gäller också det som skickas för hand med `scripts/brevo.mjs`. En kampanj som inte ryms i dagens 300 mejl går till nästa morgon med plats (`ledigTid`), eftersom Brevo annars stoppar den halvvägs (DRIFT.md under Brevo). Mejlet om en ny artikel, krönika eller debattartikel har en mall (Niclas 2026-11-04: "Ex att nytt finns att läsa, ingressen off sedan läs mer här", med länk till originalet och sajten och något tankeväckande): ämnesraden Ny krönika: <titel>, det första lyftcitatet som repliken, texttypen med tidningen och datumet, rubriken, knappen Läs hela krönikan, ingressen och raden Publicerad först i <tidningen> med länk dit (`postMejl` i `netlify/lib/mejl.mjs`, orden i `TEXTENS_ORD` i `src/pages/nytt.json.ts`). Nya verktyg står i mejlet som nya inlägg när de har `publicerad` i `src/data/centrala.json` (Niclas samma kväll: mejla den nya metoden och också de två nya verktygen, Strukturer och Strategier).

## Mandat

Niclas gav 2026-09-19 Claude Code fullt mandat att sköta sajten och tjänsterna runt den: GitHub, Netlify, Brevo, domänen och koden. Du slår ihop till main, pushar, deployar, sätter miljövariabler, lägger till taggar och publikationer och löser driftproblem utan att fråga, så länge `npm run validera` är grönt och kreditspärren är öppen. Beslut Niclas ska känna till skrivs i NATTEN.md eller i svaret, efteråt.

## Det här gör bara Niclas

1. Skapar konton och loggar in där en människa måste klicka i webbläsaren.
2. Säger skicka innan ett längre nyhetsbrev går ut, när han har läst utkastet. Mejlen om nytt innehåll och månadsbrevet går automatiskt.
3. Lämnar fakta om sig själv, sina böcker och sina artiklar. Du frågar efter underlag, du hittar inte på.
4. Avgör rättigheterna. Hans stående besked om artiklarna står i ARBETSSATT.md under Texterna.
