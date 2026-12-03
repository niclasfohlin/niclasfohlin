#!/usr/bin/env node
// Robusthet för metoder som inte finns än (Niclas 2026-12-02: "Viktigt med robusthet för det som finns och för metoder som
// ännu inte lagts upp än."). Varje metod som har en sida i modulen görs om i hundratals varianter, där ett fält som en ny
// metod kan sakna eller skriva på ett annat sätt tas bort, töms, får en rad till, får fel typ eller får ett ord som planen
// inte känner: planens fält, tidsschemat och dess varianter, progressionen, uppföljningen, skattningarna, stegen, varianterna,
// rutinerna och lagret. Varje variant går först genom standardens spärrar, de som stannar bygget innan sidan finns (planFel,
// tidsschematsFel, undervisningsmetodensFel, lagretsFel; sparrarna i baslinje.mjs). En variant som spärrarna stoppar räknas
// inte: sidan byggs aldrig för den. De andra körs genom samma rötter och samma fall som baslinjen (scripts/planera/baslinje.mjs,
// fallen märkta karna, utan pdf:erna), och varje undantag är ett fynd: en metod som bygget släpper igenom får aldrig stanna
// sidan för läraren.
//
// Fyra slags fynd:
//   undantag    en rot kastar i en variant som spärrarna släppte igenom
//   spärr       en spärr kastar själv, i stället för att säga vad som är fel i metoden
//   värde       texten undefined, NaN eller [object Object] i det planen visar, en lucka där ett namn skulle stå (", v. 48") eller
//               en plan utan pass, som metoden själv inte har
//   underlaget  provets eget underlag kastar, där baslinje.mjs härmar byggets lager (src/lib/insatsplan.ts och src/lib/lardig.ts):
//               roten är då byggets lager, som schemat skyddar, och fyndet står för sig
//
// De första varianterna av en metod är systematiska och lika för varje frö: varje del av metoden tas bort, och varje fält
// direkt under delen tas bort och töms (60 till 90 i en metod). De andra är slumpade, och var tredje slumpad ändring byter
// ett fält mot ett annat av standardens egna ord, som en annan tid i uppföljningen, så att varianten är en metod som kan
// komma. Fröet är fast, och varje variant
// räknas ur fröet, metoden och variantens nummer, så att ett fynd går att göra om:
//
//   node scripts/planera/metodfuzz.mjs [--antal N] [--fro N]             N varianter per metod (förval 400), frö (förval 1)
//   node scripts/planera/metodfuzz.mjs --metod <id>[,<id>]               bara de metoderna
//   node scripts/planera/metodfuzz.mjs --metod <id> --variant <n>        en variant, med ändringen, spärrarnas svar och hela stacken
//   node scripts/planera/metodfuzz.mjs --ut <fil.json>                   alla fynd som JSON
//   node scripts/planera/metodfuzz.mjs --tradar 1                        utan trådar (förval: en tråd per kärna, högst åtta)
//
// Slutkod 1 när något fynd finns. Schemat i src/content.config.ts går inte att köra utanför bygget, så ett fynd i en variant med
// fel typ är ett fynd först när schemat släpper igenom den: i Metoder, där schemat släpper igenom det mesta, och i riggen, som
// kör standardens spärrar utan schemat.
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { felenI, felet, harSida, laddaRotterna, lasMetoderna, ogonblicksbild, sparrarna, urvalet } from './baslinje.mjs';

const args = process.argv.slice(2);
const varde = (flagga) => (args.includes(flagga) ? args[args.indexOf(flagga) + 1] : undefined);
const ANTAL = Number(varde('--antal') ?? 400);
const FRO = Number(varde('--fro') ?? 1);
const bara = varde('--metod')?.split(',');
const enVariant = varde('--variant') !== undefined ? Number(varde('--variant')) : undefined;
if (!Number.isInteger(ANTAL) || ANTAL < 1 || !Number.isInteger(FRO)) { console.error('Så här: node scripts/planera/metodfuzz.mjs [--antal N] [--fro N] [--metod <id>] [--variant <n>] [--ut <fil.json>] [--tradar N]'); process.exit(2); }

