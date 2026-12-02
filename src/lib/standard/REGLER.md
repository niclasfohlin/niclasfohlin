# Standarden för databaser och mallar

Den här mappen är början på modulen som sajten och metodriggen ska dela, som wordparitet (`C:/wordparitet`). Planen och skälen står i `underlag/prov/verktyg/PLAN-3.md` (avsnitt 8 och 9) och i METODER.md under De centrala sakerna.

## Det som gäller för koden här

| Regel | Varför |
|---|---|
| Vanlig JavaScript (ESM) med typerna i `index.d.ts` | Node 22.12, som Netlify bygger med, läser inte TypeScript, och riggen ska kunna köra samma fil |
| Ingen import av `astro:`, `node:` eller sajtens data (`src/data/`, json) | Webbläsaren, skripten och riggen ska kunna köra koden; det sajten vet ges som argument |
| Kontrollerna är funktioner som ger en lista med fel | Sajten gör dem till byggfel, riggen skriver dem i sin rapport |
| Varje ändring står i `CHANGELOG.md` med datum och skäl | När mappen blir en delad modul får den versioner som wordparitet |

`scripts/standardprov.mjs` prövar de två första reglerna och funktionernas svar i `npm run validera`.

## Det som finns

| Del | Vad |
|---|---|
| `slugAv` | Adressens led ur ett namn. En funktion för alla adresser som görs ur namn |
| `UPPTAGNA_LED` | Leden under en metods adress som metodens egna sidor har |
| `INNEHALLSTAGGAR`, `innehallstaggar` | Innehållstaggarna per ämne, databasens sista nivå efter nivån och slaget. Matematikens är de fem delarna av det centrala innehållet i Lgr22. En metod med egna slag, som lästexternas slag i Textsamtal i grupp, ger sina taggar själv |
| `lararensFragorFel`, `LARARENS_FRAGOR` | Lärarens frågor i båda bankerna, antalen och svarets längd (K-775) |
| `namnetsForstaOrdFel` | Ett blads namn med flera ord vars första ord står ensamt innan delen har sagt namnet (K-749, K-770) |
| `WEBBLANK`, `webbdelar` | En länk ut, [text](https://…), och texten i delar med länkarna (K-768) |
| `postensRad` | Postens egen första mening, som raden under titeln |
| `Post`, `PostUtskrift` (typerna) | Postens form: id, nivå, nummer, titel, rad, taggar (en eller flera), sida, lösningsförslag, bild (när posten har en) och utskrifter, med var utskrifternas sidor står i källfilerna |
| `postFel`, `databasFel` | Kontrollerna, som listor med fel |
| `hamtplan` | Det billigaste sättet att hämta en listas sidor: posternas egna pdf:er eller källfilen en gång |
| `fohlinHanvisningar` | Hänvisningarna till Niclas Fohlins böcker i en text, med platsen, medförfattarna, året och titeln, så att den som ritar texten gör dem till länkar: till bokens sida när boken finns, och till sajtens sida med alla böcker (`/bocker`) när den inte är utgiven. Vilken bok det är avgör sajten ur böckernas år och medförfattare. Reglerna står i sajtens STIL.md under Hänvisningar |
| `tidensMatt`, `mojligaUpplagg` | Metodens upplägg ur faktarutans tid: passets längd och hur ofta, och vilka av de tre uppläggen tiden rymmer (Intensivträning, Lektionsupplägg, Återkommande pass). En metod har exakt ett. Reglerna står i sajtens ARBETSSATT.md under Innehåll |
| `faktaIFastForm` | Metodkortets ruta i fast form ur faktarutans grupp, tid och period: antal elever, minuter, pass i veckan och veckor, lika för alla metoder. Ett fält som inte går att läsa ger null, och sajten stoppar metoden |
| `stor`, `mening`, `esc`, `talAv`, `talText` och de andra i `text.js` | Små textverktyg och talen i ord, en rot för varje, som standardens andra delar och sajten hämtar. Talen läses med siffror eller ord, också sammansatta som "tjugofem", och skrivs med bokstäver upp till tolv. `meningarna` delar en text i meningar, och `sammaElev` säger om ett namn på en elevs rad är samma elev |
| `malensMening` och `kortetsMalFel` i `plan.js` | Metodens övergripande mål (`mal.overgripande`): meningen på metodens sida och i Word, och lektionskortets mål ordagrant. Riggen skriver målet i varje metod och på kortet |
| `rollensRad` och `planensCitatFel` i `plan.js` | Planens roller och texter ur metoden: en rad ur metodens tabell, eller ett ordagrant citat, så att planen är 1–1 med metodens sida. Riggen kör samma spärr |
| `tidsschematsFel`, `varianternasFel`, `variantensMening` och `variantensNar` i `plan.js` | Tidsschemats varianter, passets form vissa veckor, i vissa pass och i ett kortare pass, som metodens sida, Word, lathunden, lektionskortet och planen läser ur samma rot. Riggen kör samma spärr före leveransen. Reglerna står i sajtens METODER.md under Tidsschemats varianter |
| `passetsBeskrivning`, `passetsVisadeRoller` och `FORE_PASSET` i `plan.js` | Passet som planen och kalendern visar det: namnet, raderna och delarna. En rad i `plan.passen` med `del` står i passets del, eller i förberedelsen när delen är Före passet, först eller med `istallet` i stället för delens text, tabellens andra kolumner och fraserna, och `planensRamFel` stoppar en del som passet inte har. Av raderna om passets plats i insatsen visar passet den mest bestämda och raderna med samma när. Riggen skriver `del` när en rad för vissa veckor eller pass gäller en del av passet, och med `istallet` delens hela text för de passen, med metodens meningar |
| `plan.foreVeckor` i `metodplan` och `planera` | Skolveckorna före första passet när det metoden gör före start tar mer än en vecka, som Chambers boksamtals läsintervjuer och böcker: planens Före börjar så många skolveckor före, förbi lov |
| Kolumnen När i `metodplan` | En progression vars första kolumn heter När, som Kortskrivnings, är råd utan veckor: `stegEnhet` är `nar`, och planen visar raderna i en ruta i varje vecka |
| `plan.sistaRaden` i `metodplan` och `planera` | Progressionens sista rad tar planens sista vecka när perioden slutar före den, när metoden säger det, som Problemlösnings ledet Du gör själv i en period kortare än åtta veckor |
| `BILDTEXT`, `meningarI`, `bildtextFel` | Bildtexten under en bild: en till tre meningar och högst 250 tecken, inte "Bilden visar", och ett blad har sitt textalternativ i `alt`. Det som bildtexten säger, det bilden inte kan berätta själv, prövas i granskningen. Reglerna står i sajtens STIL.md under Bildtexter |
| `fastaAntal` | Spärren: de fasta antalen av en databas poster (från fem) och grupper (från två) i en text, som "tjugofem texter" eller "tre teman". De slutar stämma när databasen växer, och eftersom texten också står i Word-filerna, pdf:erna och lathunden skulle de göra om dem varje gång. Texten säger var posterna finns, och sidorna visar talen. Reglerna står i sajtens METODER.md under Antalen och databaserna |
| `plan.js`: `metodplan`, `planFel`, `utanPlanensFalt`, `planera`, `forstaMandagen`, `forval`, `tolkaTid`, `tolkaSteg`, `rodaDagar`, `isoVecka`, `kodaVal`, `lasVal`, `rentaTider`, `passetsTid`, `tidText`, `tidsspann`, `dagarText`, `rentMal`, `malText`, `utanNamn`, `passensMinuter`, `minuterText`, `LANGSTA`, `dokumentationstext`, `stegetsInnehall`, `uppehalletsText`, `uppehalletsVeckor`, `uppfoljningensDatum`, `resultatensNycklar`, `borttagnasBesked`, `resultatetsDelar`, `resultatMedDelar`, `resultatetsVarde`, `installtBesked`, `elevenHarInfort`, `kalenderfil`, `sammanstallning`, `sammanstallningstext`, `elevtext`, `lektionernasMal`, `elevensResultat`, `rensaFoljd`, `SKALAN`, `mittVeckan`, `tolkaPassen`, `passetsRoller`, `forvaldLangd`, `planvecka`, `stegUtanfor` | Planera insatsen: metodens plan ur faktarutans tid och period, progressionens veckor och uppföljningens `tid`, passen med datum och röda dagar, veckor som upprepas, lov, flyttade och inställda pass, passens tider, insatsens mål, länken, texten till åtgärdsprogrammet, kalenderfilen och sammanställningen när läraren följer insatsen, med elevernas namn bortbytta i texterna som kopieras. Raden Eleven arbetar med i texten till åtgärdsprogrammet säger stegens innehåll utan ledet, som Jag gör, som är lärarens ord (`stegetsInnehall`). Ett avslut som ett nytt beslut eller en förlängning kom efter står kvar med lärarens anledning (`Foljd.tidigareAvslut`, `uppehalletsText`), uppehållets veckor är de hela veckorna utan pass (`uppehalletsVeckor`), och raden Uppföljning säger en mätning vid ett slut som förlängningen flyttade (`uppfoljningensDatum`). Passens roller (`plan.passen`), före första passet, en stege som börjar högre upp och de steg planen inte når. `utanPlanensFalt` säger på ett ställe vilka fälten är, som bara planens sida läser. Reglerna står i sajtens METODER.md under Planera insatsen |
| `plan.js`: `nivavaletsFel`, `langdvaletsFel`, `veckovaletsFel`, `NIVAVALETS_LANGD` och `passetsLangder` | Stöden för valen i planen, nivån, passets längd och antalet veckor: ett citat ur metoden på högst tre meningar och 250 tecken och metodens rubrik med mer, som riggen och sajten prövar. Passets längder att välja och förvalet ur faktarutans spann. En metod som kan planeras och vars period är ett spann eller öppen har stödet för antalet veckor. Reglerna står i sajtens STIL.md under Stöd för ett val |
| `undervisningsmetod.js`: `metodensVarianter`, `variantensForm`, `metodIVarianten`, `veckansAnkare` och `metodensVarianterFel` | En undervisningsmetods varianter (sajtens K-836, riggens standard 7, fältet `varianter`), som läraren väljer i Lär dig metoden: den första är metoden själv, och en variant har bara det som skiljer, tid, period, progression, checklista, rutiner, `material`, `hallFast`, uppdragets delar (`uppdrag`, som förberedelsen), planens pass (`passen`) och utvärdering (`utvardering`), uppföljningens rader med samma id och lektionen ur tidsschemats varianter, och `horTill` med formens namn ordagrant ur metoden. `metodIVarianten` är metoden i varianten, som Lär dig metoden räknar planen ur. En variant med egna veckor har bara sina egna rutiner och pass, och veckorna har ankaret ur `veckansAnkare`, med variantens id först. Stödet för valet, `plan.variantval`, har nivåvalets form och prövas på samma sätt |
| `plan.js`: `planensDelarFel`, `metodensTabell`, `stodetsPlats`, `skattningensBlad`, `kursensVeckodelar`, `versionensDelar`, `versionernasNamn`, `forstaLed`, `metodensAvsnitt` och `RUTORNAS_RUBRIKER` | Planens fält mot metodens egna delar, som `planFel` kör (sajtens K-779): tabellerna som planens pass och uppföljningen nämner, veckans ram och dess fält Pass N, versionerna i planens val, raden som utvärderingen väntar på, stegen, skattningarnas blad, stödens rubriker och lektionsvalet. Allt läses ur metodens fil, så riggen kör samma spärr som sajtens bygge. Sajten prövar bara det som behöver banken, seriens andra metoder eller sakernas register (`insatsplanFel`). Ett stöd leder till den första tabellen, rutan eller ramen med rubriken i sidans ordning, och en ruta utan egen rubrik har schemats, som också står här |
| `utvarderingensFel` i `plan.js` | Metodens regel för beslutet efter insatsen i `plan.utvardering`, som varje metod som kan planeras har: vad läraren beslutar efter vilket resultat, ordagrant ur metoden |
| `plan.js`: `elevernasFel`, `rollensFel`, `elevernasCell`, `vidareMening`, `harElevernasKolumn`, `ELEVERNAS_KOLUMN`, `ELEVERNAS_LANGD`, `VIDARE_BORJAN`, `vidareProvasI`, `hanvisarTillVidare` och `upprepaIVeckan` | Elevernas riktning i progressionen: `eleverna` börjar med "Att" och har högst två meningar och 200 tecken, `vidare` fortsätter "Gå vidare när" med liten bokstav och utan punkt och saknas i den sista raden, och en metod som kan planeras har `eleverna` i varje rad. I en metod som kan planeras skrivs `roll` till läraren med du, eftersom planen visar den under Det du gör, och ingen mening där börjar med "Läraren" (`rollensFel`). Cellen i den fjärde kolumnen och meningen "Gå vidare när …" kommer härifrån till metodens sida, Word och planen. Planen visar radens regel i veckan där den prövas, och metodens regel för att ta veckan igen så som den gäller veckan: villkoret där regeln prövas och meningarna om hur i varje vecka. Riggen kör spärren före leveransen |
| `plan.js`: `metodensSkattningar`, `tolkaRegel`, `regelnGaller`, `skalansSteg`, `stegetsNamn`, `stegetsSpann`, `skattningensGranser`, `linjen`, `skattningensText`, `rensadLank` och `SKATTNINGARNAS_VEM` | Metodens egna skattningar: fältet, reglerna, skalan, linjen och texten, som avsnittet Metodens egna skattningar nedan beskriver |
| `plan.js`: `rakningen`, `rakningensText`, `rakningensLage`, `rakningensJamforelse`, `rakningensRegel`, `rakningenHarNagot`, `RAKNAS_FORE` och `RAKNINGENS_GRANSER` | Det läraren räknar om en elev varje vecka i en metod med en elev (`vem: eleven`; sajtens K-815): antalen vecka för vecka med veckan före start, reglerna på följden och texterna, som avsnittet Metodens egna skattningar nedan beskriver |
| `index.js`: `arEnElev`, `plan.js`: `vemsOrd` och `elevernasKolumnen` | En metod med en elev (sajtens K-816): faktarutans grupp är en elev, och formerna säger eleven där de annars säger gruppen eller eleverna |
| `text.js`: `radensEtikett` | Etiketten som en rad i ett fält börjar med, ur metodens radetiketter, också när texten har ett hårt mellanslag |
| `plan.js`: `forlangSteget`, `efterStegen`, `larDigetsVeckor`, `larDigetsFas`, `larDigetsNu`, `larDigetsNamn`, `klasserUrText`, `larDigSammanstallning`, `larDigetsRegler`, `larDigetsInforda`, `harInfortEfter`, `EFTER_STEGEN_VAR`, `KLASSLISTANS_LANGD` och `GICK_DET` | Lär dig metoden, lärarens väg genom en undervisningsmetod (sajtens K-628): stegen ur progressionen, ett steg som får en vecka till, veckorna efter stegen varannan skolvecka, klasserna, Gick det? och sammanställningen med lärarens två skattningar som linjer. Sajtens sida ritar och frågar, och motorn räknar |
| `strukturer.js`: `STRUKTURENS_SLAG`, `STRUKTURENS_GRANSER`, `strukturensSumma`, `strukturensFel`, `strukturkortensArk`, `strukturkortetsInnehall`, `strukturkortetsFil`, `STRUKTURKORTEN_ALLA`, `metodensStrukturkort`, `METODENS_STRUKTURKORT` och `strukturkortensFel` (en metods fält strukturkort), `strukturernasTopplista` och `UTSKRIFTENS_VIKT` (topplistans räkning) | Verktyget Strukturer (sajtens K-650): slagen Par, Grupp och Klass med namn och färg, en rot för kortet, filtret, sidan och symbolerna, och reglerna för en struktur: 4 till 8 steg som ryms på kortets baksida, och för en struktur som visas en bild med textalternativ och fyra förslag med område, årskurs och 3 till 5 meningar. Kontrollsumman över bankens fält stannar en ändring för hand: stegen ändras i grundbokens bank. Arken när korten skrivs ut två och två: framsidorna och sedan baksidorna i samma ordning |
| `strategier.js`: `STRATEGINS_GRANSER`, `STRATEGINS_OMRADEN`, `strategiensFel`, `METODENS_STRATEGIKORT` och `strategikortensFel` (en metods fält strategikort), `strategikortetsFil`, `STRATEGIKORTEN_ALLA` och `metodensStrategikort` | Verktyget Strategier (sajtens K-699): reglerna för en strategi som metodriggen skriver och ritar och sajten sätter som kort i strukturkortets form: framsidans mening, berättelsens tre bilder med rubrik och utfall, handlingens tre led med ikon, insikten, Så gör du i tre eller fyra steg, det som avgör (När den passar eller Undvik), minnets bild i två eller tre delar, och för en strategi som visas källorna och fyra förslag i läsning, skrivning, matematik och NO, SO och teknik. Riggen prövar varje strategi med `strategiensFel` före leveransen. Formen och fälten står i sajtens svar till riggen, `C:/metodrigg/out/strategier/FRAN-SAJTEN.md` |
| `undervisningsmetod.js`: `LAGRETS_VAR`, `delensMinuter`, `lagretAv`, `lagretsSkala`, `lagretsSkalaHtml`, `stalletsTid`, `lagretsMening` och `lagretsFel` | Lagret i lärarens lektion i slaget strategier (riggens standard, avsnitt 7 och 16; sajtens K-739): lärarens lektion är ramen (`ram: true`), ställena står i början, mitt i eller i slutet (`var`), lektionen har sin längd (`tidsschema.minuter`) och varje vecka sina ställen (`progression.rader[].stallen`). Sajten ger värdena som argument för en metod som riggen ännu inte har öppnat. Remsan i del 2 och veckorna i Lär dig metoden ritar samma skala |
| `undervisningsmetod.js`: `lagretsNya` | Ställena som är nya i en vecka mot veckan före i planen, som Lär dig metoden märker Ny |
| `plan.js`: `MINA_LEKTIONER`, `inlagdaFragan`, `vaxlaInlagt`, `klassensEtikett`, `stallenasTabell` och `STALLENAS_TABELL` | Svaren i veckans stund i ett lager (sajtens K-741): i vilka lektioner ställena kom in, med lärarens klasser eller Mina lektioner, i följdens fält `inlagt`, och tabellen Lektionerna med ställena i sammanställningen |
| `saker.js`: `sakensFormer`, `sakdelar`, `olankadeSaker` | Metodens saker i en text: namnen på bladen, korten, mallarna, testen och texterna i sina former, och spärren mot ett namn som ingen sak har. Sajten bygger listan över sakerna och deras adresser ur metodens fil; reglerna står i sajtens STIL.md under Hänvisningar |

## Metodens egna skattningar

En metod med ett eget instrument, som Gruppstärkande aktiviteters Lärarens skattning från 1 till 10 och bladet Vår grupp, gör det i Planera med metodens skala och vid metodens tillfällen (sajtens K-559; Niclas 2026-10-26: "Viktigt att det funkar som en egen modul du kan lägga in andra skattningar i på kommande metoder"). Delen slås på med fältet `plan.skattningar` i metodens fil och är borta utan det: en metod utan fältet ser ut som förut.

| Steg | Så gör du |
|---|---|
| 1. Uppföljningens rad | Instrumentet har en rad i metodens uppföljning med en tid i insatsens veckor, som `varje vecka`, `varannan vecka` eller `vecka 4`. Raden säger när och vad, och planen visar den |
| 2. Skalan, för gruppen | Metodens tabell, eller en rams översikt, där första kolumnen säger stegen och deras namn, som "9–10 · Mycket bra". Varje steg från första till sista har ett namn. Läraren som skattar sig själv (`vem: lararen`, Lär dig metoden) har en skala av två heltal, `{ fran: 1, till: 10 }`, och en tabell bara när stegen har namn |
| 3. Reglerna, när metoden har sådana | En rad i uppföljningen med `tid: "villkor"` för varje regel, med det läraren gör, och regelns ord i fältet: `nedåt 2 veckor i rad`, `under 7 i 4 veckor utan att stiga` eller `minst 7 i 4 veckor`. Veckorna räknas i följd: en vecka i planen utan kryss bryter följden, och ett lov är ingen vecka i planen |
| 4. Fältet | En rad i `plan.skattningar` med `namn` (bladets namn efter "Blad: "), `vem`, `rad` (uppföljningens rad, med dess text eller `id`), en valfri `text` (ett ordagrant citat ur metoden), för gruppen `skala` och `regler`, och för det eleverna fyller i en valfri `ram`, metodens ram som säger hur det görs, med stegen |
| 5. Proven | `npm run validera` |

I en metod med en elev, som Relationell vägledning, räknar läraren något om eleven varje vecka i stället för att skatta gruppen (`vem: eleven`; sajtens K-815; Niclas 2026-11-22: "Planera insatsen ska även digitalt kunna följa en elev som skattas varje vecka och får ett stapeldiagram likt Gruppstärkande aktiviteter har"). Raden i uppföljningen har tiden `varje vecka`. `antal` är en eller två saker som räknas, var och en med sitt namn, om antalet ska `ned` eller `upp` och metodens ord om vad det är, ur uppföljningens text. `fore` är uppföljningens rad före insatsen, när veckan före start också räknas. En regel är `uppåt 3 veckor i rad` eller `nedåt 3 veckor i rad`, med vilken sak den gäller och metodens mening i `text`, den strängaste först. Veckan före start är den första i följden, noll är ett antal, och en vecka som inte är räknad bryter den. `ram` är metodens ram om hur diagrammet läses, vars fält fälls ut under det.

```yaml
plan:
  skattningar:
    - namn: Svåra stunder vecka för vecka
      vem: eleven
      rad: Varje fredag
      fore: Före start
      antal:
        - { namn: Svåra stunder, mot: ned, text: "när eleven hamnade i affekt eller låste sig" }
        - { namn: Lösningar, mot: upp, text: "när eleven visade tecknet, gick till sin plats eller löste det med ord" }
      regler:
        - { om: uppåt 3 veckor i rad, antal: Svåra stunder, text: "Har de svåra stunderna ökat tre veckor i rad, …" }
      ram: Svåra stunder vecka för vecka
```

```yaml
plan:
  skattningar:
    - namn: Lärarens skattning
      vem: gruppen
      rad: Lärarens skattning varje vecka
      text: "Skatta i slutet av veckan, gärna direkt efter veckans sista pass."
      skala: { fran: 1, till: 10, tabell: Lärarens skattning }
      regler:
        - { om: nedåt 2 veckor i rad, rad: Linjen i Lärarens skattning nedåt två veckor i rad }
    - namn: Vår grupp
      vem: eleverna
      rad: Gruppreflektion varannan vecka
      text: "Ni gör gruppreflektionen varannan vecka, från vecka 2, direkt efter en aktivitet som gruppen redan kan och som tar omkring tio minuter."
      ram: Gruppreflektion
```

| Vem | Vad planen gör |
|---|---|
| `gruppen` | Läraren skattar gruppen med metodens skala vid Skatta gruppen i veckorna då metoden gör det, med stegens namn och, att fälla ut, tabellens beskrivning av varje steg. Det ersätter planens skattning av gruppen, så att gruppen har en skala, och elevernas 1–5 mot målet står hopfällda under. Linjen ritas med reglernas gränser streckade, en regel som gäller står under skalan och överst i rutan med passet veckan efter, och reglerna står under Vad linjen säger. Sammanställningen, avstämningen, utvärderingen, pdf:en och texterna läser linjen. Högst en per metod |
| `eleven` | I en metod med en elev räknar läraren det metoden säger, vid Räkna veckan: ett tryck per antal, 0 till 6 och Fler till 15, under vad som räknas med metodens ord. Veckan före start räknas under Före. Det ersätter skattningen mot målet. Diagrammet har en ruta staplar för varje antal på samma veckor, med riktningen i ord, veckan före start som en stapel med ram och dess nivå streckad, och Visa stort visar det för eleven och hemmet. En regel som gäller står vid talen och överst i rutan med passet veckan efter. Avstämningen, utvärderingen, sammanställningen, pdf:en och texterna läser räkningen, och utvärderingen jämför de två sista veckorna med veckan före start. Högst en per metod |
| `eleverna` | Eleverna fyller i metodens blad eller formulär själva, och planen tar inte emot svaren. Uppföljningens rad har en tid med datum, som `varannan vecka` eller `vecka 4`. Det tar tid i passet, så planen lägger det i veckans längsta pass efter lärarens tider, och i veckans sista när passen är lika långa. Med `minuter`, passets längd som det behöver, säger planen till i passet när det är kortare. I passet där metoden gör det står metodens text och ramens steg, som fälls ut, knapparna till bladets pdf och till formuläret (fältet `google` på bladet) med en mening om vad formuläret är (`formularetText`), och lärarens länkar till sin kopia och sin sammanställning, som bara sparas i webbläsaren och i planens fil |

Bort med delen: ta bort fältet. Uppföljningens rader står kvar och visas som förut, med reglerna under Håll koll på. Bygget stannar på en rad som metoden inte har, en tid utan veckor, en skala vars tabell inte säger varje steg, en regel som inte går att läsa eller vars rad inte är ett villkor, fler än en skattning av gruppen, ett namn som inget blad har och ett blad som eleverna fyller i utan formulär (`metodensSkattningar` och `planensDelarFel` här, som riggen också kör).

## Det eleven väljer

En metod där eleven väljer något med läraren som gäller i alla veckor, och övar det, har det i Planera insatsen (sajtens K-822; Niclas 2026-11-23 om tecknet och den lugna platsen i Relationell vägledning: "De två behöver också tidigt planeras och tränas i insatsen och i Planera insatsen"). Formen valdes ur en Sonnets och en Opus idéer: ett band i målets form överst i Före och i varje vecka, och en rad med en ring per gång i Veckans pass.

| Fält | Vad det är |
|---|---|
| `plan.valet.rubrik` | Namnet på metodens del i uppslagsverket, eller avsnittet, som förklarar valet. Bandets rubrik leder dit, och bygget stannar på en rubrik som metoden inte har |
| `plan.valet.nar` | Metodens mening om när det väljs, ordagrant. Bandet visar den när inget är valt |
| `plan.valet.senare` | Valfri: metodens mening om ett val som kommer senare. Bandet visar den i stället efter insatsens första vecka |
| `plan.valet.fraga` | Valfri: metodens fråga till eleven, ordagrant, som står där läraren skriver in |
| `plan.valet.falt` | Fältens namn, ett till fyra, som Tecknet, Den lugna platsen och Det som lugnar |
| `plan.ovning` | Övningen av det valda: `namn`, radens namn, `text`, metodens mening om övningen, `ganger`, gånger i veckan (1 till 5), `veckor`, veckor från valet (1 till 4), och valfritt `lov`, metodens mening om att öva igen efter ett lov. Kräver `plan.valet` |

Övningens veckor räknas från veckan då valet sparas, och från insatsens första vecka när det valdes före (`ovningensVeckor`), så att planen aldrig visar en övning av något som inte är valt. Med `lov` kommer övningen igen i veckan efter varje uppehåll i planens veckor. Metodens mening om övningen står under raden i varje vecka med övningen vars fokus inte redan säger den, och meningen om lovet i veckan efter ett lov. Det valda står i texten till åtgärdsprogrammet och i sammanställningen, och sammanställningen räknar övningens bockar, som "Öva tecknet: 3 av 4 gånger är bockade." (`ovningensRad`). Meningarna i `nar`, `senare`, `fraga`, `text` och `lov` prövas som planens andra citat (`planensCitatFel`).

## Det som kommer

Lösningsförslaget som eget blad (K-423) och texternas och faktatexternas databaser är gjorda i testversion 2. Sedan, i etapp 2, databasen som egen fil, omvandlingen mellan riggens ramar och posterna åt båda hållen, mallarnas register och steget att lyfta ut en mall ur en metod. Före etapp 2 för sajten och riggen ett samtal om modulen.
