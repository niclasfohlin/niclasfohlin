#!/usr/bin/env node
// Standardprovet (src/lib/standard/REGLER.md): standarden för databaser och mallar ska kunna flyttas till en modul som
// sajten och metodriggen delar, som wordparitet. Provet stoppar därför en import av astro:, node:, sajtens data eller
// kod utanför mappen, och prövar att funktionerna svarar som de ska. Körs i npm run validera.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const rot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const mapp = join(rot, 'src', 'lib', 'standard');
const fel = [];

// Det en fil importerar: import x from 'y', export … from 'y', import 'y' (utan from) och import('y'), med kommentarerna
// bortplockade (granskningen 2026-10-18: de två sista släpptes förut igenom).
const importer = (text) => {
  const kod = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  return [...kod.matchAll(/(?:import|export)\s[^'";]*?from\s+['"]([^'"]+)['"]|\bimport\s+['"]([^'"]+)['"]|\bimport\(\s*['"`]([^'"`]+)['"`]\s*\)/g)].map((m) => m[1] ?? m[2] ?? m[3]).filter(Boolean);
};
// Provet av provet: varje sätt att importera hittas, och en kommentar räknas inte.
const provImporter = [["import fs from 'node:fs';", 'node:fs'], ["import 'node:fs';", 'node:fs'], ["const x = await import('node:fs');", 'node:fs'], ["export { a } from 'astro:content';", 'astro:content'], ["import * as d from '../data/site';", '../data/site'], ["// import 'node:fs'", undefined], ['/* import("node:fs") */', undefined]];
for (const [kod, vantat] of provImporter) if (importer(kod)[0] !== vantat) fel.push(`importkontrollen ger ${JSON.stringify(importer(kod))} för ${kod}, inte ${vantat ?? 'ingenting'}`);

for (const f of readdirSync(mapp).filter((x) => /\.(js|d\.ts)$/.test(x))) {
  const text = readFileSync(join(mapp, f), 'utf8');
  for (const kalla of importer(text)) {
    if (/^(astro:|node:)/.test(kalla)) fel.push(`${f}: importerar ${kalla}; standarden ska gå att köra utan Astro och Node`);
    else if (kalla.startsWith('../') || /\/data\/|\.json$/.test(kalla)) fel.push(`${f}: importerar ${kalla}; det sajten vet ges som argument, och koden utanför mappen hör inte till standarden`);
    else if (!kalla.startsWith('./')) fel.push(`${f}: importerar paketet ${kalla}; ett beroende i standarden beslutas och skrivs i REGLER.md först`);
  }
}

const { delarnaAv, friTabellensPlats, hanvisadeMetodersFel, lagretsVagTillMandag, planerasNamn, planerasRad, relateradeAv, slagensOrd, utfallensGranser, undervisningsmetodensFel, EFFEKTENS_GRANSER, effektensSkala, platsenAv100, UNDERVISNINGSMETODENS_DELAR, delarnasText, laget, NIVAORD, NIVAERNAS_FORKLARING, bankensVal, bankensRutor, bankensValPassar, bankensValUr, BANKENS_LAGEN, spannUr, spannText, SYFTEN, ANVANDS_I, STODETS_GRUPPER, SVARIGHETENS_GRUPPER, svarighetensNiva, kostnadensNiva, SVARIGHETENS_ORD, KOSTNADENS_ORD, larandetIKort, lathundensSidor, MED_DIG_PA_VAGEN, forstaLektionensMinuter, meningarna, slugAv, UPPTAGNA_LED, innehallstaggar, postensRad, postFel, databasFel, hamtplan, fastaAntal, fohlinHanvisningar, mojligaUpplagg, faktaIFastForm, meningarI, bildtextFel, primaraOmraden, PRIMARA_REGELN, forstaLektionensForm, SLAGENS_FORM, veckansRubrik, vagenTillMandag, variantensAnkare, LARANDETS_OMRADEN, ARBETSLAGETS_MOTEN, arbetslagetsMoten, litenForsta, utanRadbrytning, metodensFilmnamn, FAKTANS_MATERIAL, OMRADENAS_RAD, STRUKTURENS_SLAG, strukturensFel, strukturensSumma, metodkortetsSumma, metodensVarianterFel, metodIVarianten, veckansAnkare, strukturkortensArk, strukturkortensFel, strukturernasTopplista, strukturnamnetI, strategiensFel, strategikortensFel, mening, rutinensRubrik, utfallsord, utfallensRegel, exempletsEtiketter, utfallensPar } = await import(pathToFileURL(join(mapp, 'index.js')).href);
const fall = [
  ['Två lösningar', 'tva-losningar'], ['Lärarens sida', 'lararens-sida'], ['Bas', 'bas'], ['Problem och lösning', 'problem-och-losning'],
  ['Café Über', 'cafe-uber'], ['  –Äpple, år 3–  ', 'apple-ar-3'], ['Venndiagrammet', 'venndiagrammet'], ['Ö', 'o'],
];
for (const [in_, ut] of fall) if (slugAv(in_) !== ut) fel.push(`slugAv("${in_}") ger "${slugAv(in_)}", inte "${ut}"`);
for (const led of ['lathund', 'skrivkort', 'aktiviteter', 'brainbreaks', 'problem', 'texter', 'faktatexter']) if (!UPPTAGNA_LED.includes(led)) fel.push(`UPPTAGNA_LED saknar ${led}`);
if (UPPTAGNA_LED.some((l) => slugAv(l) !== l)) fel.push('UPPTAGNA_LED har ett led som inte är skrivet som en adress');

// Innehållstaggarna: matematikens fem delar ur Lgr22, inga för ett ämne utan databas.
const matte = innehallstaggar('Matematik');
if (matte.map((t) => t.id).join(' ') !== 'taluppfattning algebra geometri sannolikhet-och-statistik samband-och-forandring') fel.push(`innehallstaggar('Matematik') ger ${matte.map((t) => t.id).join(', ')}`);
if (matte.find((t) => t.id === 'taluppfattning')?.lgr22 !== 'Taluppfattning och tals användning') fel.push('Taluppfattning har inte kursplanens rubrik');
if (innehallstaggar('Läsning').length !== 0) fel.push('Läsning har taggar utan en databas');

// Postens rad: den första meningen, inte en punkt i ett tal, och kortad vid ett ord.
const rader = [
  ['Fyra påsar med äpplen står på bänken. I påsarna finns 25 äpplen tillsammans.', 'Fyra påsar med äpplen står på bänken.'],
  ['Ett glas kostar 2.5 kr. Sedan köper hon två.', 'Ett glas kostar 2.5 kr.'],
  ['Vem betalar mest? Ordna köpen.', 'Vem betalar mest?'],
  ['Utan punkt', 'Utan punkt'],
];
for (const [in_, ut] of rader) if (postensRad(in_) !== ut) fel.push(`postensRad("${in_}") ger "${postensRad(in_)}", inte "${ut}"`);
const lang = postensRad(`${'ord '.repeat(60)}slut.`);
if (lang.length > 122 || !lang.endsWith(' …')) fel.push(`postensRad kortar inte en lång mening vid ett ord: "${lang}"`);

// En post i rätt form har inga fel, och fel form ger fel.
const del = (namn, fil, sidor, byte) => ({ adress: `/stodundervisning/${namn}.pdf?v=0123abcd`, byte, kalla: [{ fil, sidor }] });
const post = (id, nr, sidor) => ({
  id, niva: 'Bas', nr, titel: `Problem ${nr}`, rad: 'En mening.', taggar: ['Algebra'], sida: `/stodundervisning/metoden/${id}`, losning: `/stodundervisning/metoden/${id}#blad-2`,
  bild: { adress: '/stodundervisning/metoden-pabordet-1.svg?v=0123abcd', alt: 'En bild.' },
  utskrift: { post: del(`metoden-${id}-problemet`, 'metoden-problem-bas', [nr - 1], 150000), med: del(`metoden-${id}`, 'metoden-problem-bas-med', sidor, 440000) },
});
const ratt = [post('bas-1', 1, [1, 2, 3]), post('bas-2', 2, [4, 5, 6])];
const radFel = databasFel(ratt, matte);
if (radFel.length) fel.push(`databasFel för poster i rätt form: ${radFel.join('; ')}`);
if (!postFel({ ...ratt[0], taggar: ['Bråk'] }, matte).some((f) => f.includes('innehållstaggen'))) fel.push('postFel släpper en tagg som inte finns');
if (!postFel({ ...ratt[0], taggar: ['Algebra', 'Bråk'] }, matte).some((f) => f.includes('"Bråk"'))) fel.push('postFel släpper en andra tagg som inte finns');
if (!postFel({ ...ratt[0], taggar: undefined }, matte).some((f) => f.includes('saknas'))) fel.push('postFel släpper en post utan tagg i en databas med taggar');
if (postFel({ ...ratt[0], taggar: ['Algebra', 'Geometri'] }, matte).length) fel.push('postFel stoppar en post med två taggar som finns');
if (postFel({ ...ratt[0], bild: undefined }, matte).length) fel.push('postFel stoppar en post utan bild, som en lästext');
if (!postFel({ ...ratt[0], bild: { adress: '/x.svg', alt: '' } }, matte).some((f) => f.includes('textalternativ'))) fel.push('postFel släpper en bild utan textalternativ');
if (!postFel({ ...ratt[0], id: 'problem' }, matte).length) fel.push('postFel släpper ett id som är ett reserverat led');
if (!databasFel([ratt[0], ratt[0]], matte).some((f) => f.includes('två gånger'))) fel.push('databasFel släpper ett id som finns två gånger');
if (!databasFel([ratt[1], ratt[0]], matte).some((f) => f.includes('ordning'))) fel.push('databasFel släpper nummer som inte står i ordning');

// Hämtplanen: källfilen en gång när den är mindre än posternas egna pdf:er, annars posternas.
const filer = { 'metoden-problem-bas': { adress: '/stodundervisning/metoden-problem-bas.pdf?v=11111111', byte: 205000 }, 'metoden-problem-bas-med': { adress: '/stodundervisning/metoden-problem-bas-med.pdf?v=22222222', byte: 1200000 } };
const ett = hamtplan([{ id: 'bas-1', u: ratt[0].utskrift.post }], filer);
if (ett.hamta.length !== 1 || ett.hamta[0].adress !== ratt[0].utskrift.post.adress || ett.sidor[0].index !== null) fel.push('hamtplan hämtar inte postens egen pdf för ett problem');
const tva = hamtplan(ratt.map((p) => ({ id: p.id, u: p.utskrift.post })), filer);
if (tva.hamta.length !== 1 || tva.hamta[0].adress !== filer['metoden-problem-bas'].adress || tva.sidor.map((x) => x.index?.join()).join('|') !== '0|1' || tva.byte !== 205000) fel.push(`hamtplan hämtar inte nivåns fil en gång för två problem: ${JSON.stringify(tva)}`);
const med = hamtplan(ratt.map((p) => ({ id: p.id, u: p.utskrift.med })), filer);
if (med.hamta.length !== 2 || med.byte !== 880000) fel.push(`hamtplan hämtar inte posternas egna pdf:er när de är mindre än källfilen: ${JSON.stringify(med)}`);

// Spärren mot fasta antal av en databas poster (K-450).
const ord = ['texter', 'texterna', 'problem', 'problemen'];
const traffar = [['på varje nivå tjugofem texter med frågor', 1], ['fem på varje nivå', 1], ['trettio nya problem', 1], ['tre teman', 1],
  ['två eller tre texter i veckan', 0], ['vecka 6–8 klassens texter', 0], ['Läs en text', 0]];
for (const [t, n] of traffar) { const f = fastaAntal(t, ord, ['teman']); if (f.length !== n) fel.push(`fastaAntal("${t}") ger ${JSON.stringify(f)}`); }

// Hänvisningarna till Niclas Fohlins böcker (K-459): formerna som metoderna har, och det som inte är en hänvisning.
const hanv = [
  ['Gruppstärkande ledarskap (Fohlin och Wilson, 2023).', [['Fohlin och Wilson, 2023', 2023, false]]],
  ['(Pearson och Gallagher, 1983; Fohlin och Wilson, 2025)', [['Fohlin och Wilson, 2025', 2025, false]]],
  ['Fohlin och Wilson (2025) visar', [['Fohlin och Wilson (2025)', 2025, false]]],
  ['Fohlin och Wilson, Skriv! (utkommer 2027)', [['Fohlin och Wilson, Skriv! (utkommer 2027)', 2027, true]]],
  ['Fohlin m.fl., Grundbok i kooperativt lärande (2017)', [['Fohlin m.fl., Grundbok i kooperativt lärande (2017)', 2017, false]]],
  ['© Niclas Fohlin, niclasfohlin.se', []],
  ['Lisa Fohlin (2020)', []],
  // Granskningen 2026-10-19: Fohlin efter en annan, Lisa Fohlin som medförfattare, "se" före och sidan efter, & i HTML,
  // och en källförteckning där titeln inte får gå över ett meningsslut.
  ['Wilson och Fohlin (2025) visar.', [['Wilson och Fohlin (2025)', 2025, false]]],
  ['(Fohlin, Fohlin och Wilson, 2020)', [['Fohlin, Fohlin och Wilson, 2020', 2020, false]]],
  ['(se Fohlin och Wilson, 2023, s. 45)', [['Fohlin och Wilson, 2023', 2023, false]]],
  ['(Fohlin &amp; Wilson, 2023; Fohlin, 2026)', [['Fohlin &amp; Wilson, 2023', 2023, false], ['Fohlin, 2026', 2026, false]]],
  ['Fohlin och Wilson. Elbow (1973) visar.', []],
];
for (const [t, vantat] of hanv) {
  const f = fohlinHanvisningar(t).map((h) => [h.text, h.ar, h.utkommer]);
  if (JSON.stringify(f) !== JSON.stringify(vantat)) fel.push(`fohlinHanvisningar("${t}") ger ${JSON.stringify(f)}`);
}
const lisa = fohlinHanvisningar('Fohlin, Fohlin och Wilson (2020)')[0]?.medforfattare;
if (JSON.stringify(lisa) !== '["Fohlin","Wilson"]') fel.push(`fohlinHanvisningar läser medförfattarna i "Fohlin, Fohlin och Wilson (2020)" som ${JSON.stringify(lisa)}`);