// ---------- Slumpen ----------

/** Ett tal ur en text, till fröet (FNV-1a). */
const talAv = (t) => { let h = 2166136261; for (const c of t) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
/** En slumpföljd ur ett frö (mulberry32): samma frö ger samma följd på varje dator. */
function slump(fro) {
  let a = fro >>> 0;
  const nasta = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { tal: nasta, en: (lista) => lista[Math.floor(nasta() * lista.length)] };
}

// ---------- Ändringarna ----------

// Metodens delar som modulen läser, med hur ofta en ändring hamnar i dem.
const DELAR = { plan: 8, tidsschema: 5, progression: 5, uppfoljning: 5, varianter: 4, steg: 2, rutiner: 2, tabeller: 1, ramar: 1, nivaer: 1, tid: 1, period: 1, grupp: 1, mal: 1, checklista: 1, passrutin: 1, lektionsbank: 1, pabordet: 1, uppdrag: 1, undertitel: 1 };
// Ord som en ny metod kan skriva där planen läser sina egna, och tal i kanten.
const ORD = ['x', '0', '99', 'vecka 99', 'pass 0', '1–', '–', 'varje vecka', 'efter', 'före', 'villkor', 'sista passet', 'vecka 2', 'pass 3–1', 'ett pass på 5 minuter', 'veckans första', 'Vecka', 'När', '5 minuter', '3–5 pass i veckan', 'En elev', ' ', 'lararen', 'gruppen'];
const TAL = [0, -1, 1, 99, 1.5];
// Standardens egna ord och tal, fält för fält (tolkaTid, tolkaSteg, tolkaPassen, variantensNar, faktarutans tid och period,
// reglerna och schemats gränser): en ny metod skriver ett annat av dem än den här metoden gör. Varje värde är giltigt i sitt
// fält, så en variant med ett sådant ord som spärrarna släpper igenom är en metod som kan komma.
const STANDARDENS_ORD = [
  [/^uppfoljning\.rader\[\d+\]\.tid$/, ['före', 'efter', 'efter 4 veckor', 'efter 4–6 veckor', 'nästa termin', 'varje pass', 'varje vecka', 'varannan vecka', 'var 3:e vecka', 'vecka 4', 'vecka 1–4', 'vecka 2 och 6', 'första veckan', 'sista veckan', 'pass 6, 8 och 10', 'pass 13–23', 'sista passet', 'sista passet efter pass 3', 'veckans första pass i vecka 2', 'första passet i sista veckan', 'pass 6 i kursens veckor', 'villkor']],
  [/^progression\.rader\[\d+\]\.vecka$/, ['1', '2', '4–5', '6–8', '9–10 vid behov', '6 till det sista', 'Från pass 11', 'Efter vecka 7', 'Pass 2–6', 'Vecka 3']],
  [/^progression\.enhet$/, ['Vecka', 'Pass', 'När']],
  [/^(?:plan\.passen|varianter\[\d+\]\.passen)\[\d+\]\.nar$/, ['veckans första', 'veckans andra', 'veckans sista', 'veckans övriga', 'första passet', 'pass 7', 'pass 2–6', 'pass 8 till det sista', 'näst sista passet', 'sista passet', 'sista passet efter pass 3', 'vecka 1–3', 'veckans första pass i vecka 2–5', 'sista passet i vecka 5', 'första lektionen']],
  [/^tidsschema\.varianter\[\d+\]\.nar$/, ['vecka 1–3', 'ett pass på 10 minuter', 'ett pass på 20 minuter', 'pass 2', 'första passet', 'veckans första pass', 'veckans första pass i vecka 2–5', 'sista passet i vecka 5', 'första lektionen', 'en lektion på 60 minuter']],
  [/^tidsschema\.(?:rader|varianter\[\d+\]\.delar)\[\d+\]\.tid$/, ['0–5 min', '5–15 min', '2 min', '3–8 min', 'Före passet', 'Hemma, cirka 20 min', '0–⁠4 min', '25–30 min']],
  [/^tid$/, ['30 minuter per pass, tre pass i veckan', '20–30 minuter per pass, tre till fem pass i veckan', '10–40 minuter per pass, en till två gånger i veckan', '60 minuter per pass, två till tre gånger i veckan', '15 minuter per pass, fyra till fem pass i veckan', '10–15 minuter per pass, tre till fem pass i veckan', '45 minuter per lektion, två lektioner i veckan']],
  [/^period$/, ['Fem veckor', '6–8 veckor', '4–12 veckor', 'Minst åtta veckor', 'Tre till fem veckor', 'Tio veckor', '12 pass, omkring sex veckor', '15 pass, fem till åtta veckor', '30 pass, omkring tio veckor']],
  [/^grupp$/, ['En elev', '2–6 elever', '3–5 elever', 'Hela klassen', '4–8 elever eller en klass']],
  [/^plan\.skattningar\[\d+\]\.regler\[\d+\]\.om$/, ['nedåt 2 veckor i rad', 'uppåt 3 veckor i rad', 'under 7 i 4 veckor utan att stiga', 'minst 7 i 4 veckor', 'under 5 i 2 veckor i rad']],
  [/^plan\.skattningar\[\d+\]\.vem$/, ['gruppen', 'eleverna', 'eleven', 'lararen']],
  [/^uppfoljning\.rader\[\d+\]\.resultat$/, ['poäng 0–8', 'rätt av 4', 'ord av 8 och delar av 19', 'nivå i screeningen; klarade uppgifter av 9; påhittade ord av 4 i uppgift 9', 'längsta tiden tillbaka; elevens siffra från 0 till 10']],
  [/^plan\.veckoval\.forval$/, [1, 3, 6, 12, 52]], [/^plan\.taktval\.forval$/, [1, 2, 3, 5]], [/^plan\.foreVeckor$/, [2, 3, 4]], [/^plan\.ovning\.ganger$/, [1, 3, 5]], [/^plan\.ovning\.veckor$/, [1, 4]], [/^plan\.versionsval\.versioner\[\d+\]\.veckor$/, [1, 5, 8, 52]],
  [/^plan\.skattningar\[\d+\]\.skala\.fran$/, [0, 1]], [/^plan\.skattningar\[\d+\]\.skala\.till$/, [1, 5, 10, 100]], [/^plan\.skattningar\[\d+\]\.minuter$/, [5, 30, 240]], [/^uppfoljning\.rader\[\d+\]\.perElev$/, [1, 5, 60]], [/^tidsschema\.minuter$/, [20, 45, 60, 90]],
];
const typAv =(x) => (Array.isArray(x) ? 'lista' : x === null ? 'null' : typeof x === 'object' ? 'objekt' : typeof x);
const TYPENS_NAMN = { string: 'en text', lista: 'en lista', objekt: 'ett objekt', number: 'ett tal', boolean: 'ja eller nej', null: 'inget' };
/** Varje nod under en del av metoden, med vägen dit. */
function noderna(x, vag, ut = []) {
  ut.push(vag);
  if (Array.isArray(x)) x.forEach((v, i) => noderna(v, [...vag, i], ut));
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) noderna(v, [...vag, k], ut);
  return ut;
}
const vagenText = (vag) => vag.map((k, i) => (typeof k === 'number' ? `[${k}]` : i ? `.${k}` : k)).join('');
const hamta = (d, vag) => vag.reduce((x, k) => x?.[k], d);
const felTyp = (x, r) => r.en(({ string: [7, ['x'], { x: 'y' }, null, true], number: ['sju', null, [1]], boolean: ['ja', 1], lista: ['text', {}, null, 5], objekt: ['text', [], null], null: ['text'] })[typAv(x)] ?? [null]);
/** Ett av flera efter vikt. */
const efterVikt = (r, par) => { let t = r.tal() * par.reduce((a, [, w]) => a + w, 0); for (const [x, w] of par) { t -= w; if (t < 0) return x; } return par[0][0]; };

/**
 * De ändringar som varje metod får, före de slumpade: varje del av metoden som modulen läser tas bort, och varje fält direkt
 * under delen tas bort och töms, som plan.passen, tidsschema.varianter och uppfoljning.text. Så prövas alltid en metod som
 * saknar ett helt fält, också i en stor del där slumpen sällan väljer delens egna fält.
 */
function systematiska(d) {
  const ut = [];
  for (const del of Object.keys(DELAR)) {
    const x = d[del];
    if (x === undefined) continue;
    ut.push([[del], 'bort']);
    if (typAv(x) === 'objekt') for (const k of Object.keys(x)) { ut.push([[del, k], 'bort']); if (['string', 'lista', 'objekt'].includes(typAv(x[k]))) ut.push([[del, k], 'tom']); }
    else if (['string', 'lista'].includes(typAv(x))) ut.push([[del], 'tom']);
  }
  return ut;
}

/** Ett annat av standardens ord i ett fält som har sådana, på plats, eller null när metoden inte har något sådant fält. */
function standardensOrd(d, r) {
  const falten = Object.keys(DELAR).filter((k) => d[k] !== undefined).flatMap((k) => noderna(d[k], [k])).flatMap((vag) => { const ord = STANDARDENS_ORD.find(([m]) => m.test(vagenText(vag)))?.[1]; return ord ? [{ vag, ord }] : []; });
  if (!falten.length) return null;
  const { vag, ord } = r.en(falten);
  const foralder = hamta(d, vag.slice(0, -1)), nyckel = vag[vag.length - 1], x = foralder[nyckel];
  const ny = r.en(ord.filter((o) => o !== x));
  foralder[nyckel] = ny;
  return `${vagenText(vag)}: standardens ${JSON.stringify(ny)} i stället för ${JSON.stringify(typeof x === 'string' && x.length > 40 ? `${x.slice(0, 40)}…` : x)}`;
}