// Uppläggen ur faktarutans tid (K-463): metodernas former, och de svåra formuleringarna ur granskningen.
const upplaggFall = [
  ['30 minuter per pass, tre till fem pass i veckan', 'intensivtraning'], ['10–15 minuter per pass, varje dag eller minst tre gånger i veckan', 'intensivtraning'],
  ['20 minuter i skolan och 20 hemma per pass, vanligtvis fyra dagar i veckan', 'intensivtraning'], ['60 minuter per pass, två pass i veckan', 'lektionsupplagg'],
  ['30 minuter per pass, två till tre pass i veckan', 'lektionsupplagg,aterkommande-pass'], ['Cirka 20 minuter per pass, ett samtal i veckan', 'aterkommande-pass'],
  ['10–40 minuter per pass, en eller två gånger i veckan', 'aterkommande-pass'], ['45 minuter en gång i veckan', 'lektionsupplagg'],
  ['30 minuter tre gånger i veckan', 'intensivtraning'], ['10 till 40 minuter per pass, en eller två gånger i veckan', 'aterkommande-pass'],
  ['15 minuter dagligen', 'intensivtraning'], ['60 min per pass, två pass i veckan', 'lektionsupplagg'], ['20 minuter per pass, under sex veckor med tre pass i veckan', 'intensivtraning'],
];
for (const [tid, vantat] of upplaggFall) if (mojligaUpplagg(tid).join(',') !== vantat) fel.push(`mojligaUpplagg("${tid}") ger ${mojligaUpplagg(tid).join(',') || 'inget'}, inte ${vantat}`);

// Metodkortets ruta i fast form (K-465): metodernas egna formuleringar.
const faktaFall = [
  [{ grupp: 'Två till sex elever', tid: '30 minuter per pass, tre pass i veckan', period: 'Fem veckor' }, '2–6 elever|30 min|3 pass/vecka|5 veckor'],
  [{ grupp: 'Från fyra elever till en hel klass', tid: '10–40 minuter per pass, en eller två gånger i veckan', period: 'Tolv veckor eller mer, så länge gruppen behöver det' }, '4 elever–klass|10–40 min|1–2 pass/vecka|12+ veckor'],
  [{ grupp: '2–12 elever', tid: '60 minuter per pass, två pass i veckan och ett tredje när det går', period: 'Högst en vecka, tre till fem pass' }, '2–12 elever|60 min|2–3 pass/vecka|högst 1 vecka'],
  [{ grupp: 'En till fyra elever', tid: '20 minuter i skolan och 20 hemma per pass, vanligtvis fyra dagar i veckan', period: 'Sex veckor för varje kurs' }, '1–4 elever|20 min + 20 hemma|4 pass/vecka|6 veckor per kurs'],
  [{ grupp: 'Två till åtta elever, eller en hel klass', tid: '10–15 minuter per pass, varje dag eller minst tre gånger i veckan', period: 'Åtta till tolv pass i följd' }, '2–8 elever|10–15 min|3–5 pass/vecka|8–12 pass'],
];
for (const [d, vantat] of faktaFall) { const f = Object.values(faktaIFastForm(d)).join('|'); if (f !== vantat) fel.push(`faktaIFastForm(${JSON.stringify(d)}) ger ${f}, inte ${vantat}`); }
// Undervisningsmetodernas tid: lektioner, och ett lägsta tal med minst (riggens standard, avsnitt 7 och 18).
const lektionsfall = [
  [{ tid: '40 minuter per lektion, minst tre lektioner i veckan', period: 'Fyra veckor att komma igång' }, '|40 min|minst 3 lektioner/vecka|4 veckor'],
  [{ tid: '50 minuter per lektion, tre till fem lektioner i veckan', period: 'Sex veckor att komma igång' }, '|50 min|3–5 lektioner/vecka|6 veckor'],
  // Ordfogen som riggen sätter efter strecket i ett spann (Jonas, kall läsare 2026-11-08: kortet sa 12 min, metoden 2–12 min).
  [{ grupp: '2–\u20606 elever', tid: '2–\u206012 min i din lektion, minst två lektioner i veckan', period: '4–\u20606 veckor' }, '2–6 elever|2–12 min|minst 2 lektioner/vecka|4–6 veckor'],
];
if (faktaIFastForm({ tid: '40 minuter per lektion, minst tre lektioner i veckan' }, { passen: '' }).ofta !== 'minst 3/vecka') fel.push('faktaIFastForm utan ord för passen ger inte "minst 3/vecka"');
for (const [d, vantat] of lektionsfall) { const f = Object.values(faktaIFastForm(d, { passen: 'lektioner' })).map((x) => x ?? '').join('|'); if (f !== vantat) fel.push(`faktaIFastForm(${JSON.stringify(d)}, lektioner) ger ${f}, inte ${vantat}`); }