/** En ändring i metoden d, på plats: den givna, eller en slumpad. Ger vad som ändrades, i ord, eller null när metoden inte har något att ändra. */
function andra(d, r, given) {
  const delarna = Object.keys(DELAR).filter((k) => d[k] !== undefined);
  if (!delarna.length) return null;
  // Var tredje slumpad ändring är ett annat av standardens egna ord i ett fält som har sådana.
  if (!given && r.tal() < 1 / 3) { const a = standardensOrd(d, r); if (a) return a; }
  const del = given ? given[0][0] : efterVikt(r, delarna.map((k) => [k, DELAR[k]]));
  const vag = given ? given[0] : r.en(noderna(d[del], [del]));
  const foralder = hamta(d, vag.slice(0, -1)), nyckel = vag[vag.length - 1], x = foralder[nyckel], typ = typAv(x);
  const iLista = Array.isArray(foralder);
  const gor = given ? given[1] : efterVikt(r, [['bort', 30], ['typ', 15], ...(typ === 'string' ? [['tom', 15], ['ord', 20]] : []), ...(typ === 'lista' ? [['tom', 15], ['rad', 20]] : []), ...(typ === 'objekt' ? [['tom', 15]] : []), ...(iLista ? [['rad', 20]] : []), ...(typ === 'number' ? [['tal', 20]] : []), ...(typ === 'boolean' ? [['vand', 20]] : [])]);
  const plats = vagenText(vag);
  if (gor === 'bort') { if (iLista) foralder.splice(nyckel, 1); else delete foralder[nyckel]; return `${plats}: tas bort`; }
  if (gor === 'tom') { foralder[nyckel] = typ === 'string' ? '' : typ === 'lista' ? [] : {}; return `${plats}: töms`; }
  if (gor === 'rad') {
    // En rad till: i en lista den sista raden en gång till, och för en rad i en lista raden själv en gång till, direkt efter.
    if (typ === 'lista' && !(iLista && r.tal() < 0.5)) { x.push(structuredClone(x.length ? x[x.length - 1] : '')); return `${plats}: en rad till`; }
    foralder.splice(nyckel + 1, 0, structuredClone(x)); return `${plats}: raden en gång till`;
  }
  if (gor === 'ord') { const ny = r.en(ORD); foralder[nyckel] = ny; return `${plats}: "${ny}" i stället för "${String(x).slice(0, 40)}${String(x).length > 40 ? '…' : ''}"`; }
  if (gor === 'tal') { const ny = r.en(TAL.filter((n) => n !== x)); foralder[nyckel] = ny; return `${plats}: ${ny} i stället för ${x}`; }
  if (gor === 'vand') { foralder[nyckel] = !x; return `${plats}: ${!x} i stället för ${x}`; }
  const ny = felTyp(x, r);
  foralder[nyckel] = ny;
  return `${plats}: fel typ, ${JSON.stringify(ny)} i stället för ${TYPENS_NAMN[typ] ?? typ}`;
}

/** Variant n av en metod: först de systematiska, en i taget, och sedan de slumpade, med en ändring och i var fjärde variant två. */
function varianten(metod, n) {
  const r = slump(talAv(`${FRO}:${metod.id}:${n}`));
  const d = structuredClone(metod.d);
  const fasta = systematiska(metod.d);
  if (n <= fasta.length) return { d, andringar: [andra(d, r, fasta[n - 1])] };
  const andringar = [];
  for (let i = 0, antal = r.tal() < 0.25 ? 2 : 1; i < antal; i++) { const a = andra(d, r); if (a) andringar.push(a); }
  return { d, andringar };
}

// ---------- En variant genom spärrarna och rötterna ----------

const VARDEORD = ['undefined', 'NaN', '[object Object]', 'Invalid Date'];
// Texterna som läraren läser eller kopierar, där ett namn som saknas syns som en lucka: en tom parentes, eller ett kolon eller
// ett komma utan något före eller efter.
const LASTA_TEXTER = ['atgardsprogrammet', 'sammanstallning.text', 'sammanstallning.passen', 'sammanstallning.stegen', 'uppfoljning.rader', 'uppfoljning.medDatum', 'uppfoljning.fore', 'uppfoljning.efter', 'lagring.lage'];
const TOMT = /\(\s*\)|: [.,;]|, [.,;]|(?:^|\. ), |: $|^: | , | \. /u;
const ARVARDEORD = /(?<![\p{L}\p{N}])(?:undefined|NaN|Invalid Date)(?![\p{L}\p{N}])|\[object Object\]/u;
/** Texterna i fallen som säger undefined, NaN eller [object Object], efter ordet och delen av bilden. */
function vardefelen(bild) {
  const ut = new Map();
  const ga = (x, fallet, del) => {
    if (typeof x === 'string') {
      if (!VARDEORD.some((o) => x.includes(o))) return;
      const m = ARVARDEORD.exec(x);
      if (!m) return;
      const k = `${m[0]} i ${del}`;
      if (!ut.has(k)) ut.set(k, { utdrag: x.slice(Math.max(0, m.index - 60), m.index + m[0].length + 40).replace(/\s+/g, ' ').trim(), platser: [] });
      ut.get(k).platser.push(fallet);
    } else if (x && typeof x === 'object' && !(typeof x.fel === 'string' && Array.isArray(x.stack))) for (const [k, v] of Object.entries(x)) ga(v, fallet, Array.isArray(x) || /^\d+$/.test(k) ? del : del ? `${del}.${k}` : k);
  };
  const tomt = (x, fallet, del) => {
    if (Array.isArray(x)) { for (const v of x) tomt(v, fallet, del); return; }
    const m = typeof x === 'string' ? TOMT.exec(x) : null;
    if (!m) return;
    const k = `en lucka i ${del}`;
    if (!ut.has(k)) ut.set(k, { utdrag: x.slice(Math.max(0, m.index - 60), m.index + m[0].length + 40).replace(/\s+/g, ' ').trim(), platser: [] });
    ut.get(k).platser.push(fallet);
  };
  for (const [namn, f] of Object.entries(bild.fall ?? {})) {
    ga(f, namn, '');
    for (const del of LASTA_TEXTER) tomt(del.split('.').reduce((x, k) => x?.[k], f), namn, del);
    // En plan utan pass eller utan veckor är också ett värde som har blivit fel.
    for (const k of ['pass', 'veckor']) if (Array.isArray(f?.plan?.[k]) && !f.plan[k].length) { const nyckel = `inga ${k} i plan`; if (!ut.has(nyckel)) ut.set(nyckel, { utdrag: f.plan.spann ?? '', platser: [] }); ut.get(nyckel).platser.push(namn); }
  }
  return ut;
}
/** Kom undantaget i provets eget underlag, där baslinje.mjs härmar byggets lager? Då är den första raden i stacken provets, eller underlaget en av de närmaste. */
const iUnderlaget = (stack) => /scripts\/planera\/baslinje\.mjs/.test(stack[0] ?? '') || /(?:stodetsUnderlag|larDigetsUnderlag)/.test(stack.slice(0, 6).join(' '));