// Ett namns första ord ensamt (K-749; Niclas 2026-11-08: "Vad då rutan?"): en del som säger rutan innan den har sagt Rutan på
// tavlan stoppas, hela namnet först i delen går igenom, och ett allmänt ord som bladet prövas inte. Prövat åt båda hållen.
{
  const { namnetsForstaOrdFel } = await import('../src/lib/standard/index.js');
  const ramar = { ramar: [{ rubrik: 'Rutan på tavlan', text: ['Rutan har fyra fält.'] }, { rubrik: 'Bladet till Mötas', text: ['Skriv ut bladet.'] }] };
  const utan = namnetsForstaOrdFel({ ramar, steg: { rader: [{ namn: 'Stanna och skriv', vad: 'Mitt i fyller du i rutan.' }] } });
  const med = namnetsForstaOrdFel({ ramar, steg: { rader: [{ namn: 'Stanna och skriv', vad: 'Mitt i fyller du i Rutan på tavlan.', gor: ['Läs rutan högt.'] }] }, stod: { rader: [{ text: 'Följ stegen på bladet.' }] } });
  if (utan.length !== 1 || !utan[0].startsWith('steg.rader[0] säger "rutan"') || med.length) fel.push(`namnetsForstaOrdFel ger fel svar: ${JSON.stringify([utan, med])}`);
  // Stödundervisningens namn (K-770): namnet står före kommat, och två namn med samma första ord är versioner av en sak,
  // så ordet får stå ensamt.
  const stod = { ramar: [{ rubrik: 'Inbjudan till läsaren, vecka 10: Boksläppet' }, { rubrik: 'Frågekorten i fyra steg' }, { rubrik: 'Frågekorten i sex steg' }] };
  const stodFel = namnetsForstaOrdFel({ ramar: stod, steg: { rader: [{ namn: 'Boksläppet', vad: 'Läs Inbjudan högt och lägg fram frågekorten.' }] } });
  if (stodFel.length !== 1 || !/säger "Inbjudan" innan delen har sagt Inbjudan till läsaren:/.test(stodFel[0])) fel.push(`namnetsForstaOrdFel läser Stödundervisningens namn fel: ${JSON.stringify(stodFel)}`);
}
// Lärarens frågor i båda bankerna (K-775): tre till sex, minst två Får jag och ett hinder, frågetecken och svaret högst 220
// tecken. En hel lista går igenom, och varje fel stoppas för sig.
{
  const { lararensFragorFel } = await import('../src/lib/standard/index.js');
  const q = (fraga, svar = 'Gör så här.') => ({ fraga, svar });
  const hel = [q('Får jag korta passet?'), q('Får jag byta text?'), q('Hur hinner jag?')];
  const fall = [
    [hel, 0],
    [hel.slice(0, 2), 2],
    [[q('Får jag a?'), q('Får jag b?'), q('Får jag c?')], 1],
    [[q('Får jag a?'), q('Hur b?'), q('Hur c?')], 1],
    [[...hel.slice(0, 2), q('Hur hinner jag')], 1],
    [[...hel.slice(0, 2), q('Hur hinner jag?', 'x'.repeat(221))], 1],
  ];
  for (const [fragor, n] of fall) {
    const f = lararensFragorFel({ lararensFragor: { fragor } });
    if (f.length !== n) fel.push(`lararensFragorFel gav ${f.length} fel i stället för ${n}: ${JSON.stringify(f)}`);
  }
  if (lararensFragorFel({}).length) fel.push('lararensFragorFel ger fel på en metod utan fältet');
}
// Stödmetodens sida (K-767; andra ögat 2026-11-14): ett namn som bara är ett huvudord i bestämd form, i grundform eller inget,
// och ett citat som slutar en mening bara när sidan ber om det, så att planen och Lär dig metoden länkar som förut.
{
  const { arBaraHuvudord, sakdelar } = await import('../src/lib/standard/index.js');
  const svar = ['Planen', 'Inbjudan', 'Lapparna', 'Ljudkollen', 'Mitt mål'].map((n) => arBaraHuvudord(n));
  if (JSON.stringify(svar) !== JSON.stringify(['bestamd', 'grundform', 'bestamd', false, false])) fel.push(`arBaraHuvudord ger fel svar: ${JSON.stringify(svar)}`);
  const saker = [{ namn: 'Läsaren', former: ['Läsaren'], versal: true }];
  const text = 'Säg bara ”Gör det som står.” Läsaren gör ett steg i taget, och bladet Läsaren ligger kvar.';
  const lankade = (o) => sakdelar(text, saker, o).filter((x) => x.sak !== undefined).length;
  if (lankade({ citat: true }) !== 1 || lankade() !== 2) fel.push(`sakdelar läser citatet som slutar en mening fel: ${lankade({ citat: true })} med och ${lankade()} utan`);
}
// Undervisningsmetoderna (K-621): utfallens gränser som riggens standard räknar dem, och delarnas ordning och text.
for (const [n, vantat] of [[28, '5|6-13|14'], [22, '4|5-10|11'], [25, '5|6-12|13'], [5, '1|2-2|3']]) { const g = utfallensGranser(n); const f = `${g.nastanAlla}|${g.deFlesta.join('-')}|${g.halften}`; if (f !== vantat) fel.push(`utfallensGranser(${n}) ger ${f}, inte ${vantat}`); }
// Effektens skala: texten säger gränserna ur konstanten, och andra kolumnen börjar vid Cohens 0,2 (Niclas 2026-10-30).
{
  const t = effektensSkala().text.join(' ');
  for (const v of ['plats 54 vid 0,10', 'plats 58 vid 0,20', 'plats 66 vid 0,40', '0,05 en måttlig och 0,20 en stor', '0,20 måttlig och 0,40 stor'])
    if (!t.includes(v)) fel.push(`effektensSkala säger inte "${v}"`);
  // Skalans källor står på en egen rad med hela referensen och doi, och inte som hänvisningar i texten (riggens punkt 19, K-645).
  const kallor = effektensSkala().kallor ?? [];
  if (/\(Kraft|Cheung/.test(t) || kallor.map((x) => x.namn).join('|') !== 'Kraft (2020)|Cheung och Slavin (2016)' || kallor.some((x) => !/^10\.\d{4}\//.test(x.doi) || !x.text.includes(x.namn.replace(/ \(\d{4}\)$/, '').split(' och ')[0]))) fel.push('effektensSkala har inte skalans två källor på en egen rad, Kraft (2020) och Cheung och Slavin (2016) med doi, och inga hänvisningar i texten');
  if ([0, 0.2, 0.4, 0.8, -0.2].map(platsenAv100).join() !== '50,58,66,79,42') fel.push('platsenAv100 ger inte 50, 58, 66, 79 och 42 för 0, 0,2, 0,4, 0,8 och −0,2');
  if (EFFEKTENS_GRANSER.andra.mattlig !== 0.2 || EFFEKTENS_GRANSER.stora.stor !== 0.2) fel.push('EFFEKTENS_GRANSER har inte gränserna 0,20 för måttlig i andra studier och 0,20 för stor i stora försök');
}
// Bankens filter: stödets grupp efter staplarna, och inget område utan nivå i en grupp (K-642).
{
  const v = bankensVal({ syfte: ['nytt', 'okant'], slag: 'strukturer', profil: { svarighet: { lara: 2, karnan: 2, stod: 1, tid: 2 }, evidens: { larande: { tillforlitlighet: 'hog', effekt: 'stor' }, lasning: { niva: 'anekdotiskt', motivering: 'x', kallor: ['a', 'b'] }, skrivning: { tillforlitlighet: 'mattlig', effekt: 'liten' }, matematik: { tillforlitlighet: 'hog', effekt: 'ingen' }, socialt: { niva: 'inte-studerat', motivering: 'x' } } } });
  if (JSON.stringify(v) !== JSON.stringify({ syfte: ['nytt'], anvands: 'strukturer', svarighet: 'latt', stod: { larande: 'starkt', lasning: 'svagt', skrivning: 'medel', matematik: null, socialt: null } })) fel.push(`bankensVal ger ${JSON.stringify(v)}`);
  if (bankensVal({ slag: 'strategier', tid: '12 minuter i din lektion, minst två lektioner i veckan' }).anvands !== 'strukturer' || bankensVal({ slag: 'strategier', tid: 'Din lektion, 45 minuter' }).anvands !== 'strategier') fel.push('bankensVal: ett lager med minuter i lektionen används i delar av lektionen, och ett lager över hela lektionen i alla lektioner');
  if (SYFTEN.length !== 5) fel.push('SYFTEN har inte fem syften');
  // Reglagens ordning, från lite till mycket, som banken visar lägena i.
  if (Object.values(ANVANDS_I).join() !== 'Delar av lektionen,Hela lektionen,Alla lektioner' || STODETS_GRUPPER.map((g) => g.namn).join() !== 'Svagt,Visst,Starkt' || SVARIGHETENS_GRUPPER.map((g) => g.namn).join() !== 'Lätt,Medelsvårt,Svårt') fel.push('reglagens lägen står inte från lite till mycket: ANVANDS_I, STODETS_GRUPPER eller SVARIGHETENS_GRUPPER');
  // Bankens rutor, prövade med 1, 3 och 30 metoder: en ruta bara när den skiljer metoderna åt, och Område och Stöd
  // tillsammans, när stödet skiljer metoderna åt i något område.
  const inte = { niva: 'inte-studerat' }, hog = { tillforlitlighet: 'hog', effekt: 'stor' }, lag = { tillforlitlighet: 'lag', effekt: 'liten' }, ingen = { tillforlitlighet: 'hog', effekt: 'ingen' };
  const metod = (syfte, slag, larande, lasning, sv) => bankensVal({ syfte, slag, profil: { svarighet: { lara: sv, karnan: sv, stod: sv, tid: sv }, evidens: { larande, lasning, skrivning: inte, matematik: inte, socialt: inte } } });
  const SYFTENA = SYFTEN.map((x) => x.id), SLAGEN = ['lektionsforlopp', 'strukturer', 'strategier'];
  const rutorna = [
    ['en metod', [metod(['nytt'], 'strukturer', hog, lag, 3)], { syfte: false, anvands: false, omrade: false, stod: false, svarighet: false }],
    // Tre metoder med samma slag och utan nivå i Läsning: Används i skiljer dem inte åt, men Lärande totalt gör det.
    ['tre metoder', [metod(['nytt'], 'strukturer', hog, ingen, 2), metod(['nytt', 'ova'], 'strukturer', lag, ingen, 3), metod(['ova'], 'strukturer', hog, ingen, 4)], { syfte: true, anvands: false, omrade: true, stod: true, svarighet: true }],
    // Trettio metoder med samma svårighet och Starkt i Lärande totalt: Stöd visas för Läsnings skull.
    ['trettio metoder', Array.from({ length: 30 }, (_, i) => metod([SYFTENA[i % 5]], SLAGEN[i % 3], hog, i % 2 ? lag : hog, 3)), { syfte: true, anvands: true, omrade: true, stod: true, svarighet: false }],
    ['trettio metoder med samma syfte i alla', Array.from({ length: 30 }, (_, i) => metod(['nytt', SYFTENA[1 + (i % 4)]], SLAGEN[i % 3], hog, hog, 1 + (i % 5))), { syfte: false, anvands: true, omrade: false, stod: false, svarighet: true }],
  ];
  for (const [namn, valen, vantat] of rutorna) { const r = bankensRutor(valen); if (JSON.stringify(r) !== JSON.stringify(vantat)) fel.push(`bankensRutor för ${namn} ger ${JSON.stringify(r)}, inte ${JSON.stringify(vantat)}`); }
  // Ett val passar: spannen med ändarna, hela banan som Alla med metoderna utan nivå, Stöd i valt område och utan område i
  // Lärande totalt, och ett tomt val är Alla.
  const sp = (fran, till = fran) => ({ fran, till });
  const passar = [[{}, true], [{ syfte: 'nytt', anvands: sp('strukturer'), svarighet: sp('latt') }, true], [{ stod: sp('medel', 'starkt') }, true],
    [{ omrade: 'lasning', stod: sp('medel', 'starkt') }, false], [{ omrade: 'lasning', stod: sp('svagt') }, true], [{ omrade: 'skrivning', stod: sp('svagt', 'medel') }, true],
    [{ omrade: 'matematik', stod: sp('svagt', 'medel') }, false], [{ omrade: 'matematik', stod: sp('svagt', 'starkt') }, true], [{ svarighet: sp('medel', 'svart') }, false],
    [{ anvands: sp('lektionsforlopp', 'strategier') }, false], [{ syfte: 'ova' }, false]];
  for (const [val, vantat] of passar) if (bankensValPassar(v, val) !== vantat) fel.push(`bankensValPassar(${JSON.stringify(val)}) ger ${!vantat}`);
  // Spannet i adressen: ett läge, två i ordning, och hela banan, ett omvänt spann eller ett okänt läge som Alla.
  const L = BANKENS_LAGEN.stod;
  if (L.join() !== 'svagt,medel,starkt' || BANKENS_LAGEN.svarighet.join() !== 'latt,medel,svart' || BANKENS_LAGEN.anvands.join() !== 'strukturer,lektionsforlopp,strategier') fel.push('BANKENS_LAGEN står inte i reglagens ordning');
  if (JSON.stringify([spannUr(L, 'medel-starkt'), spannUr(L, 'medel'), spannUr(L, 'svagt-starkt'), spannUr(L, 'starkt-medel'), spannUr(L, 'okant'), spannUr(L, '')]) !== JSON.stringify([sp('medel', 'starkt'), sp('medel'), null, null, null, null])
    || spannText(L, sp('medel')) !== 'medel' || spannText(L, sp('svagt', 'medel')) !== 'svagt-medel' || spannText(L, sp('svagt', 'starkt')) !== '' || JSON.stringify(bankensValUr({ stod: 'medel-starkt', omrade: 'lasning' })) !== JSON.stringify({ omrade: 'lasning', anvands: null, stod: sp('medel', 'starkt'), svarighet: null }))
    fel.push('spannUr, spannText eller bankensValUr läser inte spannet som adressen skriver det');
}
// Undervisningsmetodens fält: piloten har allt, och en fil med fel ger varje fel (sajtens K-627).
{
  const { parse } = await import('yaml');
  const pilot = parse(readFileSync(join(mapp, '..', '..', 'content', 'undervisningsmetoder', 'explicit-undervisning.yaml'), 'utf8'));
  const f0 = undervisningsmetodensFel(pilot);
  if (f0.length) fel.push(`undervisningsmetodensFel ger fel i piloten: ${f0.slice(0, 3).join('; ')}`);
  const trasig = structuredClone(pilot);
  trasig.inledning = [{ ['Det här är en mening som har ett kolon mitt i sig utan citattecken']: 'resten' }];
  trasig.profil.evidens.larande.kort = 'x'.repeat(81);
  trasig.progression.rader[0].fraga = 'Gick det';
  trasig.plan.skattningar[0].regler = [{ om: 'under 4 två veckor', rad: 'finns-inte' }];
  trasig.mal = 'Ett mål';
  trasig.hinder.kort = `Ett. Två. Tre ${'x'.repeat(220)}.`;
  const f1 = undervisningsmetodensFel(trasig).join(' | ');
  for (const v of ['kolon utan citattecken', 'fler än 80 tecken', 'frågetecken', 'inte är en rad i uppföljningen', 'i rad"', 'inget mål', 'hinder.kort har fler än 2 meningar', 'hinder.kort har fler än 220 tecken']) if (!f1.includes(v)) fel.push(`undervisningsmetodensFel fångar inte ${v}`);
  // Varianterna (K-836): metoden i en variant har variantens fält och metodens andra, och felen stannar på en första variant
  // med egna fält, en lektion som tidsschemat inte har, en uppföljningsrad som metoden inte har och ett stöd som inte citerar.
  {
    const citat = meningarna(pilot.inledning[0])[0];
    const med = structuredClone(pilot);
    med.varianter = [{ id: 'bas', namn: 'Bas', text: 'Metoden som den står.' }, { id: 'kort', namn: 'Kort', text: 'En kortare form.', checklista: { rubrik: 'Före första lektionen', punkter: ['Bestäm dagen.'] } }];
    med.plan.variantval = { text: citat, mer: pilot.tabeller?.[0]?.rubrik ?? pilot.tidsschema.rubrik };
    const fv = metodensVarianterFel(med);
    if (fv.length) fel.push(`metodensVarianterFel ger fel i en metod med rätt varianter: ${fv.slice(0, 3).join('; ')}`);
    if (metodIVarianten(med, 'kort').checklista.punkter[0] !== 'Bestäm dagen.' || metodIVarianten(med, 'kort').tid !== med.tid) fel.push('metodIVarianten lägger inte variantens fält över metodens');
    if (metodIVarianten(med, 'bas') !== med || metodIVarianten(med, 'finns-inte') !== med) fel.push('metodIVarianten ger inte metoden själv för den första varianten och ett okänt id');
    // En variant med egna veckor har bara sina egna rutiner och pass (andra ögat 2026-12-02, nr 1), och en variant utan egna veckor
    // har metodens. Veckans ankare har variantens id först i variantens egna veckor.
    const egnaVeckor = structuredClone(med);
    egnaVeckor.rutiner = { rubrik: 'Rutinerna', rader: [{ namn: 'En rutin', vecka: 1, vad: 'Gör så här.' }] };
    egnaVeckor.plan.passen = [{ nar: 'första lektionen', kort: 'Starten', text: 'Börja så här.' }];
    egnaVeckor.varianter[1].progression = structuredClone(med.progression);
    const iEgna = metodIVarianten(egnaVeckor, 'kort');
    if (iEgna.rutiner.rader.length || iEgna.rutiner.rubrik !== 'Rutinerna' || iEgna.plan.passen.length || iEgna.plan.skattningar !== egnaVeckor.plan.skattningar) fel.push('metodIVarianten ger en variant med egna veckor metodens rutiner eller pass, eller tappar planens andra fält');
    egnaVeckor.varianter[1].rutiner = { rubrik: 'Rutinerna', rader: [{ namn: 'Variantens rutin', vecka: 2, vad: 'Gör så här.' }] };
    egnaVeckor.varianter[1].utvardering = ['Variantens beslut.'];
    if (metodIVarianten(egnaVeckor, 'kort').plan.utvardering[0] !== 'Variantens beslut.') fel.push('metodIVarianten tar inte variantens utvärdering');
    delete egnaVeckor.varianter[1].utvardering;
    egnaVeckor.uppdrag = { forbered: { text: 'Metodens.', fragor: ['En fråga?'] } };
    egnaVeckor.varianter[1].uppdrag = { forbered: { text: 'Variantens.', fragor: [] } };
    egnaVeckor.varianter[1].material = ['Variantens material.'];
    const iUppdrag = metodIVarianten(egnaVeckor, 'kort');
    if (iUppdrag.uppdrag.forbered.text !== 'Variantens.' || iUppdrag.material[0] !== 'Variantens material.') fel.push('metodIVarianten tar inte variantens uppdrag och material');
    delete egnaVeckor.varianter[1].uppdrag; delete egnaVeckor.varianter[1].material;
    if (metodIVarianten(egnaVeckor, 'kort').rutiner.rader[0]?.namn !== 'Variantens rutin') fel.push('metodIVarianten tar inte variantens egna rutiner');
    delete egnaVeckor.varianter[1].progression; delete egnaVeckor.varianter[1].rutiner;
    if (metodIVarianten(egnaVeckor, 'kort').rutiner.rader.length !== 1 || metodIVarianten(egnaVeckor, 'kort').plan.passen.length !== 1) fel.push('metodIVarianten tar metodens rutiner och pass från en variant utan egna veckor');
    if (veckansAnkare(3) !== 'vecka-3' || veckansAnkare('3', 'aldre-med-yngre') !== 'aldre-med-yngre-vecka-3') fel.push('veckansAnkare ger inte veckans ankare på metodens sida');
    const trasiga = structuredClone(med);
    trasiga.varianter[0].tid = '10 minuter';
    trasiga.varianter[1].lektion = 'en lektion som inte finns';
    trasiga.varianter[1].uppfoljning = [{ id: 'finns-inte', nar: 'Vecka 8', tid: 'vecka 8', vad: 'Något.' }];
    trasiga.plan.variantval.text = 'Välj det som känns bäst för dig.';
    const ft = metodensVarianterFel(trasiga).join(' | ');
    for (const v of ['är metoden själv', 'inte är en variant i tidsschemat', 'byter uppföljningens rad', 'som inte står så i metoden']) if (!ft.includes(v)) fel.push(`metodensVarianterFel fångar inte "${v}": ${ft.slice(0, 200)}`);
    const utanStod = structuredClone(med); delete utanStod.plan.variantval;
    if (!metodensVarianterFel(utanStod).some((f) => f.includes('plan.variantval'))) fel.push('metodensVarianterFel fångar inte en metod med varianter utan stöd för valet');
  }
  const utanKort = structuredClone(pilot); delete utanKort.hinder.kort;
  if (!undervisningsmetodensFel(utanKort).some((f) => f.startsWith('hinder.kort saknas'))) fel.push('undervisningsmetodensFel fångar inte en metod utan hinder.kort');
  // Rutinens rubrik: bara namnet när det redan säger rutinen, och "Rutinen T-kortet" med namnets stora bokstav kvar.
  for (const [namn, o, ut] of [['Provet', {}, 'Rutinen provet'], ['T-kortet', {}, 'Rutinen T-kortet'], ['Parrutinen', {}, 'Parrutinen'], ['parrutinen', {}, 'Parrutinen'], ['Provet', { kolon: true }, 'Rutinen: Provet'], ['Parrutinen', { kolon: true }, 'Parrutinen']]) if (rutinensRubrik(namn, o) !== ut) fel.push(`rutinensRubrik("${namn}") ger "${rutinensRubrik(namn, o)}", inte "${ut}"`);
  // Utfallens gränser i par: 28 elever ger metodens egna tal, och ett par räknas aldrig halvt.
  for (const [n, ut] of [[28, '2,3,6,7'], [22, '2,3,5,6'], [31, '3,4,7,8']]) { const p = utfallensPar(n); if ([p.nastanAlla, ...p.deFlesta, p.halften].join() !== ut) fel.push(`utfallensPar(${n}) ger ${JSON.stringify(p)}, inte ${ut}`); }
  // Vad utfallens tal räknar läses ur metodens egen mening, och annars står det med fel.
  for (const [nastanAlla, ut] of [['Högst 5 av 28 elever i par utan ledtråd, alltså högst två par. Paren går vidare.', 'elever i par utan ledtråd'], ['Högst 5 av 28 med fel. Gå vidare.', 'med fel'], ['Högst två par utan ledtråd, högst 5 av 28.', 'utan ledtråd'], ['Nästan alla klarar det.', 'med fel']]) if (utfallsord({ nastanAlla }) !== ut) fel.push(`utfallsord("${nastanAlla}") ger "${utfallsord({ nastanAlla })}", inte "${ut}"`);
  // Regeln i ord (K-789): med fel som förut, och ett annat utfallsord står aldrig efter "är", där ett predikat som "svar håller
  // inte" inte går att läsa (Codex och andra ögat 2026-11-15). Prövat åt andra hållet med den gamla meningen.
  {
    const fel1 = (t) => /(?:^|\s)är (?:svar håller inte|tomma böcker|elever|utan )/.test(t) || !/avrundat nedåt\. Hälften eller färre kan när .* avrundat uppåt\.$/.test(t);
    if (!/har fel, avrundat nedåt/.test(utfallensRegel())) fel.push(`utfallensRegel() säger inte "har fel": ${utfallensRegel()}`);
    for (const ord of ['svar håller inte', 'tomma böcker', 'elever i par utan ledtråd', 'utan ett svar som håller']) if (fel1(utfallensRegel(ord))) fel.push(`utfallensRegel("${ord}") går inte att läsa: ${utfallensRegel(ord)}`);
    if (!fel1('Nästan alla kan när högst en av fem är svar håller inte, avrundat nedåt. Hälften eller färre kan när hälften eller fler är det, avrundat uppåt.')) fel.push('utfallensRegels prov släpper igenom den gamla meningen');
  }
  // Ämnesexemplets etiketter ur metodens egna ord (K-789): två namngivna led ger sina namn, och Felet, en rad utan led eller
  // med fler än två ger standardens etikett.
  for (const [egen, ut] of [
    ['Dagens ruta: tipset säger vem boken handlar om. Det som inte håller: tipset berättar slutet.', 'Dagens ruta och det som inte håller'],
    ['Fingret under. Dra ut ljuden. Säg ordet. Felet: paus mellan ljuden.', 'Innehållet och felet'],
    ['Höger: ta bollen. Vänster: hoppa. Upp: höger knä. Felet: hoppet från höger fot.', 'Innehållet och felet'],
    ['Frågan har många svar: Varför gör hon så? Felet: att svara med en händelse.', 'Innehållet och felet'],
    ['Vilken bild rimmar på hus? Hund kan visa att eleven lyssnar.', 'Innehållet och felet'],
  ]) if (exempletsEtiketter({ egen }).egen !== ut) fel.push(`exempletsEtiketter("${egen}") ger "${exempletsEtiketter({ egen }).egen}", inte "${ut}"`);
  // Inte sammanvägt gäller bara när något av de fyra ämnesområdena saknar nivå (Niclas 2026-11-06), och prövas åt båda hållen.
  const ejSammanvagt = structuredClone(pilot); ejSammanvagt.profil.evidens.larande = { niva: 'inte-sammanvagt', kort: 'Kort.', motivering: 'x' };
  ejSammanvagt.profil.evidens.lasning = { tillforlitlighet: 'mattlig', effekt: 'liten', motivering: 'x', kallor: [] };
  const sagerSammanvagt = (d) => undervisningsmetodensFel(d).some((f) => f.startsWith('profil.evidens.larande: Inte sammanvägt'));
  if (!sagerSammanvagt(ejSammanvagt)) fel.push('undervisningsmetodensFel släpper Inte sammanvägt när alla fyra ämnesområdena har en nivå');
  const saknarNiva = structuredClone(ejSammanvagt); saknarNiva.profil.evidens.skrivning = { niva: 'inte-studerat', motivering: 'x' };
  if (sagerSammanvagt(saknarNiva)) fel.push('undervisningsmetodensFel stoppar Inte sammanvägt fast Skrivning saknar nivå');
  // Faktarutans material har högst sex delar, som sajtens schema, så att riggens leveransprov ser samma regel (K-645).
  const sju = structuredClone(pilot); sju.material = [...pilot.material, ...Array.from({ length: FAKTANS_MATERIAL + 1 - pilot.material.length }, (_, i) => `del ${i}`)];
  if (FAKTANS_MATERIAL !== 6 || !undervisningsmetodensFel(sju).some((f) => f.startsWith(`material har ${FAKTANS_MATERIAL + 1} delar`))) fel.push('undervisningsmetodensFel fångar inte faktarutans material med fler än sex delar');
  // Filmernas namn: huvudfilmen och en för varje extrafilm (K-645: intaget tog förut bara två).
  if (metodensFilmnamn({ film: {}, filmer: [{ nr: 2 }, { nr: 3 }] }).join() !== 'film,film2,film3' || metodensFilmnamn({}).length) fel.push('metodensFilmnamn ger inte film, film2 och film3');
}
// Primär evidens (K-645, riggens punkt 12): högst två av de fyra områdena med den högsta nivån, minst Visst stöd, och alla som
// står helt lika i tillförlitligheten och effekten, så att ordningen aldrig väljer bort ett område.
{
  const v = (t, e) => ({ tillforlitlighet: t, effekt: e, motivering: 'x', kallor: ['a'] });
  const ev = (lasning, skrivning, matematik, socialt) => ({ larande: v('hog', 'stor'), lasning, skrivning, matematik, amnen: v('hog', 'stor'), socialt });
  const fall = [
    [ev(v('mattlig', 'liten'), v('mattlig', 'mattlig'), v('mattlig', 'mattlig'), v('mattlig', 'mattlig')), 'Skrivning|Matematik|Socialt'],
    [ev(v('lag', 'ingen'), v('mattlig', 'liten'), v('mattlig', 'mattlig'), v('lag', 'ingen')), 'Matematik'],
    [ev(v('hog', 'mattlig'), v('mattlig', 'stor'), v('mattlig', 'mattlig'), v('mattlig', 'mattlig')), 'Läsning|Skrivning'],
    [ev(v('lag', 'stor'), v('lag', 'stor'), v('mattlig', 'ingen'), { niva: 'inte-studerat', motivering: 'x' }), ''],
  ];
  for (const [e, vantat] of fall) if (primaraOmraden(e).join('|') !== vantat) fel.push(`primaraOmraden ger ${primaraOmraden(e).join(', ') || 'inget'}, inte ${vantat || 'inget'}`);
  if (!PRIMARA_REGELN.includes('står alla')) fel.push('PRIMARA_REGELN säger inte att alla som står lika står');
  if (!OMRADENAS_RAD.lasning.includes('engelska') || OMRADENAS_RAD.amnen !== 'SO, NO och teknik') fel.push('OMRADENAS_RAD säger inte att Läsning räknar engelska och moderna språk och Ämnen SO, NO och teknik');
}
// Slagens form och veckans rubrik (K-645): Första lektionen i ett lektionsförlopp och Den första hela lektionen i en metod med
// strukturer, och veckan med sitt led.
{
  const l = forstaLektionensForm({ slag: 'lektionsforlopp', forsta: { rubrik: 'Första lektionen' } });
  const s = forstaLektionensForm({ slag: 'strukturer', forsta: { rubrik: 'Första veckan' } });
  if (l.minuterna !== 'Minuterna' || l.din !== 'din första lektion' || s.minuterna !== 'Den första hela lektionen' || s.forlagan !== 'Den första hela lektionen, ifylld som exempel. Minuterna är hållpunkter.' || /grå/.test(s.forlagan)) fel.push('forstaLektionensForm ger inte minuternas rubrik, lektionen i en mening och raden ovanför förlagan, ifylld som exempel och utan det grå (G9), för båda slagen');
  {
    const poster = { stod: [{ id: 'a', data: { titel: 'A', omrade: 'Läsning' } }], metoder: [{ id: 'b', data: { titel: 'B' } }] };
    const r = relateradeAv({ relaterade: ['b', 'okand', 'a'] }, poster, () => 'F–9');
    if (r.map((x) => x.href).join() !== '/metoder/b,/stodundervisning/a' || r[0].meta !== 'Metoder · F–9' || r[1].meta !== 'Stödundervisning · Läsning · F–9' || relateradeAv({}, poster, () => '').length) fel.push('relateradeAv ger inte båda samlingarna i fältets ordning, utan det som inte är publicerat');
  }
  if (delarnaAv({ slag: 'strategier' })[1].namn !== 'Lagret' || delarnaAv({ slag: 'strukturer' })[1].namn !== 'Lektionen' || /\{minuter\}/.test(delarnaAv({ slag: 'strategier' })[1].rad)) fel.push('delarnaAv ger inte slaget strategier Lagret i del 2, och andra slag Lektionen');
  if (planerasNamn({ slag: 'strategier' }) !== 'Planering' || planerasNamn({ slag: 'lektionsforlopp' }) !== 'Planera lektionen' || planerasNamn({}) !== 'Planera lektionen') fel.push('planerasNamn ger fel rubrik för planeringen');
  for (const [namn, varde] of Object.entries(slagensOrd({ slag: 'strategier' }))) if (/planera (varje )?lektion/i.test(varde) && namn !== 'planeraRad') fel.push(`slagensOrd: strategier säger ${varde}`);
  if (slagensOrd({ slag: 'strategier' }).zon !== 'Lagret' || slagensOrd({ slag: 'strategier' }).bladetsBeslut !== 'Vägarna' || slagensOrd({ slag: 'strategier' }).kortet !== 'Din lektion' || slagensOrd({ slag: 'strategier', tid: '12 minuter i din lektion, minst två lektioner i veckan' }).kortet !== 'I din lektion' || slagensOrd({ slag: 'strategier', tid: 'Din lektion, 45 minuter' }).kortet !== 'Din lektion' ||slagensOrd({ slag: 'okant' }).zon !== 'Lektionen' || slagensOrd({ slag: 'strukturer' }).alla !== 'Alla elever visar') fel.push('slagensOrd ger fel ord för slaget');
  {
    const finns = { stod: new Set(['a', 'båda']), metoder: new Set(['b', 'båda']) };
    if (lagretsVagTillMandag({ slag: 'strategier', checklista: { punkter: ['Läs kortet.', 'Boka.'] }, tidsschema: { rader: [{ vad: 'Skriv tre rader.' }] } }) !== 'Läs kortet. Skriv tre rader.' || lagretsVagTillMandag({ slag: 'strategier', checklista: { punkter: ['Läs kortet.'] }, forsta: { text: ['Första gången två frågor.', 'Säg att det inte räknas.'] }, tidsschema: { rader: [{ vad: 'Skriv tre rader.' }] } }) !== 'Läs kortet. Första gången två frågor.' || lagretsVagTillMandag({ slag: 'strategier', checklista: { punkter: ['Läs kortet.'] }, lathund: { lektion: { text: 'Tre rader räcker.' } }, forsta: { text: ['Första gången två frågor.'] } }) !== 'Läs kortet. Tre rader räcker.' || lagretsVagTillMandag({ slag: 'lektionsforlopp', checklista: { punkter: ['Läs.'] } }) !== null) fel.push('lagretsVagTillMandag ska säga metodens egna fält i slaget strategier, med första lektionen före tidsschemat, och inget i andra slag');
    if (slagensOrd({ slag: 'strategier', checklista: { punkter: ['Läs lathunden. Under vecka 1 läser du Metoden.'] } }).lasning !== 'under vecka 1' || slagensOrd({ slag: 'strategier', checklista: { punkter: ['Välj ämnet.'] } }).lasning !== 'före första lektionen' || slagensOrd({}).lasning !== 'före första lektionen') fel.push('slagensOrd säger fel om när läraren läser delarna');
    if (slagensOrd({ slag: 'strategier' }).strukturkortVid !== 'efter' || slagensOrd({}).strukturkortVid !== 'fore') fel.push('slagensOrd säger fel om när Lär dig metoden tar upp strukturkorten');
    const mote2 = (slag) => arbetslagetsMoten({ slag, uppdrag: { rubrik: 'x' } }).moten.find((m) => m.id === 'mote-2').text[0];
    if (!mote2('strategier').startsWith('Ta med din planering') || !mote2('lektionsforlopp').startsWith('Ta med planeringsmallen med Efter lektionen ifylld')) fel.push('Möte 2 säger fel om vad läraren tar med');
    if (planerasRad({ slag: 'strategier', tidsschema: { rader: [{ vad: 'Skriv tre rader.' }] } }) !== 'Skriv tre rader.' || planerasRad({}) !== slagensOrd({}).planeraRad) fel.push('planerasRad ska läsa metodens rad i strategierna och annars slagets');
    if (hanvisadeMetodersFel({ relaterade: ['a', 'b'], passar: { metoder: ['b'] } }, finns).length || hanvisadeMetodersFel({}, finns).length) fel.push('hanvisadeMetodersFel stoppar en metod som finns');
    if (hanvisadeMetodersFel({ relaterade: ['okand'] }, finns).length !== 1 || hanvisadeMetodersFel({ relaterade: ['båda'] }, finns).length !== 1 || hanvisadeMetodersFel({ passar: { metoder: ['a'] } }, finns).length !== 1) fel.push('hanvisadeMetodersFel släpper igenom ett okänt id, ett id i båda samlingarna eller en valkarta till Stödundervisning');
    const pl = { progression: {} };
    if (friTabellensPlats({ plats: 'efter-inledning' }, pl) !== 'efter-inledning' || friTabellensPlats({ plats: 'efter-progression' }, pl) !== 'efter-progression' || friTabellensPlats({ plats: 'efter-progression' }, {}) !== 'bilaga-a' || friTabellensPlats({ plats: 'efter-grund' }, pl) !== 'bilaga-a' || friTabellensPlats({}, pl) !== 'bilaga-a') fel.push('friTabellensPlats tappar en fri tabell');
  }
  if (forstaLektionensForm({ slag: 'okant' }).namn !== SLAGENS_FORM.lektionsforlopp.forstaLektionen) fel.push('forstaLektionensForm ger inte ett okänt slag ett lektionsförlopps form');
  if (veckansRubrik({ vecka: '1', led: 'Klimatet', rubrik: 'Kamraten' }) !== 'Vecka 1, Klimatet: Kamraten' || veckansRubrik({ vecka: 2, rubrik: 'Paret' }) !== 'Vecka 2: Paret' || veckansRubrik({ vecka: '1', led: 'Jag gör', rubrik: 'Signalen' }, { vecka: false }) !== '1. Jag gör: Signalen') fel.push('veckansRubrik ger inte veckan med ledet, och utan ledet');
  if (litenForsta('T-kortet') !== 'T-kortet' || litenForsta('EPA') !== 'EPA' || litenForsta('Signalen') !== 'signalen') fel.push('litenForsta gör T-kortet, EPA eller Signalen fel');
  if (utanRadbrytning('Ping-pong-prat och 5 Återkoppling, 0–5 min och 3 · 4') !== 'Ping\u2011pong\u2011prat och 5\u00a0Återkoppling, 0–5 min och 3 · 4') fel.push('utanRadbrytning sätter inte hårda bindestreck och hårt mellanslag efter ett nummer, eller ändrar något annat');
}
if (UNDERVISNINGSMETODENS_DELAR.map((x) => x.nr).join('') !== '1234AB') fel.push('UNDERVISNINGSMETODENS_DELAR har inte delarna 1, 2, 3, 4, A och B i ordning');
{ const t = delarnasText(UNDERVISNINGSMETODENS_DELAR[1], { minuter: 40, amne: 'matematik', andra: 4 }); if (t.rad !== 'En lektion på 40 minuter, del för del.' || !t.text.includes('i matematik och i fyra andra ämnen')) fel.push(`delarnasText fyller inte i minuterna, ämnet och exemplen: ${t.rad} / ${t.text}`); }
{ const t = delarnasText(UNDERVISNINGSMETODENS_DELAR[2], { veckor: 4, progression: 'Metodens egen text.' }); if (!t.rad.includes('de första fyra veckorna') || t.text !== 'Metodens egen text.') fel.push(`delarnasText fyller inte i del 3: ${t.rad} / ${t.text}`); }

// Metodkortets nivåer (K-632, som riggens evidensen.md): tillförlitligheten sätter taket, låg utan effekt är Oklart, nivå 1
// med negativ effekt heter Negativ effekt, och ett läge eller värde som tabellen inte har är okänt.
const lagesfall = [
  // Anekdotiskt stöd är nivå 1, en stapel (K-641; Niclas 2026-10-30).
  [{ niva: 'anekdotiskt', motivering: 'x', kallor: ['a'] }, 'niva 1 Anekdotiskt stöd'],
  [{ tillforlitlighet: 'hog', effekt: 'stor' }, 'niva 5 Starkt stöd'], [{ tillforlitlighet: 'mattlig', effekt: 'stor' }, 'niva 4 Gott stöd'],
  [{ tillforlitlighet: 'hog', effekt: 'liten' }, 'niva 3 Visst stöd'], [{ tillforlitlighet: 'lag', effekt: 'mattlig' }, 'niva 2 Svagt stöd'],
  [{ tillforlitlighet: 'mattlig', effekt: 'ingen' }, 'niva 0 Inget påvisat stöd'], [{ tillforlitlighet: 'hog', effekt: 'negativ' }, 'niva 0 Negativ effekt'],
  [{ tillforlitlighet: 'lag', effekt: 'ingen' }, 'oklart Oklart'], [{ niva: 'inte-sammanvagt' }, 'inte Inte sammanvägt'], [undefined, 'inte Inte studerat'],
  [{ tillforlitlighet: 'hog', effekt: 'enorm' }, 'okand '], [{ niva: 'toString' }, 'okand '],
];
for (const [v, vantat] of lagesfall) { const l = laget(v); const f = `${l.slag}${l.slag === 'niva' ? ` ${l.niva}` : ''} ${l.ord}`; if (f !== vantat) fel.push(`laget(${JSON.stringify(v)}) ger "${f}", inte "${vantat}"`); }
if (!laget({ tillforlitlighet: 'hog', effekt: 'negativ' }).negativ || laget({ tillforlitlighet: 'hog', effekt: 'ingen' }).negativ) fel.push('laget markerar inte negativ effekt, eller markerar ingen effekt som negativ');
if (NIVAORD.length !== 6 || NIVAORD[0] !== 'Inget påvisat stöd' || NIVAORD[1] !== 'Anekdotiskt stöd' || SVARIGHETENS_ORD[3] !== 'Medelsvårt' || KOSTNADENS_ORD[2] !== 'Låg') fel.push('nivåernas ord går inte från Inget påvisat stöd (0) och Anekdotiskt stöd (1) till Starkt stöd (5)');
if (NIVAERNAS_FORKLARING.filter((x) => x.staplar !== null).map((x) => x.staplar).join() !== '5,4,3,2,1,0,0' || NIVAERNAS_FORKLARING.some((x) => !x.text)) fel.push('NIVAERNAS_FORKLARING har inte nivåerna 5 till 0, Negativ effekt med 0 och en text för varje');
for (const [s, vantat] of [[{ lara: 3, karnan: 3, stod: 3, tid: 3 }, 3], [{ lara: 1, karnan: 2, stod: 4, tid: 5 }, 4], [{ lara: 5, karnan: 1, stod: 5, tid: 1 }, 5], [{ lara: 2, karnan: 3 }, 3], [null, null]]) if (svarighetensNiva(s) !== vantat) fel.push(`svarighetensNiva(${JSON.stringify(s)}) ger ${svarighetensNiva(s)}, inte ${vantat} (den övre medianen)`);
for (const [k, vantat] of [[{ kop: 2, timmar: 13 }, 2], [{ kop: 1, timmar: 15 }, 3], [{ kop: 1, timmar: 4.9 }, 1], [{ kop: 4, timmar: 0 }, 4], [{ kop: 1, timmar: 80 }, 5]]) if (kostnadensNiva(k) !== vantat) fel.push(`kostnadensNiva(${JSON.stringify(k)}) ger ${kostnadensNiva(k)}, inte ${vantat}`);
if (larandetIKort({ kort: 'Kort.', motivering: 'Hög. Lång.' }) !== 'Kort.' || larandetIKort({ motivering: 'Måttlig tillförlitlighet, måttlig effekt. Stödet gäller små grupper (Fuchs m.fl., 2021).' }) !== 'Stödet gäller små grupper.') fel.push('larandetIKort tar inte kort först, eller tar inte bort hänvisningen ur motiveringen');

// Lathundens fyra sidor ur piloten (K-632): sidorna och delarna i riggens lathunds ordning, med samma meningar ur metoden.
{
  const { parse } = await import('yaml');
  const pilot = parse(readFileSync(join(mapp, '..', '..', 'content', 'undervisningsmetoder', 'explicit-undervisning.yaml'), 'utf8'));
  const sidor = lathundensSidor(pilot);
  const del = (s, id) => sidor.find((x) => x.id === s)?.delar.find((x) => x.id === id);
  if (sidor.map((s) => `${s.nr}${s.id}`).join(' ') !== '1metoden 2mandag 3planera 4veckorna') fel.push(`lathundensSidor ger sidorna ${sidor.map((s) => `${s.nr}${s.id}`).join(', ')}`);
  const fakta = del('metoden', 'fakta')?.rader ?? [];
  if (fakta.map((r) => r.namn).join('|') !== 'Lektionen|De första veckorna|Lärande totalt|Svårighet|Kostnad') fel.push(`lathundens fakta har raderna ${fakta.map((r) => r.namn).join(', ')}`);
  const totalt = fakta.find((r) => r.namn === 'Lärande totalt');
  if (totalt?.text !== laget(pilot.profil.evidens.larande).ord || totalt?.under !== pilot.profil.evidens.larande.kort) fel.push('Lärande totalt i lathunden har inte kortets ord och kommentaren larande.kort');
  const sv = fakta.find((r) => r.namn === 'Svårighet');
  if (sv?.text !== SVARIGHETENS_ORD[svarighetensNiva(pilot.profil.svarighet)] || sv?.niva !== svarighetensNiva(pilot.profil.svarighet)) fel.push('Svårighet i lathunden räknas inte som i metodkortet');
  if (del('metoden', 'karnan')?.kort.length !== pilot.karna.komponenter.length) fel.push('lathunden har inte ett kort per komponent i kärnan');
  if (del('metoden', 'svarast')?.text !== pilot.hinder.kort) fel.push('Det svåraste i lathunden är inte hinder.kort');
  { const utan = structuredClone(pilot); delete utan.hinder.kort; const t = lathundensSidor(utan)[0].delar.find((x) => x.id === 'svarast')?.text ?? ''; if (!pilot.hinder.text.startsWith(t) || !t || /\.\s/.test(t)) fel.push('utan hinder.kort är Det svåraste i lathunden inte den första meningen i hinder.text'); }
  const minuter = del('mandag', 'minuterna')?.delar ?? [];
  if (!minuter.length || minuter.some((x) => /min$/.test(x.tid)) || minuter[0]?.tid !== pilot.tidsschema.varianter.find((v) => v.nar === 'första lektionen').delar[0].tid.replace(/\s*min$/, '')) fel.push('lathundens minuter är inte första lektionens, utan "min"');
  // Du säger: rutinens repliker vid den första delen, och annars högst två av stegets fraser för samma del.
  const forstaMin = forstaLektionensMinuter(pilot);
  const stegFor = (fas) => pilot.steg.rader.find((s) => s.namn === fas);
  if (forstaMin.some((x, i) => x.fraser.length > (i === 0 ? 9 : 2) || (i > 0 && x.fraser.some((f) => !(stegFor(x.fas)?.fraser ?? []).includes(f))))) fel.push('forstaLektionensMinuter tar fraser som inte är stegets två första för delen');
  if (forstaLektionensMinuter({ steg: { rader: [{ namn: 'Provet', fraser: ['A'] }, { namn: 'Kontrasten', fraser: ['En minut själv.'] }] }, tidsschema: { varianter: [{ nar: 'första lektionen', delar: [{ fas: 'Kontrasten', tid: '9–11 min', fraser: ['Jag tänker högt.'] }] }] } })[0]?.fraser.join() !== 'Jag tänker högt.') fel.push('forstaLektionensMinuter säger inte delens egna fraser i varianten');
  if (!forstaMin[0]?.fraser.includes('1, 2, 3, visa!')) fel.push('forstaLektionensMinuter har inte rutinens repliker vid första lektionens start');
  if (minuter.map((x) => x.fraser.join('|')).join(' ') !== forstaMin.map((x) => x.fraser.join('|')).join(' ')) fel.push('lathundens minuter har inte samma fraser som forstaLektionensMinuter');
  if (sidor[1].delar.filter((x) => x.slag === 'rutin').length !== pilot.rutiner.rader.filter((r) => String(r.vecka) === '1').length) fel.push('lathunden har inte vecka 1:s rutiner, och bara dem');
  const blad = del('planera', 'bladet');
  if (blad?.plan !== pilot.forsta.plan || !blad.gra || blad.variant !== 'första lektionen') fel.push('lathundens tredje sida är inte första lektionens plan i grått');
  const utanForsta = structuredClone(pilot); delete utanForsta.forsta.plan; delete utanForsta.hinder;
  const blad2 = lathundensSidor(utanForsta)[2].delar[0];
  if (blad2?.gra || blad2?.plan?.mal !== pilot.amnesexempel.find((e) => e.huvud).plan?.mal) fel.push('utan förlaga är lathundens tredje sida inte huvudexemplets plan');
  if (lathundensSidor(utanForsta)[0].delar.some((x) => x.id === 'svarast')) fel.push('en metod utan hinder får en tom Det svåraste i lathunden');
  const glider = del('veckorna', 'glider')?.rader ?? [];
  const komponenter = new Set(pilot.fallgropar.rader.filter((r) => r.komponent && r.prova).map((r) => r.komponent));
  if (glider.length !== komponenter.size) fel.push(`Om det glider har ${glider.length} rader, inte en per komponent (${komponenter.size})`);
  // Fallgropen har komponentens nummer först, kärnans moment räknas upp och veckan har sitt led (riggens punkter 8–10, K-645).
  if (glider.some((r) => !/^[1-5] /.test(r[0]))) fel.push('Om det glider har inte komponentens nummer före fallgropen');
  if (del('metoden', 'karnan')?.kort.some((k) => / och .* och /.test(k.under))) fel.push('kärnans moment står med och mellan alla, inte med komma och och');
  if (del('veckorna', 'progression')?.rader[0][0] !== veckansRubrik(pilot.progression.rader[0], { vecka: false })) fel.push('lathundens veckor har inte veckans rubrik med ledet');
  if (del('mandag', 'forsta')?.rubrik !== pilot.forsta.rubrik) fel.push('lathundens andra sida har inte metodens rubrik på Första lektionen');
  const vagen = del('veckorna', 'med-dig')?.text ?? '';
  const vagensRader = MED_DIG_PA_VAGEN.map((id) => pilot.uppfoljning.rader.find((r) => r.id === id)?.vad).filter(Boolean);
  if (vagen !== vagensRader.join(' ')) fel.push('Med dig på vägen har inte uppföljningens rader i tidsordning');
  if (del('veckorna', 'progression')?.rader.length !== pilot.progression.rader.length) fel.push('lathundens fjärde sida har inte alla veckor');
  if (del('veckorna', 'hall-fast')) fel.push('Håll fast står i lathunden, men hör till del 4 på metodens sida');
  const stodet = pilot.uppfoljning.rader.find((r) => r.id === 'stodet').vad;
  if (del('veckorna', 'efter')?.text !== meningarna(stodet).slice(0, 2).join(' ')) fel.push('Efter de första veckorna har inte de två första meningarna i stodet');
  // Vägen till måndag (lagningen inför lanseringen, G1): i ett lektionsförlopp som förut, och i en metod med strukturer, där den
  // första hela lektionen kommer efter vecka 1, vecka 1 med metodens första mening, den korta formen med sina minuter, som
  // lathundens sida 2 visar, och veckorna för den hela lektionen.
  if (vagenTillMandag(pilot) !== null) fel.push('vagenTillMandag ger en väg i ett lektionsförlopp, där vägen till måndag är den första lektionen');
  const koop = parse(readFileSync(join(mapp, '..', '..', 'content', 'undervisningsmetoder', 'kooperativt-larande.yaml'), 'utf8'));
  // Metodernas egna filer i slaget strategier: Formativ bedömnings checklista säger "Under vecka 1 läser du" med hårt mellanslag,
  // och rutan till måndag säger lathundens första lektion, som rutan hänvisar till (kodgranskningen 2026-11-02, P1 nr 1 och 2).
  const formativ = parse(readFileSync(join(mapp, '..', '..', 'content', 'undervisningsmetoder', 'formativ-bedomning.yaml'), 'utf8'));
  if (slagensOrd(formativ).lasning !== 'under vecka 1') fel.push(`slagensOrd: Formativ bedömnings checklista säger under vecka 1, och Läs in dig säger ${slagensOrd(formativ).lasning}`);
  if (!lagretsVagTillMandag(formativ)?.includes(formativ.lathund.lektion.text)) fel.push('lagretsVagTillMandag säger inte lathundens första lektion i Formativ bedömning');
  const kv = vagenTillMandag(koop);
  const kort = koop.tidsschema.varianter.find((v) => v.nar === 'ett samarbete i en vanlig lektion');
  if (!kv || kv.vecka1 !== meningarna(koop.forsta.text[0])[0] || kv.kort?.nar !== kort.nar || kv.kort.ankare !== variantensAnkare(kort.nar) || kv.kort.minuter.map((x) => x.tid).join() !== kort.delar.map((x) => x.tid).join() || !/^i vecka.2 eller 3$/.test(kv.hel.nar)) fel.push(`vagenTillMandag i kooperativt lärande ger inte vecka 1, den korta formen och veckorna för den hela lektionen: ${JSON.stringify(kv)}`);
  const koopMin = lathundensSidor(koop)[1].delar.find((x) => x.id === 'minuterna');
  if (koopMin?.rubrik !== kv?.kort?.rubrik || koopMin?.delar.length !== kort.delar.length) fel.push('lathundens sida 2 i kooperativt lärande har inte den korta formens minuter (G1)');
  // Så syns lärandet i klassen (G10) och Till arbetslaget (G11) ur standardens rötter.
  if (LARANDETS_OMRADEN.socialt !== 'Det sociala' || (koop.larandet?.omraden ?? []).some((o) => !LARANDETS_OMRADEN[o.omrade])) fel.push('LARANDETS_OMRADEN har inte ett namn för varje område i Så syns lärandet i klassen, som Det sociala');
  const moten = arbetslagetsMoten(koop);
  if (!moten || moten.leder !== ARBETSLAGETS_MOTEN.leder || moten.moten.map((m) => m.rubrik).join('|') !== 'Möte 1, före första lektionen|Mellan mötena|Möte 2, i slutet av vecka 5' || moten.moten[2].text[0] !== `${slagensOrd(koop).taMed} ${ARBETSLAGETS_MOTEN.mote2Text}` || moten.moten[2].fragor.at(-1) !== ARBETSLAGETS_MOTEN.sistaFragan || moten.moten[2].fragor.length !== koop.uppdrag.reflektera.length + 1) fel.push(`arbetslagetsMoten ger inte riggens ordning och fasta text: ${JSON.stringify(moten?.moten.map((m) => m.rubrik))}`);
  if (arbetslagetsMoten({ slag: 'strategier', uppdrag: { text: 'T', taMed: 'Ta med grovplaneringarna.' } })?.moten[0].text[0] !== `Ta med grovplaneringarna. ${ARBETSLAGETS_MOTEN.mote2Text}`) fel.push('arbetslagetsMoten säger inte metodens egen mening om det ni tar med till Möte 2 (uppdrag.taMed)');
  if (arbetslagetsMoten({ uppdrag: { text: 'T' } })?.moten.map((m) => m.rubrik).join('|') !== ARBETSLAGETS_MOTEN.mote2UtanVecka || arbetslagetsMoten({}) !== null) fel.push('arbetslagetsMoten utan period och möten ger inte bara Möte 2 i slutet av de första veckorna, eller ger något utan uppdrag');
}

// Bildtexten (K-486): meningarna, med citat och förkortningar, och felen.
const meningsfall = [['Ett A4 per elev, att klippa isär. Eleverna lägger talet med korten i vecka 2.', 2], ['Läs ”Hej!” högt. Sedan t.ex. ”Vad tror du?” Klart.', 3],
  ['Siffrorna 1,2 och 0,8 står här, se s. 4.', 1], ['Jag hörde att du …', 1], ['Ett. Två. Tre. Fyra.', 4], ['', 0]];
for (const [t, n] of meningsfall) if (meningarI(t) !== n) fel.push(`meningarI("${t}") ger ${meningarI(t)}, inte ${n}`);
const bildfall = [
  [{ text: 'Ett A4 per elev, att klippa isär.', alt: 'Tjugofyra sifferkort.' }, { blad: true }, 0],
  [{ text: 'Ett A4 per elev, att klippa isär.' }, { blad: true }, 1],
  [{ text: 'Bilden visar bordet.' }, {}, 1],
  [{ text: 'Bild A till Lika och olika. Klipp isär bild A och bild B.' }, {}, 0],
  [{ text: 'Ett. Två. Tre. Fyra.' }, {}, 1],
  [{ text: 'x'.repeat(251) }, {}, 1],
  [{ text: 'x'.repeat(400) }, { visas: false }, 0],
];
for (const [b, o, n] of bildfall) { const f = bildtextFel(b, o); if (f.length !== n) fel.push(`bildtextFel(${JSON.stringify(b).slice(0, 60)}) ger ${JSON.stringify(f)}`); }

// Strukturerna (K-650): ett utkast med fyra steg går igenom, och varje regel stannar på sitt fel, prövat åt andra hållet.
const steg4 = ['Läraren ställer *frågan*.', 'Eleverna tänker.', 'Eleverna talar i par.', 'Eleverna delar med klassen.'];
const forslag4 = ['lasning', 'skrivning', 'matematik', 'socialt'].map((omrade) => ({ omrade, arskurs: '4–6', text: 'Ett. Två. Tre.' }));
const hel = { namn: 'EPA', slag: 'par', steg: steg4, bild: { scen: 'epa', alt: 'Två elever talar.' }, forslag: forslag4, provad: { datum: '2026-11-01', svar: 'avgorande.md' } };
const strukturfall = [
  [{ namn: 'EPA', slag: 'par', steg: steg4, utkast: true }, 0],
  [hel, 0],
  [{ ...hel, slag: 'trio' }, 1],
  [{ ...hel, steg: steg4.slice(0, 3) }, 1],
  [{ ...hel, steg: [...steg4, ...steg4, 'Ett nionde.'] }, 1],
  [{ ...hel, steg: [...steg4.slice(0, 3), 'x'.repeat(141)] }, 1],
  [{ ...hel, bild: undefined }, 1],
  [{ ...hel, provad: undefined }, 1],
  [{ ...hel, bild: { scen: 'epa' } }, 1],
  [{ ...hel, forslag: forslag4.slice(0, 3) }, 1],
  [{ ...hel, forslag: [{ ...forslag4[0], text: 'Ett. Två.' }, ...forslag4.slice(1)] }, 1],
  [{ ...hel, forslag: [{ ...forslag4[0], omrade: 'musik', arskurs: '1–2' }, ...forslag4.slice(1)] }, 2],
];
for (const [s, n] of strukturfall) { const f = strukturensFel(s); if (f.length !== n) fel.push(`strukturensFel(${JSON.stringify(s).slice(0, 70)}) ger ${JSON.stringify(f)}, inte ${n} fel`); }
const kallad = { ...hel, andra: [], syfte: 'Var och en tänker först.', kalla: { summa: '' } };
kallad.kalla.summa = strukturensSumma(kallad);
if (strukturensFel(kallad).length) fel.push(`strukturensFel ger fel på en struktur med rätt kontrollsumma: ${strukturensFel(kallad)}`);
if (strukturensFel({ ...kallad, steg: [...steg4.slice(0, 3), 'Eleverna delar med hela klassen.'] }).length !== 1) fel.push('strukturensFel släpper igenom ett steg som är ändrat för hand');
if (strukturensSumma({ namn: 'a' }) === strukturensSumma({ namn: 'b' })) fel.push('strukturensSumma ger samma summa för olika namn');
// En metods egna kort (K-835): summan tar med slaget, bilden och förslagen, eftersom allt i kortet är metodens.
const metodkort = { ...hel, slag: 'kamratlarande', andra: [], syfte: 'Läsaren läser högt.', kalla: { metod: 'kamratlarande', fil: 'methods/kamratlarande/strukturkort.yaml', commit: 'abc', summa: '' } };
metodkort.kalla.summa = metodkortetsSumma(metodkort);
if (strukturensFel(metodkort).length) fel.push(`strukturensFel ger fel på en metods kort med rätt kontrollsumma: ${strukturensFel(metodkort)}`);
if (strukturensFel({ ...metodkort, forslag: [{ ...forslag4[0], text: 'Fyra. Fem. Sex.' }, ...forslag4.slice(1)] }).length !== 1) fel.push('strukturensFel släpper igenom ett förslag i en metods kort som är ändrat för hand');
if (strukturensFel({ ...metodkort, forslag: [{ ...forslag4[0], omrade: 'amnen' }, ...forslag4.slice(1)], kalla: { ...metodkort.kalla, summa: metodkortetsSumma({ ...metodkort, forslag: [{ ...forslag4[0], omrade: 'amnen' }, ...forslag4.slice(1)] }) } }).length) fel.push('strukturensFel godtar inte området amnen');
if (strukturkortensFel({ text: 'Korten.', strukturer: Array.from({ length: 16 }, (_, i) => `k${i}`) }).length || strukturkortensFel({ text: 'Korten.', strukturer: Array.from({ length: 18 }, (_, i) => `k${i}`) }).length !== 1) fel.push('strukturkortensFel har inte gränsen 16 kort i en metod');
// Topplistan (K-665): en utskrift väger som fem besök, och filen med alla kort och listan räknas inte per kort.
{ const t = strukturernasTopplista([{ path: '/strukturer/epa', count: 3 }, { path: 'utskrift:strukturer/epa', count: 2 }, { path: '/strukturer/visa', count: 9 }, { path: 'utskrift:strukturer/alla', count: 40 }, { path: 'utskrift:strukturer/listan', count: 7 }, { path: '/metoder', count: 99 }]);
  if (t.map((x) => `${x.id}:${x.antal}`).join() !== 'epa:13,visa:9') fel.push(`strukturernasTopplista räknar fel: ${JSON.stringify(t)}`); }
// Strategierna (K-699): Plocka fram i formen som sajten och riggen kom överens om (C:/metodrigg/out/strategier/FRAN-SAJTEN.md)
// har inga fel, och varje gräns ger sitt fel.
{
  const bild = (rubrik, utfall, n) => ({ rubrik, utfall, fil: `plocka-fram-${n}.svg`, alt: 'Ett barn i en äng med en ädelsten.' });
  const forslag = ['lasning', 'skrivning', 'matematik', 'amnen'].map((omrade) => ({ omrade, arskurs: '4–6', amne: 'NO', text: 'Klassen läser. Läraren frågar. Eleverna svarar själva.' }));
  const plocka = {
    id: 'plocka-fram', nr: 1, namn: 'Plocka fram', forskningensOrd: 'retrieval practice',
    framsida: {
      mening: 'Ta fram det ur minnet innan du tittar.',
      bild: { liknelse: 'Stigen till skatten.', steg: [bild('Första gången', 'Svårt att hitta', 1), bild('Andra gången', 'Lättare', 2), bild('Tionde gången', 'Hittar direkt', 3)] },
      insikt: 'Ansträngningen att minnas får kunskapen att fastna, när eleven lyckas till en del.',
      handling: [{ ikon: 'bok', text: 'Stäng boken' }, { ikon: 'skrivhand', text: 'Skriv det du minns' }, { ikon: 'oppen-bok', text: 'Titta och rätta' }],
    },
    baksida: {
      vad: { ikon: 'tanka', text: 'Eleverna tar fram det de har lärt sig ur minnet.' },
      darfor: { ikon: 'glodlampa', text: 'Att läsa igen känns bekant, men känslan lurar.' },
      iMinnet: { delar: [{ namn: 'Arbetsminnet' }, { namn: 'Långtidsminnet' }], pilar: [{ fran: 'Långtidsminnet', till: 'Arbetsminnet', text: 'plocka fram' }] },
      saGorDu: [{ rubrik: 'Stäng boken', text: 'Alla svarar själva innan facit visas.' }, { rubrik: 'Rätta direkt', text: 'Visa det rätta samma lektion.' }, { rubrik: 'Kom tillbaka', text: 'Låt det komma igen efter dagar och veckor.' }],
      avgor: { rubrik: 'Undvik', text: 'Frågor om bara ord och namn.' },
      tankPa: 'Strategin tjänar innehållet.',
      forskningen: { text: 'Starkast stöd i skolan.', kallor: [{ id: 'perry-m-fl-2021', titel: 'Perry m.fl., 2021', text: 'Perry, J. m.fl. (2021).' }] },
      fordjupa: [{ titel: 'Testbaserat lärande', adress: '/metoder/testbaserat-larande' }],
    },
    forslag,
  };
  const ny = (f) => { const s = structuredClone(plocka); f(s); return s; };
  const strategifall = [
    [plocka, 0],
    [ny((s) => { s.framsida.mening = 'Ta fram det ur minnet innan du tittar i boken igen.'; }), 1],
    [ny((s) => { s.framsida.bild.steg.pop(); }), 1],
    [ny((s) => { s.framsida.handling[0].ikon = 'tänka'; }), 1],
    [ny((s) => { s.baksida.saGorDu.push({ rubrik: 'a', text: 'b' }, { rubrik: 'c', text: 'd' }); }), 1],
    [ny((s) => { s.baksida.avgor.rubrik = 'Tänk på'; }), 1],
    [ny((s) => { s.baksida.iMinnet.pilar[0].till = 'Minnet'; }), 1],
    // En pil mellan delar som står efter varandra går igenom, en som hoppar över en del stoppas (riggens brev 2026-11-05).
    [ny((s) => { s.baksida.iMinnet.delar.push({ namn: 'Kunnandet' }); s.baksida.iMinnet.pilar.push({ fran: 'Kunnandet', till: 'Långtidsminnet', text: 'minns' }); }), 0],
    [ny((s) => { s.baksida.iMinnet.delar.push({ namn: 'Kunnandet' }); s.baksida.iMinnet.pilar.push({ fran: 'Kunnandet', till: 'Arbetsminnet', text: 'minns' }); }), 1],
    [ny((s) => { s.baksida.forskningen.kallor = ['perry-m-fl-2021']; }), 1],
    [ny((s) => { s.forslag[3].omrade = 'socialt'; }), 1],
    [ny((s) => { s.nr = 0; }), 1],
    [ny((s) => { s.utkast = true; s.forslag = []; s.baksida.forskningen = {}; s.framsida.bild.steg.forEach((b) => { delete b.fil; }); }), 0],
  ];
  for (const [s, n] of strategifall) { const f = strategiensFel(s); if (f.length !== n) fel.push(`strategiensFel ger ${JSON.stringify(f)}, inte ${n} fel`); }
  if (strategikortensFel(undefined).length || strategikortensFel({ text: 'Fem strategier.', strategier: ['plocka-fram', 'sprid-ut', 'blanda-uppgifter', 'ord-och-bild', 'avlasta-minnet'], blad: 'Strategibladet' }).length) fel.push('strategikortensFel ger fel på metodens fem strategier');
  if (strategikortensFel({ text: 'x', strategier: ['plocka-fram', 'plocka-fram', 'Blanda'] }).length !== 2) fel.push('strategikortensFel släpper igenom en strategi två gånger eller ett id med versal');
  // Stegets rubrik på kortet och sidan (Niclas 2026-11-05 om "Kan jag det?.": "?. Är ju fel."): mening sätter punkten bara
  // när rubriken inte redan slutar med ett skiljetecken.
  for (const [rubrik, ut] of [['Stäng boken', 'Stäng boken.'], ['Kan jag det?', 'Kan jag det?'], ['Rätta direkt!', 'Rätta direkt!'], ['Kom tillbaka.', 'Kom tillbaka.']]) if (mening(rubrik) !== ut) fel.push(`mening("${rubrik}") ger "${mening(rubrik)}", inte "${ut}"`);
}
// Sådden läser strukturernas namn med samma regel som vävningen (METODER.md under Sådden): namnet, utan utropstecknet i ett
// namn med flera ord, med och för tankstrecket, i bestämd form, och utan stor bokstav bara i ett namn med kommatecken.
for (const [namn, text, ja] of [
  ['Galleri', 'Galleriet är en vägg i rummet.', true], ['Berätta mera!', 'Gör Berätta mera med frågekorten.', true],
  ['Inre–yttre cirkel', 'aktiviteterna Inre och yttre cirkel', true], ['Jag gör, vi gör, du gör', 'arbetsform: jag gör, vi gör, du gör', true],
  ['Visa!', 'Visa korten för gruppen.', false], ['Turas om', 'Eleverna turas om att läsa.', false], ['Runda', 'Rundan går runt', false],
]) if (strukturnamnetI(namn, text) !== ja) fel.push(`strukturnamnetI("${namn}", "${text}") ger ${!ja}, inte ${ja}`);
// Metodens prov kör strukturkortens regel (granskningen 2026-11-01, P2: den var importerad men kördes inte).
if (!undervisningsmetodensFel({ strukturkort: { text: 'Korten.', strukturer: ['epa', 'epa', 'visa'] } }).some((x) => x.startsWith('strukturkort'))) fel.push('undervisningsmetodensFel prövar inte fältet strukturkort');
// En metods strukturkort (K-661): ett jämnt antal id, var och ett en gång, och en text; utan fältet inga fel.
for (const [sk, n] of [[undefined, 0], [{ text: 'Korten.', strukturer: ['epa', 'visa'] }, 0], [{ text: 'Korten.', strukturer: ['epa', 'visa', 'pussel'] }, 1], [{ text: '', strukturer: ['epa', 'epa'] }, 2], [{ text: 'Korten.', strukturer: ['EPA', 'visa'] }, 1], [{ text: 'Korten.', strukturer: [] }, 1]]) { const f = strukturkortensFel(sk); if (f.length !== n) fel.push(`strukturkortensFel(${JSON.stringify(sk)}) ger ${JSON.stringify(f)}, inte ${n} fel`); }
// Arken två och två: framsidorna och sedan baksidorna i samma ordning, och en tom nedre halva vid ett udda antal.
const arken = (n) => strukturkortensArk(n).map((a) => `${a.del}:${a.uppe}/${a.nere ?? '-'}`).join(' ');
for (const [n, vantat] of [[0, ''], [1, 'fram:0/- bak:0/-'], [2, 'fram:0/1 bak:0/1'], [3, 'fram:0/1 bak:0/1 fram:2/- bak:2/-']]) if (arken(n) !== vantat) fel.push(`strukturkortensArk(${n}) ger "${arken(n)}", inte "${vantat}"`);
if (Object.keys(STRUKTURENS_SLAG).join() !== 'par,grupp,klass,kamratlarande') fel.push('STRUKTURENS_SLAG har inte slagen par, grupp, klass och kamratlarande i den ordningen');

// Planens spärr mot metodens delar (K-779): planensDelarFel, som planFel kör, stoppar varje fält som pekar på något metoden
// inte har, och släpper samma fält när metoden har det, så att riggen kan lita på att funktionen stoppar.
{
  const P = await import(pathToFileURL(join(mapp, 'index.js')).href);
  const pass1 = '0–10 min. Start: Ni börjar.\n10–30 min. Läsa: Ni läser.';
  const bas = () => ({
    tid: '30 minuter per pass, två pass i veckan',
    period: 'Två veckor',
    tidsschema: { rubrik: 'Ett pass på 30 minuter', rader: [{ tid: '0–10 min', fas: 'Start', vad: 'Ni börjar.' }, { tid: '10–30 min', fas: 'Läsa', vad: 'Ni läser.' }] },
    progression: { enhet: 'Vecka', rader: [{ vecka: '1', fokus: 'Läsa.', roll: 'Du visar.' }, { vecka: '2', fokus: 'Läsa mer.', roll: 'Du lyssnar.' }] },
    uppfoljning: { rader: [{ nar: 'Före', vad: 'Du lyssnar på varje elev.', tid: 'före' }, { nar: 'Efter', vad: 'Du lyssnar igen.', tid: 'efter' }] },
    tabeller: [{ rubrik: 'Första passet', kolumner: ['Tid', 'Del', 'Vad'], rader: [['0–10', 'Start', 'Ni börjar.'], ['10–30', 'Läsa', 'Ni läser.']] }, { rubrik: 'Så skiljer sig nivåerna', kolumner: ['Nivå', 'Vad'], rader: [['Bas', 'Korta texter.']] }],
    ramar: { ramar: [{ rubrik: 'Veckorna', lektioner: true, delar: [{ rubrik: 'Vecka 1 · Start', falt: [{ rubrik: 'Pass 1', text: pass1 }, { rubrik: 'Pass 2', text: 'Läspass. Där vi slutade.' }] }, { rubrik: 'Vecka 2 · Mer', falt: [{ rubrik: 'Pass 3', text: pass1 }, { rubrik: 'Pass 4', text: 'Läspass. Där vi slutade.' }] }] }] },
    pabordet: [{ nr: 1, rubrik: 'Blad: Vår grupp', text: 'Bladet.', google: '/vargrupp' }],
    plan: {},
  });
  const med = (f) => { const d = bas(); f(d); return d; };
  const versioner = (d, ...x) => { d.plan.versionsval = { rubrik: 'Välj', text: 'Välj version.', mer: 'Första passet', versioner: [{ namn: 'Alfa' }, { namn: 'Beta' }].map((v, i) => ({ ...v, ...(x[i] ?? {}) })) }; };
  const veckorna = (d) => { d.plan.veckansPass = 'Veckorna'; };
  const falt = (d) => d.ramar.ramar[0].delar[0].falt[0];
  // [namn, metoden, felet som ska stå, eller null när inget fel ska stå]
  const fallen = [
    ['metoden utan planens fält', bas(), null],
    ['planens pass med en tabell som finns', med((d) => { d.plan.passen = [{ nar: 'första passet', tabell: 'Första passet' }]; }), null],
    ['planens pass med en tabell som inte finns', med((d) => { d.plan.passen = [{ nar: 'första passet', tabell: 'Finns inte' }]; }), 'Planens pass "första passet" hänvisar till tabellen "Finns inte", som metoden inte har.'],
    ['planens pass med en tabell som inte är ett pass i delar', med((d) => { d.plan.passen = [{ nar: 'första passet', tabell: 'Så skiljer sig nivåerna' }]; }), 'har tabellen "Så skiljer sig nivåerna", som inte går att läsa som ett pass i delar'],
    ['planens pass med en kolumn i tabellen', med((d) => { d.plan.passen = [{ nar: 'pass 2', tabell: 'Första passet', kolumn: 'Vad' }]; }), null],
    ['planens pass med en kolumn som tabellen inte har', med((d) => { d.plan.passen = [{ nar: 'pass 2', tabell: 'Första passet', kolumn: 'Finns inte' }]; }), 'och kolumnen "Finns inte", som inte går att läsa som ett pass i delar'],
    ['planens pass med en kolumn utan tabell', med((d) => { d.plan.passen = [{ nar: 'pass 2', kolumn: 'Vad' }]; }), 'Planens pass "pass 2" har kolumnen "Vad" men ingen tabell.'],
    ['uppföljningens tid i det extra passet', med((d) => { d.uppfoljning.rader[0].tid = 'i det extra passet'; }), 'Uppföljningens rad "Före" har tiden "i det extra passet", som bara en version med extraPass kan ha'],
    ['uppföljningens tabell som finns', med((d) => { d.uppfoljning.rader[1].tabell = 'Första passet'; }), null],
    ['uppföljningens tabell som inte finns', med((d) => { d.uppfoljning.rader[1].tabell = 'Finns inte'; }), 'Uppföljningens rad "Efter" har tabellen "Finns inte", som metoden inte har eller som inte går att läsa som ett pass i delar.'],
    ['veckans pass i en ram med lektioner', med(veckorna), null],
    ['veckans pass i en ram som inte finns', med((d) => { d.plan.veckansPass = 'Finns inte'; }), 'plan.veckansPass säger ramen "Finns inte", som metoden inte har som en ram med en del per vecka (lektioner).'],
    ['veckans pass utan fälten Pass N', med((d) => { veckorna(d); for (const del of d.ramar.ramar[0].delar) for (const f of del.falt) f.rubrik = `Om ${f.rubrik}`; }), 'plan.veckansPass: ramen "Veckorna" har inga fält som heter Pass N eller Dag N.'],
    ['veckans fält med minuter utan delar', med((d) => { veckorna(d); falt(d).text = 'Gör 10–20 min med något.'; }), 'plan.veckansPass: Vecka 1 · Start, Pass 1, har ingen rad som "N–M min. Delens namn: …".'],
    ['veckans fält utan text', med((d) => { veckorna(d); falt(d).text = ''; }), 'plan.veckansPass: Vecka 1 · Start, Pass 1, har ingen text.'],
    ['veckans fält i en version som finns', med((d) => { veckorna(d); versioner(d); falt(d).rubrik = 'Pass 1 i Alfa'; }), null],
    ['veckans fält i en version som inte finns', med((d) => { veckorna(d); falt(d).rubrik = 'Pass 1 i sju steg'; }), 'plan.veckansPass: Vecka 1 · Start, Pass 1 i sju steg, gäller "sju steg", som inte är en version i plan.versionsval.'],
    ['kursens pass utan fast antal pass i veckan', med((d) => { veckorna(d); d.tid = '30 minuter per pass, två till tre pass i veckan'; }), 'plan.veckansPass räknar kursens pass och kräver ett fast antal pass i veckan i faktarutans tid, eller en period i pass.'],
    ['kursens pass i en period i pass', med((d) => { veckorna(d); d.tid = '30 minuter per pass, två till tre pass i veckan'; d.period = '4 pass, två veckor'; }), null],
    ['valet utan versioner i en serie', med((d) => { d.plan.versionsval = { rubrik: 'Välj', text: 'Välj kurs.', mer: 'Första passet' }; d.lektionsbank = { formagor: [] }; }), null],
    ['valet utan versioner utan serie', med((d) => { d.plan.versionsval = { rubrik: 'Välj', text: 'Välj kurs.', mer: 'Första passet' }; }), 'plan.versionsval utan versioner gäller en serie med lektionsbank, vars kurser har egna planer.'],
    ['versionerna med en text i varje', med((d) => { versioner(d); }), null],
    ['skattningar och en rad för en version', med((d) => { versioner(d); d.plan.skattningar = []; d.uppfoljning.rader.push({ nar: 'I Alfa: läsningen', vad: 'Du lyssnar.', tid: 'efter' }); }), 'En metod med plan.skattningar har inga rader i uppföljningen som bara gäller en version i plan.versionsval.'],
    ['en rad utan text i en version', med((d) => { versioner(d); d.uppfoljning.rader[1].vad = 'I Alfa lyssnar du igen.'; }), 'Uppföljningens rad "Efter" har ingen text i Beta.'],
    ['ett extra pass med text', med((d) => { versioner(d, { extraPass: { text: pass1 }, tider: { Före: 'i det extra passet' } }); }), null],
    ['ett extra pass utan text och fore', med((d) => { versioner(d, { extraPass: {} }); }), 'plan.versionsval: Alfa har ett extra pass men varken passets text eller en rad i fore som säger vad som görs i det.'],
    ['ett extra pass utan delar', med((d) => { versioner(d, { extraPass: { text: 'Bara text.' } }); }), 'plan.versionsval: Alfa, extraPass.text, har ingen rad som "N–M min. Delens namn: …".'],
    ['en versions tid för en rad som inte finns', med((d) => { versioner(d, { tider: { 'Finns inte': 'vecka 2' } }); }), 'plan.versionsval: Alfa har en tid för "Finns inte", som uppföljningen inte har.'],
    ['en versions tid som planen inte känner', med((d) => { versioner(d, { tider: { Före: 'obegriplig' } }); }), 'plan.versionsval, Alfa: Uppföljningens rad "Före" har tiden "obegriplig", som planen inte känner.'],
    ['en versions tid i det extra passet utan extraPass', med((d) => { versioner(d, {}, { tider: { Före: 'i det extra passet' } }); }), 'plan.versionsval: Beta har tiden "i det extra passet" för "Före" men inget extraPass.'],
    ['en versions veckor som veckosidorna', med((d) => { versioner(d, { veckor: 2 }); }), null],
    ['en versions veckor som inte är veckosidornas', med((d) => { versioner(d, { veckor: 5 }); d.period = 'Två till sex veckor'; }), 'plan.versionsval: Alfa har 5 veckor, men veckosidorna i ramen går till vecka 2.'],
    ['utvärderingen efter en rad med tiden efter', med((d) => { d.plan.utvarderasEfter = 'Efter'; }), null],
    ['utvärderingen efter en rad som inte finns', med((d) => { d.plan.utvarderasEfter = 'Finns inte'; }), 'plan.utvarderasEfter säger "Finns inte", som inte är en rad i uppföljningen med tiden efter.'],
    ['en stege i veckor', med((d) => { d.plan.stege = true; }), null],
    ['en stege i en progression utan veckor', med((d) => { d.plan.stege = true; d.progression.enhet = 'När'; }), 'plan.stege gäller en progression i veckor, där gruppen kan börja på en senare vecka.'],
    ['en skattning på ett blad med formulär', med((d) => { d.uppfoljning.rader.push({ nar: 'Varannan vecka', vad: 'Eleverna fyller i Vår grupp.', tid: 'varannan vecka' }); d.plan.skattningar = [{ namn: 'Vår grupp', vem: 'eleverna', rad: 'Varannan vecka' }]; }), null],
    ['en skattning på ett blad som inte finns', med((d) => { d.uppfoljning.rader.push({ nar: 'Varannan vecka', vad: 'Du skattar gruppen.', tid: 'varannan vecka' }); d.plan.skattningar = [{ namn: 'Vår klass', vem: 'gruppen', rad: 'Varannan vecka' }]; }), 'plan.skattningar: "Vår klass" är inget blad i metoden.'],
    ['en skattning av eleverna utan formulär', med((d) => { d.uppfoljning.rader.push({ nar: 'Varannan vecka', vad: 'Eleverna fyller i Vår grupp.', tid: 'varannan vecka' }); d.plan.skattningar = [{ namn: 'Vår grupp', vem: 'eleverna', rad: 'Varannan vecka' }]; delete d.pabordet[0].google; }), 'plan.skattningar: bladet "Vår grupp" fylls i av eleverna och har inget formulär'],
    ['stöden till en tabell, tidsschemat, en ram och en ruta utan egen rubrik', med((d) => { d.plan.nivaval = { text: 'Välj nivå.', mer: 'Så skiljer sig nivåerna' }; d.plan.langdval = { text: 'Välj längd.', mer: 'Ett pass på 30 minuter' }; d.plan.veckoval = { text: 'Välj veckor.', mer: P.RUTORNAS_RUBRIKER.progression }; d.plan.lektionsval = { text: 'Välj lektion.', mer: 'Veckorna', ingangar: [] }; }), null],
    ['nivåvalets stöd till en rubrik som inte finns', med((d) => { d.plan.nivaval = { text: 'Välj nivå.', mer: 'Finns inte' }; }), 'plan.nivaval.mer säger "Finns inte", som inte är en tabell, ett avsnitt eller en ram i metoden.'],
    ['längdvalets stöd till en ruta som metoden inte har', med((d) => { d.plan.langdval = { text: 'Välj längd.', mer: P.RUTORNAS_RUBRIKER.snabbmall }; }), 'plan.langdval.mer säger "Snabbmall", som inte är en tabell, ett avsnitt eller en ram i metoden.'],
    ['veckovalets stöd till en rubrik som inte finns', med((d) => { d.plan.veckoval = { text: 'Välj veckor.', mer: 'Finns inte' }; }), 'plan.veckoval.mer säger "Finns inte"'],
    ['lektionsvalets stöd till en rubrik som inte finns', med((d) => { d.plan.lektionsval = { text: 'Välj lektion.', mer: 'Finns inte', ingangar: [] }; }), 'plan.lektionsval.mer säger "Finns inte"'],
    ['lektionsvalet med två ingångar till samma lektion', med((d) => { d.plan.lektionsval = { text: 'Välj lektion.', mer: 'Veckorna', ingangar: [{ lektion: 1, namn: 'Ny' }, { lektion: 1, namn: 'Van' }] }; }), 'plan.lektionsval har två ingångar till samma lektion.'],
  ];
  for (const [namn, d, vantat] of fallen) {
    const f = P.planensDelarFel(d);
    if (vantat === null ? f.length : f.length !== 1 || !f[0].includes(vantat)) fel.push(`planensDelarFel, ${namn}: ger ${JSON.stringify(f)}, inte ${vantat === null ? 'inget fel' : `ett fel med "${vantat}"`}`);
    if (vantat !== null && !P.planFel(d).some((x) => x.includes(vantat))) fel.push(`planFel, ${namn}: kör inte planensDelarFel`);
  }
  // Rötterna som spärren och sajtens sidor läser: första ledet, versionens veckosidor, kursens veckor, stödets plats i sidans
  // ordning, skattningens blad och avsnitten i en metodfil utan schemats standardvärden.
  if (P.forstaLed('Vecka 1 · Start') !== 'Vecka 1' || P.forstaLed('Vecka 2\nMer') !== 'Vecka 2') fel.push('forstaLed tar inte första ledet före " · " eller radbrytningen');
  const ram = { delar: [{ rubrik: 'Alfa vecka 1 · Skatten' }, { rubrik: 'Beta vecka 1 · Guiden' }, { rubrik: 'Vecka 2 · Båda' }, { rubrik: 'Vecka 3–4 · Två veckor' }] };
  const iBeta = P.versionensDelar({ plan: { versionsval: { versioner: [{ namn: 'Alfa' }, { namn: 'Beta' }] } } }, ram, 'Beta');
  if (iBeta.map((x) => `${x.di}:${x.led}`).join() !== '1:vecka 1,2:Vecka 2,3:Vecka 3–4') fel.push(`versionensDelar ger ${JSON.stringify(iBeta)} i Beta`);
  const kursen = P.kursensVeckodelar({ ramar: { ramar: [{ rubrik: 'Annat', delar: [{ rubrik: 'Vecka 9' }] }, { lektioner: true, ...ram }] }, plan: { versionsval: { versioner: [{ namn: 'Alfa' }, { namn: 'Beta' }] } } }, 'Alfa');
  if (JSON.stringify(kursen) !== JSON.stringify({ 1: { ri: 1, di: 0, titel: 'Skatten' }, 2: { ri: 1, di: 2, titel: 'Båda' } })) fel.push(`kursensVeckodelar ger ${JSON.stringify(kursen)}, inte veckorna 1 och 2 i Alfa utan spannet och ramen utan lektioner`);
  if (P.metodensTabell(bas(), 'Första passet')?.kolumner[0] !== 'Tid' || P.metodensTabell({}, 'Första passet') !== undefined) fel.push('metodensTabell hittar inte tabellen med rubriken, eller tål inte en metod utan tabeller');
  const samma = { passrutin: { rubrik: 'Rutinen', steg: [] }, tidsschema: { rubrik: 'Passet', rader: [] }, steg: { rubrik: 'Passet', rader: [] }, tabeller: [] };
  if (JSON.stringify(P.stodetsPlats(samma, 'Passet')) !== '{"slag":"ruta","id":"tidsschema"}' || JSON.stringify(P.stodetsPlats(samma, 'Passet', { pass: true })) !== '{"slag":"ruta","id":"steg"}' || JSON.stringify(P.stodetsPlats({ ...samma, steg: undefined }, ' Passet ', { pass: true })) !== '{"slag":"tidsschema"}') fel.push('stodetsPlats följer inte sidans ordning, med tidsschemat i passrutinen när passet har en översikt');
  if (JSON.stringify(P.stodetsPlats(bas(), 'Första passet')) !== '{"slag":"tabell","nr":0}' || JSON.stringify(P.stodetsPlats(bas(), 'Veckorna')) !== '{"slag":"ram","nr":0}' || JSON.stringify(P.stodetsPlats(bas(), P.RUTORNAS_RUBRIKER.uppfoljning)) !== '{"slag":"ruta","id":"uppfoljning"}' || P.stodetsPlats(bas(), P.RUTORNAS_RUBRIKER.mal) !== undefined) fel.push('stodetsPlats hittar inte tabellen, ramen och en ruta med schemats rubrik, eller hittar en ruta som metoden inte har');
  if (P.skattningensBlad(bas(), 'vår grupp')?.nr !== 1 || P.skattningensBlad(bas(), 'Bladet') !== undefined || P.skattningensBlad({}, 'Vår grupp') !== undefined) fel.push('skattningensBlad hittar inte bladet efter "Blad: " utan hänsyn till stor bokstav');
  const avsnitt = P.metodensAvsnitt({ urval: { rubrik: 'Var hittar du problemen?' }, ramar: { rubrik: 'Problemen', ramar: [] }, tidsschema: { rubrik: 'Passet' } }, { pass: false, stegen: 'Stegen' });
  if (avsnitt.map((a) => `${a.id}:${a.namn}`).join() !== 'tidsschema:Tidsschema,urval:Hitta problemen,ramar:Problemen' || P.metodensAvsnitt({ ramar: { ramar: [] } }, { pass: false, stegen: '' })[0]?.namn !== P.RUTORNAS_RUBRIKER.ramar) fel.push(`metodensAvsnitt ger ${JSON.stringify(avsnitt)}, eller inte schemats rubrik för en ram utan rubrik`);
}

if (fel.length) { console.error(`standardprov: ${fel.length} fel i src/lib/standard/:\n  ${fel.join('\n  ')}`); process.exit(1); }
console.log(`standardprov: standarden (src/lib/standard/) importerar inget utanför sig själv, och strukturernas och strategiernas regler, slugAv, UPPTAGNA_LED, innehållstaggarna, postens rad och fel och hämtplanen, spärren mot fasta antal, hänvisningarna till Fohlin, uppläggen ur faktarutans tid, kortets ruta i fast form, bildtextens gränser, metodkortets nivåer, lathundens sidor och planens spärr mot metodens delar svarar rätt.`);