async function prova(R, alla, metod, n, grund) {
  const { d, andringar } = varianten(metod, n);
  const ut = { metod: metod.id, samling: metod.samling, variant: n, andringar, fynd: [] };
  const borjan = Date.now();
  if (!harSida(R, metod.samling, d)) return { ...ut, utfall: 'ingen sida' };
  let sparr;
  try { sparr = sparrarna(R, metod.samling, metod.id, d); } catch (e) { const x = felet(e); return { ...ut, utfall: 'spärren kastar', fynd: [{ slag: 'spärr', fel: x.fel, stack: x.stack, platser: ['spärrarna'] }] }; }
  if (sparr.length) return { ...ut, utfall: 'stoppad', sparr };
  const bild = await ogonblicksbild(R, { ...metod, d }, alla[metod.samling], { pdf: false, fall: 'karna' });
  // Samma fel på samma rad i flera fall är ett fynd, med fallen som platser.
  const per = new Map();
  for (const f of felenI(bild)) { const k = `${f.fel}|${f.stack[0] ?? ''}`; if (per.has(k)) per.get(k).platser.push(f.vag); else per.set(k, { slag: iUnderlaget(f.stack) ? 'underlaget' : 'undantag', fel: f.fel, stack: f.stack, platser: [f.vag] }); }
  ut.fynd.push(...per.values());
  for (const [k, x] of vardefelen(bild)) if (!grund.vardefel.has(k)) ut.fynd.push({ slag: 'värde', fel: `${k}: ${x.utdrag}`, stack: [], platser: x.platser });
  const tid = Date.now() - borjan;
  if (tid > 5000) ut.fynd.push({ slag: 'långsam', fel: `varianten tog ${Math.round(tid / 1000)} sekunder`, stack: [], platser: [] });
  return { ...ut, utfall: ut.fynd.length ? 'fynd' : 'utan fynd' };
}

const UTFALL = ['stoppad', 'ingen sida', 'utan fynd', 'fynd', 'spärren kastar'];
/** Slaget av ändring, ur ändringen i ord, för räkningen sist. */
const slagetAv = (andringar) => (andringar.length > 1 ? 'två ändringar' : / standardens /.test(andringar[0]) ? 'standardens ord' : /tas bort$/.test(andringar[0]) ? 'tas bort' : /töms$/.test(andringar[0]) ? 'töms' : /gång till$|rad till$/.test(andringar[0]) ? 'en rad till' : /fel typ/.test(andringar[0]) ? 'fel typ' : 'ett annat ord eller tal');
const SLAGEN = ['tas bort', 'töms', 'en rad till', 'standardens ord', 'ett annat ord eller tal', 'fel typ', 'två ändringar'];
/** Alla varianter av en metod: räkningen, fynden och, för en enda variant, vad som hände. */
async function provaMetoden(R, alla, metod) {
  // Metoden som den är, i samma fall: det den själv säger är inget fynd i varianterna, och ett undantag här är metodens eget.
  const egen = await ogonblicksbild(R, metod, alla[metod.samling], { pdf: false, fall: 'karna' });
  const grund = { vardefel: vardefelen(egen) };
  const fynd = felenI(egen).map((f) => ({ metod: metod.id, samling: metod.samling, variant: 0, andringar: ['metoden som den är'], slag: 'undantag', fel: f.fel, stack: f.stack, platser: [f.vag] }));
  const rakning = Object.fromEntries(UTFALL.map((u) => [u, 0])), slagen = {};
  const rader = [];
  for (const n of enVariant === undefined ? Array.from({ length: ANTAL }, (_, i) => i + 1) : [enVariant]) {
    const x = await prova(R, alla, metod, n, grund);
    rakning[x.utfall]++;
    const slag = slagetAv(x.andringar);
    slagen[slag] ??= Object.fromEntries(UTFALL.map((u) => [u, 0]));
    slagen[slag][x.utfall]++;
    for (const f of x.fynd) fynd.push({ metod: x.metod, samling: x.samling, variant: x.variant, andringar: x.andringar, ...f });
    if (enVariant !== undefined) rader.push(`${metod.id}, variant ${n}: ${x.andringar.join(' och ')}`, `  utfall: ${x.utfall}`, ...(x.sparr ?? []).map((s) => `  spärren: ${s}`), ...x.fynd.flatMap((f) => [`  ${f.slag}: ${f.fel}`, `    i ${f.platser.join(', ')}`, ...f.stack.map((s) => `      ${s}`)]));
  }
  return { id: metod.id, rakning, slagen, fynd, rader };
}

// ---------- Trådarna ----------

const R = await laddaRotterna();
const alla = lasMetoderna();
const metoder = urvalet(R, alla).filter((m) => !bara || bara.includes(m.id));

if (!isMainThread) {
  // En tråd tar en metod i taget och svarar med räkningen och fynden.
  parentPort.on('message', async (id) => { parentPort.postMessage(await provaMetoden(R, alla, metoder.find((m) => m.id === id))); });
} else {
  if (!metoder.length) { console.error('Ingen metod med en sida i modulen heter så.'); process.exit(2); }
  const tradar = Math.max(1, Math.min(Number(varde('--tradar') ?? Math.min(8, availableParallelism() - 1)), metoder.length));
  console.log(`metodfuzz: frö ${FRO}, ${enVariant === undefined ? `${ANTAL} varianter per metod` : `variant ${enVariant}`}, ${metoder.length} metoder${tradar > 1 ? `, ${tradar} trådar` : ''}\n`);
  const svar = new Map();
  if (tradar === 1) for (const m of metoder) svar.set(m.id, await provaMetoden(R, alla, m));
  else {
    const ko = metoder.map((m) => m.id);
    await Promise.all(Array.from({ length: tradar }, () => new Promise((klar, fel) => {
      const w = new Worker(new URL(import.meta.url), { argv: args });
      const nasta = () => { const id = ko.shift(); if (id === undefined) { w.terminate(); klar(); } else w.postMessage(id); };
      w.on('message', (x) => { svar.set(x.id, x); nasta(); });
      w.on('error', fel);
      nasta();
    })));
  }
  const allaFynd = [], summor = Object.fromEntries(UTFALL.map((u) => [u, 0])), perSlag = {};
  for (const m of metoder) {
    const x = svar.get(m.id);
    for (const u of UTFALL) summor[u] += x.rakning[u];
    for (const [slag, r] of Object.entries(x.slagen)) { perSlag[slag] ??= Object.fromEntries(UTFALL.map((u) => [u, 0])); for (const u of UTFALL) perSlag[slag][u] += r[u]; }
    allaFynd.push(...x.fynd);
    for (const r of x.rader) console.log(r);
    const slag = (namn) => new Set(x.fynd.filter((f) => f.slag === namn).map((f) => f.variant)).size;
    if (enVariant === undefined) console.log(`${m.samling === 'metoder' ? 'Lär dig metoden ' : 'Planera insatsen'}  ${m.id}: ${x.rakning.stoppad} stoppade av spärrarna, ${x.rakning['ingen sida']} utan sida, ${x.rakning['utan fynd']} körda utan fynd${x.rakning.fynd ? `, ${x.rakning.fynd} med fynd (${[['undantag', 'undantag'], ['värde', 'värde'], ['underlaget', 'i underlaget'], ['långsam', 'långsamma']].filter(([k]) => slag(k)).map(([k, ord]) => `${slag(k)} ${ord}`).join(', ')})` : ''}${x.rakning['spärren kastar'] ? `, ${x.rakning['spärren kastar']} där en spärr kastar` : ''}`);
  }
  // Fynden efter rot: samma slag av fynd på samma rad i koden är en rot, med varje metod och ändring som gav det.
  const utanTal = (t) => t.replace(/"[^"]*"|'[^']*'/g, '"…"').replace(/\d+/g, 'N');
  const rotenAv = (f) => (f.slag === 'värde' ? f.fel.split(': ')[0] : f.stack[0] ? f.stack[0].replace(/:\d+\)?$/, '').replace(/^(.*?) ?\(?([^\s(]+)$/, (_, namn, fil) => `${fil}${namn ? ` ${namn.replace(/^Module\./, '')}` : ''}`) : utanTal(f.fel));
  const rotter = new Map();
  for (const f of allaFynd) { const k = `${f.slag}: ${rotenAv(f)}`; rotter.set(k, [...(rotter.get(k) ?? []), f]); }
  const antal = Object.values(summor).reduce((a, b) => a + b, 0);
  if (enVariant === undefined) {
    console.log(`\n${antal} varianter: ${summor.stoppad} stoppade av spärrarna, ${summor['ingen sida']} utan sida, ${summor['utan fynd']} körda utan fynd, ${summor.fynd} med fynd och ${summor['spärren kastar']} där en spärr kastar.`);
    console.log(`\nEfter slaget av ändring:    ${['stoppade', 'utan sida', 'utan fynd', 'med fynd', 'spärr kastar'].map((u) => u.padStart(13)).join('')}`);
    for (const slag of SLAGEN.filter((x) => perSlag[x])) console.log(`  ${slag.padEnd(26)}${UTFALL.map((u) => String(perSlag[slag][u]).padStart(13)).join('')}`);
    console.log(rotter.size ? `\n${allaFynd.length} fynd med ${rotter.size} rötter:\n` : '\nInga fynd.');
    let nr = 0;
    for (const [rot, fynd] of [...rotter].sort((a, b) => b[1].length - a[1].length)) {
      nr++;
      const felen = [...new Set(fynd.map((f) => utanTal(f.fel)))];
      console.log(`${nr}. ${rot}\n   ${fynd.length} fynd i ${new Set(fynd.map((f) => f.metod)).size} metoder. ${felen.length === 1 ? 'Felet' : 'Felen'}: ${felen.slice(0, 4).join(' | ')}${felen.length > 4 ? ` | och ${felen.length - 4} till` : ''}`);
      for (const s of fynd[0].stack) console.log(`      ${s}`);
      for (const f of fynd) console.log(`   - ${f.metod}, variant ${f.variant}: ${f.andringar.join(' och ')}${f.platser.length ? ` (${f.platser.length} ${f.platser.length === 1 ? 'ställe' : 'ställen'}, först ${f.platser[0]})` : ''}`);
      console.log('');
    }
  }
  const ut = varde('--ut');
  if (ut) writeFileSync(ut, `${JSON.stringify({ fro: FRO, antal: ANTAL, summor, perSlag, rotter: [...rotter].sort((a, b) => b[1].length - a[1].length).map(([rot, fynd]) => ({ rot, antal: fynd.length, metoder: [...new Set(fynd.map((f) => f.metod))], fynd })) }, null, 1)}\n`);
  process.exit(allaFynd.length ? 1 : 0);
}
