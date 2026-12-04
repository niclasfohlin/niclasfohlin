// Planera insatsen (sajtens K-489; Niclas 2026-10-24: "Planera insatsen gillar jag", och "bygg EN som du testar på flera
// olika sätt att den funkar. dvs en standard"). Läraren väljer första passet, dagarna och antalet veckor; planen räknar
// fram passen och uppföljningen ur metodens fil. Veckorna i planen följer gruppens steg i metoden: en vecka kan tas om, och
// lov och inställda pass flyttar resten fram (Codex-granskningen av utkastet 2026-10-24). Allt räknas med datum som text
// (ÅÅÅÅ-MM-DD) i UTC, så att sommartiden aldrig flyttar en dag. Sajtens METODER.md under Planera insatsen säger hur
// metodens fält skrivs.
import { arEnElev, periodensLangd, postensRad, tidensMatt, tidensVeckotakt } from './index.js';
import { allaTexter, antalText, decimal, forstaLedet, forstaOrdet, liten, mening, meningarna, ORDNINGSTAL, rentText, sammaElev, skyddaRegex, somLista, stor, talAv, talIRegex, talText, tvasiffrigt, utanFogar, utanPunkt, veckorText } from './text.js';

const DAG = 86400000;
const tillTid = (s) => { const [a, m, d] = s.split('-').map(Number); return Date.UTC(a, m - 1, d); };
const tillText = (t) => new Date(t).toISOString().slice(0, 10);

/** Dagen ur ett datum i en metods fil, som YAML läser som ett datum eller en text, ÅÅÅÅ-MM-DD (granskningen rot-3, fynd 13). @param {unknown} d */
export const dagAv = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : typeof d === 'string' ? d.slice(0, 10) : '');
/** Dagarna från ett datum till ett annat, negativt när det andra är före: kopians ålder i båda lagren och Före i Lär dig metoden (sajtens K-630). @param {string} fran @param {string} till */
export const dagarMellan = (fran, till) => Math.round((tillTid(till) - tillTid(fran)) / DAG);
/**
 * Följderna i en lista: det som följer på det före står i samma följd, som pass 3–5, veckorna 1–2 och kalenderveckorna
 * v. 48–49, en rot för passen, kalenderveckorna och veckorna i Mitt i (granskningen rot-3, fynd 25).
 * @template T
 * @param {T[]} lista i ordning
 * @param {(fore: T, x: T) => boolean} foljer
 * @returns {T[][]}
 */
export const foljderna = (lista, foljer) => lista.reduce((ut, x) => { const f = ut[ut.length - 1]; if (f && foljer(f[f.length - 1], x)) f.push(x); else ut.push([x]); return ut; }, /** @type {T[][]} */ ([]));
/** Datumet n dagar efter (eller före) s. @param {string} s @param {number} n */
export const plusDagar = (s, n) => tillText(tillTid(s) + n * DAG);
/** Veckodagen, 1 för måndag till 7 för söndag. @param {string} s */
export const veckodag = (s) => ((new Date(tillTid(s)).getUTCDay() + 6) % 7) + 1;
/**
 * Passen som ligger flyttade till en veckodag som har blivit passdag, från en dag: den dagen hade fått ett eget pass, men en dag
 * har ett pass, så veckan får ett pass mindre, och sidan säger det (verifieringen av Planera 1.0, P2: Textsamtals tredje pass i
 * vecka 1 föll bort utan en mening, när tisdagens pass var flyttat till onsdag och onsdag blev passdag).
 * @param {{ pass: { datum: string, nr: number, flyttatFran?: string }[] }} plan
 * @param {number} dag veckodagen, 1 för måndag
 * @param {string} [fran] dagen bytet gäller från; tomt för hela planen
 */
export const flyttadePaNyDag = (plan, dag, fran = '') => plan.pass.filter((p) => !!p.flyttatFran && p.datum >= fran && veckodag(p.datum) === dag && veckodag(p.flyttatFran) !== dag);
/** Måndagen i samma vecka. @param {string} s */
export const mandagen = (s) => plusDagar(s, 1 - veckodag(s));
/** Är texten ett riktigt datum i formen ÅÅÅÅ-MM-DD? @param {unknown} s */
export const arDatum = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && tillText(tillTid(s)) === s;
/**
 * Går datumet att börja en plan på: ett riktigt datum mellan år 2000 och 2099, åren som länken läser. En rot för länken
 * (lasVal) och fältet för första dagen i båda lagren, så att sidan aldrig sparar ett datum som länken sedan inte läser
 * (Planera 1.0, M11: gränserna stod i lasVal och i Planera insatsen var för sig, och Lär dig metoden prövade dem inte, så ett
 * år långt bort sparades och valen lästes inte nästa gång). @param {unknown} s @returns {s is string}
 */
export const arStartdatum = (s) => arDatum(s) && /** @type {string} */ (s) >= '2000-01-01' && /** @type {string} */ (s) <= '2099-12-31';
/** Beskedet när fältet för första dagen har ett datum som inte går att börja på, i båda lagren (arStartdatum). @param {boolean} tomt fältet är tomt */
export const startdatumetsBesked = (tomt) => (tomt ? 'Planen behöver ett datum, så den har kvar sitt.' : 'Välj ett datum mellan år 2000 och 2099. Planen har kvar sitt datum.');

/** Veckans nummer enligt ISO 8601, som svenska kalendrar använder: vecka 1 är veckan med årets första torsdag. @param {string} s */
export function isoVecka(s) {
  const torsdag = tillTid(s) + (4 - veckodag(s)) * DAG;
  const ar = new Date(torsdag).getUTCFullYear();
  return { ar, vecka: Math.floor((torsdag - Date.UTC(ar, 0, 1)) / DAG / 7) + 1 };
}
/** Veckans nyckel i länken och i lovlistan, som 2026-52. @param {string} s */
export const veckonyckel = (s) => { const v = isoVecka(s); return `${v.ar}-${tvasiffrigt(v.vecka)}`; };
/** Kalenderveckans nummer ur en veckas nyckel, "2026-53" ger 53, så att ingen läser nyckeln för hand (rotprovet inför Planera 1.0, nr 29). @param {string} nyckel */
export const veckanUrNyckel = (nyckel) => Number(String(nyckel).split('-')[1]);

/** Påskdagen ett år (den gregorianska påskregeln, Meeus, Jones och Butcher). @param {number} ar */
export function paskdagen(ar) {
  const a = ar % 19, b = Math.floor(ar / 100), c = ar % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const manad = Math.floor((h + l - 7 * m + 114) / 31), dag = ((h + l - 7 * m + 114) % 31) + 1;
  return `${ar}-${tvasiffrigt(manad)}-${tvasiffrigt(dag)}`;
}

/**
 * De dagar ett år då skolan är stängd i hela landet: helgdagarna i lagen om allmänna helgdagar och de tre aftnarna
 * (julafton, nyårsafton och midsommarafton). Lov och studiedagar skiljer sig mellan skolor, så dem anger läraren.
 * @param {number} ar
 * @returns {Map<string, string>} datumet och dagens namn
 */
export function rodaDagar(ar) {
  const pask = paskdagen(ar);
  const lordagMellan = (fran) => { let s = `${ar}-${fran}`; while (veckodag(s) !== 6) s = plusDagar(s, 1); return s; };
  const midsommar = lordagMellan('06-20');
  return new Map([
    [`${ar}-01-01`, 'nyårsdagen'], [`${ar}-01-06`, 'trettondedag jul'], [plusDagar(pask, -2), 'långfredagen'], [pask, 'påskdagen'],
    [plusDagar(pask, 1), 'annandag påsk'], [`${ar}-05-01`, 'första maj'], [plusDagar(pask, 39), 'Kristi himmelsfärdsdag'],
    [plusDagar(pask, 49), 'pingstdagen'], [`${ar}-06-06`, 'nationaldagen'], [plusDagar(midsommar, -1), 'midsommarafton'],
    [midsommar, 'midsommardagen'], [lordagMellan('10-31'), 'alla helgons dag'], [`${ar}-12-24`, 'julafton'], [`${ar}-12-25`, 'juldagen'],
    [`${ar}-12-26`, 'annandag jul'], [`${ar}-12-31`, 'nyårsafton'],
  ]);
}
const helgdagar = new Map();
/** Dagens namn om skolan är stängd då i hela landet. @param {string} s */
export function helgdag(s) {
  const ar = Number(s.slice(0, 4));
  if (!helgdagar.has(ar)) helgdagar.set(ar, rodaDagar(ar));
  return helgdagar.get(ar).get(s);
}

// ---------- Metodens fält ----------

// Planens fält i metodens fil: `plan` överst, `tid`, `perElev`, `tabell` och `resultat` på uppföljningens rader och
// `taggar` och `rubrik` på progressionens. Resultatet, det läraren för in vid mätningen, står bara vid planens fält
// (K-596: det gav nytt datum och en ny lathund fast metodens sida inte visar det).
const PLANENS_RADER = { uppfoljning: ['tid', 'perElev', 'tabell', 'resultat'], progression: ['taggar', 'rubrik'] };

/**
 * Metodens fil utan planens fält. Bara planens sida läser dem: de står inte på metodens sida, i Word eller i lathunden,
 * så de ger inget nytt datum, gör inte om lathunden och prövas inte mot Word och utskriften. Resten står kvar i samma
 * ordning, så att en metod utan planens fält ger samma JSON som förut.
 * @template {Record<string, any>} T @param {T} d @returns {T}
 */
export function utanPlanensFalt(d) {
  const ut = { ...d };
  delete ut.plan;
  for (const [k, falt] of Object.entries(PLANENS_RADER)) {
    if (Array.isArray(ut[k]?.rader)) ut[k] = { ...ut[k], rader: ut[k].rader.map((r) => (r && typeof r === 'object' ? Object.fromEntries(Object.entries(r).filter(([f]) => !falt.includes(f))) : r)) };
  }
  return ut;
}

const TAL = `(${talIRegex(1, 12)})`;
const STRECK = String.raw`\s*[–—-]\s*`;
const lista = (s) => s.split(/\s*(?:,|\boch\b)\s*/).filter(Boolean).map((x) => talAv(x));
// Samlingens ord (riggens standard för undervisningsmetoder, avsnitt 18): undervisningsmetoderna har lektioner där
// Stödundervisning har pass, och motorn läser lektionens ord som passets, "varje lektion" som varje pass, "första lektionen"
// som första passet och "en lektion på 60 minuter" som ett pass på 60 minuter (sajtens K-628). Stödundervisnings ord läses som
// förut, eftersom ingen av dess tider säger lektion.
const LEKTIONENS_ORD = { 'en lektion': 'ett pass', lektion: 'pass', lektionen: 'passet', lektioner: 'pass', lektionerna: 'passen' };
const somPass = (t) => t.replace(/(?<![\p{L}])(?:en lektion|lektion(?:erna|en|er)?)(?![\p{L}])/gu, (o) => LEKTIONENS_ORD[o]);

/**
 * När en rad i metodens uppföljning görs, som ord i fältet `tid` bredvid radens egen text (`nar`). Orden är få och fasta,
 * så att planen kan sätta ett datum och bygget kan stanna på ett ord den inte känner:
 * före, efter, efter N veckor (och N–M veckor), varje pass, i passet, varje vecka, varannan vecka, var N:e vecka,
 * vecka N (och N, M och O eller N–M), första veckan, sista veckan, pass N (och N, M och O eller N–M), sista passet, sista
 * passet efter pass N, när serien är längre än N pass, och villkor, det som läraren bedömer när det händer. Platsen i
 * veckan står före veckan: veckans första pass i vecka N, veckans sista pass i vecka N (också N, M och O) och första
 * passet i sista veckan. De följer metodens veckor också när en vecka tas om, som passets nummer inte gör (Codex
 * 2026-10-27, K-553: Värdeskapandes Sista veckan, dag 1 fick veckans sista pass, och texttypskursernas pass 11 hamnade i
 * fel vecka när vecka 2 togs om).
 * @param {unknown} text
 * @returns {Tid | null}
 */
export function tolkaTid(text) {
  if (typeof text !== 'string') return null;
  const t = somPass(text.trim().toLowerCase().replace(/\s+/g, ' '));
  if (t === 'före') return { typ: 'fore' };
  // I en versions extra pass före pass 1, som Berättelseramens egna ram (Codex 2026-10-27).
  if (t === 'i det extra passet') return { typ: 'extra' };
  if (t === 'efter') return { typ: 'efter', veckor: 0 };
  // Nästa termin: första veckan efter nästa jullov eller sommarlov, som en rad efter de första veckorna (andra ögat på
  // Testbaserat lärande 2026-11-02: "efter 16 veckor" hamnade i januari med start i augusti och i april med start i november).
  if (t === 'nästa termin') return { typ: 'efter', veckor: 0, termin: true };
  let m = t.match(new RegExp(String.raw`^efter ${TAL}(?:${STRECK}${TAL})? veckor?$`, 'u'));
  if (m) return { typ: 'efter', veckor: talAv(m[1]), ...(m[2] ? { till: talAv(m[2]) } : {}) };
  if (t === 'varje pass' || t === 'i passet') return { typ: 'lopande', enhet: 'pass' };
  if (t === 'varje vecka') return { typ: 'lopande', enhet: 'vecka' };
  if (t === 'varannan vecka') return { typ: 'intervall', var: 2 };
  m = t.match(/^var (\d+):e vecka$/);
  if (m) return Number(m[1]) >= 2 ? { typ: 'intervall', var: Number(m[1]) } : null;
  if (t === 'första veckan') return { typ: 'vecka', veckor: [1] };
  if (t === 'sista veckan') return { typ: 'sista-veckan' };
  if (t === 'sista passet') return { typ: 'sista-passet' };
  // Bara när serien blir längre, som Kompissamtals mätning efter det sista samtalet när det är fler än tre (verifieringen
  // 2026-10-26: en plan med fyra samtal saknade den).
  m = t.match(new RegExp(String.raw`^sista passet efter pass ${TAL}$`, 'u'));
  if (m) return { typ: 'sista-passet', efter: talAv(m[1]) };
  // Pass i kursens veckor, som texttypskursernas "pass 6, 8 och 11 i kursens veckor": metodens pass räknat i metodens
  // veckor med metodens fasta antal pass i veckan, så att mätningen följer innehållet när en vecka tas om (Codex
  // 2026-10-27, K-553).
  m = t.match(/^(pass .+) i kursens veckor$/u);
  if (m) { const p = tolkaTid(m[1]); return p?.typ === 'pass' ? { ...p, kurs: true } : null; }
  m = t.match(/^(?:veckans (första|sista) pass i|(första|sista) passet i) (.+)$/u);
  if (m) {
    const plats = (m[1] ?? m[2]) === 'första' ? 'forsta' : 'sista';
    if (m[3] === 'sista veckan') return { typ: 'sista-veckan', plats };
    const v = tolkaTid(m[3]);
    return v?.typ === 'vecka' ? { ...v, plats } : null;
  }
  if (t === 'villkor') return { typ: 'villkor' };
  m = t.match(new RegExp(String.raw`^(vecka|pass) ${TAL}${STRECK}${TAL}$`, 'u'));
  if (m) {
    // Ett spann är alla veckor eller pass i det, som METODER.md säger (Codex 2026-10-24: pass 6–8 gav bara pass 6).
    const [fran, till] = [talAv(m[2]), talAv(m[3])];
    if (!(till > fran)) return null;
    const alla = Array.from({ length: till - fran + 1 }, (_, i) => fran + i);
    return m[1] === 'vecka' ? { typ: 'vecka', veckor: alla } : { typ: 'pass', pass: alla };
  }
  m = t.match(/^(vecka|pass) ([\d\s,]+(?:och \d+)?)$/);
  if (m) {
    const n = lista(m[2]);
    if (!n.length || n.some((x) => !(x >= 1))) return null;
    return m[1] === 'vecka' ? { typ: 'vecka', veckor: n } : { typ: 'pass', pass: n };
  }
  return null;
}

/**
 * Vilka veckor eller pass en rad i metodens progression gäller, ur radens första kolumn (`vecka`): "1", "4–5", "6–8",
 * "9–10 vid behov", "6 till det sista", "Vecka 3", "Pass 2–6" och "Från pass 11". till saknas när raden gäller till
 * slutet. "Efter vecka 7" är det som kommer efter insatsen, som nästa period i Läslistor i grupp: raden står under Efter
 * insatsen och tar ingen vecka i planen (de kalla testarna 2026-10-24: vecka 8 visade nästa period som veckans fokus).
 * @param {unknown} text
 * @returns {{ fran: number, till?: number, vidBehov: boolean, efter?: true } | null}
 */
export function tolkaSteg(text) {
  if (typeof text !== 'string') return null;
  const t = text.trim().toLowerCase().replace(/\s+/g, ' ').replace(/^(?:vecka|pass) /, '');
  const vidBehov = / vid behov$/.test(t);
  const k = t.replace(/ vid behov$/, '');
  let m = k.match(/^(\d+)$/);
  if (m) return { fran: Number(m[1]), till: Number(m[1]), vidBehov };
  m = k.match(new RegExp(String.raw`^(\d+)${STRECK}(\d+)$`, 'u'));
  if (m) return Number(m[2]) > Number(m[1]) ? { fran: Number(m[1]), till: Number(m[2]), vidBehov } : null;
  m = k.match(/^(\d+) till det sista$/) ?? k.match(/^från (?:vecka |pass )?(\d+)$/) ?? k.match(/^(\d+) och framåt$/);
  if (m) return { fran: Number(m[1]), vidBehov };
  m = k.match(/^efter (?:vecka |pass )?(\d+)$/);
  if (m) return { fran: Number(m[1]) + 1, vidBehov, efter: true };
  return null;
}

/**
 * Veckorna i "vecka 3" och "vecka 1–2" som ett spann, { fran: 1, till: 2 }, eller null. Planens pass och metodens saker
 * läser dem lika (sajtens src/lib/metodsaker.ts). Ett hårt mellanslag är ett blanksteg, så att metodens "Vecka 5" med ett hårt
 * mellanslag heter "Vecka 5 i insatsen" och inte läses som kalendervecka 5 bredvid v. 49 (svar-utskrifter och svar-konsistens
 * 2026-12-02: "Vecka 5, v. 4" i Relationell vägledning).
 * @param {unknown} text
 */
export function veckorI(text) {
  if (typeof text !== 'string') return null;
  // Ett mellanrum som metoden har skrivit som hårt, "Vecka 5", är ett mellanrum (K-850: "Vecka 5, v. 3" saknade "i insatsen").
  const m = utanFogar(text).replace(/\s+/gu, ' ').trim().toLowerCase().match(new RegExp(String.raw`^vecka (\d+)(?:${STRECK}(\d+))?$`, 'u'));
  if (!m) return null;
  const fran = Number(m[1]), till = Number(m[2] ?? m[1]);
  return till >= fran ? { fran, till } : null;
}

/**
 * Veckorna som en tabellrad börjar med, "Vecka 3", "3 Venndiagrammet" eller "7–8 Gruppen väljer modell", som ett spann
 * (veckorI), eller null. Planen läser veckans rad i en tabell med en kolumn per nivå med den (den kalla testaren av
 * Faktatextsamtal 2026-10-26: Texterna, vecka för vecka började med veckans nummer och lästes inte).
 * @param {unknown} text
 */
export function radensVeckor(text) {
  const m = utanFogar(text).trim().match(new RegExp(String.raw`^(?:vecka\s+)?(\d+(?:${STRECK}\d+)?)(?=\s|$)`, 'iu'));
  return m ? veckorI(`vecka ${m[1]}`) : null;
}

/**
 * Vilka pass en rad i planens `passen` gäller, ur dess `nar` (betan 2026-10-24: de kalla testarna saknade vad som skiljer
 * passen åt). Ett pass räknas på tre sätt: efter platsen i veckan, "veckans första", "veckans andra", "veckans tredje",
 * "veckans sista" och "veckans övriga" (de mellan första och sista), efter numret i insatsen, "första passet", "pass
 * 7", "pass 2–6", "pass 8 till det sista", "näst sista passet" och "sista passet", eller efter metodens veckor, "vecka
 * 1–3" (Läslistor: vecka 1–3 är passet bara listan, Codex 2026-10-25). Det näst sista passet är Boksamtalets sista
 * läspass, där boken läses ut (riggens omgång 1 2026-10-26).
 * @param {unknown} text
 * @returns {PassensNar | null}
 */
export function tolkaPassen(text) {
  if (typeof text !== 'string') return null;
  const t = somPass(text.trim().toLowerCase().replace(/\s+/g, ' '));
  let m = t.match(/^veckans (första|andra|tredje|fjärde|femte|sista|övriga)(?: pass)?$/);
  if (m) return { typ: 'vecka', plats: m[1] === 'sista' ? 'sista' : m[1] === 'övriga' ? 'ovriga' : ORDNINGSTAL.indexOf(m[1]) };
  if (t === 'första passet') return { typ: 'pass', fran: 1, till: 1 };
  if (t === 'sista passet' || t === 'det sista passet') return { typ: 'sista' };
  if (t === 'näst sista passet' || t === 'det näst sista passet') return { typ: 'nastSista' };
  // Bara i en serie som är längre än N pass, som Kompissamtals samtal 4 och 5 (Codex 2026-10-26: en serie som avslutades
  // efter samtal 1 visade samtal 1 som det avslutande samtalet).
  m = t.match(/^(?:det )?(näst sista|sista) passet efter pass (\d+)$/);
  if (m) return { typ: m[1] === 'sista' ? 'sista' : 'nastSista', efter: Number(m[2]) };
  m = t.match(/^pass (\d+)$/);
  if (m) return { typ: 'pass', fran: Number(m[1]), till: Number(m[1]) };
  m = t.match(new RegExp(String.raw`^pass (\d+)${STRECK}(\d+)$`, 'u'));
  if (m) return Number(m[2]) > Number(m[1]) ? { typ: 'pass', fran: Number(m[1]), till: Number(m[2]) } : null;
  m = t.match(/^pass (\d+) till det sista$/);
  if (m) return { typ: 'pass', fran: Number(m[1]) };
  const v = veckorI(t);
  return v ? { typ: 'veckor', ...v } : null;
}

/**
 * Metodens plan ur dess fält: hur ofta och hur länge (faktarutans tid och period, som standarden läser), progressionens
 * steg och uppföljningens tider. En metod kan planeras när varje rad i uppföljningen har `tid` och varje fält går att
 * läsa; annars ger fel vad som saknas, så att sajten kan stanna bygget och riggen skriva det i sin rapport.
 * @param {{ tid?: string, period?: string, progression?: { enhet?: string, rader: { vecka: string, taggar?: string[] }[] }, uppfoljning?: { rader: { nar: string, tid?: string }[] }, plan?: { passen?: { nar: string }[] } }} d
 * @returns {{ fel: string[], plan?: Metodplan }}
 */
export function metodplan(d) {
  const fel = [];
  const takt = tidensVeckotakt(d.tid);
  const matt = tidensMatt(d.tid ?? '');
  const period = periodensLangd(d.period);
  if (!takt) fel.push(`Faktarutans tid, "${d.tid ?? ''}", säger inte hur många pass i veckan.`);
  if (matt.minst === undefined) fel.push(`Faktarutans tid, "${d.tid ?? ''}", säger inte hur långt passet är.`);
  if (!period) fel.push(`Faktarutans period, "${d.period ?? ''}", går inte att läsa i veckor eller pass.`);
  const rader = d.uppfoljning?.rader ?? [];
  if (!rader.length) fel.push('Metoden har ingen uppföljning, och planen behöver veta när uppföljningen görs.');
  const uppfoljning = rader.map((r, rad) => {
    const tid = tolkaTid(r.tid);
    if (r.tid === undefined) fel.push(`Uppföljningens rad "${r.nar}" har ingen tid. Skriv den med standardens ord, som före, varje vecka, vecka 4 eller efter.`);
    else if (!tid) fel.push(`Uppföljningens rad "${r.nar}" har tiden "${r.tid}", som planen inte känner. Orden står i METODER.md under Planera insatsen.`);
    else if (tid.typ === 'pass' && tid.kurs && (!takt || takt.min !== takt.max || period?.enhet === 'pass')) fel.push(`Uppföljningens rad "${r.nar}" räknar pass i kursens veckor, och det kräver en period i veckor och ett fast antal pass i veckan i faktarutans tid.`);
    return { rad, tid, ...(r.perElev !== undefined ? { perElev: /** @type {true} */ (true) } : {}) };
  });
  const enhetText = (d.progression?.enhet ?? 'Vecka').toLowerCase();
  // En progression vars första kolumn heter När, som Kortskrivnings Pass 1–10, När ni är varma i kläderna och Veckans sista
  // pass, är råd utan veckor: planen kopplar inte raderna till veckor och visar dem i varje vecka (sajtens K-553; Niclas
  // 2026-10-26 sa ja till förslaget).
  const stegEnhet = enhetText === 'pass' ? 'pass' : enhetText === 'vecka' ? 'veckor' : enhetText === 'när' ? 'nar' : null;
  if (d.progression && !stegEnhet) fel.push(`Progressionens första kolumn heter "${d.progression.enhet}". Planen läser veckor och pass, och När som råd utan veckor, så skriv kolumnen som Vecka, Pass eller När.`);
  const steg = (stegEnhet === 'nar' ? [] : d.progression?.rader ?? []).map((r, rad) => {
    const s = tolkaSteg(r.vecka);
    if (!s) fel.push(`Progressionens rad "${r.vecka}" går inte att läsa som ${stegEnhet === 'pass' ? 'pass' : 'veckor'}. Skriv den som 1, 4–5, 6 till det sista eller Från pass 11.`);
    return s ? { rad, ...s } : null;
  });
  steg.forEach((s, i) => {
    const forra = steg[i - 1];
    if (s && forra && (forra.till === undefined || s.fran <= forra.till)) fel.push(`Progressionens rad "${d.progression.rader[i].vecka}" börjar innan raden före slutar.`);
  });
  if (d.plan?.sistaRaden && (stegEnhet !== 'veckor' || steg.length < 2)) fel.push('plan.sistaRaden gäller en progression i veckor med minst två rader: den sista raden tar planens sista vecka när perioden slutar före den.');
  // Planens rader läser samma ord som tidsschemats varianter, utom passets längd (variantensNar), så att en roll kan gälla en
  // plats i vissa veckor, som Faktatextsamtalets förberedelse med bladet Egen text i vecka 6–8.
  const passen = (d.plan?.passen ?? []).map((p, rad) => {
    const nar = variantensNar(p.nar);
    if (!nar || nar.typ === 'minuter') fel.push(`Planens pass "${p.nar}" går inte att läsa. Skriv det som veckans första, veckans sista, veckans övriga, första passet, pass 7, pass 2–6, pass 8 till det sista, näst sista passet, sista passet, vecka 1–3, veckans första pass i vecka 2–5 eller sista passet i vecka 5.`);
    return { rad, nar };
  });
  const egna = metodensSkattningar(d);
  fel.push(...egna.fel);
  if (fel.length) return { fel };
  return {
    fel,
    plan: {
      takt: /** @type {{ min: number, max: number }} */ (takt),
      minuter: { min: /** @type {number} */ (matt.minst), max: /** @type {number} */ (matt.minuter) },
      period: /** @type {NonNullable<ReturnType<typeof periodensLangd>>} */ (period),
      stegEnhet: stegEnhet ?? 'veckor',
      steg: /** @type {Steg[]} */ (steg),
      uppfoljning: /** @type {{ rad: number, tid: Tid, perElev?: true }[]} */ (uppfoljning),
      passen: /** @type {{ rad: number, nar: PassensNar | VariantensNar }[]} */ (passen),
      skattningar: egna.skattningar,
      // En metod med en elev, så att texterna säger eleven (vemsOrd, K-816).
      ...(arEnElev(d) ? { enElev: /** @type {const} */ (true) } : {}),
      // Planens förval i veckor när längden beror på något metoden säger (plan.veckoval).
      ...(typeof d.plan?.veckoval?.forval === 'number' && periodensLangd(d.period ?? '')?.enhet !== 'pass' ? { forvaldaVeckor: d.plan.veckoval.forval } : typeof d.plan?.versionsval?.versioner?.[0]?.veckor === 'number' ? { forvaldaVeckor: d.plan.versionsval.versioner[0].veckor } : {}),
      // Planens förval av pass i veckan när metoden säger hur många den helst vill ha, som Gruppstärkandes "gärna två de
      // första sex veckorna" (plan.taktval; K-851, K-646 d1: förvalet var metodens minsta antal).
      ...(typeof d.plan?.taktval?.forval === 'number' ? { forvaldTakt: d.plan.taktval.forval } : {}),
      // Skolveckorna före första passet som det metoden gör före start behöver, när det är fler än en (plan.foreVeckor).
      ...(typeof d.plan?.foreVeckor === 'number' ? { foreVeckor: d.plan.foreVeckor } : {}),
      // Ett extra pass före pass 1 i planens version (sajten sätter plan.extraPass ur versionen), vars dag planera räknar.
      ...(d.plan?.extraPass ? { extraPass: /** @type {const} */ (true) } : {}),
      // Progressionens sista rad tar planens sista vecka när perioden slutar före den (plan.sistaRaden).
      ...(d.plan?.sistaRaden ? { sistaRaden: true } : {}),
    },
  };
}

// ---------- Metodens texter i planen ----------
// Texterna ur metoden som planen visar, på ett ställe (sajtens K-515), så att sajten länkar namnen i dem och standarden
// prövar att de går att läsa i planens ram. Metoden är roten (Niclas 2026-10-25: "Metoder måste ha en rot för alla dessa
// premisser ... att saker tas alltid från en rot och att den är 1-1 med metodens kort"): planen visar metodens egna texter
// och läser passets tider ur metodens tidsschema, också vissa veckors (varianterna). Metodens texter är skrivna för
// metodens sida, där passet har en remsa och veckorna metodens nummer, så en mening om metodens sida står i plan.utan, och i
// en stege skrivs metodens veckor med siffror, så att planen kan skriva dem som sina (veckornaIPlanen). Riggen prövar samma
// sak (planFel).

/**
 * Tidsschemats text som planen visar den, utan meningarna i plan.utan: de som gäller metodens sida, som "Remsan visar
 * passet från vecka 4", eller passets tider som planen visar som delar.
 * @param {string | undefined} text
 * @param {string[]} [utan]
 */
export const planensInledning = (text, utan = []) => meningarna(text).filter((m) => !utan.some((u) => u.trim() === m)).join(' ');

/**
 * Planens egna fält och de texter i metoden som bara planen läser, med var de står: uppföljningen, progressionen,
 * checklistan och fälten i plan.
 * @param {MetodensTexter} d
 * @returns {[string, string][]}
 */
export const planensTexter = (d) => [
  ...(d.uppfoljning?.rader ?? []).map((r) => /** @type {[string, string]} */ ([`Uppföljningens rad "${r.nar}"`, r.vad])),
  ...(d.progression?.rader ?? []).flatMap((r) => [r.fokus, r.roll, r.led, r.eleverna, r.vidare ? vidareMening(r.vidare) : undefined].filter(Boolean).map((t) => /** @type {[string, string]} */ ([`Progressionens rad "${r.vecka}"`, t]))),
  ...(d.checklista?.punkter ?? []).map((p) => /** @type {[string, string]} */ (['Checklistan', p])),
  ...(d.plan?.passen ?? []).flatMap((p) => (p.text ? [/** @type {[string, string]} */ ([`Planens pass "${p.nar}"`, p.text])] : [])),
  ...(d.plan?.fore ?? []).map((t) => /** @type {[string, string]} */ (['Planens fore', t])),
  ...(d.plan?.justera ?? []).map((t) => /** @type {[string, string]} */ (['Planens justera', t])),
  ...(d.plan?.utvardering ?? []).map((t) => /** @type {[string, string]} */ (['Planens utvärdering', t])),
  ...(d.plan?.atgard ? [/** @type {[string, string]} */ (['Planens åtgärd', d.plan.atgard])] : []),
  ...(d.plan?.upprepa ? [/** @type {[string, string]} */ (['Planens upprepa', d.plan.upprepa])] : []),
  // Det eleven väljer och övningen (K-822): metodens meningar om när och hur, som planen visar i bandet och i veckorna.
  ...(d.plan?.valet ? [/** @type {[string, string]} */ (['Planens valet, nar', d.plan.valet.nar])] : []),
  ...(d.plan?.valet?.senare ? [/** @type {[string, string]} */ (['Planens valet, senare', d.plan.valet.senare])] : []),
  ...(d.plan?.valet?.fraga ? [/** @type {[string, string]} */ (['Planens valet, fraga', d.plan.valet.fraga])] : []),
  ...(d.plan?.ovning ? [/** @type {[string, string]} */ (['Planens övning', d.plan.ovning.text])] : []),
  ...(d.plan?.ovning?.lov ? [/** @type {[string, string]} */ (['Planens övning, lov', d.plan.ovning.lov])] : []),
  ...(d.plan?.nivaval ? [/** @type {[string, string]} */ (['Planens nivåval', d.plan.nivaval.text])] : []),
  ...(d.plan?.langdval ? [/** @type {[string, string]} */ (['Planens längdval', d.plan.langdval.text])] : []),
  ...(d.plan?.taktval ? [/** @type {[string, string]} */ (['Planens taktval', d.plan.taktval.text])] : []),
  ...(d.plan?.veckoval ? [/** @type {[string, string]} */ (['Planens veckoval', d.plan.veckoval.text])] : []),
  ...(d.plan?.versionsval ? [/** @type {[string, string]} */ (['Planens versionsval', d.plan.versionsval.text])] : []),
  ...(d.plan?.variantval ? [/** @type {[string, string]} */ (['Planens variantval', d.plan.variantval.text])] : []),
  ...(d.plan?.versionsval?.versioner ?? []).flatMap((v) => (v.fore ?? []).map((t) => /** @type {[string, string]} */ ([`Planens version "${v.namn}", fore`, t]))),
  ...(d.plan?.lektionsval ? [/** @type {[string, string]} */ (['Planens lektionsval', d.plan.lektionsval.text])] : []),
  ...(d.plan?.lektionsval?.klar ? [/** @type {[string, string]} */ (['Planens lektionsval, klar', d.plan.lektionsval.klar])] : []),
  ...(d.plan?.skattningar ?? []).flatMap((x) => [...(x.text ? [/** @type {[string, string]} */ ([`Planens skattning "${x.namn}"`, x.text])] : []), ...(x.regler ?? []).flatMap((r) => (r.text ? [/** @type {[string, string]} */ ([`Regeln "${r.om}" i planens skattning "${x.namn}"`, r.text])] : []))]),
];

/**
 * Alla texter ur metoden som planen visar: planens egna (planensTexter) och metodens passets delar, tidsschemats inledning
 * som planen visar den, efter passet, gruppen, principerna, Hem och skola, och tabellerna för pass med egen ordning och
 * med veckorna och nivåerna.
 * @param {MetodensTexter} d
 * @returns {string[]}
 */
/**
 * Ramen med veckornas sidor, som planens pass läser (plan.veckansPass), eller undefined.
 * @template {{ rubrik: string }} R
 * @param {{ ramar?: { ramar?: R[] }, plan?: { veckansPass?: string } }} d
 * @returns {R | undefined}
 */
export const veckansPassRam = (d) => (d.ramar?.ramar ?? []).find((r) => r.rubrik === d.plan?.veckansPass);

/**
 * Ett fälts namn på veckans sida som veckans pass, en rot för alla som läser det: "Pass 9", "Dag 2", "Pass 9 i sex steg" i
 * en version (K-576), och med ett namn efter kolon som säger det viktigaste i passet, "Dag 2: Läsarens prov" (sajtens
 * K-872; riggens fråga 2026-12-04). Ger slaget, numret, versionen och namnet, och null för ett fält som inte är ett pass,
 * som Ordverkstads "Pass 1, ordpasset". Namnet följer med i passets namn i planen, så att meningen om ett pass som
 * faller bort säger det.
 * @param {string} rubrik
 * @returns {{ slag: 'pass' | 'dag', ord: string, nr: number, version?: string, namn?: string } | null}
 */
export function passfaltet(rubrik) {
  const m = String(rubrik ?? '').trim().match(/^(pass|dag) (\d+)(?: i ([^:]+?))?(?::\s*(.+))?$/i);
  if (!m) return null;
  return { slag: /** @type {'pass' | 'dag'} */ (m[1].toLowerCase()), ord: m[1], nr: Number(m[2]), ...(m[3] ? { version: m[3].trim() } : {}), ...(m[4] ? { namn: m[4].trim() } : {}) };
}

/**
 * Metodens vecka för kursens pass, ur fälten Pass N på veckornas sidor, så att länken till veckans manus följer passet när
 * ett lov eller en röd dag har flyttat det (sajtens Rimligheten 2026-10-27: Sagobokens pass 26–27 hör till metodens vecka 9).
 * I standarden med veckornasPass, som läser samma fält (sajtens K-879).
 * @param {Record<string, any>} d metodens fil
 * @param {string} [version]
 * @returns {Record<string, number> | undefined}
 */
export function passensVeckor(d, version) {
  const ram = veckansPassRam(d);
  if (!ram) return undefined;
  /** @type {Record<string, number>} */
  const ut = {};
  for (const { del, led } of versionensDelar(d, ram, version)) {
    const vecka = led.match(/^vecka (\d+)$/i)?.[1];
    if (!vecka) continue;
    for (const fa of del.falt ?? []) { const p = passfaltet(faltetIVersionen(fa.rubrik, version)?.rubrik ?? ''); const nr = p?.slag === 'pass' ? String(p.nr) : undefined; if (nr && !ut[nr]) ut[nr] = Number(vecka); }
  }
  return Object.keys(ut).length ? ut : undefined;
}

/**
 * Veckans pass på veckornas sidor (plan.veckansPass, sajtens K-553): fälten "Pass N", "Dag N" i en vecka, "Pass N i
 * <version>" och med ett namn efter kolon (passfaltet), med fältets delar som ett pass med egen tabell, eller det som
 * skiljer (faltetsSkillnader). Nyckeln är kursens nummer, "24", eller veckan och dagen, "3.2". En rot för sidan och
 * modulprovets baslinje, som räknade passen utan veckans fält (sajtens K-879).
 * @param {Record<string, any>} d metodens fil
 * @param {string | undefined} version planens version (K-576)
 * @param {(ri: number, di: number) => string} adress fältets adress, ramens del på metodens sida
 * @returns {Record<string, any> | undefined}
 */
export function veckornasPass(d, version, adress) {
  const ramen = veckansPassRam(d);
  if (!ramen) return undefined;
  const ramar = d.ramar?.ramar ?? [];
  const ri = ramar.indexOf(ramen);
  /** @type {Record<string, any>} */
  const ut = {};
  const medMer = ({ mer, ...x }) => ({ ...x, ...(mer?.length ? { mer } : {}) });
  // Passets delar, som ett fält som bara säger det som skiljer står i: tidsschemats och tabellernas som planens rader leder
  // till (K-585: Sagobokens skrivpass och bokpass).
  const delnamn = passetsDelnamn(d);
  // I en metod med versioner i planens val (K-576) gäller en veckosida som "Skattjakten vecka 3" sin version, och ett fält
  // utan rader som hör till en annan version. Fältet "Dag N" är veckans pass N, med nyckeln vecka.N (Värdeskapande).
  const alla = versionernasNamn(d);
  // En del som bara säger "som i tabellen Dag 2" får tabellens rad med samma namn, så att läraren ser vad delen är utan att
  // lämna planen (Rimligheten 2026-10-27: Värdeskapandes Hitta draget och Jämför stod bara som hänvisningar).
  const tabellerna = [
    ...(d.tidsschema ? [{ rubrik: d.tidsschema.rubrik, delar: d.tidsschema.rader }] : []),
    ...(d.tabeller ?? []).flatMap((t) => { const x = tabellensDelar(t); return x ? [{ rubrik: t.rubrik, delar: x.delar }] : []; }),
  ];
  // Rubrikerna, delarnas namn och texterna läses som text, så att en metod som saknar en av dem, eller har den som en annan
  // typ, inte stannar planen (modulprovets robusthet för 1.0.2: tidsschemats rubrik saknades i en variant).
  const somITabellen = (x) => {
    const namn = String(x.vad ?? '').match(/^som i tabellen (.+?)\.?$/iu)?.[1]?.toLocaleLowerCase('sv');
    const t = namn ? tabellerna.find((y) => delnyckel(y.rubrik) === namn || delnyckel(y.rubrik).startsWith(`${namn},`)) : undefined;
    const rad = (t?.delar ?? []).find((y) => delnyckel(y.fas) === delnyckel(x.fas));
    return rad ? { ...x, vad: rad.vad } : x;
  };
  const versionensEgna = new Set();
  for (const { del, di, led } of versionensDelar(d, ramar[ri], version)) {
    const vecka = String(led ?? '').match(/^vecka (\d+)$/i)?.[1];
    for (const f of del.falt ?? []) {
      // Ett fält som "Pass 9 i sex steg" är passet i den versionen och står i stället för "Pass 9" (K-576, Sagoboken).
      const iv = faltetIVersionen(f.rubrik, version);
      if (!iv) continue;
      // Fältets namn ur standardens rot (passfaltet), med ett namn efter kolon som "Dag 2: Läsarens prov" (K-872).
      const p = passfaltet(iv.rubrik);
      const dag = vecka && p?.slag === 'dag' && !p.version ? p.nr : undefined;
      const nr = dag ? `${vecka}.${dag}` : p?.slag === 'pass' && !p.version ? String(p.nr) : undefined;
      if (!nr || (!iv.egen && versionensEgna.has(nr))) continue;
      if (iv.egen) versionensEgna.add(nr);
      const text = iVersionen(f.text, version, alla);
      const delar = faltetsDelar(text);
      // Ett fält med kursens nummer och ett namn heter efter namnet i länken, "Vecka 8, Tidningens pass", eftersom planens nummer
      // räknar passen som blir av (länkgranskningen av Ordverkstad för 1.0.2, P3: "Vecka 8, Pass 24" under "Pass 23 av 23").
      const bas = { namn: `${forstaLed(String(del.rubrik ?? ''))}, ${p?.slag === 'pass' && p.namn ? p.namn : f.rubrik}`, faltnamn: String(f.rubrik ?? ''), adress: adress(ri, di), sida: true };
      if (delar) { ut[nr] = { ...bas, ...(delar.slag ? { slag: delar.slag } : {}), ...(delar.efter ? { efter: delar.efter } : {}), delar: delar.delar.map(somITabellen).map(medMer), fore: delar.fore.map(medMer) }; continue; }
      const sk = faltetsSkillnader(text, delnamn);
      if (sk) ut[nr] = { ...bas, ...(sk.slag ? { slag: sk.slag } : {}), skillnad: { texter: sk.texter, iDelar: sk.iDelar, ovrigt: sk.ovrigt } };
    }
  }
  return ut;
}

/**
 * Passets rader med veckans fält (plan.veckansPass), när varken en rad med tabell eller en variant gäller passet: kursens
 * pass N i veckans fält "Pass N", och veckans pass N i fältet "Dag N". Sidan, kalendern och modulprovets baslinje får samma
 * delar ur den här roten (sajtens K-553 och K-879). Ett fält som bara säger det som skiljer gäller också under en variant.
 * Fältets namn efter kolon är passets namn före planens rader: "Dag 2: Läsarens prov" som det står, och ett fält med kursens
 * nummer efter namnet, "Tidningens pass" för "Pass 24: Tidningens pass", eftersom planens nummer räknar passen som blir av
 * (sajtens K-872; riggens 8ee907fc: tidningens pass är pass 23 av 23 när ett pass har fallit bort). Passets slag ur fältets
 * första mening är passets namn när planens rader inte ger något (K-585), och utan slag och namn heter passet som fältet.
 * @template R
 * @param {Plan} plan
 * @param {Metodplan} mp
 * @param {Pass} p
 * @param {R[]} roller passets visade rader (passetsVisadeRoller)
 * @param {Record<string, any> | undefined} veckansPass
 * @param {Variant[] | undefined} varianter tidsschemats varianter
 * @param {number} minuter passets längd i planen
 * @returns {R[]}
 */
/**
 * Passets fält på veckans sida (plan.veckansPass): veckans pass N i fältet "Dag N", annars kursens pass N i "Pass N". En rot
 * för passets delar (medVeckansFalt) och sidans fråga om passet har ett eget namn (Codex för 1.0.3).
 * @param {Plan} plan
 * @param {Metodplan} mp
 * @param {Pass} p
 * @param {Record<string, any> | undefined} veckansPass
 */
export function veckansFalt(plan, mp, p, veckansPass) {
  if (!veckansPass) return undefined;
  const nr = kursensPassnummer(plan, mp.takt.min, p, mp.period.enhet === 'veckor' ? mp.period.max ?? mp.period.min : undefined);
  const lage = passetsLage(plan, p);
  return (lage.vecka && lage.plats ? veckansPass[`${lage.vecka}.${lage.plats}`] : undefined) ?? (nr !== null ? veckansPass[String(nr)] : undefined);
}
/**
 * Är passets fält ett helt pass med eget namn, som "Dag 2: Läsarens prov" eller "Pass 24: Tidningens pass"? Ett sådant pass får
 * inte plats i nästa, så veckan och beskedet efter Ställ in föreslår det inte (varSittInnehallText; den andra verifieringen av
 * Planera 1.0.2 och Codex för 1.0.3). Fältets rubrik avgör, och utan den länkens text, där ett namn som inte är Pass N eller
 * Dag N är ett eget namn, som förut.
 * @param {{ namn: string, faltnamn?: string } | undefined} falt
 */
export function heltPass(falt) {
  if (!falt) return false;
  if (falt.faltnamn) return !!passfaltet(falt.faltnamn)?.namn;
  const sista = String(falt.namn ?? '').split(', ').pop() ?? '';
  return !!passfaltet(sista)?.namn || !passfaltet(sista);
}
export function medVeckansFalt(plan, mp, p, roller, veckansPass, varianter, minuter) {
  if (!veckansPass) return roller;
  const iVarianten = !!variantenFor(varianter, passetsLage(plan, p, minuter));
  const tabell = veckansFalt(plan, mp, p, veckansPass);
  if (!tabell || (iVarianten && !tabell.skillnad)) return roller;
  /** @type {any[]} */
  const rr = roller;
  // Fältets egen rubrik, "Pass 24: Tidningens pass", och inte länkens text, som säger bara namnet (Codex för 1.0.3, P2).
  const faltetsNamn = String(tabell.faltnamn ?? String(tabell.namn).split(', ').pop() ?? '');
  const faltet = passfaltet(faltetsNamn);
  const forst = faltet?.namn ? [{ nar: '', kort: faltet.slag === 'pass' ? faltet.namn : faltetsNamn }] : [];
  const slag = tabell.slag ? [{ nar: '', kort: tabell.slag }] : rr.some((r) => r.kort) || forst.length ? [] : [{ nar: '', kort: faltetsNamn }];
  // Ett fält som bara säger det som skiljer står överst och i passets delar, också i ett pass som planens rad leder till en
  // tabell, som Sagobokens bokpass, och leder till veckans sida (K-585).
  if (tabell.skillnad) {
    const sidan = rr.some((r) => r.tabell) ? [] : [{ nar: '', tabell: { namn: tabell.namn, adress: tabell.adress, sida: true } }];
    return /** @type {R[]} */ ([...forst, ...rr, ...slag, ...sidan, ...tabell.skillnad.texter.map((t) => ({ nar: '', text: t })), ...tabell.skillnad.iDelar.map((r) => ({ nar: '', del: r.del, text: r.text })), ...tabell.skillnad.ovrigt.map((o) => ({ nar: '', text: `${o.etikett}: ${o.text}` }))]);
  }
  if (rr.some((r) => r.tabell?.delar?.length)) return roller;
  return /** @type {R[]} */ ([...forst, ...rr, ...slag, { nar: '', tabell }]);
}

/**
 * Fälten på veckans sida som är veckans pass (plan.veckansPass): "Pass N", "Dag N", "Pass N i <version>" och med ett namn
 * efter kolon (passfaltet), med delen de står i. En rot för planens texter och spärren i planensDelarFel (K-585, K-576,
 * K-779, K-872).
 * @param {MetodensTexter} d
 * @returns {{ del: string, f: { rubrik: string, text: string } }[]}
 */
export const veckansPassFalt = (d) => (veckansPassRam(d)?.delar ?? []).flatMap((del) => (del.falt ?? []).filter((f) => !!passfaltet(f.rubrik)).map((f) => ({ del: del.rubrik, f })));

export const visadeTexter = (d) => [
  ...planensTexter(d).map(([, t]) => t),
  ...(d.tidsschema?.rader ?? []).map((r) => r.vad),
  ...(d.tidsschema?.varianter ?? []).map((v) => v.text),
  planensInledning(d.tidsschema?.text, d.plan?.utan), d.gruppen?.text ?? '',
  // Fälten på veckans sida som planen visar i passen (plan.veckansPass), så att ett namn som bara står där, som en mentortext
  // eller diplomet, blir en länk (länkgranskningen 2026-10-27: Kalaset, Lekplatsen och Två texter blev inga länkar).
  ...veckansPassFalt(d).map(({ f }) => f.text),
  d.tidsschema?.efter ?? '', d.passrutin?.efterPasset ?? '', d.principer?.text ?? '', d.hem?.text[0] ?? '',
  ...(d.tabeller ?? []).filter((t) => (d.plan?.passen ?? []).some((p) => p.tabell === t.rubrik || p.ur?.tabell === t.rubrik) || ((d.nivaer ?? []).length >= 2 && t.kolumner.slice(1).every((k, i) => k.toLowerCase() === d.nivaer?.[i]?.namn.toLowerCase()))).flatMap((t) => (t.rader ?? []).flatMap((r) => r.slice(1).map(String))),
].filter(Boolean);

// En mening om metodens sida: remsan och tabellerna där, och det som står under eller efter något. En tabell med namn,
// som "tabellen Talen och bladen i veckorna", är en sak i metoden och blir en länk.
const OM_SIDAN = [/(?<![\p{L}\p{N}])(?:[Rr]emsan|[Öö]versikten|[Tt]abeller(?:na)?)(?![\p{L}\p{N}])/u, /\b[Tt]abellen(?![\p{L}\p{N}])(?!\s+\p{Lu})/u, /\b[Ss]tår (?:under|efter|ovan|nedan)(?![\p{L}\p{N}])/u];
const omSidan = (m) => OM_SIDAN.some((r) => r.test(m));
// Metodens veckor i ord, som "vecka tre" och "andra veckan", som planen inte kan skriva som sina veckor. "En" och "ett"
// räknas inte, eftersom "varje vecka en stund" inte är en vecka.
const VECKOR_I_ORD = new RegExp(String.raw`(?<![\p{L}\p{N}])(?:(?:vecka|veckorna)\s+(?:${talIRegex(2, 12, false)})|(?:${ORDNINGSTAL.slice(1).join('|')})\s+veckan)(?![\p{L}\p{N}])`, 'iu');

/**
 * Felen i metodens texter som planen visar (sajtens K-515): passets tider i planens text i stället för i metodens
 * tidsschema, en mening om metodens sida i tidsschemats inledning, en mening i plan.utan som inte finns, och i en stege
 * metodens veckor i ord. Passets tider i tidsschemats egen text stoppas av tidsschematsFel, för alla metoder.
 * @param {MetodensTexter & { tid?: string }} d
 * @returns {string[]}
 */
export function planensRamFel(d) {
  const fel = [];
  for (const p of d.plan?.passen ?? []) if (p.ur && !(p.ur.rad === VECKANS_RAD ? rollensVeckor(d, p.ur) : rollensRad(d, p.ur))) fel.push(`Planens pass "${p.nar}" hämtar sin text ur tabellen "${p.ur.tabell}", raden "${p.ur.rad}"${p.ur.kolumner ? ` och kolumnerna ${p.ur.kolumner.join(', ')}` : ''}, som metoden inte har. Skriv tabellens rubrik, radens första ord och kolumnerna som de står i metoden.`);
  // Veckans tabell har en rad för varje vecka i progressionen, så att inget pass står utan sin cell (Codex 2026-10-26).
  for (const p of d.plan?.passen ?? []) {
    const veckor = p.ur?.rad === VECKANS_RAD ? rollensVeckor(d, p.ur) : null;
    const mp = veckor ? metodplan(d).plan : undefined;
    const saknas = mp?.stegEnhet === 'veckor' ? mp.steg.filter((x) => !x.efter).flatMap((x) => Array.from({ length: (x.till ?? x.fran) - x.fran + 1 }, (_, i) => x.fran + i)).filter((v) => !veckor?.[String(v)]) : [];
    if (saknas.length) fel.push(`Planens pass "${p.nar}" hämtar veckans rad ur tabellen "${p.ur.tabell}", som saknar en rad för vecka ${[...new Set(saknas)].join(', ')}. Ge varje vecka i progressionen sin rad.`);
  }
  for (const p of d.plan?.passen ?? []) if (p.text && tiderILoptext(p.text)) fel.push(`Planens pass "${p.nar}" säger passets tider. Tiderna står i metodens tidsschema, och tider som gäller vissa veckor som en variant (tidsschema.varianter), så att metodens sida, Word och planen läser samma rot (METODER.md under Tidsschemats varianter).`);
  // En rad med del står i en del som passet har: tidsschemats, en variants eller passets tabells, eller Före passet
  // (passetsBeskrivning; Rimligheten 2026-10-26: veckans rad stod överst i passet, och delen under sa emot den).
  const delnamn = new Set([...passetsDelnamn(d), ...faltetsDelnamn(d)].map(delnyckel));
  for (const p of d.plan?.passen ?? []) {
    if (p.istallet && !p.del) fel.push(`Planens pass "${p.nar}" har istallet utan del. istallet säger att raden står i stället för delens vanliga text, så raden behöver delens namn i del.`);
    if (p.del && p.utanTidsschema) fel.push(`Planens pass "${p.nar}" har både del och utanTidsschema. Ett pass utan tidsschemats delar har ingen del att stå i.`);
    else if (p.del && !delnamn.has(delnyckel(p.del))) fel.push(`Planens pass "${p.nar}" hör till delen "${p.del}", som passet inte har. Skriv delens namn som i tidsschemat, passets tabell eller veckans fält Pass N, eller Före passet.`);
  }
  const meningar = meningarna(d.tidsschema?.text);
  for (const u of d.plan?.utan ?? []) if (!meningar.includes(u.trim())) fel.push(`plan.utan nämner "${u}", som inte är en mening i tidsschemats text. Skriv meningen som den står där, eller ta bort den ur plan.utan.`);
  for (const m of meningarna(planensInledning(d.tidsschema?.text, d.plan?.utan))) if (omSidan(m)) fel.push(`Tidsschemats text säger "${m}", som gäller metodens sida och inte går att läsa i planen. Lägg meningen i plan.utan.`);
  if (d.plan?.stege) for (const t of visadeTexter(d)) {
    const m = t.match(VECKOR_I_ORD);
    if (m) fel.push(`I en stege skriver planen metodens veckor som sina, och då står veckan med siffror: "${m[0]}" i "${postensRad(t, 80)}". Skriv veckan som vecka 1 eller vecka 2–3.`);
  }
  return fel;
}

/**
 * En rad i en av metodens tabeller som en roll i planen hämtar sin text ur (plan.passen med ur, sajtens K-520): tabellen
 * med rubriken, raden vars första cell börjar med rad, och cellerna i kolumnerna, utom den första, med kolumnens namn. En
 * tabell med en enda kolumn efter den första ger cellen utan namn. `kolumner` kan också ta den första kolumnen, när radens
 * namn är det läraren behöver se, som villkoret "Fler än åtta eller en klass" eller räknesättet (K-596: sex metoder kunde
 * inte visa raden de hämtade). Så visar planen metodens egen rad, och en ändring i tabellen följer med.
 * @param {MetodensTexter} d
 * @param {{ tabell: string, rad: string, kolumner?: string[] }} ur
 * @returns {{ kolumn: string, text: string }[] | null} null när tabellen, raden eller en kolumn inte finns
 */
export function rollensRad(d, ur) {
  const tk = tabellOchKolumner(d, ur);
  const r = tk?.t.rader?.find((x) => String(x[0]).split('\n')[0].trim() === ur.rad);
  return tk && r ? radensCeller(tk.t, r, tk.valda) : null;
}
// Tabellen och kolumnerna som en roll visar, eller null när tabellen eller en kolumn inte finns.
const tabellOchKolumner = (d, ur) => {
  const t = (d.tabeller ?? []).find((x) => x.rubrik === ur.tabell);
  const valda = t ? ur.kolumner ?? t.kolumner.slice(1) : [];
  return t && !valda.some((k) => t.kolumner.indexOf(k) < 0) ? { t, valda } : null;
};
// Cellerna i en rad i kolumnerna, med kolumnens namn, och utan namn när en tabell med en enda kolumn efter den första visar
// bara den.
const radensCeller = (t, r, valda) => valda.map((k) => ({ kolumn: t.kolumner.length === 2 && valda.length === 1 ? '' : k, text: String(r[t.kolumner.indexOf(k)] ?? '').trim() })).filter((x) => x.text);
/** Ordet i `ur.rad` som säger att rollen hämtar veckans rad i en tabell med en rad per vecka (rollensVeckor). */
export const VECKANS_RAD = 'veckans';
/** Delen i en rad med del som är passets förberedelse (passetsBeskrivning). */
/** Är tidsschemats rad en del i passet: dess tid börjar med en siffra, som "0–5 min" och "2 min", en rot för planen och
 * spärrarna (K-585: Kortskrivnings Dagens kort på 2 minuter visades som en del men stoppades som en del som saknas). */
export const arDelensTid = (tid) => /^\d/.test(String(tid ?? '').trim());
export const FORE_PASSET = 'Före passet';
/** Delen Efter passet i planens rader (`plan.passen` med `del`): raden står först efter passet, och med `istallet` i stället
 * för passrutinens rad Efter passet (K-585: Ordverkstads tidning och Berättelseramens hela pass har en egen). */
export const EFTER_PASSET = 'Efter passet';
/**
 * Passets delar som en rad i planen kan stå i: Före och Efter passet, tidsschemats delar, varianternas och delarna i de
 * tabeller som planens rader leder till. En rot för spärren (planensRamFel) och veckans fält som bara säger det som skiljer
 * (sajtens insatsplan.ts, K-585).
 * @param {MetodensTexter} d
 * @returns {string[]}
 */
export const passetsDelnamn = (d) => {
  const tabellensFaser = (namn) => { const t = d.tabeller?.find((x) => x.rubrik === namn); return (t && tabellensDelar(t)?.delar.map((x) => x.fas)) || []; };
  return [FORE_PASSET, EFTER_PASSET, ...(d.tidsschema?.rader ?? []).filter((r) => arDelensTid(r.tid)).map((r) => r.fas), ...(d.tidsschema?.varianter ?? []).flatMap((v) => v.delar.map((x) => x.fas)), ...(d.plan?.passen ?? []).flatMap((p) => (p.tabell ? tabellensFaser(p.tabell) : []))];
};
/**
 * Delarna som veckans fält "Pass N" har själva (plan.veckansPass): en rad per del, "5–20 min Skriv: …" (faltetsDelar). En rad i
 * plan.passen kan stå i en sådan del, i passet vars fält har den, eftersom fältets delar är passets (passetsBeskrivning), så
 * spärren i planensRamFel räknar dem med passets delar (K-851, K-593 d1: en rad med en del som bara finns i ett fält stoppades
 * som en del som passet inte har). De ligger inte i passetsDelnamn, som fält utan minuter läser för att veta vilka rader som
 * står i en del i tidsschemat (faltetsSkillnader): en rad i ett sådant fält är en mening i ett pass och ingen del.
 * @param {MetodensTexter} d
 * @returns {string[]}
 */
export const faltetsDelnamn = (d) => veckansPassFalt(d).flatMap(({ f }) => faltetsDelar(f.text)?.delar.map((x) => x.fas) ?? []);
// En dels namn som nyckel: Visa och visa är samma del.
const delnyckel = (s) => String(s).trim().toLocaleLowerCase('sv');
/**
 * Veckans rad i en tabell med en rad per vecka och en kolumn per pass, som Antalsuppfattningens Veckan: ett fokus i tre
 * material, där en roll hämtar sin text ur veckans rad (`ur.rad` är "veckans") och sitt pass kolumn (riggens omgång 3
 * 2026-10-26: planen kunde bara ta en hel rad, och en rad är en vecka). Raden säger sina veckor med radensVeckor, "1 · Bygga
 * och säga tal", och en rad kan gälla flera veckor. Cellerna står som i rollensRad, men utan kolumnens namn när rollen
 * hämtar en enda kolumn: kolumnen är passets, som "Pass 1: med material", och passet har redan sitt namn i planen (de kalla
 * testarna 2026-10-26: "Pass 6 av 10" och "PASS 1: MED MATERIAL" stod över varandra).
 * @param {MetodensTexter} d
 * @param {{ tabell: string, rad: string, kolumner?: string[] }} ur
 * @returns {Record<string, { kolumn: string, text: string }[]> | null} null när tabellen, en kolumn eller en rads vecka inte finns, eller en vecka står på två rader
 */
export function rollensVeckor(d, ur) {
  const tk = tabellOchKolumner(d, ur);
  if (!tk || !(tk.t.rader ?? []).length) return null;
  /** @type {Record<string, { kolumn: string, text: string }[]>} */
  const ut = {};
  for (const r of tk.t.rader ?? []) {
    const s = radensVeckor(String(r[0]).split('\n')[0]);
    if (!s) return null;
    const celler = radensCeller(tk.t, r, tk.valda).map((c) => (tk.valda.length === 1 ? { ...c, kolumn: '' } : c));
    // En vecka på två rader är inte en rad per vecka (Codex 2026-10-26: den andra raden skrev tyst över den första).
    for (let v = s.fran; v <= s.till; v++) { if (ut[String(v)]) return null; ut[String(v)] = celler; }
  }
  return ut;
}
// Text som jämförs ordagrant: utan ordfogar och med ett blanksteg mellan orden.
const ordagrant = (s) => utanFogar(s).replace(/\s+/g, ' ').trim();
/**
 * Planens egna texter citerar metoden (sajtens K-521; Niclas 2026-10-25: "att saker tas alltid från en rot och att den är
 * 1-1 med metodens kort"): varje mening i plan.passen, plan.fore, plan.justera, plan.upprepa och stöden för valen står
 * ordagrant i metodens egna texter, de som metodens sida visar, också tidsschemats varianter som sidan skriver dem
 * (variantensMening), så att planen aldrig skriver om metoden och en ändring i metoden stoppar bygget i stället för att
 * glida isär. Lathunden och planens fält räknas inte som metodens texter.
 * @param {MetodensTexter & Record<string, unknown>} d
 * @returns {string[]}
 */
export function planensCitatFel(d) {
  // Hela meningar, så att en mening som har tappat sitt villkor inte går igenom som en del av metodens (Codex 2026-10-25:
  // "Byt till en lättare bok." ur "Byt till en lättare bok när det blir många fel.").
  const texter = [...allaTexter({ ...d, plan: undefined, lathund: undefined }), ...(d.tidsschema?.varianter ?? []).map(variantensMening)];
  const kalla = new Set(texter.flatMap((t) => meningarna(t)).map((m) => ordagrant(utanPunkt(m))));
  return planensTexter({ plan: d.plan })
    .filter(([plats]) => plats.startsWith('Planens'))
    .flatMap(([plats, t]) => meningarna(t).filter((m) => !kalla.has(ordagrant(utanPunkt(m)))).map((m) => `${plats} säger "${m}", som inte står så i metoden. Planen citerar metoden ordagrant, så att den är 1–1 med metodens sida: skriv meningen som den står i metoden, eller hämta rollens text ur en tabellrad med ur (METODER.md under Fälten i metodens fil).`));
}

/** Hur långt ett stöd för ett val i planen får vara, i tecken: nivåvalet och passets längd (STIL.md under Stöd för ett val). */
export const NIVAVALETS_LANGD = 250;
/**
 * Felen i ett stöd för ett val i planen (STIL.md under Stöd för ett val): ett citat ur metoden på högst tre meningar och
 * NIVAVALETS_LANGD tecken om vad alternativen skiljer sig i och vad som avgör valet, och metodens rubrik med mer (mer), som
 * planen visar under en nerpil vid valet. Citatet prövas med planens andra texter (planensCitatFel).
 * @param {string} falt fältet i plan
 * @param {{ text?: unknown } | undefined} n stödet
 * @param {string} saknas felet när stödet saknas och valet finns, annars tomt
 * @returns {string[]}
 */
function stodetsFel(falt, n, saknas) {
  if (!n) return saknas ? [saknas] : [];
  const t = String(n.text ?? '').trim();
  const fel = [];
  if (t.length > NIVAVALETS_LANGD) fel.push(`plan.${falt} har ${t.length} tecken. Stödet för valet har högst ${NIVAVALETS_LANGD}, och resten står i metoden, dit länken leder (STIL.md under Stöd för ett val).`);
  if (meningarna(t).length > 3) fel.push(`plan.${falt} har ${meningarna(t).length} meningar. Stödet för valet har högst tre (STIL.md under Stöd för ett val).`);
  return fel;
}
/**
 * Stödet för nivåvalet (sajtens K-557; Niclas 2026-10-26: "Bör alltid finnas vid ett sådant val i Planeras modul", och
 * "Någon slags maxlängd för den texten och vad den ska innehålla samt länka till"): en metod med nivåer har plan.nivaval,
 * som planen visar vid varje nivåval. Sajten vet också om en bank har nivåer och ger då harNivaer.
 * @param {MetodensTexter & { nivaer?: unknown[] }} d
 * @param {boolean} [harNivaer] metoden har minst två nivåer att välja mellan
 * @returns {string[]}
 */
/**
 * Planens val av version (plan.versionsval, sajtens K-576; Niclas 2026-10-27 sa ja till valen som knappar i nivåvalets
 * form): projektet i Värdeskapande, sagans väg i Sagoboken, ramen i Berättelseramen och kursen i Texttyper i grupp. Stödet
 * följer reglerna för ett stöd, versionernas namn är olika, och en versions veckor ryms i metodens period.
 * @param {MetodensTexter & { period?: string }} d
 */
export function versionsvaletsFel(d) {
  const v = d.plan?.versionsval;
  if (!v) return [];
  const fel = stodetsFel('versionsval', v);
  const namn = (v.versioner ?? []).map((x) => versionsform(x.namn));
  if (new Set(namn).size !== namn.length) fel.push('plan.versionsval har två versioner med samma namn.');
  const p = periodensLangd(d.period ?? '');
  for (const x of v.versioner ?? []) if (typeof x.veckor === 'number' && p?.enhet === 'veckor' && (x.veckor < p.min || (p.max !== undefined && x.veckor > p.max))) fel.push(`plan.versionsval: ${x.namn} har ${x.veckor} veckor, utanför metodens period, "${d.period}".`);
  return fel;
}

/** En versions namn eller ett märke i en jämförelse: utan ordfogar, med ett mellanslag mellan orden och med små bokstäver,
 * så att "I åk 6–7" med en ordfog är versionen Åk 6–7 (sajtens K-569). */
export const versionsform = (s) => ordagrant(s ?? '').toLocaleLowerCase('sv');

/**
 * Texten som den gäller en version i planens val (sajtens K-576): en rad eller mening som börjar med "I <en annan version>"
 * eller "Med <en annan version>", som Sagobokens "I sex steg: …" och Berättelseramens "Med Hunden som försvann …", eller
 * med en annan versions namn och kolon, som Antalsuppfattnings delmål "Åk 4–5: bygga decimaltal …" (sajtens K-851, OM46),
 * tas bort, och allt annat står kvar, också versionens egen rad med märket. Utan version står allt kvar.
 * @param {string | undefined} text
 * @param {string | undefined} namn versionens namn
 * @param {string[]} alla alla versionernas namn
 */
export function iVersionen(text, namn, alla) {
  if (!namn || !text) return text ?? '';
  const andra = alla.filter((x) => versionsform(x) !== versionsform(namn));
  if (!andra.length) return text;
  const markt = (s) => andra.some((a) => new RegExp(`^(?:(?:i|med)\\s+${skyddaRegex(versionsform(a))}(?![\\p{L}\\p{N}])|${skyddaRegex(versionsform(a))}\\s*:)`, 'iu').test(versionsform(s)));
  return String(text).split('\n').filter((r) => !markt(r)).map((r) => meningarna(r).filter((m) => !markt(m)).join(' ')).filter((r) => r.trim()).join('\n');
}

/**
 * Veckan som en veckosida gäller i en version (sajtens K-576): en sida vars första led börjar med en versions namn, som
 * "Skattjakten vecka 3", hör till den versionen och ger ledet utan namnet, "vecka 3", och null i en annan version. Ett led
 * utan någon versions namn gäller alla.
 * @param {string} led
 * @param {string | undefined} namn versionens namn, eller den första när ingen är vald
 * @param {string[]} alla
 */
export function versionensVecka(led, namn, alla) {
  const t = String(led ?? '').trim();
  const egen = alla.find((x) => versionsform(t).startsWith(`${versionsform(x)} `));
  if (!egen) return t;
  return versionsform(egen) === versionsform(namn ?? alla[0]) ? utanFogar(t).slice(utanFogar(egen).length).trim() : null;
}

/**
 * Ett fält på veckans sida i en version i planens val (sajtens K-576): "Pass 9 i sex steg" är passet Pass 9 i versionen Sex
 * steg, står i stället för fältet Pass 9 där och gäller inte de andra versionerna (Sagoboken). Ett fält utan version är sig
 * självt.
 * @param {string} rubrik
 * @param {string | undefined} namn versionens namn
 * @returns {{ rubrik: string, egen: boolean } | null} null när fältet gäller en annan version
 */
export function faltetIVersionen(rubrik, namn) {
  const p = passfaltet(rubrik);
  if (!p?.version) return { rubrik, egen: false };
  return versionsform(p.version) === versionsform(namn) ? { rubrik: `${p.ord} ${p.nr}${p.namn ? `: ${p.namn}` : ''}`, egen: true } : null;
}

/**
 * Cellerna i en tabellrad i en version i planens val (sajtens K-576): en kolumn som heter "… i <version>", som
 * Berättelseramens "Det som händer i Hunden som försvann", står bara i den versionen och heter där utan versionens namn,
 * "Det som händer". Utan versioner står allt kvar.
 * @template {{ kolumn: string, text: string }} T
 * @param {T[]} celler
 * @param {string | undefined} namn versionens namn
 * @param {string[]} alla alla versionernas namn
 * @returns {T[]}
 */
export function iVersionensKolumner(celler, namn, alla) {
  return celler.flatMap((c) => {
    const v = alla.find((n) => versionsform(c.kolumn).endsWith(` i ${versionsform(n)}`));
    if (!v) return [c];
    return versionsform(v) === versionsform(namn ?? alla[0]) ? [{ ...c, kolumn: utanFogar(c.kolumn).slice(0, -(utanFogar(v).length + 3)) }] : [];
  });
}

export function nivavaletsFel(d, harNivaer = (d.nivaer ?? []).length >= 2) {
  return stodetsFel('nivaval', d.plan?.nivaval, harNivaer ? 'Metoden har nivåer, och planen har då ett stöd för nivåvalet i plan.nivaval: ett citat ur metoden om vad nivåerna skiljer sig i och vad som avgör valet, och i mer metodens tabell eller avsnitt med resten (STIL.md under Stöd för ett val).' : '');
}

// ---------- Lektionerna i en serie ----------
// En serie med en lektionsbank, som Ljudlek i grupp, har en enda planerare, där läraren väljer lektion vecka för vecka
// (sajtens K-551; Niclas 2026-10-26: "Ljudlek får därmed bara EN planerare som är samma för alla och som kan väljas
// lektioner i. Smidigast"). Veckan visar den valda lektionens pass, mål och regel för att gå vidare, och efter veckan
// frågar planen om gruppen tar samma lektion igen eller nästa.

/** Snittet i veckans skattning mot lektionens mål som planen föreslår nästa lektion över (Niclas samma kväll: "När snittet
 * når över 4 kan man rekommendera att gå till nästa lektion"). */
export const LEKTIONENS_GRANS = 4;

/**
 * Lektionens regel för att gå till nästa lektion som en mening, på lektionens sida, i Word och i planen. Den sista lektionen
 * i serien har ingen nästa, och där säger meningen när lektionen är klar (riggens leverans av Ljudlek 2026-10-27: Från ord
 * till mening).
 * @param {string} vidare
 * @param {boolean} [sista] lektionen är den sista i serien
 * @returns {string}
 */
export const vidareTillLektion = (vidare, sista = false) => `${sista ? 'Lektionen är klar' : 'Gå vidare till nästa lektion'} när ${vidare.trim()}.`;

/**
 * Stödet för valet av ingång och lektionens regel: plan.lektionsval har ett stöd som nivåvalet och ingångar till olika
 * lektioner, och en lektions vidare fortsätter "Gå vidare till nästa lektion när", med liten bokstav och utan punkt.
 * Sajten prövar att ingångarnas lektioner finns, eftersom standarden inte läser seriens andra filer.
 * @param {{ plan?: { lektionsval?: { text?: string, ingangar?: { lektion: number, namn: string }[] } }, vidare?: string }} d
 * @returns {string[]}
 */
export function lektionsvaletsFel(d) {
  const fel = [...stodetsFel('lektionsval', d.plan?.lektionsval, '')];
  const ing = d.plan?.lektionsval?.ingangar ?? [];
  if (new Set(ing.map((x) => x.lektion)).size !== ing.length) fel.push('plan.lektionsval har två ingångar till samma lektion.');
  if (d.vidare && !/^\p{Ll}/u.test(d.vidare.trim())) fel.push('Lektionens vidare är fortsättningen på "Gå vidare till nästa lektion när", med liten bokstav först.');
  if (d.vidare && /[.!?]\s*$/.test(d.vidare)) fel.push('Lektionens vidare slutar utan punkt, eftersom sidan skriver "Gå vidare till nästa lektion när …".');
  return fel;
}

/**
 * Planens förslag efter en vecka med en lektion (K-578; Niclas 2026-10-27: "Lektionerna bör köras ca 2 veckor i rad ...
 * från lektion 6 och fram rekommenderas däremot 2-4 veckor för en lektion och att merparten av eleverna klarar av
 * innehållet sjäkvmant ... Elevernas progression styr"): samma lektion så länge gruppen har haft den färre veckor i följd än
 * lektionens min, och sedan nästa när snittet av veckans skattningar mot lektionens mål är över LEKTIONENS_GRANS, annars
 * samma. Planen föreslår aldrig nästa bara för att lektionens max är nådd. Utan skattning efter min finns inget förslag, och
 * planen visar lektionens regel.
 * @param {number[]} varden veckans skattningar från 1 till 5, per elev eller för gruppen
 * @param {{ min: number, max: number }} [veckor] lektionens veckor
 * @param {number} [gangen] veckorna i följd som gruppen har haft lektionen, den här veckan medräknad
 * @returns {{ forslag: 'nasta' | 'upprepa' | null, snitt: number | null, forKort: boolean }}
 */
export function lektionensForslag(varden, veckor, gangen = 1) {
  // Snittet är medel med en decimal, samma tal som planen visar, så att "över 4" och talet alltid stämmer (granskningen
  // rot-3, fynd 4: planen visade 4,333333333333333).
  const snitt = medel(varden.filter((x) => iSkalan(x, { fran: 1, till: SKALAN.length })));
  const forKort = !!veckor && gangen < veckor.min;
  if (forKort) return { forslag: 'upprepa', snitt, forKort };
  if (snitt === null) return { forslag: null, snitt, forKort };
  return { forslag: snitt > LEKTIONENS_GRANS ? 'nasta' : 'upprepa', snitt, forKort };
}
/**
 * Passets längder att välja i planen och förvalet, ur faktarutans spann (sajtens K-564; Niclas 2026-10-26: "Lite konstigt
 * att man fick välja på 10 eller 40 min ... tänker det bör vara ca 20min och så får man + eller minus 10 för att sätta
 * den"). Ett spann på högst tio minuter är metodens hela pass och ett kortare, som Upprepad läsnings 15 och 10 minuter:
 * läraren väljer mellan ändarna, och förvalet är det hela passet. Ett bredare spann rymmer pass av olika slag, som
 * Gruppstärkande aktiviteters aktivitet på 10–30 minuter och gruppreflektionen efter en kort aktivitet: läraren väljer i
 * steg om tio minuter, och förvalet är steget i mitten, det kortare när två står i mitten. Utan spann finns inget att välja.
 * @param {{ min: number, max: number }} m metodens minuter per pass (Metodplan)
 * @returns {{ langder: number[], forval: number }}
 */
export function passetsLangder(m) {
  if (m.min >= m.max) return { langder: [], forval: m.max };
  if (m.max - m.min <= 10) return { langder: [m.min, m.max], forval: m.max };
  const langder = [m.min];
  for (let x = (Math.floor(m.min / 10) + 1) * 10; x < m.max; x += 10) langder.push(x);
  langder.push(m.max);
  return { langder, forval: langder[Math.floor((langder.length - 1) / 2)] };
}
/**
 * Stödet för passets längd (sajtens K-564): en metod vars faktaruta säger ett spann, som 10–15 eller 10–40 minuter, har
 * plan.langdval, som planen visar under Passets längd.
 * @param {MetodensTexter} d
 * @returns {string[]}
 */
export function langdvaletsFel(d) {
  const m = tidensMatt(d.tid ?? '');
  const spann = m.minst !== undefined && m.minuter !== undefined && m.minst < m.minuter;
  return stodetsFel('langdval', d.plan?.langdval, spann ? `Faktarutans tid, "${d.tid}", är ett spann, och planen har då ett stöd för valet av passets längd i plan.langdval: ett citat ur metoden om vad längderna skiljer sig i och vad som avgör valet, och i mer metodens rubrik med resten (STIL.md under Stöd för ett val).` : '');
}
/**
 * Stödet för antalet pass i veckan (K-851, K-646 d1 och K-599 d4): när metoden säger hur många pass den helst vill ha inom
 * faktarutans spann, som Gruppstärkandes "gärna två de första sex veckorna", har plan.taktval metodens text och rubriken med
 * mer, som planen visar under Dagar, och planens förval av pass i veckan (forval) inom faktarutans spann. Också en metod med ett
 * fast antal pass kan ha stödet, eftersom läraren väljer dagarna måndag till fredag i varje plan, och stödet säger då vad som
 * händer med färre eller fler pass, som Textsamtals tredje pass (Niclas 2026-12-03, K-614: "Det kan väl planeras med 1-5 dagar
 * om så vills som med allt annat?"). Förvalet är då det antalet.
 * @param {MetodensTexter} d
 * @returns {string[]}
 */
export function taktvaletsFel(d) {
  const v = d.plan?.taktval;
  if (!v) return [];
  const takt = tidensVeckotakt(d.tid);
  const utanfor = v.forval !== undefined && (!takt || v.forval < takt.min || v.forval > takt.max);
  return [
    ...stodetsFel('taktval', v, ''),
    ...(utanfor ? [`plan.taktval.forval är ${v.forval} pass i veckan, utanför faktarutans tid, "${d.tid ?? ''}".`] : []),
  ];
}
/**
 * Stödet för antalet veckor (Rimligheten 2026-10-26): när längden beror på något metoden säger, som boken i Chambers
 * boksamtal, har plan.veckoval metodens text och rubriken med mer, som planen visar under Antal veckor, och ett förval i
 * veckor (forval) inom metodens period.
 * @param {MetodensTexter & { period?: string }} d
 * @returns {string[]}
 */
export function veckovaletsFel(d) {
  const v = d.plan?.veckoval;
  const p = periodensLangd(d.period ?? '');
  const utanfor = v?.forval !== undefined && p && p.enhet === 'veckor' && (v.forval < p.min || (p.max !== undefined && v.forval > p.max));
  // En metod som kan planeras och vars period är ett spann eller öppen säger vad som avgör längden (passgenomgången
  // 2026-10-26: åtta av fjorton metoder sa inte vad som avgör sex, sju eller åtta veckor).
  // Har varje version i planens val sina veckor, är det valet som avgör längden (K-576).
  const versionernasVeckor = (d.plan?.versionsval?.versioner ?? []).length > 0 && d.plan.versionsval.versioner.every((x) => typeof x.veckor === 'number');
  const spann = !!d.plan && !!p && p.enhet === 'veckor' && ((p.max !== undefined && p.min < p.max) || p.mer) && !versionernasVeckor;
  // Förvalet är veckor, så en metod vars period räknas i pass har inget förval i veckor: planen läste annars 8 som 8 pass
  // (Rimligheten 2026-10-27, Berättelseramen med 15 pass).
  const iPass = v?.forval !== undefined && p?.enhet === 'pass' ? [`plan.veckoval.forval är veckor, men metodens period, "${d.period}", räknas i pass. Ta bort forval, så är planens förval metodens pass.`] : [];
  return [...iPass, ...stodetsFel('veckoval', v, spann ? `Metodens period, "${d.period}", är ett spann, och planen har då ett stöd för valet av antalet veckor i plan.veckoval: ett citat ur metoden om vad som avgör längden, och förvalet i forval.` : ''), ...(utanfor ? [`plan.veckoval.forval är ${v.forval} veckor, utanför metodens period, "${d.period}".`] : [])];
}
/**
 * Metodens regel för beslutet efter insatsen (passgenomgången 2026-10-26: ingen av de fjorton metoderna sa vad läraren
 * beslutar efter mätningen, eller efter vilken regel): en metod som kan planeras har plan.utvardering, som planen visar vid
 * utvärderingen.
 * @param {{ plan?: { utvardering?: string[] } }} d
 * @returns {string[]}
 */
/** Ett resultat per elev får vara så här långt, i fältet, när det sparas och i en plan som läses in (den kalla läsaren av
 * Sagoboken 2026-10-27: 40 tecken klippte av Parets väg utan besked). */
export const RESULTATETS_LANGD = 80;
export const utvarderingensFel = (d) => (d.plan && !d.plan.utvardering?.length ? ['En metod som kan planeras har metodens regel för beslutet efter insatsen i plan.utvardering: vad läraren beslutar efter vilket resultat, ordagrant ur metoden.'] : []);
/**
 * Det läraren för in vid en mätning säger ett mått i taget, med måttet före skalan: "påhittade ord av 4 i uppgift 9", inte
 * "uppgift 9 av 4", som läses som nio av fyra (buggjakten inför lanseringen, C2). Bygget stannar på ett tal direkt före "av"
 * i uppföljningens `resultat`.
 * @param {{ uppfoljning?: { rader?: { nar?: string, resultat?: string }[] } }} d
 * @returns {string[]}
 */
export const resultatetsFel = (d) => (d.uppfoljning?.rader ?? []).filter((r) => /\d\s+av\s+\d/.test(utanFogar(r.resultat ?? ''))).map((r) => `Uppföljningens rad "${r.nar ?? ''}": resultatet "${r.resultat}" har ett tal direkt före "av", som "uppgift 9 av 4", och läses som ett resultat. Skriv måttet före skalan, ett mått i taget: "påhittade ord av 4 i uppgift 9".`);

// ---------- Elevernas riktning i progressionen ----------
// Den smala formen (sajtens K-572; Niclas 2026-10-26: "Gillar egentligen fokus och lärarens roll. Men behöver samtidigt en
// tydlig riktning för eleverna lärande och utveckling"): varje rad i progressionen säger vad eleverna ska bli bättre på,
// `eleverna`, och när gruppen går vidare, `vidare`. Metodens sida och Word visar dem i en fjärde kolumn, Eleverna blir
// bättre på, och planen överst i veckan och under Efter veckan, ur funktionerna här.

/** Kolumnens rubrik på metodens sida och i Word, och etiketten i planen. */
export const ELEVERNAS_KOLUMN = 'Eleverna blir bättre på';
/** Kolumnens rubrik i en metod med en elev (arEnElev): Eleven blir bättre på, på metodens sida, i Word och i planen. @param {boolean} enElev */
export const elevernasKolumnen = (enElev) => (enElev ? 'Eleven blir bättre på' : ELEVERNAS_KOLUMN);

/** Början på regeln för att gå vidare, som metodens egen regel för att ta veckan igen kan hänvisa till. */
export const VIDARE_BORJAN = 'Gå vidare när';

/**
 * Regeln för att gå vidare som en mening, "Gå vidare när …", på metodens sida, i Word och i planen.
 * @param {string} vidare
 * @returns {string}
 */
export const vidareMening = (vidare) => `${VIDARE_BORJAN} ${vidare.trim()}.`;

/**
 * Om metodens regel för att ta veckan igen (`plan.upprepa`) hänvisar till radernas regel för att gå vidare, som "Klarar
 * gruppen inte det som står under Gå vidare när, …". En sådan regel står i planen bara där en rad prövas, och en regel
 * utan hänvisning bara i en metod utan regler i raderna, så att veckan inte har två villkor för samma beslut (den stängda
 * granskningen av K-572 2026-10-27: Läslistors "Byt lista när …" stod under varje veckas Gå vidare när).
 * @param {string} upprepa
 */
export const hanvisarTillVidare = (upprepa) => upprepa.includes(VIDARE_BORJAN);

/**
 * Metodens regel för att ta veckan igen som planen visar i en vecka, eller null när planens egen mening står där. En mening
 * som hänvisar till Gå vidare när är villkoret och står där radens regel prövas, och de andra meningarna säger hur veckan
 * tas igen och står i varje vecka, som Högläsning i pars "Tar ni om en vecka, skjuter du upp mötet och läsningen
 * hos de yngre en vecka." (Codex och den kalla testaren 2026-10-27, K-572: meningen föll bort i vecka 6–8). En regel utan
 * hänvisning gäller bara i en metod utan regler i raderna, så att veckan inte har två villkor för samma beslut.
 * @param {string | undefined} upprepa metodens plan.upprepa
 * @param {boolean} medRegler någon rad i progressionen har vidare
 * @param {boolean} provas veckan prövar en rads regel (vidareProvasI)
 * @returns {{ text: string, hela: boolean } | null} hela: regeln står hel, annars efter planens mening
 */
export function upprepaIVeckan(upprepa, medRegler, provas) {
  if (!upprepa) return null;
  const m = meningarna(upprepa);
  if (!m.some(hanvisarTillVidare)) return medRegler ? null : { text: upprepa, hela: true };
  if (provas) return { text: upprepa, hela: true };
  const hur = m.filter((x) => !hanvisarTillVidare(x));
  return hur.length ? { text: hur.join(' '), hela: false } : null;
}

/**
 * Om regeln för att gå vidare i progressionens rad prövas i veckan: i radens sista vecka i planen, också när veckan tas
 * igen, och i en progression i pass veckan med radens sista pass. En rad utan slut, som Från pass 11, prövas varje vecka
 * (den stängda granskningen av K-572 2026-10-27: Problemlösnings regel för ledet Jag gör, vecka 1–2, stod redan i vecka 1,
 * och TIL:s "i fyra pass i rad" gick inte att nå där).
 * @param {Metodplan} mp
 * @param {Plan} plan
 * @param {{ innehall: number, pass: number[], steg?: number | null }} v
 * @param {number} rad progressionens rad
 * @returns {boolean}
 */
export function vidareProvasI(mp, plan, v, rad) {
  const s = mp.steg.find((x) => x.rad === rad);
  if (!s || s.till === undefined) return true;
  // Radens sista vecka eller pass i just den här planen, så att en rad som plan.sistaRaden har kortat prövas i sin sista
  // vecka (Codex 2026-10-27: Ni gör tillsammans fick aldrig sin regel i en plan på sex veckor).
  if (mp.stegEnhet === 'veckor') {
    const sista = Math.max(...plan.veckor.filter((x) => x.steg === rad).map((x) => x.innehall));
    return v.steg === rad && v.innehall === sista;
  }
  const sistaPass = Math.max(...plan.pass.filter((p) => p.steg === rad).map((p) => p.nr));
  return v.pass.includes(sistaPass);
}

/**
 * Den fjärde kolumnens cell: vad eleverna blir bättre på, och regeln för att gå vidare på en egen rad.
 * @param {{ eleverna?: string, vidare?: string }} r
 * @returns {string}
 */
export const elevernasCell = (r) => [r.eleverna ?? '', r.vidare ? vidareMening(r.vidare) : ''].filter(Boolean).join('\n');

/**
 * Har progressionen den fjärde kolumnen? Den står när någon rad säger vad eleverna blir bättre på eller när gruppen går
 * vidare, så att en regel aldrig faller bort ur sidan och Word.
 * @param {{ progression?: { rader: { eleverna?: string, vidare?: string }[] } }} d
 * @returns {boolean}
 */
export const harElevernasKolumn = (d) => !!d.progression?.rader.some((r) => r.eleverna || r.vidare);

/** Högsta längd för `eleverna`, som schemat också håller. */
export const ELEVERNAS_LANGD = 200;

/**
 * Spärren för lärarens roll i en metod som kan planeras: planen visar `roll` under Det du gör och talar till läraren med du,
 * så ingen mening och inget led efter "och", "men" eller "sedan" börjar med "Läraren" (verifieringen 2 inför lanseringen: "Det
 * du gör: Läraren tänker högt …" i Problemlösning i grupp, där fokus på samma rad sa "medan du tänker högt"). En annan lärare
 * mitt i en mening, som "Fråga läraren i SO", och klassläraren räknas inte. Riggen kör samma spärr före leveransen.
 * @param {{ plan?: unknown, progression?: { rader: { vecka: string, roll?: string }[] } }} d
 * @returns {string[]}
 */
export function rollensFel(d) {
  if (!d.plan) return [];
  return (d.progression?.rader ?? []).filter((r) => /(?:^|[.!?:]\s+|,\s+(?:och|men|sedan)\s+)läraren(?![\p{L}\p{N}])/iu.test(String(r.roll ?? '').trim()))
    .map((r) => `Progressionens rad "${r.vecka}": roll står i planen under Det du gör och skrivs till läraren med du, som "Du tänker högt …", och inte "Läraren …" (METODER.md under Fälten i metodens fil).`);
}

/**
 * Spärren för elevernas riktning: `eleverna` är en mening som börjar med "Att", om något eleverna gör eller säger, högst två
 * meningar och 200 tecken, och `vidare` är fortsättningen på "Gå vidare när", med liten bokstav först och utan punkt sist.
 * En metod som kan planeras har `eleverna` i varje rad, och den sista raden har inget `vidare`, eftersom beslutet efter
 * perioden gäller där (`plan.utvardering`). Riggen kör samma spärr före leveransen.
 * @param {{ plan?: unknown, progression?: { rader: { vecka: string, eleverna?: string, vidare?: string }[] } }} d
 * @returns {string[]}
 */
export function elevernasFel(d) {
  const rader = d.progression?.rader ?? [];
  /** @type {string[]} */
  const fel = [];
  rader.forEach((r, i) => {
    const namn = `Progressionens rad "${r.vecka}"`;
    if (d.plan && !r.eleverna) fel.push(`${namn} har inget eleverna: vad eleverna ska bli bättre på, en mening som börjar med "Att" (METODER.md under Fälten i metodens fil).`);
    if (r.eleverna && !/^Att \S/.test(r.eleverna.trim())) fel.push(`${namn}: eleverna börjar med "Att", om något eleverna gör eller säger.`);
    if (r.eleverna && (r.eleverna.length > ELEVERNAS_LANGD || meningarna(r.eleverna).length > 2)) fel.push(`${namn}: eleverna har högst två meningar och ${ELEVERNAS_LANGD} tecken.`);
    if (r.vidare && !/^\p{Ll}/u.test(r.vidare.trim())) fel.push(`${namn}: vidare är fortsättningen på "Gå vidare när", med liten bokstav först.`);
    if (r.vidare && /[.!?]\s*$/.test(r.vidare)) fel.push(`${namn}: vidare slutar utan punkt, eftersom sidan skriver "Gå vidare när …".`);
    if (r.vidare && i === rader.length - 1) fel.push(`${namn} är progressionens sista och har inget vidare: där gäller beslutet efter perioden (plan.utvardering).`);
  });
  return fel;
}

// ---------- Metodens egna skattningar ----------
// En metod med ett eget instrument, som Gruppstärkande aktiviteters Lärarens skattning från 1 till 10 och bladet Vår grupp,
// gör det i planen med metodens skala och vid metodens tillfällen (sajtens K-559; Niclas 2026-10-26: "Ett verktyg som har en
// skattningskala och som ska göras på vissa tillfällen bör matchas i modulen och kunna göras där", och "Viktigt att det
// funkar som en egen modul du kan lägga in andra skattningar i på kommande metoder"). Delen slås på med fältet
// plan.skattningar och är borta utan det. Hur den läggs till står i REGLER.md under Metodens egna skattningar.

/**
 * Vem som skattar: läraren skattar gruppen med metodens skala, eleverna fyller i metodens blad eller formulär själva, läraren
 * räknar något om eleven varje vecka i en metod med en elev, som de svåra stunderna i Relationell vägledning (K-815), eller
 * läraren skattar sig själv, som i Lär dig metoden (sajtens K-628; riggens standard för undervisningsmetoder, avsnitt 16:
 * "Hur säker är jag på metoden?" och "Hur väl fungerar den i praktiken?"). Lärarens skattning ritas och räknas som gruppens,
 * med linjen och reglerna, och skalan behöver ingen tabell med stegens namn.
 */
export const SKATTNINGARNAS_VEM = /** @type {const} */ (['gruppen', 'eleverna', 'eleven', 'lararen']);

/**
 * En regel på linjen i metodens skattning av gruppen, ur regelns ord: "nedåt 2 veckor i rad", "under 7 i 4 veckor utan att
 * stiga", "under 5 i 2 veckor i rad" och "minst 7 i 4 veckor", och i det läraren räknar om en elev "uppåt 3 veckor i rad". Vad läraren gör står i uppföljningens rad som regeln hör till.
 * Under i rad slår till när varje vecka i följd står under gränsen, också när linjen stiger (sajtens K-628; de kalla
 * läsarna 2026-10-30: en lärare som skattade 3 och sedan 4 fick inget råd, eftersom linjen steg).
 * @param {unknown} text
 * @returns {Regel | null}
 */
export function tolkaRegel(text) {
  if (typeof text !== 'string') return null;
  const t = text.trim().toLowerCase().replace(/\s+/g, ' ');
  let m = t.match(/^nedåt (\d+) veckor? i rad$/u);
  if (m) return Number(m[1]) >= 1 ? { typ: 'nedat', veckor: Number(m[1]) } : null;
  m = t.match(/^uppåt (\d+) veckor? i rad$/u);
  if (m) return Number(m[1]) >= 1 ? { typ: 'uppat', veckor: Number(m[1]) } : null;
  m = t.match(/^under (\d+) i (\d+) veckor utan att stiga$/u);
  if (m) return Number(m[2]) >= 2 ? { typ: 'under', grans: Number(m[1]), veckor: Number(m[2]) } : null;
  m = t.match(/^under (\d+) i (\d+) veckor i rad$/u);
  if (m) return Number(m[2]) >= 1 ? { typ: 'underIRad', grans: Number(m[1]), veckor: Number(m[2]) } : null;
  m = t.match(/^minst (\d+) i (\d+) veckor$/u);
  if (m) return Number(m[2]) >= 1 ? { typ: 'minst', grans: Number(m[1]), veckor: Number(m[2]) } : null;
  return null;
}
/**
 * Gäller regeln linjen? varden är de skattade veckornas värden i planens ordning, den senaste sist. Nedåt N veckor i rad är
 * N sänkningar i följd. Under X i N veckor utan att stiga är de N senaste under X och ingen högre än veckan före. Minst X i
 * N veckor är de N senaste på X eller mer.
 * @param {Regel} r
 * @param {number[]} varden
 */
export function regelnGaller(r, varden) {
  if (r.typ === 'nedat' || r.typ === 'uppat') {
    if (varden.length < r.veckor + 1) return false;
    const s = varden.slice(-(r.veckor + 1));
    return s.every((v, i) => i === 0 || (r.typ === 'nedat' ? v < s[i - 1] : v > s[i - 1]));
  }
  if (varden.length < r.veckor) return false;
  const s = varden.slice(-r.veckor);
  if (r.typ === 'under') return s.every((v, i) => v < r.grans && (i === 0 || v <= s[i - 1]));
  if (r.typ === 'underIRad') return s.every((v) => v < r.grans);
  return s.every((v) => v >= r.grans);
}
/**
 * Skalans steg ur metodens tabell, tabellen eller ramens översikt med skalans rubrik, där första kolumnen säger stegen och
 * deras namn, "9–10 · Mycket bra". Varje steg från fran till till har ett namn, och annars är skalan null.
 * @param {MetodensTexter} d
 * @param {{ fran: number, till: number, tabell: string }} skala
 * @returns {Skala | null}
 */
export function skalansSteg(d, skala) {
  const rader = (d.tabeller ?? []).find((t) => t.rubrik === skala.tabell)?.rader ?? (d.ramar?.ramar ?? []).find((r) => r.rubrik === skala.tabell)?.oversikt?.rader;
  if (!rader?.length || !(Number.isInteger(skala.fran) && Number.isInteger(skala.till) && skala.till > skala.fran)) return null;
  /** @type {{ fran: number, till: number, namn: string, text?: string }[]} */
  const steg = [];
  for (const r of rader) {
    const m = String(r[0] ?? '').match(/^(\d+)(?:\s*[–-]\s*(\d+))?\s*·\s*(.+)$/u);
    if (!m) return null;
    // Tabellens andra kolumn beskriver steget, som "Alla är med och tar hand om varandra", och planen visar den vid skalan.
    steg.push({ fran: Number(m[1]), till: Number(m[2] ?? m[1]), namn: m[3].trim(), ...(r[1] ? { text: String(r[1]).trim() } : {}) });
  }
  steg.sort((a, b) => a.fran - b.fran);
  for (let x = skala.fran; x <= skala.till; x++) if (steg.filter((s) => x >= s.fran && x <= s.till).length !== 1) return null;
  return { fran: skala.fran, till: skala.till, tabell: skala.tabell, steg };
}
/**
 * Lärarens länk till sitt formulär eller sin sammanställning, som sidan och lagringen prövar lika: en https-adress utan
 * blanksteg, citattecken och vinkelparenteser, och annars ingen (Codex 2026-10-26: en länk med en apostrof syntes på sidan men
 * försvann när planen öppnades igen).
 * @param {unknown} x
 * @returns {string | undefined}
 */
export const rensadLank = (x) => { const t = typeof x === 'string' ? x.trim() : ''; return /^https:\/\/[^\s<>"]{4,400}$/.test(t) ? t : undefined; };
/**
 * Vad formuläret till ett blad är, före knappen som kopierar det, lika på metodens sida och i planen (verifieringen och den
 * kalla testaren av K-559 2026-10-26: knappen förklarades inte).
 * @param {string} blad bladets namn, som Vår grupp
 */
export const formularetText = (blad) => `Formuläret är bladet ${blad} på skärmen, som eleverna fyller i på telefonen eller datorn. Knappen gör en kopia i din Google Drive, med ett kalkylark som sammanställer svaren, och svaren hamnar bara i din kopia.`;
/** Stegets spann i siffror, "9–10", eller ett tal när steget är ett. @param {{ fran: number, till: number }} x */
export const stegetsSpann = (x) => (x.fran === x.till ? String(x.fran) : `${x.fran}–${x.till}`);
/** Stegets namn på skalan: "Mycket bra" för 9. @param {Skala} skala @param {number} x */
export const stegetsNamn = (skala, x) => skala.steg.find((s) => x >= s.fran && x <= s.till)?.namn ?? '';
/** Gränserna i reglerna, som linjen ritar streckade: 7 ur "under 7" och "minst 7". @param {{ regler: Regel[] }} s */
/** Är värdet ett heltal på skalan, från och med fran till och med till: linjen, det som rensas ur planen och klassernas skattning (sajtens K-631). @param {unknown} x @param {{ fran: number, till: number }} skala @returns {x is number} */
export const iSkalan = (x, skala) => Number.isInteger(x) && /** @type {number} */ (x) >= skala.fran && /** @type {number} */ (x) <= skala.till;
/** Ritas linjen: den har två kryss, så att den säger mer än ett tal, lika på sidan och i pdf:en, och Vad linjerna säger står bara då (den kalla läsaren 2026-10-30, nr 5). @param {{ varden: (number | undefined)[] }} l */
export const linjenRitas = (l) => l.varden.filter((x) => x !== undefined).length >= 2;
/**
 * Lärarens linje i en mening när den inte ritas (linjenRitas), i sammanställningen på sidan och i pdf:en: "Skattad en gång,
 * vecka 1 (v. 3): 6 av 10." med ett kryss och "Inte skattad än." utan. Tom när linjen ritas (rotprovet 2026-12-02, nr 6:
 * sammanställningen på sidan ritade linjen med ett kryss, och pdf:en skrev meningen).
 * @param {{ varden: (number | undefined)[], skala: { till: number } }} l
 * @param {{ text: string }[]} axel veckornas namn på linjens axel
 */
export const linjensText = (l, axel) => { if (linjenRitas(l)) return ''; const i = l.varden.findIndex((x) => x !== undefined); return i >= 0 ? `Skattad en gång, ${axel[i]?.text ?? ''}: ${l.varden[i]} av ${l.skala.till}.` : 'Inte skattad än.'; };
/** Regeln som gällde i en vecka på linjen, den första när två gäller, eller ingen (granskningen rot-3, fynd 9). @param {{ regler: (Regel & { rad: number })[], galler: number[][] }} l @param {number} i veckans plats */
export const regelnIVeckan = (l, i) => (l.galler[i]?.length ? l.regler[l.galler[i][0]] : undefined);
export const skattningensGranser = (s) => [...new Set(s.regler.flatMap((r) => ('grans' in r ? [r.grans] : [])))].sort((a, b) => a - b);

/**
 * Metodens egna skattningar ur plan.skattningar: namnet, vem som skattar, uppföljningens rad som säger när och vad, skalans
 * steg och reglerna med raden som säger vad läraren gör. Felen stoppar bygget: en rad som metoden inte har, en tid utan
 * datum, en skala vars tabell inte säger varje steg, en regel som inte går att läsa eller vars rad inte är ett villkor, och
 * fler än en skattning av gruppen, så att gruppen har en skala.
 * @param {MetodensTexter} d
 * @returns {{ skattningar: Skattning[], fel: string[] }}
 */
export function metodensSkattningar(d) {
  /** @type {string[]} */
  const fel = [];
  /** @type {Skattning[]} */
  const skattningar = [];
  const rader = d.uppfoljning?.rader ?? [];
  // Uppföljningens rad med sin text (nar), eller med sitt id, som undervisningsmetodernas rader har (riggens standard för
  // undervisningsmetoder, avsnitt 17: "uppfoljning (raderna får id)").
  const radAv = (namn) => { const i = rader.findIndex((r) => r.nar === namn); return i >= 0 ? i : rader.findIndex((r) => r.id !== undefined && r.id === namn); };
  for (const s of d.plan?.skattningar ?? []) {
    const vad = `Metodens skattning "${s.namn}"`;
    const rad = radAv(s.rad);
    if (rad < 0) { fel.push(`${vad} gäller uppföljningens rad "${s.rad}", som metoden inte har.`); continue; }
    const tid = tolkaTid(rader[rad].tid);
    if (!tid || tid.typ === 'villkor' || tid.typ === 'fore' || tid.typ === 'extra' || tid.typ === 'efter' || (tid.typ === 'lopande' && tid.enhet !== 'vecka')) fel.push(`${vad}: uppföljningens rad "${s.rad}" behöver en tid i insatsens veckor, som varje vecka, varannan vecka eller vecka 4.`);
    if (s.ram && !(d.ramar?.ramar ?? []).some((r) => r.rubrik === s.ram)) fel.push(`${vad} gäller ramen "${s.ram}", som metoden inte har.`);
    if (!SKATTNINGARNAS_VEM.includes(s.vem)) { fel.push(`${vad} har vem "${s.vem}". Skriv gruppen, eleverna, eleven eller lararen.`); continue; }
    let skala = null;
    if (s.vem === 'gruppen') {
      skala = s.skala ? skalansSteg(d, s.skala) : null;
      if (!s.skala) fel.push(`${vad} skattar gruppen och behöver en skala, med stegen och tabellen som säger deras namn.`);
      else if (!skala) fel.push(`${vad}: skalan ${s.skala.fran}–${s.skala.till} har inte ett namn för varje steg i "${s.skala.tabell}". Tabellens första kolumn säger stegen, som "9–10 · Mycket bra".`);
    } else if (s.vem === 'lararen') {
      // Lärarens skala är talen, och stegen har namn bara när metoden har en tabell för dem.
      skala = s.skala?.tabell ? skalansSteg(d, s.skala) : s.skala && Number.isInteger(s.skala.fran) && Number.isInteger(s.skala.till) && s.skala.till > s.skala.fran ? { fran: s.skala.fran, till: s.skala.till, steg: [] } : null;
      if (!skala) fel.push(`${vad} skattar läraren och behöver en skala med två heltal, som { fran: 1, till: 10 }${s.skala?.tabell ? `, och ett namn för varje steg i "${s.skala.tabell}"` : ''}.`);
    } else if (s.vem === 'eleven') {
      const r = elevensRakning(d, s, rad, tid, vad, radAv);
      fel.push(...r.fel);
      if (r.skattning) skattningar.push(r.skattning);
      continue;
    } else if (s.skala || s.regler?.length) fel.push(`${vad} fylls i av eleverna, och planen tar inte emot svaren, så den har ingen skala och inga regler.`);
    if (s.vem === 'eleverna' && tid?.typ === 'lopande') fel.push(`${vad} fylls i av eleverna och står i passet där det görs, så uppföljningens rad "${s.rad}" behöver en tid med datum, som varannan vecka eller vecka 4.`);
    const regler = (s.regler ?? []).flatMap((r) => {
      const regel = tolkaRegel(r.om), rr = radAv(r.rad);
      if (!regel) { fel.push(`${vad}: regeln "${r.om}" går inte att läsa. Skriv den som nedåt 2 veckor i rad, under 7 i 4 veckor utan att stiga, under 5 i 2 veckor i rad eller minst 7 i 4 veckor.`); return []; }
      if (rr < 0) { fel.push(`${vad}: regeln "${r.om}" gäller uppföljningens rad "${r.rad}", som metoden inte har.`); return []; }
      if (rader[rr].tid !== 'villkor') fel.push(`${vad}: uppföljningens rad "${r.rad}" är en regel och har tid: villkor.`);
      if (skala && 'grans' in regel && (regel.grans <= skala.fran || regel.grans > skala.till)) fel.push(`${vad}: regeln "${r.om}" har en gräns utanför skalan ${skala.fran}–${skala.till}.`);
      return [{ ...regel, rad: rr }];
    });
    // Det eleverna fyller i under ett pass kan behöva ett längre pass (minuter), som gruppreflektionen efter en kort
    // aktivitet (andra rundan av Rimligheten 2026-10-26).
    if (s.minuter !== undefined && (s.vem !== 'eleverna' || !Number.isInteger(s.minuter) || s.minuter < 5 || s.minuter > 240)) fel.push(`${vad}: minuter är passets längd när eleverna fyller i bladet, som 30.`);
    skattningar.push({ namn: s.namn, vem: s.vem, rad, ...(skala ? { skala } : {}), regler, ...(s.text ? { text: s.text } : {}), ...(s.ram ? { ram: s.ram } : {}), ...(s.vem === 'eleverna' && Number.isInteger(s.minuter) ? { minuter: s.minuter } : {}) });
  }
  if (skattningar.filter((x) => x.vem === 'gruppen').length > 1) fel.push('Metoden har mer än en skattning av gruppen. Planen har en skala för gruppen, så att samma sak inte skattas två gånger.');
  if (skattningar.filter((x) => x.vem === 'eleven').length > 1) fel.push('Metoden räknar mer än en sak om eleven (vem: eleven). Skriv det som ska räknas i samma skattning, i fältet antal.');
  return { skattningar, fel };
}

// ---------- Det läraren räknar om en elev ----------
// I en metod med en elev räknar läraren något varje vecka, som de svåra stunderna och lösningarna i Relationell vägledning
// (K-815; Niclas 2026-11-22: "Planera insatsen ska även digitalt kunna följa en elev som skattas varje vecka och får ett
// stapeldiagram likt Gruppstärkande aktiviteter har"). Det är ett antal från 0 och ingen skala, det ska ned eller upp, och
// veckan före start är diagrammets första kolumn. Fältet och reglerna står i REGLER.md under Metodens egna skattningar.

/** Nyckeln för veckan före start bland veckornas måndagar, i det läraren har fört in (Foljd.matt). */
export const RAKNAS_FORE = 'fore';
/** Så många saker räknar läraren om en elev, och så högt räknar planen: 15 är 15 eller fler, som på metodens blad. */
export const RAKNINGENS_GRANSER = Object.freeze({ antal: 2, hogst: 15 });
/** Ett antal så som det skrivs överallt: gränsens tal betyder så många eller fler, "15+" (Codex 2026-11-23). @param {number} n */
export const antaletsText = (n) => (n >= RAKNINGENS_GRANSER.hogst ? `${n}+` : String(n));
/**
 * Ett antal som läraren har fört in, eller inget: ett heltal från 0.
 * @param {unknown} x
 * @returns {number | undefined}
 */
const rentAntal = (x) => (iSkalan(x, { fran: 0, till: RAKNINGENS_GRANSER.hogst }) ? x : undefined);

/**
 * Fältet för det läraren räknar om en elev, prövat: en metod med en elev, en rad varje vecka, en eller två saker som räknas
 * med namn och riktning, en rad före insatsen när veckan före start räknas, och regler med metodens egen mening.
 * @param {MetodensTexter} d
 * @param {any} s
 * @param {number} rad
 * @param {Tid | null} tid
 * @param {string} vad
 * @param {(namn: string) => number} radAv
 * @returns {{ skattning?: Skattning, fel: string[] }}
 */
function elevensRakning(d, s, rad, tid, vad, radAv) {
  /** @type {string[]} */
  const fel = [];
  const uppf = ordagrant([d.uppfoljning?.text ?? '', ...(d.uppfoljning?.rader ?? []).map((r) => r.vad ?? '')].join(' '));
  if (!arEnElev(d)) fel.push(`${vad} räknas om en elev (vem: eleven), och faktarutans grupp är inte en elev. Fältet gäller en metod med en elev.`);
  if (tid?.typ !== 'lopande') fel.push(`${vad} räknas varje vecka, så uppföljningens rad "${s.rad}" behöver tiden "varje vecka".`);
  if (s.skala) fel.push(`${vad} räknas, så den har ingen skala. Skriv det som ska räknas i fältet antal.`);
  const antal = (s.antal ?? []).map((a) => ({ namn: String(a.namn ?? '').trim(), mot: a.mot, ...(a.text ? { text: String(a.text) } : {}) }));
  if (!antal.length || antal.length > RAKNINGENS_GRANSER.antal || new Set(antal.map((a) => a.namn.toLocaleLowerCase('sv'))).size !== antal.length) fel.push(`${vad} behöver en eller två saker att räkna i fältet antal, med var sitt namn.`);
  for (const a of antal) {
    if (!a.namn || a.namn.length > 30) fel.push(`${vad}: det som räknas har ett namn på högst 30 tecken, som Svåra stunder.`);
    if (!['ned', 'upp'].includes(a.mot)) fel.push(`${vad}: "${a.namn}" säger om antalet ska ned eller upp, i fältet mot.`);
    if (a.text && !uppf.includes(ordagrant(utanPunkt(a.text)))) fel.push(`${vad}: "${a.text}" om ${a.namn} står inte så i metodens uppföljning. Planen citerar metoden.`);
  }
  let fore;
  if (s.fore !== undefined) {
    const f = radAv(s.fore);
    if (f < 0 || tolkaTid(d.uppfoljning?.rader[f]?.tid)?.typ !== 'fore') fel.push(`${vad}: veckan före start gäller uppföljningens rad "${s.fore}", som inte är en rad med tiden före.`);
    else fore = f;
  }
  const regler = (s.regler ?? []).flatMap((r) => {
    const regel = tolkaRegel(r.om);
    const a = r.antal === undefined ? 0 : antal.findIndex((x) => x.namn === r.antal);
    if (!regel || !['uppat', 'nedat'].includes(regel.typ)) { fel.push(`${vad}: regeln "${r.om}" går inte att läsa. Skriv den som uppåt 3 veckor i rad eller nedåt 3 veckor i rad.`); return []; }
    if (a < 0) { fel.push(`${vad}: regeln "${r.om}" gäller "${r.antal}", som inte räknas.`); return []; }
    if (!r.text) { fel.push(`${vad}: regeln "${r.om}" säger inte vad läraren gör. Skriv metodens mening i fältet text.`); return []; }
    return [{ ...regel, antal: a, text: String(r.text) }];
  });
  return { fel, skattning: { namn: String(s.namn), vem: 'eleven', rad, regler: [], antal, antalsregler: regler, ...(fore !== undefined ? { fore } : {}), ...(s.text ? { text: s.text } : {}), ...(s.ram ? { ram: s.ram } : {}) } };
}

/**
 * Det läraren har räknat om eleven: varje sak med veckan före start och vecka för vecka, och reglerna som gäller efter varje
 * vecka (galler, reglernas nummer). Veckan före start är den första i följden, och en vecka utan antal bryter den, som i
 * linjen. Noll är ett antal, och en vecka som inte är räknad har inget.
 * @param {{ veckor: { mandag: string }[] }} plan
 * @param {Foljd} f
 * @param {Skattning} s
 * @returns {Rakningen}
 */
export function rakningen(plan, f, s) {
  const serier = (s.antal ?? []).map((a) => ({ ...a, fore: rentAntal(f.matt?.[a.namn]?.[RAKNAS_FORE]), varden: plan.veckor.map((v) => rentAntal(f.matt?.[a.namn]?.[v.mandag])) }));
  const galler = plan.veckor.map((_, i) => (s.antalsregler ?? []).flatMap((r, j) => {
    const alla = [serier[r.antal].fore, ...serier[r.antal].varden.slice(0, i + 1)];
    if (alla[alla.length - 1] === undefined) return [];
    let fran = alla.length - 1;
    while (fran > 0 && alla[fran - 1] !== undefined) fran--;
    return regelnGaller(r, /** @type {number[]} */ (alla.slice(fran))) ? [j] : [];
  }));
  // Kalenderveckan för veckan före start, under Före i diagrammen, som veckorna (svar-konsistens 2026-12-02).
  return { namn: s.namn, rad: s.rad, ...(s.fore !== undefined ? { foreRad: s.fore } : {}), ...(s.fore !== undefined && plan.fore?.mandag ? { foreVecka: kalendervecka(isoVecka(plan.fore.mandag).vecka) } : {}), serier, regler: s.antalsregler ?? [], galler };
}
/**
 * Görs uppföljningen under veckan och inte i passet: i en metod där läraren räknar om en elev är passet elevens, och
 * uppföljningen görs med de andra vuxna och hemmet. Då gäller dess rad i planen och dess händelse i kalendern skolveckan.
 * @param {{ skattningar?: { vem: string }[] }} p planen eller metodens plan
 */
export const uppfoljningenIVeckan = (p) => (p.skattningar ?? []).some((x) => x.vem === 'eleven');
/** Är något räknat: veckan före start eller någon vecka. @param {{ serier: { fore?: number, varden: (number | undefined)[] }[] }} r */
export const rakningenHarNagot = (r) => r.serier.some((x) => x.fore !== undefined || x.varden.some((v) => v !== undefined));
/** Regeln i ord med det den gäller, "Svåra stunder uppåt tre veckor i rad". @param {Rakningen} r @param {Rakningen['regler'][number]} regel */
export const rakningensRegel = (r, regel) => `${r.serier[regel.antal].namn} ${regelnIOrd(regel)}`;
/**
 * Läget i en vecka i en mening per sak, som sidan visar vid diagrammet: "Svåra stunder: 2, mot 6 före start." Bara det som är
 * infört, utan omdöme, eftersom en enda vecka inte säger vart det är på väg.
 * @param {Rakningen} r
 * @param {number} i veckans plats
 */
export const rakningensLage = (r, i) => r.serier.flatMap((x) => { const nu = x.varden[i]; return nu === undefined ? [] : [`${x.namn}: ${antaletsText(nu)}${x.fore === undefined ? '' : `, mot ${antaletsText(x.fore)} före start`}.`]; }).join(' ');
// En sak vecka för vecka i ord, lika i jämförelsen och i räkningen: "6 före start" och "3 i vecka 5 (v. 7)" (svar-konsistens
// och svar-special 2026-12-02: sidan och texten skrev samma tal på två sätt).
const foreIOrd = (/** @type {{ fore?: number }} */ x) => (x.fore === undefined ? [] : [`${antaletsText(x.fore)} före start`]);
const veckornaIOrd = (/** @type {{ varden: (number | undefined)[] }} */ x, /** @type {{ text: string }[]} */ namnen) => x.varden.flatMap((v, i) => (v === undefined ? [] : [`${antaletsText(v)} i ${namnen[i].text}`]));
/**
 * Den streckade linjen i diagrammet över det läraren räknar, i ord, när veckan före start är räknad, lika på sidan och i
 * pdf:en (svar-utskrifter 2026-12-02: linjen stod utan förklaring i pdf:en).
 * @param {{ serier: { fore?: number }[] }} r
 */
export const foreLinjensText = (r) => (r.serier.some((x) => x.fore !== undefined) ? 'Den streckade linjen är veckan före start, som veckorna jämförs med.' : '');
/**
 * De två sista räknade veckorna mot veckan före start, som metodens utvärdering jämför: "Svåra stunder: 6 före start, och de två
 * senaste veckorna 3 i vecka 9 och 2 i vecka 10." Är fler veckor räknade säger meningen att det är de två senaste, så att
 * veckorna däremellan inte läses som tomma (svar-special 2026-12-02, fynd 2). Utan veckan före start, eller med en räknad
 * vecka, säger den det som finns.
 * @param {Rakningen} r
 * @param {{ kort: string, text: string }[]} namnen veckornas namn
 */
export const rakningensJamforelse = (r, namnen) => r.serier.flatMap((x) => {
  const alla = veckornaIOrd(x, namnen), med = alla.slice(-2), fore = foreIOrd(x);
  if (!med.length) return [];
  const veckorna = `${alla.length > 2 ? 'de två senaste veckorna ' : ''}${med.join(' och ')}`;
  return [`${x.namn}: ${fore.length ? `${fore[0]}, ${alla.length > 2 ? 'och ' : ''}` : ''}${veckorna}.`];
});
/**
 * Räkningen i ord, lika på sidan, i pdf:en och i texten som kopieras: varje sak med antalet vecka för vecka, "Svåra stunder:
 * 6 före start, 5 i vecka 1 (v. 3), 4 i vecka 2 (v. 4)", och de regler som gällde, med veckan, också som en mening
 * (svar-rot-fable nr 27: meningen byggdes på tre ställen).
 * @param {Rakningen} r
 * @param {{ kort: string, text: string }[]} namnen veckornas namn
 * @returns {{ serier: string[], regler: string[], reglerna: string }}
 */
export function rakningensText(r, namnen) {
  const serier = r.serier.flatMap((x) => {
    const delar = [...foreIOrd(x), ...veckornaIOrd(x, namnen)];
    return delar.length ? [`${x.namn}: ${delar.join(', ')}`] : [];
  });
  // Regeln med veckan där den började gälla, så att "tre veckor i rad" inte står efter en fjärde och en femte vecka (Samma sak
  // överallt 2026-11-23).
  const regler = r.galler.flatMap((g, i) => (g.length && g[0] !== r.galler[i - 1]?.[0] ? [`${rakningensRegel(r, r.regler[g[0]])} efter ${namnen[i].text}`] : []));
  return { serier, regler, reglerna: regler.length ? `Regler som gällde: ${regler.join('; ')}.` : '' };
}

/**
 * Linjen i metodens skattning av gruppen: värdet i varje vecka i planen, och efter varje skattad vecka reglerna som gäller,
 * på de skattade veckorna i följd till och med den, i metodens ordning (galler, reglernas nummer). Planen visar den första, och
 * alla regler i Vad linjen säger.
 * @param {Plan} plan
 * @param {Foljd} f
 * @param {Skattning} s
 * @returns {{ varden: (number | undefined)[], galler: number[][] }}
 */
export function linjen(plan, f, s) {
  const skala = s.skala;
  const varden = plan.veckor.map((v) => { const x = f.matt?.[s.namn]?.[v.mandag]; return skala && iSkalan(x, skala) ? x : undefined; });
  const galler = varden.map((x, i) => {
    if (x === undefined) return [];
    // Veckorna i följd till och med den, så att en vecka i planen utan kryss bryter följden, och "i rad" betyder i rad
    // (Codex 2026-10-26). Ett lov är ingen vecka i planen och bryter den inte.
    let fran = i;
    while (fran > 0 && varden[fran - 1] !== undefined) fran--;
    const iFoljd = /** @type {number[]} */ (varden.slice(fran, i + 1));
    return s.regler.flatMap((r, j) => (regelnGaller(r, iFoljd) ? [j] : []));
  });
  return { varden, galler };
}
/**
 * Metodens skattning av gruppen i ord, lika på sidan, i pdf:en och i texten som kopieras (K-559): skalan och värdena vecka
 * för vecka, "Lärarens skattning, 1 till 10: vecka 1: 6, vecka 2: 7", och de regler som gällde, med veckan, "Linjen i
 * Lärarens skattning nedåt två veckor i rad efter vecka 3". Gäller två regler samma vecka står den första.
 * @param {Sammanstallning} s
 * @param {Sammanstallning['skattningar'][number]} sk
 * @param {{ uppfoljning: { nar: string }[] }} info
 * @returns {{ varden: string, regler: string[], reglerna: string }}
 */
export function skattningensText(s, sk, info) {
  const varden = sk.varden.flatMap((x, i) => (x === undefined ? [] : [`${veckansNamn(s.veckor[i]).text}: ${x}`]));
  const regler = sk.galler.flatMap((_, i) => { const r = regelnIVeckan(sk, i); return r ? [`${info.uppfoljning[r.rad]?.nar ?? ''} efter ${veckansNamn(s.veckor[i]).text}`] : []; });
  // Reglerna som gällde också som en mening, lika på sidan, i pdf:en och i texten (svar-rot-fable nr 27).
  return { varden: varden.length ? `${sk.namn}, ${sk.skala.fran} till ${sk.skala.till}: ${varden.join(', ')}` : '', regler, reglerna: regler.length ? `Det linjen sa: ${regler.join('; ')}.` : '' };
}

// ---------- Lär dig metoden ----------
// Lärarens väg genom en undervisningsmetod (sajtens K-628; Niclas 2026-10-30: "En rot på allt, men som en egen harness för
// metoder och mer [mot att] införa metoden och [lära] sig metoden genom sin undervisning. Och ge stöd att långsamt [lära]
// sig metoden i steg för steg"). Motorn är densamma som i Planera insatsen: stegen är metodens veckor i progressionen, ett
// steg som får en vecka till är en upprepad vecka (val.upprepa), och ett lov hoppas över. Efter stegen fortsätter läraren
// att skatta varannan skolvecka, så att linjerna visar hela utvecklingen. Det läraren för in sparas på veckans måndag, som
// i Planera insatsen, så ett steg förlängs bara när inget är infört i en senare vecka. Lagret på sajten
// (src/scripts/lardig.ts) ritar och frågar, och räknar inget själv. Sajtens underlag/prov/metoder/PLANERA-LAGRET.md och
// riggens standard för undervisningsmetoder, avsnitt 16, säger vad som är bestämt.

/** Hur ofta läraren skattar efter stegen: varannan skolvecka (sajtens förslag, PLANERA-LAGRET.md: "Skattningen fortsätter, glesare"). */
export const EFTER_STEGEN_VAR = 2;
/** Hur många klasser och grupper listan rymmer (Niclas 2026-10-30: "Från 1 till 12 klasser"). */
export const KLASSLISTANS_LANGD = 12;
/** En klass eller grupps namn, som 3B eller Ma2 grupp 1, och kommentarernas längd: veckans och en klass. */
export const KLASSENS_NAMN = 30;
export const KOMMENTARENS_LANGD = 600;
export const KLASSNOTENS_LANGD = 300;
/** Svaren på Gick det? vid veckans slut: ja, och nästa vecka är nästa steg, eller inte än, och steget får en vecka till. */
const GICK_DET = /** @type {const} */ (['ja', 'inte']);

/**
 * Valen när ett steg får n veckor till, eller med ett negativt n tar bort så många av stegets extra veckor. Stegets veckor
 * kommer direkt efter varandra, och veckorna efter flyttar fram (planera).
 * @param {Val} val
 * @param {number} innehall stegets vecka i metoden
 * @param {number} [n]
 * @returns {Val}
 */
export function forlangSteget(val, innehall, n = 1) {
  const upprepa = [...(val.upprepa ?? [])];
  if (n > 0) for (let i = 0; i < n; i++) upprepa.push(innehall);
  else for (let i = 0; i < -n; i++) { const j = upprepa.lastIndexOf(innehall); if (j >= 0) upprepa.splice(j, 1); }
  return { ...val, upprepa: upprepa.sort((a, b) => a - b) };
}

/**
 * Dagarna med något infört, i båda samlingarna och i datumordning (granskningen rot-3, fynd 12): i Planera insatsen passen,
 * närvaron, skattningarna, veckans gång och resultaten, och i Lär dig metoden skattningarna, kommentarerna, Gick det?,
 * klassernas skattning och svaret Mitt i, på veckan det skrevs. Planen krävs, eftersom svaret Mitt i hör till veckan i
 * `plan.mitt` (granskningen rot-3, omgång 3).
 * @param {Foljd} f
 * @param {{ mitt?: number, veckor: { mandag: string }[] }} plan
 * @returns {string[]}
 */
export function infordaDatum(f, plan) {
  // Bara det som har ett värde räknas, så att ett resultat som skrevs och raderades inte låser något (Codex 2026-10-26).
  const med = (/** @type {Record<string, any> | undefined} */ o, /** @type {(x: any) => boolean} */ har) => Object.entries(o ?? {}).filter(([, x]) => har(x)).map(([k]) => k);
  return [...new Set([
    ...(f.gjorda ?? []), ...med(f.franvaro, (x) => !!x?.length), ...med(f.skattning, (x) => Object.keys(x ?? {}).length > 0), ...med(f.vecka, (x) => !!x?.varde || !!x?.not),
    ...med(f.resultat, (x) => Object.values(x ?? {}).some(Boolean)).map((k) => urResultatetsNyckel(k)?.datum ?? ''),
    ...Object.values(f.matt ?? {}).flatMap((v) => Object.keys(v ?? {})), ...Object.keys(f.kommentar ?? {}), ...Object.keys(f.noter ?? {}), ...Object.keys(f.gick ?? {}), ...Object.keys(f.klassvarden ?? {}), ...Object.keys(f.inlagt ?? {}),
    ...(plan?.mitt && Object.keys(f.mittI ?? {}).length ? [plan.veckor[plan.mitt - 1]?.mandag ?? ''] : []),
    // Övningens bockar gäller sin vecka (K-822; Codex 2026-11-23: ett lov över en vecka med bara övningen gömde bockarna).
    ...(f.ovat ?? []).map((k) => k.slice(0, 10)),
  ])].filter((d) => arDatum(d)).sort();
}
/** Det senast införda datumet, som låser lovet och ett steg eller en vecka att ta om, i båda lagren. @param {Foljd} f */
export const sistaInfort = (f, plan) => infordaDatum(f, plan).at(-1);
/**
 * Har läraren fört in något? En rot för varje ställe som frågar det (rotprovet inför Planera 1.0, nr 5, och Codex A12: sidan
 * räknade det på fyra sätt, så att påminnelsen överst, raden om planen som fil, frågan före Ta bort planen och rådet vid ett
 * sparfel sa olika saker om samma plan, och rådet ledde till länken när bara en mening om veckan var skriven). Svaret har tre
 * led, och varje ställe läser det som gäller:
 * - iPlanen: något står på en dag eller en vecka (infordaDatum), så att en ändring som flyttar passen flyttar det: lovet,
 *   versionen, Börja på och ett byte av dagar. datum är dagarna, i ordning.
 * - visas: det sammanställningen har att visa: det som står i planen, och utan dag veckan före start i det läraren räknar,
 *   avstämningen och utvärderingen med beslut eller mening, det eleven har valt, och i Lär dig metoden svaret Mitt i och
 *   avslutet.
 * - nagot: allt som bara står här och i planen som fil, aldrig i länken: det som visas, och elevlistan, klasserna, lärarens
 *   länkar, checklistans bockar och avsluten som ett annat beslut har kommit efter.
 * Bara det som har ett värde räknas, som i infordaDatum.
 * @param {Foljd} f
 * @param {{ mitt?: number, veckor: { mandag: string }[] }} plan
 * @returns {{ datum: string[], iPlanen: boolean, visas: boolean, nagot: boolean }}
 */
export function infort(f, plan) {
  const datum = infordaDatum(f, plan);
  const har = (/** @type {unknown} */ o) => !!o && Object.keys(o).length > 0;
  const beslutet = (/** @type {{ beslut?: string, not?: string } | undefined} */ b) => !!(b?.beslut || b?.not);
  const visas = datum.length > 0 || Object.values(f.matt ?? {}).some(har) || beslutet(f.avstamning) || beslutet(f.utvardering) || har(f.valet?.varden) || har(f.mittI) || !!f.avslut;
  const nagot = visas || (f.elever ?? []).length > 0 || (f.klasser ?? []).some((k) => !k.borta) || Object.values(f.lankar ?? {}).some((l) => !!(l?.formular || l?.sammanstallning)) || (f.bockat ?? []).length > 0 || (f.tidigareAvslut ?? []).length > 0;
  return { datum, iPlanen: datum.length > 0, visas, nagot };
}
/** Har klassen något infört: en rad, en skattning eller ett svar Mitt i, så att den står kvar som borttagen (klasserUrText). @param {Foljd} f @param {string} id */
export const klassenHarNagot = (f, id) => [f.noter, f.klassvarden, f.inlagt].some((x) => Object.values(x ?? {}).some((n) => n[id] !== undefined)) || !!f.mittI?.[id];
/**
 * Är något infört i en vecka efter måndagen? Då står steget och lovet kvar, så att det läraren har skrivit inte hamnar under
 * ett annat steg (samma regel som Upprepa veckan i Planera insatsen).
 * @param {Foljd} f
 * @param {string} mandag
 */
export const harInfortEfter = (f, mandag, plan) => lovetLast(plusDagar(mandag, 7), sistaInfort(f, plan));
/**
 * Är lovet i veckan låst: något är infört i den veckan eller senare, så att ett lov inte flyttar det läraren har skrivit till
 * en annan vecka. En rot för lovknapparna i båda lagren, som var och en vet sitt senast införda datum (sajtens K-630).
 * @param {string} mandag veckans måndag
 * @param {string | undefined} sista det senast införda datumet
 */
export const lovetLast = (mandag, sista) => !!sista && mandag <= mandagen(sista);
/** Lovveckorna i en mening, i sammanställningen och pdf:en: "Lov v. 48–49." Tom utan lov. @param {string[]} lov måndagarna */
export const lovetsText = (lov) => (lov.length ? `Lov ${kalenderveckornaFor(lov)}.` : '');

/**
 * Veckorna efter stegen som läraren skattar: varannan skolvecka från veckan efter det sista steget (plan.efter), förbi
 * lovveckorna, fram till och med veckan i dag, och varje vecka efter stegen där något redan är infört, så att det som har
 * förts in aldrig faller ur linjen när ett lov läggs till efteråt.
 * @param {Plan} plan
 * @param {Val} val
 * @param {Foljd} f
 * @param {string} idag
 * @returns {string[]} måndagarna
 */
export function efterStegen(plan, val, f, idag) {
  if (!plan.veckor.length) return [];
  const lov = new Set(val.lov ?? []);
  const inforda = infordaDatum(f, plan).filter((d) => d >= plan.efter && veckodag(d) === 1);
  const till = [mandagen(idag), ...inforda].sort().pop() ?? plan.efter;
  const ut = new Set(inforda);
  for (let m = plan.efter, i = 0, n = 0; m <= till && n < 520; m = plusDagar(m, 7), n++) {
    if (lov.has(veckonyckel(m))) continue;
    if (i % EFTER_STEGEN_VAR === 0) ut.add(m);
    i++;
  }
  return [...ut].sort();
}
/**
 * Skattningen efter stegen i en mening, ovanför veckans stund under Efter stegen: veckan den gäller, och i veckan mellan två
 * skattningar om den är gjord och när nästa är, så att läraren ser vilken skattning som gäller i dag (Lär dig metoden 2026-12-02,
 * P2: i v. 11 stod "Skattningen efter stegen (v. 10)" utan att säga att den inte var gjord eller när nästa kom).
 * @param {Plan} plan
 * @param {Val} val
 * @param {Foljd} f
 * @param {{ mandag: string, namn: { text: string } }} w veckan efter stegen som stunden visar
 * @param {string} idag
 */
export function efterSkattningensText(plan, val, f, w, idag) {
  const veckan = mandagen(idag);
  if (veckan <= w.mandag) return `Skattningen ${w.namn.text}.`;
  const gjord = Object.values(f.matt ?? {}).some((x) => x?.[w.mandag] !== undefined);
  const nasta = efterStegen(plan, val, f, plusDagar(veckan, 7 * EFTER_STEGEN_VAR)).find((m) => m > veckan);
  const namn = nasta ? larDigetsNamn({ innehall: 0, vecka: isoVecka(nasta).vecka, efter: true }).text : '';
  return `Skattningen ${w.namn.text} ${gjord ? 'är gjord' : 'är inte gjord än, och du kan göra den här'}.${namn ? ` Nästa är ${namn}.` : ''}`;
}

/**
 * Lärarens veckor i Lär dig metoden: stegen i planen, med stegets rad i progressionen och vilken gång steget tas, och sedan
 * veckorna efter stegen (efterStegen). Numret räknas i den ordningen, från 1.
 * @param {Plan} plan
 * @param {Val} val
 * @param {Foljd} f
 * @param {string} idag
 * @returns {LarDigVecka[]}
 */
export function larDigetsVeckor(plan, val, f, idag) {
  const stegen = plan.veckor.map((v) => ({ nr: v.nr, mandag: v.mandag, vecka: v.vecka.vecka, innehall: v.innehall, gang: gangen(plan, v), steg: v.steg ?? null, efter: false, namn: planveckansNamn(plan, v) }));
  const efter = efterStegen(plan, val, f, idag).map((m, i) => ({ nr: stegen.length + i + 1, mandag: m, vecka: isoVecka(m).vecka, innehall: 0, gang: 0, steg: null, efter: true, namn: larDigetsNamn({ innehall: 0, vecka: isoVecka(m).vecka, efter: true }) }));
  return [...stegen, ...efter];
}

/**
 * Dagen för första lektionen med eleverna: dagen läraren har valt (val.start), och när den är en helg måndagen i första
 * veckan med lektioner. Planens veckor och steg börjar med veckan för den dagen (Niclas 2026-10-30: "Bör man inte välja start
 * för [när] man provar med elever så är 'Före' från man sparar planen till datumet för när man valt första lektionen").
 * @param {Plan} plan
 * @returns {string | null}
 */
export const forstaLektionen = (plan) => (plan.veckor.length ? forstaLektionensDag(plan.start, plan.veckor[0].mandag) : null);
/**
 * Dagen för första lektionen ur dagen läraren valde och måndagen i planens första vecka, en rot för planen (forstaLektionen) och
 * listan med planerna, som läser kopian av planens veckor (sajtens K-630): den senare av dem, och nästa skoldag när den är en
 * helg eller en röd dag.
 * @param {string} start dagen läraren valde
 * @param {string} mandag måndagen i planens första vecka
 */
export const forstaLektionensDag = (start, mandag) => {
  // En helg eller en röd dag är ingen lektionsdag: första lektionen är då nästa skoldag (Codex 2026-10-31, trettondagen).
  let d = start > mandag ? start : mandag;
  while (veckodag(d) > 5 || helgdag(d)) d = plusDagar(d, 1);
  return d;
};
/**
 * Första lektionen i en mening med rätt tid, en rot för planens rad, beskedet och läget (granskningen inför lanseringen, B14):
 * "Första lektionen med eleverna var torsdag 1 oktober" när dagen har varit och annars "är", och med veckan stegen börjar:
 * ", och stegen började v. 40".
 * @param {string} namn startens namn (planensStart)
 * @param {string} forsta dagen
 * @param {string} idag
 * @param {string} [mandag] måndagen i stegens första vecka
 */
export const forstaLektionensMening = (namn, forsta, idag, mandag) => { const varit = forsta < idag; return `${namn} ${varit ? 'var' : 'är'} ${dagText(forsta)}${mandag ? `, och stegen ${varit ? 'började' : 'börjar'} ${kalendervecka(isoVecka(mandag).vecka)}` : ''}.`; };
/**
 * Före i en mening vid fältet för första lektionen, med samma tid (forstaLektionensMening): "Före räcker från i dag till
 * dess.", och när dagen har varit "Dagen har varit, så Före är förbi."
 * @param {string} fran dagen Före börjar, den dag planen sparades eller i dag
 * @param {string} forsta
 * @param {string} idag
 */
export const forensMening = (fran, forsta, idag) => (forsta < idag ? 'Dagen har varit, så Före är förbi.' : `Före räcker från ${fran === idag ? 'i dag' : dagOchManad(fran)} till dess.`);
/**
 * Var läraren är: före, till dagen för första lektionen; efter, från veckan efter det sista steget; och annars under stegen.
 * @param {Plan} plan
 * @param {string} idag
 * @returns {'fore' | 'under' | 'efter'}
 */
export const larDigetsFas = (plan, idag) => larDigetsLagetFor(plan, idag).fas;
/**
 * Var läraren är i Lär dig metoden, en regel för sidan, listan med planerna och pdf:en (granskningen rot-3, fynd 2 och 3): Före
 * till första lektionen, Efter från veckan efter stegen, och annars stegens vecka som pågår, nästa under ett lov och den sista
 * när stegen är slut. mellan säger att veckan i dag inte har något steg, som under ett lov, och att vecka är steget som kommer
 * (Lär dig metoden 2026-12-02 och K-648: raden överst och listan sa "Nu: steg 2" under ett jullov). Läget som märke: Avslutad
 * när läraren har avslutat planen, Kommande i Före och annars Pågående. Värdena är de som både planen och kopian av den i
 * lagringen har.
 * @param {{ forsta: string | null, mandagar: string[], efter: string, avslutad?: boolean }} p
 * @param {string} idag
 * @returns {{ fas: 'fore' | 'under' | 'efter', vecka: number | null, mellan: boolean, lage: 'kommande' | 'pagaende' | 'avslutad' }}
 */
export function larDigetsLaget(p, idag) {
  const fas = !p.forsta || idag < p.forsta ? 'fore' : idag >= p.efter ? 'efter' : 'under';
  const i = p.mandagar.findIndex((m) => idag <= skolveckan(m).sondag);
  return { fas, vecka: fas === 'under' && p.mandagar.length ? (i >= 0 ? i : p.mandagar.length - 1) + 1 : null, mellan: fas === 'under' && i >= 0 && idag < p.mandagar[i], lage: p.avslutad ? 'avslutad' : fas === 'fore' ? 'kommande' : 'pagaende' };
}
/**
 * Steget som kommer efter en vecka utan steg, som ett lov, i en mening, en rot för raden överst och listan med planerna: "Lov
 * nu. Steg 2 av 5, Träningen: Hjälpens trappa, börjar v. 1." Utan antalet och namnet "Lov nu. Steg 2 börjar v. 1."
 * @param {{ lov: boolean, nummer: number, antal?: number, namn?: string, mandag: string }} o mandag är stegets måndag
 */
export const nastaStegetsText = (o) => `${o.lov ? 'Lov' : 'Uppehåll'} nu. Steg ${o.nummer}${o.antal ? ` av ${o.antal}` : ''}${o.namn ? `, ${o.namn},` : ''} börjar ${kalendervecka(isoVecka(o.mandag).vecka)}.`;
/**
 * Var läraren är i stegen, i en rad, en rot för raden överst på sidan, rubriken över veckan och listan med planerna (K-851, R23b:
 * listan sa "Steg 2, en vecka till" och sidan "steg 2 av 5, Träningen: Hjälpens trappa, en vecka till", byggda på tre ställen): "Steg
 * 2", "Steg 2 av 5" och "Steg 2 av 5, Träningen: Hjälpens trappa, en vecka till". Antalet och namnet står när lagret har dem; listan
 * läser kopian av planen och har bara numret.
 * @param {{ nummer: number, antal?: number, namn?: string, igen?: boolean }} o igen: veckan är en vecka till för steget
 */
export const stegetsLage = (o) => `Steg ${o.nummer}${o.antal ? ` av ${o.antal}` : ''}${o.namn ? `, ${o.namn}` : ''}${o.igen ? ', en vecka till' : ''}`;
/** Läget ur planen. @param {Plan} plan @param {string} idag @param {boolean} [avslutad] */
export const larDigetsLagetFor = (plan, idag, avslutad = false) => larDigetsLaget({ forsta: forstaLektionen(plan), mandagar: plan.veckor.map((v) => v.mandag), efter: plan.efter, avslutad }, idag);
/** Hur ofta läraren skattar efter stegen, i ord, ur EFTER_STEGEN_VAR (granskningen rot-3, fynd 19). */
export const efterStegensTakt = () => (EFTER_STEGEN_VAR === 1 ? 'varje vecka' : EFTER_STEGEN_VAR === 2 ? 'varannan vecka' : `var ${ORDNINGSTAL[EFTER_STEGEN_VAR]} vecka`);
/**
 * Vad svaret Inte än gör med stegen, i en mening, en rot för sidans ingress och Din plan: steget får en vecka till, och med
 * metodens veckor fasta (plan.utanUpprepa, svaraGickDet) följer steget med in i nästa vecka (Lär dig metoden 2026-12-02, P2:
 * Värdeskapande lärande sa "Varje steg tar en vecka eller längre" och "Nästa steg kommer när det här sitter", fast veckorna ligger
 * fast och stegen följer kalendern när läraren inte svarar).
 * @param {boolean} [utanUpprepa]
 */
export const stegensGang = (utanUpprepa = false) => `Sitter ett steg inte, svarar du Inte än, så ${utanUpprepa ? 'följer det med in i nästa vecka, och veckorna efter ligger kvar' : 'får det en vecka till'}.`;
/**
 * Hur reglerna räknar veckorna, en rot för Vad linjerna säger och raden under Veckans stund (K-851, K-690 e: "Inget måste fyllas i"
 * stod i veckan, och att rådet bara kommer när veckorna är skattade i följd stod bara i Vad linjerna säger, så en lärare som skattade
 * varannan vecka fick aldrig rådet utan att veta varför). `regel` är regelns villkor och `stund` det läraren behöver veta när hen skattar.
 */
export const RADET_I_FOLJD = Object.freeze({ regel: 'Veckorna räknas i följd, och en vecka utan skattning bryter följden.', stund: 'Rådet kommer när du har skattat veckorna i följd.' });
/**
 * Uppföljningens rader i datumordning efter första tillfället, och i metodens ordning när dagen är densamma. Med start i
 * november kommer Nästa termin före Sex veckor senare (andra ögat, den kalla läsaren och riggen på Reciprok undervisning
 * 2026-11-07, K-722).
 * @template {{ tillfallen: { datum: string }[] }} T
 * @param {T[]} lista
 * @returns {T[]}
 */
export const uppfoljningIDatumordning = (lista) => [...lista].sort((a, b) => (a.tillfallen[0]?.datum ?? '').localeCompare(b.tillfallen[0]?.datum ?? ''));
/**
 * Stegen i Lär dig metoden ur progressionens rader (v.steg), lika på sidan, i sammanställningen och i avslutet (granskningen
 * rot-3, fynd 7): antalet, ett stegs nummer från 1 och om veckan har det sista steget.
 * @param {{ veckor: { steg?: number | null }[] }} plan
 */
export const larDigetsSteg = (plan) => {
  const rader = [...new Set(plan.veckor.flatMap((v) => (v.steg === null || v.steg === undefined ? [] : [v.steg])))].sort((a, b) => a - b);
  // En vecka utan egen rad i progressionen, som vecka 3 när raderna är vecka 1, 2, 4 och 5, hör till steget före.
  /** @type {Map<number, number | null>} */
  const perVecka = new Map();
  plan.veckor.reduce((forra, v) => { const r = v.steg ?? forra; if (v.nr !== undefined) perVecka.set(v.nr, r); return r; }, /** @type {number | null} */ (null));
  const rad = (/** @type {{ nr?: number, steg?: number | null }} */ v) => v.steg ?? (v.nr !== undefined ? perVecka.get(v.nr) ?? null : null);
  return { antal: rader.length, rad, nummer: (/** @type {{ nr?: number, steg?: number | null }} */ v) => { const r = rad(v); return r === null ? 0 : rader.indexOf(r) + 1; }, sista: (/** @type {{ nr?: number, steg?: number | null }} */ v) => { const r = rad(v); return r !== null && r === rader[rader.length - 1]; } };
};
/** Hur många veckor Före räcker i förvalet: från veckan läraren gör planen till första lektionen tre veckor senare (Niclas samma dag: "Vissa kanske behöver 2-4 veckor på 'Före'"). */
export const FORE_VECKOR = 3;
/**
 * Förvalet i Lär dig metoden: första lektionen på måndagen FORE_VECKOR veckor efter den här veckans, eller den första måndagen
 * efter jul och nyår eller sommarlovet, och metodens minsta antal
 * lektioner i veckan, som forval.
 * @param {Metodplan} mp
 * @param {string} idag
 * @returns {Val}
 */
export const larDigetsForval = (mp, idag) => {
  // Förslaget hoppar över jul och nyår och sommarlovet, som sidan själv varnar för (granskaren 2026-11-08: öppnad 11 december
  // föreslog sidan måndag 28 december; K-746).
  return larDigetsStart({ ...forval(mp, idag) }, forbiLangaLov(plusDagar(mandagen(idag), 7 * FORE_VECKOR)));
};
/**
 * Valen med dagen läraren väljer som första lektionen: dagarna rymmer dagens veckodag, i stället för den första av förvalets
 * dagar efter den, så att planens dolda passdagar inte flyttar första lektionen till en annan vecka, som en torsdag före en
 * midsommarafton (Codex 2026-10-31, nr 5). En dag i helgen ändrar inte dagarna. Planera insatsens dagar rör den inte.
 * @param {Val} val
 * @param {string} start
 * @returns {Val}
 */
export function larDigetsStart(val, start) {
  const dag = veckodag(start);
  if (dag > 5 || val.dagar.includes(dag)) return { ...val, start };
  const ersatt = val.dagar.find((d) => d > dag) ?? val.dagar[val.dagar.length - 1];
  return { ...val, start, dagar: [...val.dagar.filter((d) => d !== ersatt), dag].sort((a, b) => a - b) };
}

/**
 * Veckan läraren är i, som nummer bland lärarens veckor: under stegen veckan i dag, eller nästa vecka med ett steg under ett
 * lov, och efter stegen den senaste veckan efter stegen som har börjat. Före stegen ingen.
 * @param {Plan} plan
 * @param {LarDigVecka[]} veckor
 * @param {string} idag
 * @returns {number | null}
 */
export function larDigetsNu(plan, veckor, idag) {
  const fas = larDigetsFas(plan, idag);
  if (fas === 'fore') return null;
  if (fas === 'under') return larDigetsLagetFor(plan, idag).vecka;
  return [...veckor].reverse().find((v) => v.efter && v.mandag <= idag)?.nr ?? null;
}

/**
 * Det som inte kom med när läraren skrev klasserna, i en mening, så att inget försvinner utan ett ord (granskningen inför
 * lanseringen, B6): rader utöver listans längd, namn som står två gånger, namn som är kortade och tomma rader.
 * @param {string} text
 */
export function klasslistansBesked(text) {
  const r = namnlistan(text, [], { nyttId: () => '', langd: KLASSLISTANS_LANGD, namnetsLangd: KLASSENS_NAMN });
  return [
    r.utanfor.length ? `${uppraknat(r.utanfor)} kom inte med: listan rymmer ${talText(KLASSLISTANS_LANGD)} klasser.` : '',
    ...r.dubbletter.map((n) => `${n} stod två gånger och står en gång.`),
    r.kortade.length ? `Ett namn rymmer ${KLASSENS_NAMN} tecken, och ett längre är kortat.` : '',
    r.tomma && r.lista.length ? 'De tomma raderna är borttagna.' : '',
  ].filter(Boolean).join(' ');
}
/**
 * Är två namn nästan lika, som en rättning, en regel för eleverna i Planera insatsen: samma utan stora och små bokstäver,
 * mellanslag och skiljetecken (sammaNamn), eller högst ett tecken som skiljer, som Alise och Alice. Annars är det en ny elev,
 * som Bea och Elsa. Ett namn som är början på ett annat, som Cem och Cemal eller Ali och Alina, är inte nästan lika: elevlistan
 * frågar då om det är samma elev (Codex 2026-10-31, nr 3; Codex granskning 4 inför lanseringen, fynd 1: med början på namnet
 * som regel fick Alina Alis skattning utan fråga). Klasserna har bara samma namn (klasserUrText).
 * @param {string} a @param {string} b
 */
export function namnenNastanLika(a, b) {
  const x = rentNamn(a), y = rentNamn(b);
  if (x === y) return true;
  if (Math.abs(x.length - y.length) > 1) return false;
  let i = 0;
  while (i < x.length && i < y.length && x[i] === y[i]) i++;
  const rest = (s, n) => s.slice(n);
  return rest(x, i + 1) === rest(y, i + 1) || rest(x, i) === rest(y, i + 1) || rest(x, i + 1) === rest(y, i);
}
/** Namnet utan stora och små bokstäver, mellanslag och skiljetecken, som namnen jämförs med. @param {string} s */
const rentNamn = (s) => String(s ?? '').toLocaleLowerCase('sv').replace(/[^\p{L}\p{N}]/gu, '');
/** Samma namn utan stora och små bokstäver, mellanslag och skiljetecken, som 5a och 5A eller 6 B och 6B. @param {string} a @param {string} b */
export const sammaNamn = (a, b) => rentNamn(a) === rentNamn(b);
/**
 * Klasserna ur listan läraren skriver, en per rad, med namnlistans princip (namnlistan nedan), som elevlistan i Planera
 * insatsen: samma namn är samma klass, också med andra stora och små bokstäver eller mellanslag (sammaNamn), och ett annat namn
 * är en ny klass, också när ett tecken skiljer, eftersom ett tecken är en annan klass, som 7A och 7B (Haiku som lärare inför
 * 1.0, P1: 9A och 9B fick 7A:s och 3B:s id och 3B:s kommentar, och beskedet sa bara att 7B var borta). En klass som tas bort
 * och har något infört (behall) står kvar som borta, så att dess kommentarer står kvar i sammanställningen, och kommer tillbaka
 * när namnet skrivs igen. Högst KLASSLISTANS_LANGD klasser, och samma namn en gång.
 * @param {string} text
 * @param {{ id: string, namn: string, borta?: true }[]} fore klasserna före
 * @param {() => string} nyttId
 * @param {(id: string) => boolean} [behall] har klassen något infört, så att den står kvar som borta
 * @returns {{ id: string, namn: string, borta?: true }[]}
 */
export function klasserUrText(text, fore, nyttId, behall = () => true) {
  const r = namnlistan(text, fore.filter((k) => !k.borta), { nyttId, langd: KLASSLISTANS_LANGD, namnetsLangd: KLASSENS_NAMN, lamnade: fore.filter((k) => k.borta), rattning: false });
  const borta = fore.filter((k) => !r.lista.some((x) => x.id === k.id) && behall(k.id)).map((k) => ({ id: k.id, namn: k.namn, borta: /** @type {true} */ (true) }));
  return [...r.lista, ...borta];
}
/**
 * Namnlistan, en rot för elevlistan i Planera insatsen och klasslistan i Lär dig metoden: listan med id ur det läraren
 * skriver, utan att läsa sidan, så att allt som läser elevernas och klassernas id får samma lista (lagning-3, Elevlistans
 * princip; Niclas 2026-10-31: "Om det går hitta en stabil rot för elevlistan. Se bara till att den propagerar uppåt korrekt
 * då"). Inget id följer en rad eller en plats i listan av sig själv:
 * 1. Samma namn är samma, var det än står: i listan nu (o.nu), i listan före (fore) och bland de lämnade (o.lamnade), och en
 *    rättning av ett tecken i ett namn i listan är samma namn (namnenNastanLika). Ett namn på en ny rad som läraren
 *    fortfarande skriver, som H, Hu och Hugo, behåller sitt id, och ett halvskrivet namn från en annan flik (utkast) känns
 *    igen på förnamnet (Codex 2026-10-26).
 * 2. Ett nytt namn där ett namn stod är nytt, och frågan gäller just den platsen: namnen ur listan före som inte står kvar,
 *    mellan raderna som har kvar sina. Med lika många eller fler nya namn gäller frågan var sitt namn i ordning, och de sista
 *    är nya rader, och med färre nya namn alla namn som stod där (Codex 2026-10-25: frågan kopplade Nora till Ali; verifieringen:
 *    Cemal fick en fråga om Bea).
 * 3. Ett namn på en ny rad, där inget namn stod, är alltid nytt, utan fråga (verifieringen: Hugo sist gav en fråga om Bo).
 * 4. Det som har lämnat listan står bland de lämnade med sitt id, så att det kommer tillbaka med samma namn.
 * Raderna läses en gång: ett namn högst o.namnetsLangd tecken och kortat vid ett ord, samma namn en gång utan stora och små
 * bokstäver, och högst o.langd namn. Med o.rattning false, som i listan med klasserna, är en rättning av ett tecken ett nytt
 * namn, och bara samma namn är samma (sammaNamn).
 * @template {{ id: string, namn: string, utkast?: true }} T
 * @param {string} text listan som läraren skrev, ett namn per rad
 * @param {T[]} fore listan när läraren började skriva
 * @param {{ nyttId: () => string, langd: number, namnetsLangd: number, nu?: T[], lamnade?: T[], rattning?: boolean }} o
 */
export function namnlistan(text, fore, o) {
  const sett = new Set();
  /** @type {string[]} */
  const dubbletter = [], utanfor = [], kortade = [], enBokstav = [];
  const radtext = String(text ?? '').split(/\r?\n/).map((x) => rentText(x, Infinity));
  const sista = radtext.reduce((s, x, i) => (x ? i : s), -1);
  const tomma = radtext.filter((x, i) => !x && i < sista).length;
  const rader = radtext.map((hel) => {
    if (!hel) return '';
    const max = o.namnetsLangd;
    const n = hel.length > max ? hel.slice(0, max + 1).replace(/\s+\S*$/, '').slice(0, max) || hel.slice(0, max) : hel;
    if (n !== hel) kortade.push(n);
    if (n.length === 1) enBokstav.push(n);
    const nyckel = n.toLocaleLowerCase('sv');
    if (sett.has(nyckel)) { dubbletter.push(n); return ''; }
    sett.add(nyckel);
    if (sett.size > o.langd) { utanfor.push(n); return ''; }
    return n;
  });
  const nu = o.nu ?? fore, lamnadeFore = o.lamnade ?? [];
  const iFore = (id) => fore.some((x) => x.id === id);
  const kanda = [...nu, ...fore, ...lamnadeFore];
  const anvanda = new Set();
  /** @type {(T | undefined)[]} */
  const vem = rader.map(() => undefined);
  const ta = (i, e) => { if (!e) return; vem[i] = e; anvanda.add(e.id); };
  rader.forEach((n, i) => { if (n) ta(i, kanda.find((x) => x.namn === n && !anvanda.has(x.id))); });
  rader.forEach((n, i) => { if (n && !vem[i]) ta(i, lamnadeFore.find((x) => x.utkast && sammaElev(x.namn, n) && !anvanda.has(x.id) && !rader.includes(x.namn))); });
  const nyaNu = nu.filter((x) => !iFore(x.id));
  // En rättning av ett tecken gäller namnen i listan, inte de lämnade, som kommer tillbaka bara med samma namn: Nora är inte Nova.
  const lika = o.rattning === false ? sammaNamn : namnenNastanLika;
  rader.forEach((n, i) => { if (n && !vem[i]) ta(i, [...fore, ...nyaNu].find((x) => !anvanda.has(x.id) && lika(x.namn, n))); });
  const plats = (e) => (e ? fore.findIndex((x) => x.id === e.id) : -1);
  /** @type {{ ny: { id: string, namn: string }, kandidater: T[] }[]} */
  const fragor = [];
  /** @type {string[]} */
  const nya = [];
  const gap = new Map();
  /** @type {{ id: string, namn: string }[]} */
  const lista = [];
  rader.forEach((n, i) => {
    if (!n) return;
    const e = vem[i];
    if (e) { lista.push({ id: e.id, namn: n }); return; }
    const ny = { id: o.nyttId(), namn: n };
    nya.push(ny.id);
    lista.push(ny);
    let forut = -1, efter = fore.length;
    for (let j = i - 1; j >= 0; j--) if (plats(vem[j]) >= 0) { forut = plats(vem[j]); break; }
    for (let j = i + 1; j < rader.length; j++) if (plats(vem[j]) >= 0) { efter = plats(vem[j]); break; }
    const nyckel = `${forut}|${efter}`;
    gap.set(nyckel, [...(gap.get(nyckel) ?? []), { ny, kandidater: fore.filter((x, k) => k > forut && k < efter && !anvanda.has(x.id)) }]);
  });
  // Frågorna på varje plats: lika många nya namn som namn som stod där, eller fler, ger en fråga om var sitt namn i ordning, och
  // de nya namnen efter är nya rader utan fråga; färre nya namn ger en fråga med alla namn som stod där, eftersom det inte går
  // att veta vilket som byttes ut.
  for (const grupp of gap.values()) {
    const kandidater = grupp[0].kandidater;
    grupp.forEach((x, j) => { if (grupp.length >= kandidater.length ? j < kandidater.length : kandidater.length) fragor.push({ ny: x.ny, kandidater: grupp.length >= kandidater.length ? [kandidater[j]] : kandidater }); });
  }
  const borta = fore.filter((x) => !lista.some((e) => e.id === x.id));
  const lamnade = [...lamnadeFore.filter((x) => !lista.some((e) => e.id === x.id) && !borta.some((b) => b.id === x.id)), ...borta];
  return { lista, nya, fragor, borta, lamnade, dubbletter: [...new Set(dubbletter)], utanfor, kortade, enBokstav: [...new Set(enBokstav)], tomma };
}

/**
 * Lärarens utveckling i Lär dig metoden, lika på sidan och i utskriften: veckorna med namnen, svaret på Gick det?, veckans
 * kommentar och klassernas, de två skattningarna som linjer med reglerna som gällde (linjen), stegen och hur många veckor
 * de tog, lovveckorna och målet.
 * @param {Plan} plan
 * @param {Val} val
 * @param {Foljd} f
 * @param {string} idag
 */
export function larDigSammanstallning(plan, val, f, idag) {
  // En avslutad plan står som den var dagen läraren avslutade den: veckorna efter stegen räknas till dess, och inget steg
  // pågår (sajtens K-631).
  const dag = f.avslut && f.avslut.datum < idag ? f.avslut.datum : idag;
  const veckor = larDigetsVeckor(plan, val, f, dag);
  // Axeln i diagrammen och tabellen slutar vid avslutet, så att stegen som inte togs inte står på den (granskningen inför
  // lanseringen, B13). Den börjar som veckorna, så att en vecka har samma plats i båda.
  const axeln = f.avslut ? veckor.filter((v) => v.efter || v.mandag <= dag) : veckor;
  const klasser = f.klasser ?? [];
  const linjer = (plan.skattningar ?? []).filter((s) => s.vem === 'lararen' && s.skala).map((s) => ({ namn: s.namn, skala: /** @type {Skala} */ (s.skala), regler: s.regler, ...linjen(/** @type {Plan} */ ({ veckor: axeln }), f, s) }));
  // Stegen som läraren har tagit, med veckorna som har börjat, och det som pågår; stegen som inte har börjat står kvar
  // (granskningen av Lär dig metoden 2026-10-30: sammanställningen räknade steg 3 och 4 som tagna mitt i steg 2).
  const fas = larDigetsFas(plan, dag), nu = larDigetsNu(plan, veckor, dag);
  // Stegens nummer ur progressionens rader (larDigetsSteg), aldrig ur veckans innehåll (granskningen rot-3, omgång 2).
  const st = larDigetsSteg(plan);
  const iSteget = fas === 'under' && nu ? st.nummer(plan.veckor[nu - 1]) : undefined;
  /** @type {{ nummer: number, steg: number | null, veckor: number, pagar: boolean }[]} */
  const stegen = [];
  // Ett steg som läraren har svarat Ja på i stegets sista vecka pågår inte, också samma fredag (utskrifterna 2026-12-02, P3: pdf:en
  // sa "pågår" om ett steg med svaret Ja, och sidan sa nästa vecka).
  const klart = (/** @type {{ nr?: number, steg?: number | null }} */ v) => { const sv = stegetsSistaVecka(plan, v); return !!sv && f.gick?.[sv.mandag] === 'ja'; };
  for (const v of veckor.filter((x) => !x.efter && x.mandag <= dag)) { const nummer = st.nummer(v), g = stegen.find((x) => x.nummer === nummer); if (g) g.veckor += 1; else stegen.push({ nummer, steg: st.rad(v), veckor: 1, pagar: !f.avslut && nummer === iSteget && !klart(v) }); }
  /** @type {{ nummer: number, steg: number | null }[]} */
  const kvar = [];
  for (const v of veckor.filter((x) => !x.efter && x.mandag > dag)) { const nummer = st.nummer(v); if (!stegen.some((x) => x.nummer === nummer) && !kvar.some((x) => x.nummer === nummer)) kvar.push({ nummer, steg: st.rad(v) }); }
  const namngivna = veckor.map((v) => ({
      ...v,
      // Stegets rad också i en vecka utan egen rad i progressionen, som stegets andra vecka, så att sammanställningen och pdf:en
      // säger steget och frågan som sidan (konsistensen 2026-11-09).
      ...(v.efter ? {} : { steg: st.rad(v) }),
      ...(f.gick?.[v.mandag] ? { gick: f.gick[v.mandag] } : {}),
      ...(f.kommentar?.[v.mandag] ? { kommentar: f.kommentar[v.mandag] } : {}),
      // En borttagen klass heter som i tabellerna, "9C, borttagen" (verifieringen 2026-11-08).
      noter: klasser.flatMap((k) => (f.noter?.[v.mandag]?.[k.id] ? [{ id: k.id, namn: klassensEtikett(k), text: f.noter[v.mandag][k.id] }] : [])),
  }));
  const mitt = larDigetsMittI(plan, f);
  return {
    fas, nu, dag, mal: val.mal ?? '',
    // Har läraren fört in något som sammanställningen visar.
    harNagot: linjer.some((l) => l.varden.some((x) => x !== undefined)) || namngivna.some((w) => w.kommentar || w.noter.length || w.gick) || Object.keys(f.klassvarden ?? {}).length > 0 || Object.keys(f.inlagt ?? {}).length > 0 || Object.keys(f.mittI ?? {}).length > 0 || !!f.avslut,
    veckor: namngivna,
    // Veckorna med något att visa under Kommentarerna: veckans kommentar, en klass rad eller svaret på Gick det? i ett steg.
    kommenterade: namngivna.filter((w) => w.kommentar || w.noter.length || (w.gick && !w.efter)),
    linjer, stegen, kvar, lov: plan.lovveckor,
    axel: axeln.map((v) => v.namn),
    spann: larDigetsSpann(plan, f),
    klasserna: larDigetsKlasser(f),
    // Rubriken för raden, Klassen när läraren har en klass och Klasserna annars (Lina, kall läsare 2026-11-08: "Klasserna 4A.").
    klassernasRubrik: klassernasOrd((f.klasser ?? []).length),
    klasstabell: klassernasTabell(axeln, f),
    stallentabell: stallenasTabell(axeln, f),
    mitt,
    // Lärarens svar Mitt i, för varje klass som har ett, med vad klassen hade i veckorna före (klassenHittills) i en mening.
    mittSvar: mitt ? klasser.flatMap((k) => { const text = f.mittI?.[k.id]; const h = klassenHittills(plan, f, k.id, mitt.nr); return text ? [{ id: k.id, namn: k.namn, text, ...(h ? { snitt: h.snitt, veckor: h.veckor, hittills: mittIText({ namn: k.namn, ...h, ensam: true }) } : {}) }] : []; }) : [],
    avslut: f.avslut ? { ...f.avslut, fas, steg: iSteget ?? null, antal: st.antal } : null,
  };
}
/** Regeln i ord, som det som hände på linjen: "under 5 i två veckor utan att stiga". @param {Regel} r */
export const regelnIOrd = (r) => (r.typ === 'nedat' ? `nedåt ${talText(r.veckor)} veckor i rad` : r.typ === 'uppat' ? `uppåt ${talText(r.veckor)} veckor i rad` : r.typ === 'under' ? `under ${r.grans} i ${talText(r.veckor)} veckor utan att stiga` : r.typ === 'underIRad' ? `under ${r.grans} i ${talText(r.veckor)} ${r.veckor === 1 ? 'vecka' : 'veckor i rad'}` : `minst ${r.grans} i ${talText(r.veckor)} veckor`);
/**
 * Den streckade linjen i lärarens diagram i en mening, ur regeln med en gräns: "Den streckade linjen är 5. Står skattningen under
 * 5 i två veckor i rad, får du metodens råd." Utan gräns ingen (de kalla läsarna 2026-10-30: linjen vid 5 förklarades inte).
 * @param {Regel[]} regler
 */
export const granslinjensText = (regler) => { const r = regler.find((x) => 'grans' in x); return r && 'grans' in r ? `Den streckade linjen är ${r.grans}. Står skattningen ${regelnIOrd(r)}, får du metodens råd.` : ''; };
/**
 * Skalornas ändar i Lär dig metoden, lika i alla metoder (riggens standard för undervisningsmetoder, avsnitt 16: "Frågorna och
 * skalan 1 till 10 är desamma i alla metoder"; de kalla läsarna 2026-10-30: "Vad är 10?"). Frågorna i standardens ordning.
 */
export const LARARENS_SKALOR = /** @type {const} */ ([{ fraga: 'Hur säker är jag på metoden?', lagst: 'Inte alls säker', hogst: 'Helt säker' }, { fraga: 'Hur väl fungerar den i praktiken?', lagst: 'Fungerar inte', hogst: 'Fungerar mycket väl' }]);
/** Skalans ändar för en av lärarens frågor, efter frågan och annars efter platsen i standardens ordning. @param {string} namn @param {number} j */
export const skalansAndar = (namn, j) => LARARENS_SKALOR.find((x) => x.fraga === namn) ?? LARARENS_SKALOR[j] ?? null;
/**
 * Klassernas skattning i Lär dig metoden, frivillig, varje vecka och klass (sajtens K-631; Niclas 2026-10-30: "läraren kunde
 * skatta hur det gick för olika grupperna från 1-5 (om denne vill) per vecka. Del att se mönster också på klassnivå med en
 * metod"): skalan och dess ändar, som lärarens skalor, med ändarna som skalans namngivna steg, så att knapparna säger dem för
 * en skärmläsare (stegetsNamn).
 */
export const KLASSERNAS_SKALA = Object.freeze({ fran: 1, till: 5, lagst: 'Gick inte', hogst: 'Gick mycket bra', tabell: '', steg: Object.freeze([Object.freeze({ fran: 1, till: 1, namn: 'Gick inte' }), Object.freeze({ fran: 5, till: 5, namn: 'Gick mycket bra' })]) });
/** Skalans ändar i ord, under knapparna och före linjen i pdf:en: "1 är inte alls säker och 10 är helt säker". @param {{ fran: number, till: number }} skala @param {{ lagst: string, hogst: string }} andar */
export const skalansAndarText = (skala, andar) => `${skala.fran} är ${liten(andar.lagst)} och ${skala.till} är ${liten(andar.hogst)}`;
/**
 * Stegen som inte har börjat, i en mening, i sammanställningen och pdf:en: "Kvar: Paret.", och efter ett avslut "Inte tagna:
 * Paret." Tom när alla har börjat.
 * @param {{ kvar: { nummer: number, steg: number | null }[], avslut: unknown }} s
 * @param {string[]} rubriker stegens namn i progressionens ordning
 */
export const larDigetsKvar = (s, rubriker) => (s.kvar.length ? `${s.avslut ? 'Inte tagna' : 'Kvar'}: ${uppraknat(s.kvar.map((x) => (x.steg !== null ? rubriker[x.steg] ?? '' : String(x.nummer))))}.` : '');
/** Ett steg som läraren har tagit, i sammanställningen och pdf:en: "Steg 2: Tavlan och bänkarna, pågår, två veckor hittills." @param {{ nummer: number, steg: number | null, veckor: number, pagar: boolean }} x @param {string[]} rubriker */
export const stegetsRad = (x, rubriker) => `Steg ${x.nummer}: ${x.steg !== null ? `${rubriker[x.steg] ?? ''}, ` : ''}${x.pagar ? `pågår, ${veckorText(x.veckor)} hittills` : veckorText(x.veckor)}.`;
/** Klassernas skala i en mening, över tabellen på sidan och i pdf:en. */
export const klassernasSkalaText = () => mening(`Hur det gick i klassen: ${skalansAndarText(KLASSERNAS_SKALA, KLASSERNAS_SKALA)}`);
/** Svaret på Gick det? med stegets fråga, i sammanställningen och pdf:en: "Visar nästan alla på signalen inom tio sekunder? Ja." @param {string | undefined} fraga @param {'ja' | 'inte'} svar */
export const gickDetSvaret = (fraga, svar) => `${fraga || 'Gick det?'} ${svar === 'ja' ? 'Ja.' : 'Inte än.'}`;
/**
 * En vecka under Kommentarerna i sammanställningen, färdig för sidan och pdf:en (rotprovet 2026-12-02, nr 32, och K-846: sidan
 * skrev kommentaren och klassens rad som de var, och pdf:en med punkt sist och klassen före): rubriken med veckan och stegets
 * namn, och raderna, svaret på Gick det? med stegets fråga, veckans kommentar och klassernas rader med klassen, som meningar.
 * @param {{ namn: { Text: string }, steg?: number | null, efter: boolean, gick?: 'ja' | 'inte', kommentar?: string, noter: { namn: string, text: string }[] }} w
 * @param {string[]} rubriker stegens namn i progressionens ordning
 * @param {string[]} fragor stegens fråga till Gick det? i samma ordning
 * @returns {{ rubrik: string, rader: { klass?: string, text: string }[] }}
 */
export const veckansKommentarer = (w, rubriker, fragor) => {
  const steg = w.steg ?? null;
  return {
    rubrik: `${w.namn.Text}${steg !== null && rubriker[steg] ? `, ${rubriker[steg]}` : ''}`,
    rader: [...(w.gick && !w.efter ? [{ text: gickDetSvaret(steg !== null ? fragor[steg] : undefined, w.gick) }] : []), ...(w.kommentar ? [{ text: mening(w.kommentar) }] : []), ...w.noter.map((x) => ({ klass: x.namn, text: mening(x.text) }))],
  };
};
/** Meningen sist i sammanställningen, på sidan och i pdf:en. */
export const SKATTNINGARNAS_GRANS = 'Skattningarna är dina egna och stöder dina beslut vecka för vecka. En förändring i dem visar inte metodens effekt.';
/** Frågan vid klassens knappar. @param {string} namn klassens namn */
export const klassensFraga = (namn) => `Hur gick det i ${namn} den här veckan?`;
/**
 * Klassen när läraren har en klass och Klasserna annars, en rot för sammanställningens rad och veckans etiketter (Lina, kall
 * läsare 2026-11-08: "Klasserna 4A.", och K-845: "Klasserna lär sig" med en klass). @param {number} antal
 */
export const klassernasOrd = (antal) => (antal === 1 ? 'Klassen' : 'Klasserna');
/**
 * Klasserna vecka för vecka, till sammanställningen på sidan och i pdf:en: varje klass med minst en skattning, också en
 * borttagen, med talen i veckorna där någon klass är skattad och klassens medel (medel). Inget tal sägs bara med en färg.
 * @param {{ mandag: string }[]} veckor sammanställningens veckor
 * @param {Foljd} f
 * @returns {{ veckor: number[], rader: { id: string, namn: string, borta?: true, varden: (number | undefined)[], snitt: number | null }[] }}
 */
export function klassernasTabell(veckor, f) {
  const alla = (f.klasser ?? []).map((k) => ({ k, varden: veckor.map((v) => f.klassvarden?.[v.mandag]?.[k.id]) }));
  const skattad = (/** @type {{ varden: (number | undefined)[] }} */ r) => r.varden.some((x) => x !== undefined);
  // Varje klass i listan, också en utan skattningar, och en borttagen klass med det den förde in, när någon klass är skattad,
  // så att tabellen och raden Klasserna säger samma sak (granskningen inför lanseringen, B11).
  const rader = alla.some(skattad) ? alla.filter((r) => !r.k.borta || skattad(r)) : [];
  const kolumner = veckor.flatMap((_, i) => (rader.some((r) => r.varden[i] !== undefined) ? [i] : []));
  return { veckor: kolumner, rader: rader.map(({ k, varden }) => ({ id: k.id, namn: k.namn, etikett: klassensEtikett(k), ...(k.borta ? { borta: /** @type {true} */ (true) } : {}), varden: kolumner.map((i) => varden[i]), snitt: medel(/** @type {number[]} */ (varden.filter((x) => x !== undefined))) })) };
}
/** Klassens namn i tabellerna och i stunden, med borttagen efter när klassen är borttagen ur listan: "7A, borttagen". @param {{ namn: string, borta?: boolean }} k */
export const klassensEtikett = (k) => (k.borta ? `${k.namn}, borttagen` : k.namn);
/**
 * Svaret Mina lektioner i veckans stund, när läraren inte har skrivit in några klasser (sajtens K-741). Ett bindestreck gör att
 * det aldrig kan vara en klass id.
 */
export const MINA_LEKTIONER = Object.freeze({ id: 'mina-lektioner', namn: 'Mina lektioner' });
/**
 * Frågan först i veckans stund i ett lager, med klasserna som svar: "I vilka klasser lade du in Stanna och skriv eller Loggen den
 * här veckan?" (de kalla lärarna 2026-11-08: frågan sa lektioner och svaret var klasser).
 * @param {string[]} stallen
 */
// Med veckans grepp frågar stunden om dem, eftersom ställena står i varje lektion och ett grepp tas inne i lärarens egen
// genomgång (andra ögat 2026-11-09).
export const inlagdaFragan = (stallen, { grepp = false } = {}) => `I vilka klasser ${grepp ? 'tog du' : 'lade du in'} ${stallen.length <= 1 ? stallen.join('') : `${stallen.slice(0, -1).join(', ')} eller ${stallen[stallen.length - 1]}`} den här veckan?`;
/**
 * En klass, eller Mina lektioner, in eller ut ur veckans svar på frågan i vilka klasser läraren lade in ställena. Svaren har samma
 * form som klassernas skattning, vecka och klass (medVardet), så att två flikar slås samman klass för klass och inte som en lista
 * (Codex 2026-11-08, nr 1). En vecka utan svar står inte kvar.
 * @param {Record<string, Record<string, true>> | undefined} inlagt
 * @param {string} mandag
 * @param {string} id
 */
export const vaxlaInlagt = (inlagt, mandag, id) => medVardet(inlagt, mandag, id, inlagt?.[mandag]?.[id] ? undefined : /** @type {true} */ (true));
/**
 * Lektionerna där läraren lade in ställena, vecka för vecka, till sammanställningen på sidan och i pdf:en (sajtens K-741): varje
 * klass i listan när någon har ett svar, en borttagen klass med svar, och Mina lektioner när läraren svarade utan klasser, med Ja i
 * veckorna. Bara veckorna med något svar. Inget sägs bara med en färg.
 * @param {{ mandag: string }[]} veckor sammanställningens veckor
 * @param {Foljd} f
 * @returns {{ veckor: number[], rader: { id: string, etikett: string, ja: boolean[] }[] }}
 */
export function stallenasTabell(veckor, f) {
  const svar = (/** @type {{ mandag: string }} */ v, /** @type {string} */ id) => f.inlagt?.[v.mandag]?.[id] === true;
  const alla = [...(f.klasser ?? []).map((k) => ({ id: k.id, etikett: klassensEtikett(k), borta: !!k.borta })), { id: MINA_LEKTIONER.id, etikett: MINA_LEKTIONER.namn, borta: true }]
    .map((r) => ({ ...r, ja: veckor.map((v) => svar(v, r.id)) }));
  const rader = alla.some((r) => r.ja.some(Boolean)) ? alla.filter((r) => !r.borta || r.ja.some(Boolean)) : [];
  const kolumner = veckor.flatMap((_, i) => (rader.some((r) => r.ja[i]) ? [i] : []));
  return { veckor: kolumner, rader: rader.map((r) => ({ id: r.id, etikett: r.etikett, ja: kolumner.map((i) => r.ja[i]) })) };
}
/**
 * Rubriken och meningen över tabellen, på sidan och i pdf:en. Rubriken säger det stunden frågade, i vilka klasser det kom in, och
 * inte metodens ord ställena, som den som får pdf:en inte känner (Lär dig metoden 2026-12-02, P3).
 */
export const STALLENAS_TABELL = Object.freeze({ rubrik: 'Klasserna där det kom in', text: 'Ja betyder att det som veckans stund frågade om kom in i klassens lektioner den veckan. En tom ruta betyder att du inte tryckte på klassen.', tom: 'inget svar' });
/**
 * Kolumnerna i tabellerna vecka för vecka i sammanställningen (Klasserna vecka för vecka och Klasserna där det kom in), i den
 * ordning sidan och pdf:en ritar dem (K-851, K-846 n1: Snitt stod först på sidan och sist i pdf:en, och pdf:en saknade rubriken
 * Klassen): klassen, klassens snitt och sedan veckorna. Snittet står före veckorna (snittForst), så att det syns utan att
 * tabellen rullas i sidled i en smal telefon.
 */
export const KLASSERNAS_TABELL = Object.freeze({ rubrik: 'Klasserna vecka för vecka', klassen: 'Klassen', snitt: 'Snitt', snittForst: true });
/**
 * Raden Klasserna i sammanställningen, på sidan och i pdf:en, med det tabellen visar (B11): klasserna i listan, och de
 * borttagna, som står kvar med det läraren förde in (klasserUrText). Tom utan klasser.
 * @param {Foljd} f
 */
export function larDigetsKlasser(f) {
  const k = f.klasser ?? [];
  const aktiva = k.filter((x) => !x.borta).map((x) => x.namn), borta = k.filter((x) => x.borta).map((x) => x.namn);
  return [aktiva.length ? mening(uppraknat(aktiva)) : '', borta.length ? `${uppraknat(borta)} ${borta.length === 1 ? 'är borttagen' : 'är borttagna'} ur listan och står kvar med det du förde in.` : ''].filter(Boolean).join(' ');
}
/**
 * Planens spann i Lär dig metoden, lika på sidan och i pdf:en (granskningen inför lanseringen, B17): från första lektionen
 * till det sista stegets sista skoldag, som Planera insatsens första till sista pass, och till dagen läraren avslutade planen
 * när den kom före. Inget i en plan utan steg och när planen avslutades före första lektionen.
 * @param {Plan} plan
 * @param {Foljd} f
 * @returns {{ fran: string, till: string } | null}
 */
export function larDigetsSpann(plan, f) {
  const fran = forstaLektionen(plan), sista = plan.veckor[plan.veckor.length - 1];
  if (!fran || !sista) return null;
  const slut = skolveckan(sista.mandag).till;
  const till = f.avslut && f.avslut.datum < slut ? f.avslut.datum : slut;
  return till >= fran ? { fran, till } : null;
}
/**
 * Veckan mitt i stegen i Lär dig metoden, då planen lyfter fram klassen som har gått sämst (Niclas 2026-10-30: "för jämt
 * antal mitt i +1, så vecka 3"): vecka floor(N/2) + 1 av planens N veckor med steg, med de förlängda veckorna, så 3 av 4, 3
 * av 5 och 4 av 6. Ingen i en plan utan steg. Planera insatsens mittVeckan är en annan regel: metodens mittersta vecka, utan
 * de upprepade veckorna, då läraren stämmer av.
 * @param {{ veckor: unknown[] }} plan
 * @returns {number | null}
 */
export const larDigetsMitt = (plan) => (plan.mitt && plan.veckor.some((v) => v.nr === plan.mitt) ? plan.mitt : plan.veckor.length ? Math.floor(plan.veckor.length / 2) + 1 : null);
/**
 * Veckan Mitt i att låsa i valen (val.mitt) när den har börjat, så att ett steg som förlängs efteråt inte flyttar den till en
 * annan vecka och en annan klass, som Planera insatsens avstämning (mittVeckan, Codex 2026-10-25: "förlängningen flyttade
 * avstämningen till en vecka som redan hade varit"; granskningen rot-3, fynd 1). Ingen före veckan.
 * @param {Plan} plan
 * @param {string} idag
 */
export const larDigetsMittLast = (plan, idag) => { const nr = larDigetsMitt(plan); return nr && plan.veckor[nr - 1].mandag <= idag ? nr : undefined; };
/**
 * En klass skattning i veckorna före en vecka i planen: medlet (medel), den senaste skattningen, veckorna den är skattad i
 * en text, "vecka 1–2 och 4", ur roten för flera veckor (planveckornasNamn; K-851, NR1: förut en egen funktion här,
 * veckornasText) och klassens rader från de veckorna. Inget när klassen inte är skattad före veckan.
 * @param {Plan} plan
 * @param {Foljd} f
 * @param {string} id klassens id
 * @param {number} nr veckan i planen
 * @returns {{ snitt: number, senaste: number, veckor: string, kommentarer: { vecka: string, text: string }[] } | null}
 */
export function klassenHittills(plan, f, id, nr) {
  const fore = plan.veckor.slice(0, Math.max(0, nr - 1));
  const skattade = fore.filter((v) => f.klassvarden?.[v.mandag]?.[id] !== undefined);
  const varden = skattade.map((v) => /** @type {number} */ (f.klassvarden?.[v.mandag]?.[id]));
  const snitt = medel(varden);
  if (snitt === null) return null;
  return { snitt, senaste: varden[varden.length - 1], veckor: planveckornasNamn(plan, skattade).vecka, kommentarer: fore.flatMap((v) => { const text = f.noter?.[v.mandag]?.[id]; return text ? [{ vecka: planveckansNamn(plan, v).Text, text }] : []; }) };
}
/**
 * Mitt i stegen (Niclas 2026-10-30: "så vecka 3 skulle den klass som fått lägst tills dess lyfts fram med frågan vad läraren
 * bör göra för att lyckas bättre med den klassen med hänvisning till metoden"): veckan (larDigetsMitt) och klassen i listan
 * med lägst medel i veckorna före, med det klassen hade (klassenHittills). Lika medel avgörs av den lägsta senaste
 * skattningen och sedan av listans ordning. ensam säger att bara den klassen är skattad. Ingen klass när ingen är skattad före
 * veckan, eller när den lägsta har skalans högsta i medel.
 * @param {Plan} plan
 * @param {Foljd} f
 */
export function larDigetsMittI(plan, f) {
  const nr = larDigetsMitt(plan);
  if (!nr) return null;
  const skattade = (f.klasser ?? []).filter((k) => !k.borta).flatMap((k, ordning) => { const h = klassenHittills(plan, f, k.id, nr); return h ? [{ k, h, ordning }] : []; });
  const lagst = [...skattade].sort((a, b) => a.h.snitt - b.h.snitt || a.h.senaste - b.h.senaste || a.ordning - b.ordning)[0];
  const klass = lagst && lagst.h.snitt < KLASSERNAS_SKALA.till ? { id: lagst.k.id, namn: lagst.k.namn, ...lagst.h, ensam: skattade.length === 1 } : null;
  return { nr, mandag: plan.veckor[nr - 1].mandag, klass };
}
/** Klassen Mitt i i en mening: "7B har gått sämst hittills, i snitt 2,5 av 5 i vecka 1–2.", och med bara en klass skattad "7B har i snitt …". @param {{ namn: string, snitt: number, veckor: string, ensam?: boolean }} k */
export const mittIText = (k) => `${k.namn} har ${k.ensam ? '' : 'gått sämst hittills, '}i snitt ${decimal(k.snitt)} av ${KLASSERNAS_SKALA.till} i ${k.veckor}.`;
/** Frågan Mitt i. @param {string} namn klassens namn */
export const mittIFragan = (namn) => `Vad gör du för att lyckas bättre med ${namn}?`;
/** Hur långt ett svar Mitt i får vara, som veckans kommentar. */
export const MITT_I_LANGD = KOMMENTARENS_LANGD;
/**
 * Avslutet i Lär dig metoden i en mening, lika i raden överst, sammanställningen och pdf:en (sajtens K-631): dagen, var
 * läraren var, och lärarens anledning (anledningen), som i Planera insatsen. "Du avslutade planen 30 oktober 2026, i steg 3 av
 * 4. Anledning: Metoden sitter i min undervisning."
 * @param {{ datum: string, not?: string, fas: 'fore' | 'under' | 'efter', steg: number | null, antal: number }} a
 */
export const larDigetsAvslutText = (a) => [`Du avslutade planen ${datumText(a.datum)}${a.steg !== null ? `, i steg ${a.steg} av ${a.antal}` : a.fas === 'efter' ? ', efter stegen' : a.fas === 'fore' ? ', före första lektionen' : ''}.`, anledningen(a.not)].filter(Boolean).join(' ');
/**
 * Förslagen på anledning när läraren avslutar en plan, i båda samlingarna, som knappar som skriver anledningen i fältet
 * (Niclas 2026-10-25 om Planera insatsen, och 2026-10-30 om Lär dig metoden: "avsluta likt stödundervisning med två förvalda
 * [rimliga] skäl eller skriva i själv").
 */
/** Samlingens led i statistikens namn, som planera:<metod>:<vad> och lardig:<metod>:<vad>, i sidorna och skripten. */
export const SAMLINGARNAS_LED = Object.freeze({ stodundervisning: 'planera', metoder: 'lardig' });
export const AVSLUTETS_ANLEDNINGAR = Object.freeze({ stodundervisning: Object.freeze(['Gruppen har nått målet', 'Skolans andra arbete tar över']), enElev: Object.freeze(['Eleven har nått målet', 'Skolans andra arbete tar över']), metoder: Object.freeze(['Metoden sitter i min undervisning', 'Jag tar upp metoden igen senare']) });
/** Hur lång lärarens anledning till ett avslut får vara, i båda samlingarna. */
export const ANLEDNINGENS_LANGD = 200;
/**
 * Metodens plan i Lär dig metoden ur sidans data, en rot för bygget och sidan (sajtens K-630): tiden, perioden, progressionen,
 * uppföljningen och planens rader om passen och lärarens skattningar.
 * @param {{ tid: string, period: string, progression: unknown, uppfoljning: unknown, passen: unknown[], skattningar: unknown[] }} data
 */
export const larDigetsMetodplan = (data) => metodplan(/** @type {any} */ ({ tid: data.tid, period: data.period, progression: data.progression, uppfoljning: data.uppfoljning, plan: { passen: data.passen, skattningar: data.skattningar } }));
/**
 * Metodens plan i Planera insatsen ur sidans data, en rot för sidan och allt som räknar som sidan (rotprovet inför Planera 1.0,
 * nr 13: sidan byggde planen fält för fält i lagret, och ett fält som inte följde med gav en annan plan än motorns, som fem
 * veckor där metoden säger åtta och Före en vecka där metoden säger tre; Rimligheten 2026-10-26): faktarutans grupp, tid och
 * period, progressionen, uppföljningen och varje fält i plan som motorn läser (metodplan), och metodens egna skattningar, som
 * läses på sajten, där metodens tabeller finns, och följer med sidans data (K-559). Planprovet stoppar ett fält i plan som
 * inte följer med hit.
 * @param {{ grupp?: { text?: string }, tid?: string, period?: string, progression?: unknown, uppfoljning?: unknown, passen?: unknown[], extraPass?: unknown, veckoval?: { text?: string, mer?: { namn?: string }, forval?: number }, taktval?: { text?: string, mer?: { namn?: string }, forval?: number }, foreVeckor?: number, sistaRaden?: boolean, versionsval?: { versioner: { namn: string, veckor?: number }[] }, skattningar?: unknown[] }} d
 */
export const planensMetodplan = (d) => ({
  ...metodplan(/** @type {any} */ ({
    grupp: d.grupp?.text, tid: d.tid, period: d.period, progression: d.progression, uppfoljning: d.uppfoljning,
    plan: {
      passen: d.passen, ...(d.extraPass ? { extraPass: true } : {}),
      ...(d.veckoval?.forval ? { veckoval: { text: d.veckoval.text, mer: d.veckoval.mer?.namn, forval: d.veckoval.forval } } : {}),
      ...(d.taktval?.forval ? { taktval: { text: d.taktval.text, mer: d.taktval.mer?.namn, forval: d.taktval.forval } } : {}),
      ...(d.foreVeckor ? { foreVeckor: d.foreVeckor } : {}), ...(d.sistaRaden ? { sistaRaden: true } : {}),
      ...(d.versionsval ? { versionsval: { versioner: d.versionsval.versioner.map((v) => ({ namn: v.namn, ...(v.veckor ? { veckor: v.veckor } : {}) })) } } : {}),
    },
  })).plan,
  skattningar: d.skattningar ?? [],
});
/**
 * Reglerna som gällde i lärarens linjer, som det som hände, med uppföljningens rad och veckan: "Under 5 i två veckor i rad,
 * till och med vecka 2 (v. 47), och metodens råd står under." Rådet står under meningen med uppföljningens rad, på sidan och i
 * pdf:en, så att meningen säger vad som hände och inte radens namn en gång till (Lär dig metoden 2026-12-02, P3: "Om du är
 * osäker på metoden: under 5 …" stod utan förklaring). Gäller två regler samma vecka står den första.
 * @param {ReturnType<typeof larDigSammanstallning>} s
 */
export const larDigetsRegler = (s) => s.linjer.flatMap((l) => l.galler.flatMap((_, i) => { const r = regelnIVeckan(l, i); return r ? [{ rad: r.rad, text: `${stor(regelnIOrd(r))}, till och med ${s.veckor[i].namn.text}, och metodens råd står under.` }] : []; }));

/**
 * Lärarens svar på Gick det? i en vecka, och vad det gör med planen: Inte än ger steget en vecka till, ett annat svar tar
 * bort den igen, och samma svar en gång till tar bort svaret. Ett svar ger högst en vecka till, så att Inte än och Ge steget
 * en vecka till aldrig ger två för samma vecka, och planen ändras inte när något är infört i en senare vecka
 * (harInfortEfter). andrad säger om planen ändrades.
 * @param {Plan} plan
 * @param {Val} val
 * @param {Foljd} f
 * @param {string} mandag veckans måndag
 * @param {'ja' | 'inte' | undefined} svar
 * @param {{ utanUpprepa?: boolean }} [o] metodens plan.utanUpprepa: veckorna ligger fast, som när metoden har ett bokat möte
 *   sist (Värdeskapande lärande: "Behöver ett steg en vecka till, följer det med in i nästa vecka, och mötet ligger kvar";
 *   Codex 2026-11-15, nr 1, sajtens K-789), så Inte än sparas som svar men ger ingen vecka till
 * @returns {{ val: Val, gick: Record<string, 'ja' | 'inte'>, andrad: boolean, last: boolean }}
 */
export function svaraGickDet(plan, val, f, mandag, svar, o = {}) {
  const v = plan.veckor.find((x) => x.mandag === mandag);
  const fore = f.gick?.[mandag];
  const ny = !svar || fore === svar ? undefined : svar;
  /** @type {Record<string, 'ja' | 'inte'>} */
  const gick = { ...(f.gick ?? {}) };
  if (ny) gick[mandag] = ny; else delete gick[mandag];
  const last = harInfortEfter(f, mandag, plan);
  // Ett steg har lika många veckor till som det har svaret Inte än i sina veckor, så att varje upprepning hör till svaret som gav
  // den, också när svaren ändras i två veckor (Codex 2026-10-31, nr 6).
  const steg = v ? v.innehall : 0, harNu = (val.upprepa ?? []).filter((x) => x === steg).length;
  const ska = v ? plan.veckor.filter((w) => w.innehall === steg && gick[w.mandag] === 'inte').length : harNu;
  // Med fasta veckor ges ingen vecka till, men en vecka till som planen har från tiden före fältet går att ta bort, så att
  // mötet kommer tillbaka på sin vecka (verifieringen 2026-11-15, nr 5).
  const fast = !!o.utanUpprepa;
  const forlang = !fast && !!v && !last && ska > harNu, korta = !!v && !last && ska < harNu;
  return { val: forlang || korta ? forlangSteget(val, steg, ska - harNu) : val, gick, andrad: forlang || korta, last };
}
/** Beskedet och rutans text när svaret inte ändrar planen, eftersom något är infört i en senare vecka (harInfortEfter; konsistensen 2026-11-09, P1). */
export const GICK_LAST = 'Planen ändras inte, eftersom du har fört in något i en senare vecka.';
/** Beskedet efter Inte än när metodens veckor ligger fast (plan.utanUpprepa, svaraGickDet). */
export const GICK_FAST = 'Steget följer med in i nästa vecka, och veckorna efter ligger kvar.';
/** Samma besked i det sista steget, där inga veckor med steg kommer efter. */
export const GICK_FAST_SIST = 'Steget följer med in i tiden efter stegen.';
/**
 * Veckorna vars steg följer med in i veckan v när metodens veckor ligger fast (plan.utanUpprepa): Inte än ger då ingen vecka
 * till, och steget följer med in i nästa vecka (GICK_FAST). Veckan säger vilka steg som följer med, så att beskedet inte lovar
 * något som veckan inte visar (Haiku som klasslärare inför 1.0, Värdeskapande lärande: "Steget finns inte kvar, och planen går
 * vidare till nästa steg"). Veckorna före räknas bakåt så länge svaret var Inte än, och varje steg står en gång, med sin
 * senaste vecka, i den ordning stegen kom.
 * @param {{ veckor: { nr: number, innehall: number, mandag: string }[] }} plan
 * @param {Record<string, 'ja' | 'inte'> | undefined} gick svaren på Gick det?, med veckans måndag
 * @param {{ nr: number, innehall: number }} v veckan
 */
export function stegSomFoljerMed(plan, gick, v) {
  /** @type {typeof plan.veckor} */
  const ut = [];
  for (let nr = v.nr - 1; nr >= 1; nr--) {
    const w = plan.veckor[nr - 1];
    if (!w || gick?.[w.mandag] !== 'inte') break;
    if (w.innehall !== v.innehall && !ut.some((x) => x.innehall === w.innehall)) ut.unshift(w);
  }
  return ut;
}
/** Raden i veckan om ett steg som följer med (stegSomFoljerMed). @param {number} nummer stegets nummer @param {string} namn stegets namn */
export const foljerMedText = (nummer, namn) => `Steg ${nummer}${namn ? `, ${namn},` : ''} följer med in i veckan, eftersom du svarade Inte än. Fortsätt med det bredvid veckans steg.`;
/**
 * Vad svaret på Gick det? gjorde med planen, i en mening ur planen efter svaret (granskningen rot-3, fynd 21): stegets sista
 * vecka efter Inte än, och annars nästa vecka med stegets namn, eller veckan efter stegen.
 * @param {Plan} plan planen efter svaret
 * @param {string} mandag veckans måndag
 * @param {'ja' | 'inte' | undefined} svar
 * @param {string[]} rubriker stegens namn i progressionens ordning
 * @param {boolean} [last] något är infört i en senare vecka, så att svaret inte ändrade planen (harInfortEfter)
 * @param {boolean} [utanUpprepa] veckorna ligger fast (metodens plan.utanUpprepa, svaraGickDet)
 */
export function gickDetsFoljd(plan, mandag, svar, rubriker, last = false, utanUpprepa = false) {
  const v = plan.veckor.find((x) => x.mandag === mandag);
  if (!v) return '';
  const sista = [...plan.veckor].reverse().find((x) => x.innehall === v.innehall) ?? v;
  // I det sista steget finns inga veckor efter, och steget följer med in i tiden efter stegen (verifieringen 2026-11-15, nr 8).
  if (svar === 'inte' && utanUpprepa) return plan.veckor[v.nr] ? GICK_FAST : GICK_FAST_SIST;
  if (svar === 'inte') return sista.nr > v.nr ? `Steget får en vecka till: ${planveckansNamn(plan, sista).text}.` : last ? GICK_LAST : 'Steget står kvar till nästa vecka.';
  const nasta = plan.veckor[v.nr];
  const r = nasta ? larDigetsSteg(plan).rad(nasta) : null;
  // Nästa vecka bara när steget kommer veckan efter, och efter lovet när ett lov står emellan (Lär dig metoden 2026-12-02, P2:
  // "Nästa vecka: vecka 2 (v. 1)" när nästa vecka var jullov).
  const ord = !nasta || nasta.mandag === plusDagar(v.mandag, 7) ? 'Nästa vecka' : plan.lovveckor.some((m) => m > v.mandag && m < nasta.mandag) ? 'Efter lovet' : 'Nästa steg';
  return nasta ? `${ord}: ${planveckansNamn(plan, nasta).text}, ${r !== null ? rubriker[r] ?? '' : ''}.` : `Efter stegen börjar ${kalendervecka(isoVecka(plan.efter).vecka)}.`;
}
/**
 * Den senaste veckan med ett steg som har varit utan svar på Gick det?, när det är veckan före den läraren är i, så att
 * planen inte går vidare efter kalendern utan att läraren vet om det (granskningen 2026-10-30). Annars ingen.
 * @param {Plan} plan
 * @param {Foljd} f
 * @param {string} idag
 * @param {string} [skapad] dagen läraren gjorde planen
 * @returns {PlanVecka | null}
 */
/**
 * Om Gick det? frågas i veckan: i stegets sista vecka i planen, så att Ja och Inte än gäller steget och inte en vecka mitt i det,
 * som vecka 5 i ett steg på två veckor (verifieringen och den kalla läraren Elin 2026-11-09). Ett steg på en vecka frågar varje
 * vecka som förut, och en vecka till för steget blir stegets sista vecka.
 * @param {Plan} plan
 * @param {{ nr?: number, steg?: number | null }} v
 */
export const fragarGickDet = (plan, v) => {
  const st = larDigetsSteg(plan);
  if (!st.nummer(v)) return false;
  const nasta = v.nr !== undefined ? plan.veckor[v.nr] : undefined;
  return !nasta || st.nummer(nasta) !== st.nummer(v);
};
/**
 * Frågar veckans stund Gick det? i dag: i stegets sista vecka (fragarGickDet), från veckans sista skoldag, så att frågan om
 * veckan som pågår väntar till slutet av veckan, som stunden (K-720: på tisdagen frågade sidan både om förra veckan överst och
 * om veckan som just hade börjat, med samma knapp).
 * @param {Plan} plan
 * @param {{ nr?: number, steg?: number | null, mandag: string }} v
 * @param {string} idag
 */
export const fragarGickDetNu = (plan, v, idag) => fragarGickDet(plan, v) && idag >= veckansSistaSkoldag(v.mandag);
/**
 * Stegets sista vecka i planen, där Gick det? frågas (fragarGickDet).
 * @param {Plan} plan
 * @param {{ nr?: number, steg?: number | null }} v
 */
export const stegetsSistaVecka = (plan, v) => { const st = larDigetsSteg(plan), n = st.nummer(v); return [...plan.veckor].reverse().find((x) => st.nummer(x) === n) ?? null; };
export function obesvaradVecka(plan, f, idag, skapad) {
  const forra = [...plan.veckor].reverse().find((v) => v.mandag < mandagen(idag));
  // En vecka som var slut innan läraren gjorde planen frågar planen inte om, så att en plan med första lektionen bakåt i
  // tiden inte frågar om ett steg som läraren aldrig har fört in något om (granskningen inför lanseringen, B14).
  if (forra && skapad && skolveckan(forra.mandag).till < skapad) return null;
  // Bara en vecka där stunden frågar Gick det? (fragarGickDet).
  return forra && !f.gick?.[forra.mandag] && fragarGickDet(plan, forra) ? forra : null;
}

// ---------- Planens fält mot metodens delar ----------
// Det planens fält pekar på i metodens egen fil (sajtens K-779): tabellerna, veckans ram och fälten där, versionerna,
// uppföljningen, skattningarnas blad och stödens rubriker. Kontrollerna stod förut i sajtens insatsplanFel, som riggen inte
// kan köra; nu prövar planFel dem, så att riggen kör samma spärr som bygget. Sajten prövar bara det som behöver något
// utanför metodens fil: banken, seriens andra metoder och sakernas register.

/** Versionernas namn i planens val (plan.versionsval, sajtens K-576), i metodens ordning. @param {Record<string, any>} d @returns {string[]} */
export const versionernasNamn = (d) => (d.plan?.versionsval?.versioner ?? []).map((x) => x.namn);

/** Första ledet i en rubrik eller cell: "Vecka 1" ur "Vecka 1 · Hopp på talraden" och ur "Vecka 1\nHopp på talraden". @param {string} s */
export const forstaLed = (s) => s.split(/\n| · /)[0].trim();

/**
 * Delarna i en ram med lektioner som gäller en version i planens val (sajtens K-576), med sin plats i ramen och sitt första
 * led utan versionens namn: en sida som "Skattjakten vecka 3" hör till sin version och ger ledet "vecka 3". En rot för
 * kursens veckor och veckans fält (sajtens src/lib/metodsaker.ts och src/lib/insatsplan.ts).
 * @template {{ rubrik: string }} D
 * @param {Record<string, any>} d
 * @param {{ delar?: D[] }} ram
 * @param {string} [version]
 * @returns {{ del: D, di: number, led: string }[]}
 */
export function versionensDelar(d, ram, version) {
  const alla = versionernasNamn(d);
  return (ram.delar ?? []).flatMap((del, di) => { const led = versionensVecka(forstaLed(del.rubrik), version, alla); return led === null ? [] : [{ del, di, led }]; });
}

/**
 * Kursens veckor i metoden (en ram med lektioner, som De fyra räknesätten): för varje vecka som en del gäller ensam, ramens
 * och delens plats och veckans titel ("Vecka 3 · Hundratal och två växlingar" har titeln Hundratal och två växlingar). Den
 * första delen med veckan gäller. Sajten gör adresserna (kursensVeckor i src/lib/metodsaker.ts), och planFel jämför
 * versionens veckor med dem.
 * @param {Record<string, any>} d
 * @param {string} [version]
 * @returns {Record<string, { ri: number, di: number, titel: string }>}
 */
export function kursensVeckodelar(d, version) {
  /** @type {Record<string, { ri: number, di: number, titel: string }>} */
  const ut = {};
  (d.ramar?.ramar ?? []).forEach((r, ri) => {
    if (!r.lektioner) return;
    for (const { del, di, led } of versionensDelar(d, r, version)) { const v = veckorI(led); if (v && v.fran === v.till && !ut[v.fran]) ut[v.fran] = { ri, di, titel: del.rubrik.split(' · ').slice(1).join(' · ').trim() }; }
  });
  return ut;
}

/** Metodens tabell med rubriken som ett fält i planen nämner, som plan.passen[].tabell och uppföljningens tabell, eller undefined. */
export const metodensTabell = (d, namn) => (d.tabeller ?? []).find((x) => x.rubrik === namn);

/**
 * Rubrikerna som metodens rutor har när metodens fil inte skriver någon, som sajtens schema sätter dem
 * (src/content.config.ts): ett stöd för ett val kan leda till Progression över insatsperioden också när filen inte säger
 * rubriken (stodetsPlats).
 */
export const RUTORNAS_RUBRIKER = Object.freeze({
  lektionsbank: 'Lektionsbanken',
  passrutin: 'Passrutin: samma ordning varje gång',
  steg: 'Vad du gör och säger i varje steg',
  exempel: 'Exempel: så går ett pass till',
  hem: 'Hem och skola',
  progression: 'Progression över insatsperioden',
  uppfoljning: 'Följ upp effekten',
  mal: 'Mål: vad eleven ska kunna göra efter insatsen',
  snabbmall: 'Snabbmall',
  checklista: 'Checklista inför passet',
  grund: 'Kort om grunden',
  ramar: 'Ramarna',
  diplom: 'Diplom',
  lararensFragor: 'Lärarens frågor',
});

// Urvalsavsnittets rubrik är en fråga ("Var hittar du materialet och talen?"); menyn tar dess kärna ("Materialet och
// talen"), så att posten säger vad avsnittet gäller och inte krockar med ramarnas "Material per årskurs" (K-034).
const urvalNamn = (rubrik) => stor((rubrik.match(/^Var hittar du (.+?)\??$/i) ?? rubrik.match(/^Var (.+?) finns\??$/i))?.[1] ?? rubrik);

/**
 * Metodens avsnitt i sidans meny: de som finns, i modellens ordning, med korta namn. pass: metoden har en passöversikt,
 * stegen: stegens namn, lektionsbank: menyns namn på den generella metodens lektionsbank. Metodens sida, planen och
 * stödens platser (stodetsPlats) läser samma lista (sajtens src/lib/metodankare.ts).
 * @param {Record<string, any>} d
 * @param {{ pass: boolean, stegen: string, lektionsbank?: string }} o
 * @returns {{ id: string, namn: string }[]}
 */
export function metodensAvsnitt(d, o) {
  return [
    d.passrutin && { id: 'passrutin', namn: o.pass ? 'Passet' : 'Passrutin' },
    d.tidsschema && !o.pass && { id: 'tidsschema', namn: 'Tidsschema' },
    d.steg && { id: 'steg', namn: o.stegen },
    d.arbetsform && { id: 'arbetsform', namn: 'Arbetsform' },
    d.exempel && { id: 'exempel', namn: 'Exempel' },
    // Heter avsnittet något annat med samma början, som När det går bakåt, står det i menyn.
    d.fastnar && { id: 'fastnar', namn: /^När det /u.test(d.fastnar.rubrik ?? '') ? d.fastnar.rubrik : 'När det fastnar' },
    d.roll && { id: 'roll', namn: 'Lärarens roll' },
    // Lärarens frågor efter Lärarens roll (sajtens K-775).
    d.lararensFragor && { id: 'lararens-fragor', falt: 'lararensFragor', namn: d.lararensFragor.rubrik ?? RUTORNAS_RUBRIKER.lararensFragor },
    // Heter urvalets kärna som ramarna ("Var hittar du problemen?" och Problemen) står det som en handling, Hitta problemen,
    // så att menyn inte har två poster med samma namn (Problemlösning i grupp, 2026-10-10).
    d.urval && { id: 'urval', namn: d.ramar && urvalNamn(d.urval.rubrik) === (d.ramar.rubrik ?? RUTORNAS_RUBRIKER.ramar) ? `Hitta ${(d.ramar.rubrik ?? RUTORNAS_RUBRIKER.ramar).toLowerCase()}` : urvalNamn(d.urval.rubrik) },
    o.lektionsbank && { id: 'lektionsbank', namn: o.lektionsbank },
    d.hem && { id: 'hem', namn: 'Hem och skola' },
    d.progression && { id: 'progression', namn: 'Progression' },
    d.uppfoljning && { id: 'uppfoljning', namn: 'Uppföljning' },
    d.mal && { id: 'mal', namn: 'Mål' },
    d.snabbmall && { id: 'snabbmall', namn: 'Snabbmall' },
    d.checklista && { id: 'checklista', namn: 'Checklista' },
    d.grund && { id: 'grund', namn: 'Grunden' },
    d.ramar && { id: 'ramar', namn: d.ramar.rubrik ?? RUTORNAS_RUBRIKER.ramar },
    d.diplom && { id: 'diplom', namn: d.diplom.rubrik ?? RUTORNAS_RUBRIKER.diplom },
    (d.mallar ?? []).length > 0 && { id: 'mallar', namn: 'Mallar' },
  ].filter(Boolean);
}

/**
 * Platsen i metoden som ett stöd för ett val leder till (mer i plan.nivaval, plan.langdval, plan.veckoval, plan.lektionsval
 * och plan.versionsval; STIL.md under Stöd för ett val): den första tabellen, rutan eller ramen med rubriken, i sidans
 * ordning, med rutornas rubriker som schemat sätter dem när filen inte skriver någon (RUTORNAS_RUBRIKER). Tidsschemats
 * rubrik står över passet, också när passet har en översikt (pass) och avsnittet heter passrutin, och lektionsbanken i en
 * serie är där ingångarna står. Sajten gör adressen ur platsen (stodet i src/lib/insatsplan.ts), och planFel stoppar en
 * rubrik som metoden inte har.
 * @param {Record<string, any>} d
 * @param {string | undefined} mer
 * @param {{ pass?: boolean }} [o] metoden har en passöversikt
 * @returns {{ slag: 'tabell', nr: number } | { slag: 'ruta', id: string } | { slag: 'tidsschema' } | { slag: 'ram', nr: number } | undefined}
 */
export function stodetsPlats(d, mer, o = {}) {
  const rubriken = String(mer ?? '').trim();
  // Avsnittets fält: ankaret, utom där fältet heter annat, som Lärarens frågor (lararensFragor, ankaret lararens-fragor).
  const rutans = (id, falt = id) => d[falt]?.rubrik ?? (d[falt] ? RUTORNAS_RUBRIKER[falt] : undefined);
  /** @type {[unknown, { slag: 'tabell', nr: number } | { slag: 'ruta', id: string } | { slag: 'tidsschema' } | { slag: 'ram', nr: number }][]} */
  const platser = [
    ...(d.tabeller ?? []).map((t, nr) => /** @type {[unknown, { slag: 'tabell', nr: number }]} */ ([t.rubrik, { slag: 'tabell', nr }])),
    ...metodensAvsnitt(d, { pass: !!o.pass, stegen: '' }).map((a) => /** @type {[unknown, { slag: 'ruta', id: string }]} */ ([rutans(a.id, a.falt), { slag: 'ruta', id: a.id }])),
    [d.tidsschema?.rubrik, { slag: 'tidsschema' }],
    [d.gruppen?.rubrik, { slag: 'ruta', id: 'gruppen' }],
    [d.principer?.rubrik, { slag: 'ruta', id: 'principer' }],
    [rutans('lektionsbank'), { slag: 'ruta', id: 'lektionsbank' }],
    ...(d.ramar?.ramar ?? []).map((r, nr) => /** @type {[unknown, { slag: 'ram', nr: number }]} */ ([r.rubrik, { slag: 'ram', nr }])),
  ];
  return platser.find(([r]) => typeof r === 'string' && r.trim() === rubriken)?.[1];
}

// Ett blad är en bild På bordet vars rubrik börjar med "Blad: ", som "Blad: Vår grupp" (sajtens src/lib/pabordet.ts).
const BLADETS_RUBRIK = /^Blad: (.+)$/;
/**
 * Bladet som en av metodens skattningar gäller (plan.skattningar, namnet efter "Blad: "), ur metodens bilder På bordet, eller
 * undefined. Planen leder till bladet och, för det eleverna fyller i, till formuläret i bladets fält google.
 * @template {{ nr: number, rubrik: string, google?: string }} B
 * @param {{ pabordet?: B[] }} d
 * @param {string} namn
 * @returns {B | undefined}
 */
export const skattningensBlad = (d, namn) => (d.pabordet ?? []).find((b) => b.rubrik.match(BLADETS_RUBRIK)?.[1]?.toLowerCase() === namn.toLowerCase());

/**
 * Felen i planens fält som pekar på metodens egna delar (sajtens K-779): tabellerna som planens pass och uppföljningen
 * hänvisar till, veckans ram och dess fält Pass N, versionerna i planens val, uppföljningens rad som beslutet efter insatsen
 * väntar på, stegen, skattningarnas blad, stödens rubriker och lektionsvalet. Allt läses ur metodens fil; det som behöver
 * banken, seriens andra metoder eller sakernas register prövar sajten (insatsplanFel i src/lib/insatsplan.ts).
 * @param {Record<string, any>} d
 * @returns {string[]}
 */
export function planensDelarFel(d) {
  /** @type {string[]} */
  const fel = [];
  // En tabell som planens pass hänvisar till finns i metoden, så att länken leder dit (betan 2026-10-24).
  for (const p of d.plan?.passen ?? []) if (p.tabell && !metodensTabell(d, p.tabell)) fel.push(`Planens pass "${p.nar}" hänvisar till tabellen "${p.tabell}", som metoden inte har. Skriv tabellens rubrik som den står i metoden.`);
  // Passets tabell är ett pass i delar, så att planen inte faller tillbaka tyst på tidsschemats delar och säger emot passet
  // (Codex 2026-10-27, K-553: Sagobokens läspass fick skrivpassets delar), och en vald kolumn finns i tabellen.
  for (const p of d.plan?.passen ?? []) {
    const t = p.tabell ? metodensTabell(d, p.tabell) : undefined;
    if (t && !tabellensDelar(t, p.kolumn)) fel.push(`Planens pass "${p.nar}" har tabellen "${p.tabell}"${p.kolumn ? ` och kolumnen "${p.kolumn}"` : ''}, som inte går att läsa som ett pass i delar. Tabellen behöver en kolumn Tid och en kolumn Del eller Steg, eller Del och tid i samma cell${p.kolumn ? ', och kolumnen ska finnas bland textens kolumner' : ''}. Är tabellen en översikt, citera den med ur i stället för tabell.`);
    if (p.kolumn && !p.tabell) fel.push(`Planens pass "${p.nar}" har kolumnen "${p.kolumn}" men ingen tabell.`);
  }
  // Uppföljningens tabell är ett pass i delar (K-553), och veckornas pass läses ur en ram med lektioner där varje fält
  // "Pass N" har en rad per del, och metoden har ett fast antal pass i veckan.
  // Det extra passet hör till en version, så uppföljningens egen tid kan inte vara det (versionens tider kan).
  for (const r of d.uppfoljning?.rader ?? []) if (/^i det extra passet$/i.test(String(r.tid ?? '').trim())) fel.push(`Uppföljningens rad "${r.nar}" har tiden "i det extra passet", som bara en version med extraPass kan ha, i plan.versionsval.versioner[].tider.`);
  for (const r of d.uppfoljning?.rader ?? []) {
    const t = r.tabell ? metodensTabell(d, r.tabell) : undefined;
    if (r.tabell && !(t && tabellensDelar(t))) fel.push(`Uppföljningens rad "${r.nar}" har tabellen "${r.tabell}", som metoden inte har eller som inte går att läsa som ett pass i delar.`);
  }
  if (d.plan?.veckansPass) {
    const ram = veckansPassRam(d);
    const takt = metodplan(d).plan?.takt;
    if (!ram?.lektioner) fel.push(`plan.veckansPass säger ramen "${d.plan.veckansPass}", som metoden inte har som en ram med en del per vecka (lektioner).`);
    else {
      const falten = veckansPassFalt(d);
      if (!falten.length) fel.push(`plan.veckansPass: ramen "${ram.rubrik}" har inga fält som heter Pass N eller Dag N.`);
      // Ett fält utan minuter säger bara det som skiljer från passets tabell, som Sagobokens "Där vi slutade: …", och planen
      // visar då passet (K-585). Ett fält med minuter ska gå att läsa som delar.
      for (const { del, f } of falten) if (/\d\s*[–-]\u2060?\s*\d+\s*min/.test(f.text) && !faltetsDelar(f.text)) fel.push(`plan.veckansPass: ${del}, ${f.rubrik}, har ingen rad som "N–M min. Delens namn: …".`);
      for (const { del, f } of falten) if (!faltetsDelar(f.text) && !faltetsSkillnader(f.text, [])) fel.push(`plan.veckansPass: ${del}, ${f.rubrik}, har ingen text.`);
      // Ett fält som "Pass 9 i sex steg" gäller en version i planens val (K-576).
      for (const { del, f } of falten) { const x = passfaltet(f.rubrik)?.version; if (x && !versionernasNamn(d).some((n) => versionsform(n) === versionsform(x))) fel.push(`plan.veckansPass: ${del}, ${f.rubrik}, gäller "${x}", som inte är en version i plan.versionsval.`); }
    }
    // Kursens pass räknas i veckor med ett fast antal pass i veckan, eller som planens i en period i pass (K-585). Fält som
    // "Dag 1" är veckans pass efter platsen i veckan och räknar inga kursens pass (Värdeskapande, K-576).
    const passfalt = (ram?.delar ?? []).some((del) => (del.falt ?? []).some((f) => { const p = passfaltet(f.rubrik); return p?.slag === 'pass' && !p.version; }));
    if (passfalt && takt && takt.min !== takt.max && metodplan(d).plan?.period.enhet !== 'pass') fel.push('plan.veckansPass räknar kursens pass och kräver ett fast antal pass i veckan i faktarutans tid, eller en period i pass.');
  }
  // En serie vars kurser har egna planer (K-576): sajten prövar att kurserna kan planeras, eftersom standarden inte läser
  // seriens andra filer.
  if (d.plan?.versionsval && !d.plan.versionsval.versioner && !d.lektionsbank) fel.push('plan.versionsval utan versioner gäller en serie med lektionsbank, vars kurser har egna planer.');
  // Varje version räknas som planen gör det (Codex 2026-10-27): uppföljningen med versionens tider, en rad i uppföljningen
  // som har kvar en text i versionen, och versionens veckor som veckosidorna i veckans ram, så att metoden är roten.
  const versioner = d.plan?.versionsval?.versioner ?? [];
  const allaVersioner = versionernasNamn(d);
  const rader = d.uppfoljning?.rader ?? [];
  // Metodens egna skattningar pekar på uppföljningens rader med nummer, så en sådan metod har inga rader som bara gäller en
  // version (Codex 2026-10-27).
  if (d.plan?.skattningar && versioner.length && rader.some((r) => versioner.some((v) => !iVersionen(r.nar, v.namn, allaVersioner)))) fel.push('En metod med plan.skattningar har inga rader i uppföljningen som bara gäller en version i plan.versionsval.');
  for (const v of versioner) {
    for (const r of rader) if (iVersionen(r.nar, v.namn, allaVersioner) && !iVersionen(r.vad, v.namn, allaVersioner)) fel.push(`Uppföljningens rad "${r.nar}" har ingen text i ${v.namn}. Skriv en mening för varje version, eller ge versionen en egen tid i plan.versionsval.`);
    if (v.extraPass && !v.extraPass.text && !v.fore?.length) fel.push(`plan.versionsval: ${v.namn} har ett extra pass men varken passets text eller en rad i fore som säger vad som görs i det.`);
    if (v.extraPass?.text && !faltetsDelar(v.extraPass.text)) fel.push(`plan.versionsval: ${v.namn}, extraPass.text, har ingen rad som "N–M min. Delens namn: …".`);
    for (const n of Object.keys(v.tider ?? {})) if (!rader.some((r) => r.nar === n)) fel.push(`plan.versionsval: ${v.namn} har en tid för "${n}", som uppföljningen inte har.`);
    if (v.tider) for (const f of metodplan({ ...d, uppfoljning: { ...d.uppfoljning, rader: rader.map((r) => (v.tider[r.nar] ? { ...r, tid: v.tider[r.nar] } : r)) } }).fel) fel.push(`plan.versionsval, ${v.namn}: ${f}`);
    // En mätning i det extra passet kräver att versionen har ett (Codex 2026-10-27).
    for (const [n, t] of Object.entries(v.tider ?? {})) if (/^i det extra passet$/i.test(String(t).trim()) && !v.extraPass) fel.push(`plan.versionsval: ${v.namn} har tiden "i det extra passet" för "${n}" men inget extraPass.`);
    const sista = Math.max(0, ...Object.keys(kursensVeckodelar(d, v.namn)).map(Number));
    if (typeof v.veckor === 'number' && sista && sista !== v.veckor) fel.push(`plan.versionsval: ${v.namn} har ${v.veckor} veckor, men veckosidorna i ramen går till vecka ${sista}.`);
  }
  // Utvärderingen väntar på en rad i uppföljningen efter insatsen (K-586).
  if (d.plan?.utvarderasEfter) {
    const r = rader.find((x) => x.nar === d.plan.utvarderasEfter);
    if (!r || !/^efter\b/i.test(String(r.tid ?? ''))) fel.push(`plan.utvarderasEfter säger "${d.plan.utvarderasEfter}", som inte är en rad i uppföljningen med tiden efter.`);
  }
  if (d.plan?.stege && metodplan(d).plan?.stegEnhet !== 'veckor') fel.push('plan.stege gäller en progression i veckor, där gruppen kan börja på en senare vecka.');
  // Metodens egna skattningar (K-559): bladet finns, och det eleverna fyller i har ett formulär.
  for (const x of metodensSkattningar(d).skattningar) {
    const b = skattningensBlad(d, x.namn);
    if (!b) fel.push(`plan.skattningar: "${x.namn}" är inget blad i metoden. Skriv bladets namn som det står efter "Blad: ", som Lärarens skattning.`);
    if (x.vem === 'eleverna' && !b?.google) fel.push(`plan.skattningar: bladet "${x.namn}" fylls i av eleverna och har inget formulär (fältet google på bladet), så planen kan inte leda till det.`);
  }
  // Stödet för ett val leder till en tabell, ett avsnitt eller en ram i metoden, så att länken leder dit (K-557). Standarden
  // prövar text och längd (nivavaletsFel och de andra). Versionsvalet är ett val som de andra och leder till sitt stöd på samma
  // sätt (K-851, K-788 d1: stodetsPlats prövade inte plan.versionsval.mer).
  for (const falt of ['nivaval', 'langdval', 'taktval', 'veckoval', 'lektionsval', 'versionsval']) {
    const n = d.plan?.[falt];
    if (n && !stodetsPlats(d, n.mer)) fel.push(`plan.${falt}.mer säger "${n.mer}", som inte är en tabell, ett avsnitt eller en ram i metoden. Skriv rubriken som den står i metoden, som Så skiljer sig nivåerna.`);
  }
  // En serie med lektionsbank (K-551): stödet för valet av ingång och ingångarna, som standarden prövar. Att lektionerna finns
  // prövar sajten, som läser seriens andra filer.
  if (d.plan?.lektionsval) fel.push(...lektionsvaletsFel(d));
  return fel;
}

// Formen på det som planens spärrar och planmotorn läser i en metod i Stödundervisning: text, krävd text (inte tom), lista och
// objekt med fält. Sajtens schema prövar samma sak i bygget; här står det för den som kör standarden utan schemat, som riggens
// leveransprov.
const FT = 'text', FK = 'krävd text';
const FL = (/** @type {unknown} */ post) => ({ lista: post ?? null }), FO = (/** @type {Record<string, unknown>} */ falt) => ({ objekt: falt });
/** En lista som måste finnas, som tidsschemats rader. */
const FLK = (/** @type {unknown} */ post) => ({ lista: post ?? null, kravd: true });
const PLANENS_FORM = {
  undertitel: FT, tid: FT,
  uppfoljning: FO({ text: FT, rader: FLK(FO({ nar: FK, vad: FK, tid: FT })) }),
  progression: FO({ enhet: FT, rader: FLK(FO({ vecka: FT, fokus: FK, roll: FT, led: FT, rubrik: FT, eleverna: FT, vidare: FT })) }),
  checklista: FO({ punkter: FL(FT) }),
  tidsschema: FO({ text: FT, efter: FT, rader: FLK(FO({ tid: FK, fas: FK, vad: FK })), varianter: FL(FO({ nar: FK, text: FT, delar: FLK(FO({ fas: FK, tid: FK })) })) }),
  ramar: FO({ ramar: FL(FO({ rubrik: FT })) }),
  tabeller: FL(FO({ rubrik: FT, kolumner: FLK(FT), rader: FL(FL(null)) })),
  nivaer: FL(FO({ namn: FK })),
  plan: FO({ passen: FL(FO({ nar: FK, text: FT, kort: FT, tabell: FT, ur: FO({ tabell: FT, rad: FT, kolumner: FL(FT) }) })), versionsval: FO({ rubrik: FT, text: FT, mer: FT, versioner: FL(FO({ namn: FK, fore: FL(FT) })) }), nivaval: FO({ text: FT, mer: FT }), langdval: FO({ text: FT, mer: FT }), taktval: FO({ text: FT, mer: FT }), veckoval: FO({ text: FT, mer: FT }), lektionsval: FO({ text: FT, mer: FT }), fore: FL(FT), justera: FL(FT), utvardering: FL(FT), utan: FL(FT), upprepa: FT, atgard: FT, skattningar: FL(FO({ namn: FK, vem: FK, rad: FK, text: FT, regler: FL(FO({ om: FK, rad: FT, antal: FT, text: FT })), antal: FL(FO({ namn: FK, mot: FK, text: FT })) })) }),
};
/**
 * Felen i metodens form, i det som planens spärrar och planmotorn läser: ett fält som ska vara en text, en lista eller ett
 * objekt och är något annat, och en krävd text som saknas eller är tom, som en rad i tidsschemat utan fas. Spärrarna läste
 * metodens fil som om formen redan var prövad och stannade på ett TypeError i stället för att säga vad som var fel i metoden
 * (metodfuzzen 2026-12-02: 502 varianter där en spärr kastade). planFel och tidsschematsFel börjar här och säger fältet.
 * @param {unknown} d metoden
 * @returns {string[]}
 */
export function planensFormFel(d) {
  /** @type {string[]} */
  const fel = [];
  const provaForm = (/** @type {string} */ vag, /** @type {unknown} */ x, /** @type {any} */ form) => {
    if (form === null || x === undefined || (x === null && (form === FT || form === FK))) return;
    if (form === FT || form === FK) {
      if (typeof x !== 'string') fel.push(`${vag} ska vara en text.`);
      else if (form === FK && !x.trim()) fel.push(`${vag} är tom.`);
    } else if ('lista' in form) {
      if (!Array.isArray(x)) fel.push(`${vag} ska vara en lista.`);
      else x.forEach((y, i) => (y === undefined || y === null ? fel.push(`${vag}[${i}] saknar innehåll.`) : provaForm(`${vag}[${i}]`, y, form.lista)));
    } else if (x === null || typeof x !== 'object' || Array.isArray(x)) fel.push(`${vag} ska vara ett objekt med fält.`);
    else for (const [k, f] of Object.entries(form.objekt)) { const v = /** @type {Record<string, unknown>} */ (x)[k]; if ((f === FK || /** @type {any} */ (f)?.kravd) && (v === undefined || v === null)) fel.push(`${vag}.${k} saknas.`); else provaForm(`${vag}.${k}`, v, f); }
  };
  if (!d || typeof d !== 'object' || Array.isArray(d)) return ['Metoden ska vara ett objekt med fält.'];
  for (const [k, f] of Object.entries(PLANENS_FORM)) provaForm(k, /** @type {Record<string, unknown>} */ (d)[k], f);
  return fel;
}

/** Felen som stoppar en metod som ska kunna planeras: formens (planensFormFel), som stannar spärrarna innan de läser fälten, och annars planmotorns, texternas i planen, citatens, stödens och de fält i planen som pekar på metodens delar (planensDelarFel). @param {Parameters<typeof metodplan>[0] & MetodensTexter} d */
export const planFel = (d) => { const form = planensFormFel(d); return form.length ? form : [...metodplan(d).fel, ...planensRamFel(d), ...planensCitatFel(d), ...nivavaletsFel(d), ...langdvaletsFel(d), ...taktvaletsFel(d), ...veckovaletsFel(d), ...versionsvaletsFel(d), ...utvarderingensFel(d), ...elevernasFel(d), ...rollensFel(d), ...resultatetsFel(d), ...planensDelarFel(d)]; };

// ---------- Modulen ----------

/**
 * Modulens namn och version, på ett ställe (Niclas 2026-10-24: "en kort disclaimer att modulen heter Planera och modulens
 * versionsnr (skapa en struktur för modellnr). Kalla den 0.1"). Första siffran är 0 så länge Planera är en beta, märkt där
 * läraren går in och planerar; den andra ökar med en ny förmåga, en tredje när ett fel lagas. Versionerna står i sajtens
 * METODER.md under Planera insatsen.
 */
// Märket Beta står så länge modulens version börjar med 0 (PLANERA.md under Tre slags arbete); version 1.0 kom efter genomgången
// inför 1.0 (K-851; Niclas 2026-12-02: "Jobba tills du kan garantera en version 1.0 och gå ut beta").
const PLANERAS_VERSION = '1.0.3';
export const PLANERA = Object.freeze({ namn: 'Planera', version: PLANERAS_VERSION, beta: PLANERAS_VERSION.startsWith('0.') });

// Filnamnen på det som laddas ner ur planen, lika för alla metoder (sajtens K-519; Niclas 2026-10-25: "Kan du standardisera
// dess namn? Alltså elevens namn, metod och datum som placeholders för den. Annars heter alla sammanställningar samma"):
// vad filen är, vem den gäller, metoden och dagens datum. Filens slag ger ändelsen, och planen som fil heter plan, som
// knappen Ladda ner planen (buggjakten och användbarhetsprovet 2026-10-25: "planera-…json" kändes inte igen bland filerna).
const FILERNA = Object.freeze({ sammanstallning: 'pdf', plan: 'json', kalender: 'ics', planer: 'zip' });
/**
 * Samlingens ord i filnamnen, så att en fil från Metoder säger det (den kalla läsaren 2026-10-30, nr 18), och appens namn för
 * zip-filen med planerna i båda samlingarna, som Ladda ner planer på appens sida ger (lagningen inför lanseringen, A1).
 */
const SAMLINGENS_FILNAMN = Object.freeze({ stodundervisning: 'stodundervisning', metoder: 'lar-dig-metoden', alla: 'metodbanken' });
// Knapparna för att spara planen och ta den till en annan dator, lika på planens sida och i beskedet om appen Metodbanken (Niclas
// 2026-10-25: "om det ska heta 'Ladda ner planen' och 'Ladda upp planen' eller om det finns bättre ord"). Filen läses i
// webbläsaren och skickas aldrig någonstans, så knappen som läser den heter Öppna och inte Ladda upp: elevernas namn lämnar
// aldrig telefonen eller datorn.
export const PLANKNAPPAR = Object.freeze({ spara: 'Spara planen', laddaNer: 'Ladda ner planen', oppna: 'Öppna en nedladdad plan' });
/**
 * Frågan före Ta bort planen, lika i Planera insatsen och Lär dig metoden (K-851; Lär dig metoden tog bort planen utan fråga):
 * med det som förts in och när planen senast laddades ner, så att läraren vet vad som försvinner (granskningen 2026-10-24).
 * Är planen ändrad en senare dag än nedladdningen, säger frågan det, så att läraren vet att filen inte har det senaste (Fable
 * 2026-12-03, slutrundan P3).
 * @param {boolean} medInfort @param {string} [kopia] ÅÅÅÅ-MM-DD eller en tidpunkt @param {string} [andrad] när innehållet senast ändrades
 */
export const taBortFragan = (medInfort, kopia, andrad) => (!medInfort ? 'Ta bort planen?' : kopia ? `Ta bort planen med allt du har fört in? Du laddade senast ner planen ${datumText(kopia.slice(0, 10))}${andrad && andrad.slice(0, 10) > kopia.slice(0, 10) ? ' och har ändrat den efter det' : ''}.` : 'Ta bort planen med allt du har fört in? Du har inte laddat ner den.');
/** Raden i knapparna som öppnar planer, under namnet, i planens sidor, på bankerna och på appens sida (Niclas 2026-11-01: ".zip och .json kan väl vara i knappen"). */
export const PLANFILERNAS_SLAG = '.zip eller .json';
// En del av ett filnamn: bokstäverna, också å, ä och ö, och siffrorna som de är skrivna, och bindestreck i stället för
// allt annat, så att Åsa och Asa får olika namn (Codex 2026-10-25).
// Ett led i ett filnamn: bokstäver och siffror med bindestreck mellan. En tagg i texten, som <b>, är inga bokstäver i namnet
// och tas bort hel (buggjakten inför Planera 1.0: "Grupp <b>Ö</b>" gav filnamnet Grupp-b-Ö-b).
const filnamnsdel = (s) => String(s ?? '').normalize('NFC').replace(/<\/?[\p{L}][^<>]*>/gu, ' ').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
/**
 * Ett filnamn för det som laddas ner ur planen: "sammanstallning-Ali-textsamtal-i-grupp-2026-10-25.pdf" för en elev,
 * "sammanstallning-gruppen-Läsgrupp-2B-textsamtal-i-grupp-2026-10-25.pdf" för gruppen, "plan-Läsgrupp-2B-…-2026-10-25.json"
 * för planen som fil och "kalender-Läsgrupp-2B-…-2026-10-25.ics". Namnen står som de är skrivna, med bindestreck mellan orden,
 * och det som saknas, som gruppens namn, hoppas över.
 * @param {keyof typeof FILERNA} slag
 * @param {{ vem?: string, grupp?: boolean, metod: string, datum: string }} o grupp: gruppens sammanställning, med ordet gruppen
 */
export const filnamnet = (slag, o) => `${[slag === 'planer' ? 'alla-planer' : slag, o.samling === 'metoder' || slag === 'planer' ? SAMLINGENS_FILNAMN[o.samling ?? 'stodundervisning'] : '', o.grupp ? 'gruppen' : '', o.vem ?? '', o.metod ?? '', o.datum].map(filnamnsdel).filter(Boolean).join('-')}.${FILERNA[slag]}`;

// ---------- Planen ----------

const FORVALDA_DAGAR = { 1: [3], 2: [2, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5] };

/**
 * Planens längd som förval: så många veckor att gruppen når progressionens sista steg när det ryms i metodens period, som
 * sju veckor för sju läslistor i en period på sex till åtta veckor (de kalla testarna 2026-10-24: sex veckor nådde inte
 * Läslista 6), och annars den kortaste perioden. Ett steg vid behov och det som kommer efter insatsen räknas inte. En plan
 * som börjar på ett senare steg (borja) får de steg som är kvar.
 * @param {Metodplan} mp
 * @param {number} [borja]
 */
/**
 * Antalet veckor eller pass att välja i planen, ur faktarutans period, en rot för knapparna, som passetsLangder är för
 * minuterna (rotprovet inför Planera 1.0, nr 37: knapparna räknades i sidans mall, skilt från förvalet i forvaldLangd): metodens
 * egna längder när den har dem (plan.veckoval.langder), annars periodens spann, högst tio knappar, och för en period utan slut
 * den kortaste och två längre. En metod med en enda längd har inget att välja. En längd utanför knapparna, som ur en länk eller
 * efter en förlängning, får sin egen knapp på sidan.
 * @param {{ min: number, max?: number, mer?: boolean }} period
 * @param {number[]} [egna] metodens egna längder
 * @returns {number[]}
 */
export const planensLangder = (period, egna) => egna ?? (period.max
  ? Array.from({ length: Math.min(period.max, period.min + 9) - period.min + 1 }, (_, i) => period.min + i)
  : period.mer ? [period.min, period.min + 4, period.min + 8] : [period.min]);
export function forvaldLangd(mp, borja = 1) {
  // Metodens förval när längden beror på något metoden säger, som boken i Chambers boksamtal (plan.veckoval).
  if (mp.forvaldaVeckor && borja === 1 && mp.period.enhet === 'veckor' && mp.forvaldaVeckor >= mp.period.min && (mp.period.max === undefined || mp.forvaldaVeckor <= mp.period.max)) return mp.forvaldaVeckor;
  if (mp.stegEnhet !== 'veckor' || mp.period.enhet !== 'veckor' || !mp.steg.length) return mp.period.min;
  const sista = Math.max(0, ...mp.steg.filter((s) => !s.vidBehov && !s.efter).map((s) => s.fran));
  if (borja > 1) return Math.max(1, sista - borja + 1);
  return sista >= mp.period.min && (mp.period.max === undefined || sista <= mp.period.max) ? sista : mp.period.min;
}

/**
 * Planens förval: första passet nästa måndag, metodens förval av pass i veckan (plan.taktval) eller annars det minsta antalet på jämnt fördelade dagar, och längden
 * som når progressionens sista steg (forvaldLangd). Förslaget börjar inte mitt i jul och nyår eller i sommarlovet, utan
 * veckan efter (forbiLangaLov, samma rot som i Lär dig metoden; Planera 1.0, M13, sajtens K-850: en plan gjord 21 december
 * föreslog första passet 28 december). Med lärarens lov ur de andra planerna (lovenUrPlanerna) har förslaget dem från början,
 * så att en ny plan minns loven från den förra.
 * @param {Metodplan} mp
 * @param {string} idag
 * @param {string[]} [lov] lovveckorna som läraren redan har valt i andra planer
 * @returns {Val}
 */
export function forval(mp, idag, lov = []) {
  // Metodens förval av pass i veckan när den säger hur många den helst vill ha (plan.taktval, K-646 d1), annars det minsta.
  const ganger = Math.min(5, Math.max(1, mp.forvaldTakt ?? mp.takt.min));
  // Räknar läraren veckan före start om en elev (K-815) börjar planen en vecka senare, så att hela den veckan är kvar att räkna
  // (användbarheten 2026-11-23: Före hamnade i veckan där läraren planerade).
  const raknasFore = (mp.skattningar ?? []).some((s) => s.vem === 'eleven' && s.fore !== undefined);
  // Före börjar tidigast den här veckan, och med veckan före start räknad nästa vecka. En metod vars förberedelser tar flera
  // skolveckor (foreVeckor), som Skrivkurs: värdeskapande skrivande där läsarna bokas tre veckor före, börjar så många veckor
  // senare, räknat förbi lärarens lov som planen räknar Före, så att Före inte hamnar i en vecka som har varit (verifieringen
  // av Planera 1.0.1, P3, sajtens K-878: Före hamnade i v. 48, "vars skolvecka är slut").
  // En lördag eller söndag är veckans skoldagar slut, så Före börjar tidigast nästa vecka (granskaren av 1.0.2, P2: en lördag
  // gav förvalet ett Före som hade varit).
  const denna = mandagen(idag);
  // Räknas veckan före start börjar Före nästa vecka, en hel vecka som inte har börjat; en helg flyttar inte en vecka till (Codex
  // för 1.0.3, P2: en lördag med räkningen gav två veckor).
  const tidigast = skolveckanHarVarit(denna, idag) || raknasFore ? plusDagar(denna, 7) : denna;
  const lovet = new Set(Array.isArray(lov) ? lov : []);
  const veckorFore = Math.max(1, mp.foreVeckor ?? 1);
  const foreVeckorna = (start) => { const ut = []; let m = mandagen(start); for (let kvar = veckorFore, i = 0; kvar > 0 && i < 53; i++) { m = plusDagar(m, -7); if (!lovet.has(veckonyckel(m))) { ut.push(m); kvar--; } } return ut; };
  // Ett Före på flera veckor hamnar inte i julen eller på sommarlovet, när skolan är stängd (granskaren av 1.0.2, P2:
  // Skrivkursens tre veckor före hamnade i v. 52, 53 och 1). Planen föreslår inget lov, så starten flyttas i stället. Ett Före på
  // en vecka har som förut v. 1 före en start i januari och v. 32 före terminen, med planens mening om jullovet (M13).
  const passar = (start) => foreVeckorna(start).every((m) => m >= tidigast && (veckorFore === 1 || (!iJulen(m) && !iSommarlovet(m))));
  let start = forbiLangaLov(plusDagar(tidigast, 7 * veckorFore));
  for (let i = 0; i < 20 && !passar(start); i++) start = forbiLangaLov(plusDagar(start, 7));
  return { start, dagar: FORVALDA_DAGAR[ganger], langd: forvaldLangd(mp), lov: Array.isArray(lov) ? [...lov] : [], upprepa: [], flytta: {}, stryk: [] };
}
/**
 * Lovveckorna som läraren har valt i sina planer och som inte har varit, till en ny plans förval: skolans lov är desamma i
 * alla lärarens planer, så en ny plan börjar med dem (M13). Förlängningens uppehåll är inga lov och följer inte med.
 * @param {(Val | null | undefined)[]} valen valen i lärarens sparade planer
 * @param {string} idag
 * @returns {string[]}
 */
export const lovenUrPlanerna = (valen, idag) => [...new Set(valen.flatMap((v) => (v?.lov ?? []).filter((k) => /^\d{4}-\d{2}$/.test(k) && !(v?.uppehall ?? []).includes(k))))].filter((k) => k >= veckonyckel(mandagen(idag))).sort();

/**
 * Dagarna som gällde före ett byte av dagar mitt i insatsen (sajtens K-546): för varje byte bytets dag, dagarna före den
 * och de fasta passen, passens dag och nummer som bytet sparade när det gjordes, i datumordning. Ett byte utan dagar eller
 * med ett datum som inte går att läsa tas bort.
 * @param {unknown} fore
 * @returns {{ till: string, dagar: number[], fasta?: Record<string, number> }[]}
 */
export function rentaFore(fore) {
  const veckodagar = (x) => [...new Set(Array.isArray(x) ? x.map(Number) : [])].filter((d) => Number.isInteger(d) && d >= 1 && d <= 5).sort();
  /** @type {Map<string, { till: string, dagar: number[], fasta?: Record<string, number> }>} */
  const ut = new Map();
  for (const f of Array.isArray(fore) ? fore : []) {
    const dagar = veckodagar(f?.dagar);
    const fasta = Object.fromEntries(Object.entries(f?.fasta && typeof f.fasta === 'object' ? f.fasta : {}).filter(([d, nr]) => arDatum(d) && Number.isInteger(nr) && nr >= 1 && nr <= 999).sort(([a], [b]) => (a < b ? -1 : 1)));
    if (arDatum(f?.till) && dagar.length && !ut.has(f.till)) ut.set(f.till, { till: f.till, dagar, ...(f.tak === true ? { tak: true } : {}), ...(Object.keys(fasta).length ? { fasta } : {}) });
  }
  return [...ut.values()].sort((a, b) => (a.till < b.till ? -1 : 1));
}
/**
 * Om en veckodag är en passdag ett visst datum. Ändrar läraren dagarna när insatsen har börjat gäller de nya dagarna från
 * bytets dag, och passen före står kvar på sina dagar med det som förts in. På bytets dag gäller dagarna före och efter, så
 * att dagens pass står kvar och en ny dag kan börja samma dag, och ett pass som bytet har sparat som fast finns alltid
 * (planera). (Sajtens K-546; verifieringen 2026-10-25: ett byte av dagar räknade om passen som redan var hållna, och bocken
 * och frånvaron syntes inte längre.)
 * @param {Val} val
 * @returns {(datum: string, dag: number) => boolean}
 */
export function passdagar(val) {
  const fore = rentaFore(val.fore);
  const nu = [...new Set(val.dagar)];
  const flytta = val.flytta ?? {};
  const pa = (datum, dag) => {
    for (let i = 0; i < fore.length; i++) {
      if (datum < fore[i].till) return fore[i].dagar.includes(dag);
      if (datum === fore[i].till) return fore[i].dagar.includes(dag) || (fore[i + 1]?.dagar ?? nu).includes(dag);
    }
    return nu.includes(dag);
  };
  // I bytets vecka får en ny dag efter bytet bara ett pass så länge veckan inte har fler pass än dagarna före eller efter
  // bytet ger, så att en dag som byts mot en senare dag samma vecka inte ger veckan ett pass till (verifieringen
  // 2026-10-27, K-595: tisdag och torsdag byttes mot tisdag och fredag på torsdagen, och veckan fick tre pass).
  // Regeln gäller byten som är gjorda med den (tak), så att en plan som sparades före den räknas som förut (Codex
  // 2026-10-28), och en dag räknas som ny mot dagarna som gällde veckans måndag, också efter två byten samma vecka.
  const dagarVid = (datum) => fore.find((f) => datum < f.till)?.dagar ?? nu;
  const iVeckan = (datum, dag) => {
    const mandag = mandagen(datum);
    if (!fore.some((f) => f.tak && f.till < datum && mandagen(f.till) === mandag)) return true;
    const fran = dagarVid(mandag);
    if (fran.includes(dag)) return true;
    const tak = Math.max(fran.length, dagarVid(datum).length);
    let antal = 0;
    for (let d = 1; d < dag; d++) if (arPass(plusDagar(mandag, d - 1), d)) antal++;
    return antal < tak;
  };
  const arPass = (datum, dag) => pa(datum, dag) && iVeckan(datum, dag);
  // Ett pass som har flyttats till en tidigare dag finns när dagarna gällde den dagen, så att ett pass som hölls före sin
  // dag inte faller bort när dagarna byts efteråt. Ett pass som har flyttats till en senare dag följer sin egen dag, så att
  // det inte kommer tillbaka när en dag läggs till igen (Codex 2026-10-25).
  return (datum, dag) => arPass(datum, dag) || (arDatum(flytta[datum]) && flytta[datum] < datum && pa(flytta[datum], dag));
}
/**
 * De fasta passen ur alla byten av dagar, passets dag och nummer, ett senare byte före ett tidigare. Ett fast pass finns
 * alltid och behåller sitt nummer och sitt innehåll, och de andra passen numreras runt det (sajtens K-546; Codex
 * 2026-10-25: ett hållet pass som hade flyttats fick ett annat nummer och innehåll när en ny dag kom före det, och en
 * senare flytt skrev om historiken när den räknades om).
 * @param {Val} val
 * @returns {Map<string, number>}
 */
const fastaNummer = (val) => new Map(rentaFore(val.fore).flatMap((f) => Object.entries(f.fasta ?? {})));
/**
 * Nya dagar för planen, som valets enda väg att byta dagar. Med ett datum gäller de nya dagarna från det datumet, och
 * dagarna före står kvar i val.fore; ett byte samma dag ändrar det bytet, och tillbaka till dagarna före tar bort det.
 * Utan datum, före första passet, byts hela planens dagar. En dags tid står kvar så länge dagen är en passdag före ett
 * byte, så att passen som har varit behåller sina klockslag (sajtens K-546). Med planen före ändringen sparar bytet de
 * fasta passen: ett flyttat pass som har hållits, och ett pass i dag som annars skulle falla bort, med sina nummer, så att
 * de står kvar med det som förts in och inget som händer senare skriver om dem (Codex 2026-10-25).
 * @param {Val} val
 * @param {number[]} dagar
 * @param {string} [fran] datumet de nya dagarna gäller från
 * @param {{ pass: Pass[] }} [plan] planen före ändringen
 * @returns {Val}
 */
export function bytDagar(val, dagar, fran, plan) {
  const nya = [...new Set(dagar)].filter((x) => Number.isInteger(x) && x >= 1 && x <= 5).sort();
  /** @type {{ till: string, dagar: number[], fasta?: Record<string, number> }[]} */
  const fore = rentaFore(val.fore);
  let e = fran ? fore.find((f) => f.till === fran) : undefined;
  if (fran && !e) { e = { till: fran, dagar: [...new Set(val.dagar)].sort(), tak: true }; fore.push(e); }
  if (e && fran && plan) {
    const eDagar = e.dagar;
    // Fast blir det som annars kan falla bort eller byta nummer: ett flyttat pass som har hållits men ligger på eller efter
    // bytets dag, och ett pass i dag vars dag inte gäller före eller efter ändringen. Ett pass före bytets dag på sin egen dag
    // står kvar ändå, så det sparas inte, och historiken växer inte med varje byte (Codex 2026-10-25).
    const flyttatHallet = (p) => !!p.flyttatFran && p.flyttatFran >= fran && p.datum <= fran;
    const iDag = (p) => p.datum === fran && !eDagar.includes(veckodag(passetsDag(p))) && !nya.includes(veckodag(passetsDag(p)));
    const fasta = plan.pass.filter((p) => flyttatHallet(p) || iDag(p));
    if (fasta.length) e.fasta = Object.fromEntries(fasta.map((p) => [passetsDag(p), p.nr])); else delete e.fasta;
  }
  // Bytet tas bort när dagarna är tillbaka som före det och inget pass i dag finns bara genom det.
  const kvar = rentaFore(fore.filter((f) => f !== e || f.dagar.join() !== nya.join() || !!f.fasta));
  const anvanda = new Set([...nya, ...kvar.flatMap((f) => [...f.dagar, ...Object.keys(f.fasta ?? {}).map(veckodag)])].map(String));
  const tider = Object.fromEntries(Object.entries(rentaTider(val.tider)).filter(([d]) => anvanda.has(d)));
  const { fore: _fore, tider: _tider, ...ovrigt } = val;
  return { ...ovrigt, dagar: nya, ...(Object.keys(tider).length ? { tider } : {}), ...(kvar.length ? { fore: kvar } : {}) };
}

/**
 * Har veckan en passdag från och med startdagen som inte är en röd dag? Roten för planens första vecka, i forstaMandagen och
 * efter lov i planera. @param {Val} val @param {(datum: string, dag: number) => boolean} arPassdag @param {string} mandag
 */
const veckanHarPassdag = (val, arPassdag, mandag) => [1, 2, 3, 4, 5].some((d) => { const datum = plusDagar(mandag, d - 1); return datum >= val.start && arPassdag(datum, d) && !helgdag(datum); });
/**
 * Planens första måndag, utan lärarens lov: veckan som startdatumet ligger i, eller den första veckan efter den med ett pass,
 * när ingen av de valda dagarna är kvar den veckan, som när planen börjar på en lördag (buggjakten 2026-10-24: en start på
 * lördag gav en tom första vecka som tog metodens vecka 1). Veckorna utan pass kan vara flera i rad, som när planen börjar på
 * juldagen med pass bara på fredagar (Planera 1.0, M4, Codex A8: nästa vecka, med nyårsdagen, tog metodens vecka 1 utan pass).
 * En plan som en version före 1.0 har sparat, och som 1.0 skulle börja en annan vecka, börjar som förut (foreRegeln).
 * @param {Val} val
 */
export function forstaMandagen(val) {
  return foreRegeln(val) ? forstaMandagenFore(val) : forstaMandagenNu(val);
}
/** Planens första måndag efter regeln i Planera 1.0 (forstaMandagen). @param {Val} val */
function forstaMandagenNu(val) {
  const m = mandagen(val.start);
  if (!val.dagar.length) return m;
  // Passdagarna, också före och på ett byte av dagar och dit ett pass har flyttats (Codex 2026-10-25: ett byte på startdagen
  // tappade första veckan).
  // En röd dag är ingen passdag, så att en start på nyårsdagen eller julafton inte ger en första vecka utan pass (Codex
  // 2026-10-31).
  const arPassdag = passdagar(val);
  for (let i = 0, v = m; i < 53; i++, v = plusDagar(v, 7)) if (veckanHarPassdag(val, arPassdag, v)) return v;
  return plusDagar(m, 7);
}
/**
 * Planens första måndag efter regeln före Planera 1.0: startveckan, eller veckan efter när startveckan inte har något pass,
 * också när den veckan inte heller har något (före M4). @param {Val} val
 */
function forstaMandagenFore(val) {
  const m = mandagen(val.start);
  return !val.dagar.length || veckanHarPassdag(val, passdagar(val), m) ? m : plusDagar(m, 7);
}
/**
 * Planens början: måndagen för metodens första vecka och lärarens lov före den, en rot för planera och för
 * medForstaVeckanSomFore. Regeln i Planera 1.0 tar den första veckan med ett pass, också efter lovet: en vecka efter lovet där
 * varje pass faller på en röd dag, som trettondagen efter ett jullov, tar inte metodens vecka 1 (M4). Loven före den står kvar
 * som lovveckor. Regeln före 1.0, med fore, tog den första veckan efter lovet, med eller utan pass.
 * @param {Val} val @param {boolean} fore @returns {{ mandag: string, lovveckor: string[] }}
 */
function planensBorjan(val, fore) {
  const lov = new Set(val.lov ?? []);
  /** @type {string[]} */
  const lovveckor = [];
  let mandag = fore ? forstaMandagenFore(val) : forstaMandagenNu(val);
  if (fore) {
    while (lov.has(veckonyckel(mandag))) { lovveckor.push(mandag); mandag = plusDagar(mandag, 7); }
    return { mandag, lovveckor };
  }
  const arPassdag = passdagar(val);
  for (let i = 0, m = mandag, forbi = /** @type {string[]} */ ([]); i < 53; i++, m = plusDagar(m, 7)) {
    if (lov.has(veckonyckel(m))) { forbi.push(m); continue; }
    if (!veckanHarPassdag(val, arPassdag, m)) continue;
    lovveckor.push(...forbi);
    mandag = m;
    break;
  }
  return { mandag, lovveckor };
}
/**
 * Börjar planen efter regeln före Planera 1.0? Det gör en plan som en version före 1.0 har sparat och som 1.0 skulle börja en
 * annan vecka (medForstaVeckanSomFore), så länge regeln före ger måndagen i forsta. Byter läraren start, dagar eller lov så att
 * den inte gör det, gäller regeln i 1.0. @param {Val} val
 */
const foreRegeln = (val) => arDatum(val.forsta) && planensBorjan(val, true).mandag === val.forsta;
/**
 * Valen för en plan som en version före Planera 1.0 har sparat (KONVERTERINGAR[5] i insatser-lagring.ts). När regeln i 1.0
 * skulle börja planen en annan vecka eller med andra lovveckor (M4), står måndagen för metodens första vecka kvar som förut i
 * forsta. Då står det läraren har fört in kvar vid samma innehåll, som bockarna och veckans skattning, och valen som räknar
 * planens veckor och pass pekar dit de pekade, som en upprepad vecka, veckornas lektioner och avslutet (Codex C3, raden CC3:
 * en anteckning och en bock om vecka 2 hamnade på vecka 1, och skälet att ingen sådan plan hade haft ett pass höll bara till
 * 21 december 2026). Valen är desamma när reglerna ger samma början.
 * @param {Val} val @returns {Val}
 */
export function medForstaVeckanSomFore(val) {
  const nu = planensBorjan(val, false), fore = planensBorjan(val, true);
  return nu.mandag === fore.mandag && nu.lovveckor.join() === fore.lovveckor.join() ? val : { ...val, forsta: fore.mandag };
}

/**
 * Passen, veckorna och uppföljningen med datum. Veckorna i planen är metodens veckor i den ordning gruppen tar dem: en
 * vecka som upprepas kommer en gång till direkt efter sig själv, och en lovvecka hoppas över. Ett pass på en dag då
 * skolan är stängd eller som läraren har ställt in faller bort och står kvar som bortfall i sin vecka. Ett flyttat pass
 * behåller sitt nummer och sitt innehåll. Är metodens period räknad i pass, planeras så många pass. En progression som
 * är en stege, som läslistorna, kan börja på ett senare steg (val.borja): planens första vecka är då metodens vecka borja.
 * En dag har ett pass: ett pass som har flyttats till en dag har dagen, och dagens eget pass finns då inte, så att en dag som
 * blir passdag efter flytten, som när läraren lägger till onsdagen dit tisdagens pass redan är flyttat, inte får två pass
 * (Planera 1.0, M5; buggjakten: onsdag 9 december stod två gånger i Veckans pass, och planen fick två pass för många).
 * @param {Metodplan} mp
 * @param {Val} val
 * @returns {Plan}
 */
export function planera(mp, val) {
  // Planen utan avslut först: där räknas passens nummer, och där syns dagarna som ett flyttat pass har tagit. Planen räknas om
  // utan de dagarnas egna pass tills ingen dag har två, och ett avslut stryker sedan ur den planen.
  const utanSlut = val.slut === undefined ? val : { ...val, slut: undefined };
  /** @type {Set<string>} */
  let upptagna = new Set();
  let hel = planen(mp, utanSlut, upptagna, null);
  for (let i = 0; i < 10 && Object.keys(val.flytta ?? {}).length; i++) {
    const tagna = hel.pass.filter((p) => !p.flyttatFran && hel.pass.some((q) => !!q.flyttatFran && q.datum === p.datum)).map((p) => p.datum);
    if (!tagna.length) break;
    upptagna = new Set([...upptagna, ...tagna]);
    hel = planen(mp, utanSlut, upptagna, null);
  }
  return val.slut === undefined ? hel : planen(mp, val, upptagna, hel);
}
/**
 * Planen ur valen (planera), med dagarna vars eget pass inte finns för att ett flyttat pass har dagen, och för ett avslut
 * planen utan avslutet.
 * @param {Metodplan} mp
 * @param {Val} val
 * @param {Set<string>} upptagna
 * @param {Plan | null} helPlan
 * @returns {Plan}
 */
function planen(mp, val, upptagna, helPlan) {
  // Veckodagarna som någon gång är passdagar, också före ett byte av dagar, och de som gäller varje datum (passdagar).
  const dagar = [...new Set([...val.dagar, ...rentaFore(val.fore).flatMap((f) => [...f.dagar, ...Object.keys(f.fasta ?? {}).map(veckodag)])])].filter((x) => x >= 1 && x <= 5).sort();
  const arPassdag = passdagar(val);
  const lov = new Set(val.lov ?? []);
  const stryk = new Set(val.stryk ?? []);
  // Förlängningens uppehåll: veckorna och dagarna som hade varit när insatsen förlängdes efter ett avslut (forlangdaVal).
  const uppehall = new Set(val.uppehall ?? []);
  const flytta = val.flytta ?? {};
  const iPass = mp.period.enhet === 'pass';
  const langd = Math.max(1, Math.round(val.langd));
  const borja = !iPass && mp.stegEnhet === 'veckor' && Number.isInteger(val.borja) && /** @type {number} */ (val.borja) > 1 ? /** @type {number} */ (val.borja) : 1;
  // Veckornas ordning: metodens veckor från den första, varje upprepning direkt efter veckan den upprepar.
  /** @type {{ innehall: number, igen: boolean }[]} */
  const ordning = [];
  if (!iPass) {
    const upprepa = (val.upprepa ?? []).filter((x) => x >= borja && x < borja + langd);
    for (let c = borja; c < borja + langd; c++) {
      ordning.push({ innehall: c, igen: false });
      for (const x of upprepa) if (x === c) ordning.push({ innehall: c, igen: true });
    }
  }
  /** @type {PlanVecka[]} */
  const veckor = [];
  /** @type {Pass[]} */
  const pass = [];
  /** @type {string[]} */
  const lovveckor = [];
  // Planens första vecka och lärarens lov före den (planensBorjan; M4), och som förut i en plan som en version före 1.0 har
  // sparat (foreRegeln; raden CC3).
  const borjan = planensBorjan(val, foreRegeln(val));
  let mandag = borjan.mandag;
  lovveckor.push(...borjan.lovveckor);
  const nastaMandag = () => { while (lov.has(veckonyckel(mandag))) { lovveckor.push(mandag); mandag = plusDagar(mandag, 7); } const m = mandag; mandag = plusDagar(mandag, 7); return m; };
  // En insats som avslutas tidigare slutar med passet på platsen val.slut: passen efter dess dag, i veckan och i veckorna
  // efter, finns inte i planen (Niclas 2026-10-25: "Avsluta insatsen denna vecka ... då skrivs alla sammaställningar om med
  // den vecka man avslutar den som sista", och samma kväll: "Avsluta onsdagen"). Slutet är ett pass och inte ett datum, så
  // att det följer med när en ny start eller ett lov flyttar passen (buggjakten samma kväll: en ny start flyttade slutet,
  // och planen krympte), och passet är sin plats i planen och inte sitt nummer, så att slutet står kvar på sitt pass när ett
  // pass före det ställs in (passetsPlats; Planera 1.0, M1: slutet flyttade från onsdagen till fredagen). Passets dag i
  // planen utan slut är insatsens sista dag, så att ett flyttat pass står kvar eller stryks efter sitt datum (Codex samma
  // kväll: ett pass som flyttats till fredagen stod kvar efter onsdagens slut). Har platsen inget pass längre, som när dagen
  // inte är en passdag efter ett byte av dagar, slutar insatsen den dagen. Ett nummer ur en äldre plan läses som förut.
  const slut = arPlats(val.slut) || (Number.isInteger(val.slut) && /** @type {number} */ (val.slut) >= 1) ? val.slut : null;
  const hel = slut ? helPlan : null;
  const slutpasset = hel ? passetPa(hel, slut) : undefined;
  const slutDag = slutpasset?.datum ?? (hel && arPlats(slut) ? platsensDag(hel, slut) : undefined);
  if (hel && !slutDag) return hel;
  // Nästa vecka som inte är lov, utan att gå vidare.
  const kommande = () => { let m = mandag; while (lov.has(veckonyckel(m))) m = plusDagar(m, 7); return m; };
  // Passens nummer räknas som i planen utan slut, också för ett pass som stryks, så att ett pass behåller sitt nummer och sitt
  // innehåll när ett flyttat pass före det stryks (Codex 2026-10-25: onsdagens pass 5, Chatten, blev pass 4, Vinsten). Då
  // kan numren ha en lucka, och ett pass slås upp på sitt nummer, aldrig på sin plats i listan (passetMedNr).
  // Passens nummer: de fasta behåller sina (fastaNummer), och de andra får numren i tur och ordning utan dem.
  // Ett fast pass som har ställts in, ligger före starten eller i en lovvecka finns inte, och tar varken en plats eller ett
  // nummer (Codex 2026-10-25).
  const fasta = new Map([...fastaNummer(val)].filter(([d]) => d >= val.start && !stryk.has(d) && !helgdag(d) && !lov.has(veckonyckel(d))));
  const tagna = new Set(fasta.values());
  let nasta = 1;
  const nyttNummer = () => { while (tagna.has(nasta)) nasta += 1; return nasta++; };
  // I en period i pass räknas de fasta passen först, och nya pass fyller platserna som är kvar (Codex 2026-10-25).
  const nyaPlatser = langd - fasta.size;
  let nyaAntal = 0, fastaKvar = fasta.size;
  // Spärren mot en plan utan slut: en period i pass där inga dagar ger pass.
  for (let i = 0; iPass ? (nyaAntal < nyaPlatser || fastaKvar > 0) && i < 104 : i < ordning.length; i++) {
    if (slutDag && veckor.length && kommande() > slutDag) break;
    const m = nastaMandag();
    const v = { nr: veckor.length + 1, innehall: iPass ? veckor.length + 1 : ordning[i].innehall, igen: iPass ? false : ordning[i].igen, mandag: m, vecka: isoVecka(m), pass: [], bortfall: [] };
    for (const dag of dagar) {
      const datum = plusDagar(m, dag - 1);
      const fast = fasta.get(datum);
      if (datum < val.start || (fast === undefined && (!arPassdag(datum, dag) || (upptagna.has(datum) && !arDatum(flytta[datum]))))) continue;
      if (fast !== undefined) fastaKvar -= 1;
      else if (iPass && nyaAntal >= nyaPlatser) continue;
      const nytt = arDatum(flytta[datum]) ? flytta[datum] : undefined;
      const namn = helgdag(datum);
      if (namn) { if (!slutDag || datum <= slutDag) v.bortfall.push({ datum, varfor: 'helgdag', namn }); continue; }
      // Ett pass i förlängningens uppehåll har varit innan insatsen förlängdes, och står som uppehållet, inte som inställt (C13).
      if (stryk.has(datum)) { if (!slutDag || datum <= slutDag) v.bortfall.push({ datum, varfor: uppehall.has(datum) ? 'uppehall' : 'installt' }); continue; }
      const nr = fast ?? nyttNummer();
      if (fast === undefined) nyaAntal += 1;
      if (slutDag && (nytt ?? datum) > slutDag) continue;
      const p = { nr, datum: nytt ?? datum, vecka: v.nr, ...(nytt ? { flyttatFran: datum } : {}) };
      pass.push(p);
      v.pass.push(p.nr);
    }
    if (iPass && !v.pass.length && !v.bortfall.length) continue;
    veckor.push(v);
  }
  // Det avslutet stryker, ur planen utan slut, så att sidan kan visa det överstruket. Ett slut som inte stryker något gäller
  // inte: en länk kan bära vilket nummer som helst.
  /** @type {{ pass: Pass[], veckor: PlanVecka[] } | undefined} */
  let struket;
  /** @type {number | undefined} */
  let planerade;
  if (hel && slutDag) {
    if (!pass.length || hel.pass.length <= pass.length) return hel;
    while (veckor.length > 1 && !veckor[veckor.length - 1].pass.length) veckor.pop();
    struket = { pass: hel.pass.filter((p) => p.datum > slutDag), veckor: hel.veckor.slice(veckor.length) };
    planerade = hel.pass.length;
  }
  // Första och sista passet efter datum: ett flyttat pass kan hamna före ett pass med lägre nummer (Codex 2026-10-24: det
  // sista passet flyttat till tisdagen avslutade insatsen före onsdagens pass).
  const iOrdning = iDatumordning(pass);
  const forsta = iOrdning[0], sista = iOrdning[iOrdning.length - 1];
  const forstaPass = forsta?.datum;
  // Versionens extra pass före pass 1 (extraPassetsDag), som uppföljningen och sammanställningen läser ur planen.
  const extraDag = mp.extraPass && forstaPass ? extraPassetsDag(/** @type {Plan} */ ({ forstaPass }), val) : undefined;
  const sistaPass = sista?.datum;
  // Efter insatsen: första veckan efter den sista som inte är lov. Är passen i planens sista veckor inställda räknas den
  // från veckan med det sista passet (Codex 2026-10-25: uppföljningen efter hamnade en vecka för sent).
  let efter = nastaMandag();
  if (sista) {
    const e = forstaSkolveckanEfter(mandagen(sista.datum), lov);
    if (e < efter) efter = e;
  }
  // Före första passet: skolveckan före planens första vecka, förbi lovveckor (de kalla testarna 2026-10-24: kartläggningen
  // och mötet med hemmen stod på första passets dag), eller så många skolveckor före som metoden säger (mp.foreVeckor,
  // Rimligheten 2026-10-26: Boksamtalets läsintervjuer och böcker behöver en till tre veckor). overLov säger att en vecka
  // före var lov.
  let foreMandag = veckor[0]?.mandag ?? forstaMandagen(val);
  let overLov = false;
  for (let kvar = mp.foreVeckor ?? 1, i = 0; kvar > 0 && i < 53; i++) {
    foreMandag = plusDagar(foreMandag, -7);
    if (lov.has(veckonyckel(foreMandag))) overLov = true;
    else kvar--;
  }
  // Varje pass hör till ett steg i progressionen: efter veckans plats i metoden, eller passets nummer. Det som kommer efter
  // insatsen tar ingen vecka.
  const stegFor = (nr) => mp.steg.find((s) => !s.efter && nr >= s.fran && (s.till === undefined || nr <= s.till));
  // En metod som säger att det sista steget tas i den sista veckan när perioden är kortare (plan.sistaRaden), som
  // Problemlösnings "Blir perioden kortare än åtta veckor, tar ni ledet Du gör själv i den sista veckan": planens sista
  // vecka, och dess upprepningar, får progressionens sista rad när perioden slutar före den (Codex 2026-10-27, K-572: vecka 6
  // av sex visade ledet Ni gör tillsammans). Gränsen är den planerade perioden, så att ett avslut inte flyttar en vecka som
  // har varit.
  const sistaSteg = mp.sistaRaden ? mp.steg.filter((s) => !s.efter).at(-1) : undefined;
  const sistaInnehall = borja + langd - 1;
  const stegForVeckan = (nr) => (sistaSteg && !iPass && nr === sistaInnehall && nr < sistaSteg.fran ? sistaSteg : stegFor(nr));
  for (const v of veckor) v.steg = mp.stegEnhet === 'veckor' ? stegForVeckan(v.innehall)?.rad ?? null : null;
  for (const p of pass) p.steg = mp.stegEnhet === 'pass' ? stegFor(p.nr)?.rad ?? null : veckor[p.vecka - 1].steg;
  const sistaIVeckan = (v) => veckansDagar({ pass }, v).till;
  const forstaIVeckan = (v) => veckansDagar({ pass }, v).fran;
  // Det eleverna fyller i under ett pass, som gruppreflektionen, tar tid i passet och görs i veckans längsta pass efter
  // lärarens tider, och i veckans sista när passen är lika långa (sajtens K-562; verifieringen av K-559 2026-10-26:
  // reflektionen hamnade i onsdagens pass på 30 minuter och inte i måndagens på 40).
  const tider = rentaTider(val.tider);
  /** @param {Pass} p */
  // Ett pass utan klockslag har passets längd, den valda eller metodens förvalda, så att ett kort pass med egen tid inte blir
  // veckans längsta (Codex 2026-10-28: Vår grupp flyttade till måndagens 15 minuter).
  const utanTid = val.minuter ?? passetsLangder(mp.minuter).forval;
  const passetsLangd = (p) => passetsMinuter(val, p, utanTid);
  /** @param {PlanVecka} v */
  const langstaIVeckan = (v) => [...veckansPass({ pass }, v)].sort((a, b) => passetsLangd(a) - passetsLangd(b) || (a.datum < b.datum ? -1 : 1)).at(-1)?.datum ?? sistaIVeckan(v);
  const iPasset = new Set((mp.skattningar ?? []).filter((s) => s.vem === 'eleverna').map((s) => s.rad));
  /** Tillfället i veckan, eller i nästa vecka med pass när veckan inte har något. @param {PlanVecka} v @param {(v: PlanVecka) => string} dagen */
  const iVeckaMedPass = (v, dagen) => { let w = v; while (w && !w.pass.length) w = veckor[w.nr]; return w ? [{ datum: dagen(w), vecka: w.nr }] : []; };
  /** @param {{ datum: string, vecka: number }[]} t */
  const unikaVeckor = (t) => t.filter((x, i) => t.findIndex((y) => y.vecka === x.vecka) === i);
  // En mätning av varje elev efter insatsen, veckan efter sista passet.
  const matsEfter = mp.uppfoljning.some((u) => u.tid.typ === 'efter' && !u.tid.veckor && u.perElev);
  const uppfoljning = mp.uppfoljning.map(({ rad, tid, perElev }) => {
    const dagen = iPasset.has(rad) ? langstaIVeckan : sistaIVeckan;
    /** @type {{ datum: string, vecka: number | null }[]} */
    let tillfallen = [];
    // Platsen i veckan, när tiden säger den (veckans första pass i vecka N), annars passet som raden görs i.
    const iVeckan = 'plats' in tid && tid.plats ? (tid.plats === 'forsta' ? forstaIVeckan : sistaIVeckan) : dagen;
    // Före insatsen står i veckan före, med vecka 0: före planens första vecka.
    if (tid.typ === 'fore' && forsta) tillfallen = [{ datum: foreMandag, vecka: 0 }];
    // I det extra passet: passets dag, före första passet.
    else if (tid.typ === 'extra') tillfallen = extraDag ? [{ datum: extraDag, vecka: 0 }] : [];
    // Efter: veckan efter sista passet; efter N veckor: veckan med dagen N veckor efter sista passet (buggjägarna
    // 2026-10-25: fyra veckor efter räknades från veckan efter och blev fem).
    else if (tid.typ === 'efter') {
      let datum = tid.veckor && sista ? mandagen(plusDagar(sista.datum, tid.veckor * 7)) : plusDagar(efter, tid.veckor * 7);
      // Nästa termin: veckan efter nästa jullov (en vardag mellan jul och trettondagen) eller sommarlov.
      if ('termin' in tid && tid.termin) {
        // Terminen räknas från första passet, så att nästa termin är terminen efter den läraren började i: sökningen börjar i
        // första passets vecka och inte i `efter`, som har hoppat över lärarens lovveckor och stegen. Ett jullov som läraren
        // har tryckt in direkt efter stegen, eller mitt i dem, gav annars nästa termin efter sommaren (kodgranskningen och
        // verifieringen 2026-11-02).
        if (forsta) datum = mandagen(forsta.datum);
        let iLovet = false;
        for (let i = 0; i < 60; i++) {
          const langtLov = iLangtLov(datum);
          if (langtLov) iLovet = true;
          else if (iLovet) break;
          datum = plusDagar(datum, 7);
        }
        // Nästa termin kommer aldrig före veckan efter sista passet, så att uppföljningen inte hamnar mitt i stegen när de räcker in i
        // nästa termin, som med jullovet mitt i stegen (buggjakten 2026-11-08, K-747: Nästa termin v. 2 stod före Efter de fem
        // veckorna v. 3).
        if (datum < efter) datum = efter;
      }
      // En lovvecka flyttar uppföljningen till veckan efter lovet (verifieringen 2026-10-26: uppföljningen fyra veckor efter
      // hamnade i jullovet, och veckan gick inte att trycka som lov).
      for (let i = 0; i < 53 && lov.has(veckonyckel(datum)); i++) datum = plusDagar(datum, 7);
      tillfallen = [{ datum, vecka: null }];
    }
    // Ett tillfälle i en vecka utan pass, som en vecka där passet faller på en röd dag, flyttar till nästa vecka med pass
    // (den kalla testaren av K-559 2026-10-26: gruppreflektionen stod i v. 1, när passet föll bort på trettondagen).
    // Varannan vecka räknas bland veckorna med pass, så att en vecka där passet faller bort inte ger tillfällen två veckor i
    // rad (verifieringen av K-559 samma dag: v. 2 och v. 3).
    // En mätning av varje elev med jämna mellanrum görs inte i planens sista vecka med pass när metoden mäter varje elev efter
    // insatsen veckan därpå (Rimligheten 2026-10-27: Ljudleks korta ljudkoll i vecka 12 stod en vecka före hela ljudkollen, och
    // protokollet har vecka 3, 6 och 9).
    else if (tid.typ === 'intervall') {
      const medPass = veckor.filter((v) => v.pass.length);
      tillfallen = medPass.filter((_, i) => (i + 1) % tid.var === 0 && !(perElev && matsEfter && i === medPass.length - 1)).map((v) => ({ datum: dagen(v), vecka: v.nr }));
    }
    else if (tid.typ === 'vecka') tillfallen = unikaVeckor(tid.veckor.flatMap((n) => { const v = [...veckor].reverse().find((x) => x.innehall === n); return v ? iVeckaMedPass(v, iVeckan) : []; }));
    else if (tid.typ === 'sista-veckan' && veckor.length) { const v = [...veckor].reverse().find((x) => x.pass.length); tillfallen = v ? [{ datum: iVeckan(v), vecka: v.nr }] : []; }
    else if (tid.typ === 'pass' && tid.kurs) {
      // Metodens pass N är passet på sin plats i metodens vecka, den sista gången veckan står i planen, eller veckans sista
      // pass när veckan har färre.
      const takt = mp.takt.min;
      tillfallen = tid.pass.flatMap((n) => {
        const w = Math.ceil(n / takt), k = n - (w - 1) * takt;
        const v = [...veckor].reverse().find((x) => x.innehall === w && x.pass.length);
        const ip = v ? iDatumordning(v.pass.map((nr) => pass.find((x) => x.nr === nr)).filter(Boolean)) : [];
        const p = ip[Math.min(k, ip.length) - 1];
        return p && v ? [{ datum: p.datum, vecka: v.nr }] : [];
      });
    }
    else if (tid.typ === 'pass') tillfallen = tid.pass.flatMap((n) => { const p = pass.find((x) => x.nr === n); return p ? [{ datum: p.datum, vecka: p.vecka }] : []; });
    // Med "efter pass N" bara när det sista passet har ett nummer efter N, så att samma mätning inte står två gånger på
    // pass N och så att en serie som slutar tidigare inte får den (Codex 2026-10-26).
    else if (tid.typ === 'sista-passet' && sista && !(tid.efter && !(sista.nr > tid.efter))) tillfallen = [{ datum: sista.datum, vecka: sista.vecka }];
    // En följd av veckor, som Kort utan beröring vecka 1–4, säger vad läraren gör under perioden och är ingen mätning: den har
    // inga fält för resultat och står inte i kalendern eller bland uppföljningen i texten till åtgärdsprogrammet
    // (verifieringen av K-559 samma dag).
    // Med en plats i veckan är veckorna mätningar, som texttypskursernas pass 6, 8 och 10.
    const period = tid.typ === 'vecka' && !tid.plats && tid.veckor.length > 1 && tid.veckor.every((x, i) => i === 0 || x === tid.veckor[i - 1] + 1);
    return { rad, typ: tid.typ, tillfallen, ...(period ? { period: /** @type {const} */ (true) } : {}), ...('plats' in tid && tid.plats ? { plats: tid.plats } : {}) };
  });
  const efterSteg = mp.steg.find((s) => s.efter)?.rad;
  return {
    ...(extraDag ? { extraDag } : {}),
    start: val.start, enhet: iPass ? 'pass' : 'veckor', borja, forstaPass, sistaPass, sistaNr: sista?.nr, efter, pass, veckor, lovveckor, uppfoljning,
    fore: { mandag: foreMandag, overLov }, ...(efterSteg !== undefined ? { efterSteg } : {}), ...(val.mitt ? { mitt: val.mitt } : {}),
    // Metodens egna skattningar, så att sammanställningen och texterna kan läsa dem ur planen (K-559).
    skattningar: mp.skattningar ?? [],
    ...(mp.enElev ? { enElev: /** @type {const} */ (true) } : {}),
    // Passen planen hade före avslutet, så att texterna kan säga hur mycket tidigare insatsen slutade, och det som ströks.
    // Slutet är alltid passets plats, också när valen bar ett nummer ur en äldre plan.
    ...(slut ? { slut: slutpasset ? passetsPlats(slutpasset) : slut, planerade, struket } : {}),
    // Förlängningens uppehåll, så att texterna kan säga det (uppehalletsText).
    ...(uppehall.size ? { uppehall: [...uppehall].sort() } : {}),
  };
}

/**
 * Valen efter en förlängning med n veckor efter insatsen. Avstämningen står kvar i sin vecka (`mitt`). En insats som
 * avslutades tidigare förlängs genom planens egna veckor, med upprepningarna, så att de strukna veckorna kommer tillbaka i
 * sin ordning först, och planen blir längre först när de är slut (K-542; Codex 2026-10-25: en vecka gav två med en
 * upprepning). I en progression i pass är en vecka planens dagar.
 * Med dagen läraren förlänger börjar förlängningen den dagen, med dagens pass, eller efter planens sista pass när det är
 * senare, och aldrig på veckor som har varit (lagning-3, L2: förlängningen kl. 9 tog bort dagens pass kl. 9) (Samma sak överallt inför lanseringen, E1: två veckor efter sista passet tog en förlängning
 * tillbaka de strukna veckorna, som redan hade varit, och gav ett enda pass framåt). En hel vecka som har varit blir lov, så
 * att dess innehåll kommer efter dagen, och ett pass som har varit i en vecka som annars är kvar ställs in. Planens pass
 * behåller sina nummer och avslutet sitt pass: ett inställt pass tar inget nummer, så ett pass ställs in bara när det inte
 * räknar om något av planens pass, och står annars kvar på sin dag (Codex granskning 2 inför lanseringen, fynd 1: måndagens
 * pass flyttat till torsdagen efter onsdagens avslut ställdes in, och onsdagens hållna pass 2 blev pass 1). Veckorna och dagarna
 * som har varit står i valens uppehåll (uppehall), så att planen kallar dem uppehåll och inte lov eller inställda pass, utan
 * Ta bort lovet och Ångra (verifieringen inför lanseringen, C13 och C14).
 * @param {Metodplan} mp
 * @param {Val} val
 * @param {number} n
 * @param {string} [idag]
 * @returns {Val}
 */
export function forlangdaVal(mp, val, n, idag) {
  const ut = forlangdaValen(mp, val, n);
  if (!idag) return ut;
  const fore = planera(mp, val);
  const sistaMandagen = fore.veckor.at(-1)?.mandag ?? '';
  // Planens pass med sina nummer, som förlängningen inte får räkna om.
  const behaller = (v) => { const p = planera(mp, v); return fore.pass.every((x) => p.pass.some((y) => y.nr === x.nr && y.datum === x.datum)); };
  /** @type {Set<string>} */
  const kvar = new Set();
  let bas = val, ny = ut;
  // Varje varv flyttar förlängningen förbi det som har varit, först hela veckor och sedan ett pass i taget, tills inget nytt
  // pass ligger på en dag som har varit, utom de pass som inte går att ställa in utan att räkna om planens pass.
  for (let i = 0; i < 60; i++) {
    const p = planera(mp, ny);
    const varit = iDatumordning(p.pass.filter((x) => x.datum > (fore.sistaPass ?? '') && x.datum < idag && !kvar.has(passetsDag(x))));
    if (!varit.length) return ny;
    const lov = p.veckor.filter((v) => v.mandag > sistaMandagen && v.pass.length && veckansPass(p, v).every((x) => x.datum < idag)).map((v) => veckonyckel(v.mandag));
    if (lov.length) bas = { ...bas, lov: [...new Set([...(bas.lov ?? []), ...lov])].sort(), uppehall: [...new Set([...(bas.uppehall ?? []), ...lov])].sort() };
    else {
      const prov = { ...bas, stryk: [...new Set([...(bas.stryk ?? []), passetsDag(varit[0])])].sort(), uppehall: [...new Set([...(bas.uppehall ?? []), passetsDag(varit[0])])].sort() };
      if (behaller(forlangdaValen(mp, prov, n))) bas = prov;
      else kvar.add(passetsDag(varit[0]));
    }
    ny = forlangdaValen(mp, bas, n);
  }
  return ny;
}
/**
 * Förlängningarna som Förläng insatsen erbjuder: en till fyra veckor, eller pass i en period i pass, så länge planen ryms i
 * LANGSTA. En metod vars period är öppen, "Tolv veckor eller mer, så länge gruppen behöver det", fortsätter en hel period till i
 * samma plan med veckorna räknade vidare, som metodens beslut säger, så där erbjuds också en hel period. I de andra är en hel
 * period till en ny plan, och nyPlan säger att sidan ska säga det (K-851, KS15: Gruppstärkande sa "vecka 13 och framåt", och
 * knappen sa en ny plan).
 * @param {Metodplan} mp
 * @param {Val} val
 * @param {string} [idag]
 * @returns {{ kan: number[], nyPlan: boolean }}
 */
export function forlangningarna(mp, val, idag) {
  const lang = mp.period.enhet === 'veckor' && mp.period.min > 4;
  const oppen = lang && !!mp.period.mer;
  const kan = [...new Set([1, 2, 3, 4, ...(oppen ? [mp.period.min] : [])])].filter((n) => forlangdaVal(mp, val, n, idag).langd <= LANGSTA);
  return { kan, nyPlan: lang && !oppen };
}
/** Förlängningen utan dagen, i planens egna veckor (forlangdaVal). @param {Metodplan} mp @param {Val} val @param {number} n @returns {Val} */
function forlangdaValen(mp, val, n) {
  const steg = (x) => (mp.period.enhet === 'pass' ? x * val.dagar.length : x);
  const plan = planera(mp, val);
  const mitt = val.mitt ?? mittVeckan(plan) ?? undefined;
  const ut = { ...val, ...(mitt ? { mitt } : {}) };
  // Har planens sista vecka fått progressionens sista rad (plan.sistaRaden), förlängs den med samma vecka igen, så att
  // veckan som har varit behåller sitt innehåll och de nya veckorna fortsätter i den sista raden (Codex 2026-10-27, K-572:
  // en förlängning med en vecka gjorde vecka 6 av sex till Ni gör tillsammans).
  const sistaVeckan = plan.veckor.at(-1), sistaSteget = mp.steg.filter((x) => !x.efter).at(-1);
  if (!val.slut && mp.sistaRaden && mp.stegEnhet === 'veckor' && mp.period.enhet !== 'pass' && sistaVeckan && sistaSteget && sistaVeckan.steg === sistaSteget.rad && sistaVeckan.innehall < sistaSteget.fran) {
    return { ...ut, upprepa: [...(val.upprepa ?? []), ...Array.from({ length: n }, () => sistaVeckan.innehall)] };
  }
  if (!val.slut) return { ...ut, langd: val.langd + steg(n) };
  const hel = planera(mp, { ...val, slut: undefined });
  const mal = plan.veckor.length + n;
  // Planen slutar då med hela veckan, också passen efter avslutet i den vecka där insatsen slutade.
  const sista = iDatumordning(hel.pass.filter((p) => p.vecka <= mal)).pop();
  if (mal < hel.veckor.length && sista) return { ...ut, slut: passetsPlats(sista) };
  const { slut, ...utanSlut } = ut;
  return { ...utanSlut, langd: val.langd + steg(mal - hel.veckor.length) };
}

/**
 * En insats som avslutades före planens slut, i en mening, lika i sammanställningen, pdf:erna, elevens rad och texten till
 * åtgärdsprogrammet (Niclas 2026-10-25: "Insatsen avslutades v. Anledning var att ..."): veckan i planen med
 * kalenderveckan, och hur många av de planerade passen som hann bli. I nutid medan insatsen pågår, "avslutas", och sedan i
 * dåtid. Tom när planen går till sitt slut.
 * @param {Plan} plan
 * @param {boolean} [pagar] insatsen pågår, den är inte avslutad (insatsenAvslutad)
 */
export function avslutetText(plan, pagar = false) {
  if (!plan.slut || !plan.planerade || !plan.veckor.length) return '';
  const v = plan.veckor[plan.veckor.length - 1];
  return `Insatsen ${pagar ? 'avslutas' : 'avslutades'} i ${planveckansNamn(plan, v).text}, efter ${plan.pass.length} av ${plan.planerade} planerade pass.`;
}
/**
 * Beskedet när elever lämnar elevlistan, eller klasser listan i Lär dig metoden, som sidan visar med Ångra: namnen, och för
 * den som har något infört vad som händer med det (verifieringen 3 inför lanseringen och lagning-4, M1 och M4: Elsa och
 * hennes skattning försvann utan besked, och beskedet vid ett byte av elev sa inte att det som förts in följde med bort). En
 * elevs står inte i sammanställningen och kommer tillbaka med samma namn. En klass står kvar i Lär dig metodens
 * sammanställning, märkt borttagen, eftersom den är lärarens egen logg (o.klasser; verifieringen 4 inför lanseringen, fynd 2:
 * en klass med en skattning togs bort utan besked och utan Ångra).
 * @param {{ namn: string, harInfort: boolean }[]} borta
 * @param {{ klasser?: boolean }} [o]
 */
export function borttagnasBesked(borta, o = {}) {
  if (!borta.length) return '';
  const infort = borta.filter((e) => e.harInfort), namnet = infort.length === 1 ? 'namnet' : 'namnen';
  const vad = o.klasser ? `står kvar i sammanställningen, märkt borttagen, och kommer tillbaka i veckorna om du skriver ${namnet} igen` : `står inte i sammanställningen och kommer tillbaka om du skriver ${namnet} igen`;
  return `${uppraknat(borta.map((e) => e.namn))} ${borta.length === 1 ? 'är borttagen' : 'är borttagna'} ur ${o.klasser ? 'listan' : 'elevlistan'}.${infort.length ? ` Det som har förts in om ${uppraknat(infort.map((e) => e.namn))} ${vad}.` : ''}`;
}
/**
 * Beskedet när elever kommer tillbaka i listan efter att ha lämnat den: namnen, och att det som förts in om dem finns kvar bara när
 * något har förts in om dem (K-656: texten sa alltid "med det som förts in", också om eleven inget hade fått in). Samma rot som
 * borttagnasBesked, åt andra hållet.
 * @param {{ namn: string, harInfort: boolean }[]} tillbaka
 */
export function tillbakaBesked(tillbaka) {
  if (!tillbaka.length) return '';
  const namn = uppraknat(tillbaka.map((e) => e.namn)), infort = tillbaka.filter((e) => e.harInfort);
  if (!infort.length) return `${namn} är tillbaka i listan.`;
  if (infort.length === tillbaka.length) return `${namn} är tillbaka i listan, med det som förts in.`;
  return `${namn} är tillbaka i listan. Det som har förts in om ${uppraknat(infort.map((e) => e.namn))} finns kvar.`;
}
/**
 * Dagen en ny elev kom till elevlistan, så att närvaron räknas därifrån, i allt som läser den (sammanställningen, pdf:erna,
 * texterna och kalenderfilen): i dag, när gruppen har haft en elevlista före i dag och ett pass är bockat före i dag, och annars
 * ingen, så att en lista som skrivs in första gången, också i flera steg samma dag, är gruppen från början. Listans historia
 * avgör och inte bara listan när läraren började skriva: en lista som har tömts har kvar de lämnade eleverna och dagen den fick
 * sin första elev (rotprovet 2026-10-31, Codex fynd 2: Bea fick Alis bockade pass före sin start, när listan hade tömts först).
 * @param {Foljd} f följden, med de lämnade eleverna och dagen listan fick sin första elev (listan)
 * @param {number} fore hur många elever listan hade när läraren började skriva
 * @param {string} idag
 * @param {{ uttryckligen?: boolean }} [o] uttryckligen: läraren har svarat Ny elev på frågan om en elev som togs bort. Eleven
 * räknas då från i dag, också i en lista som skrevs in i dag och innan ett pass är bockat, så att hen inte får den borttagna
 * elevens närvaro i pass före i dag, inte heller i pass som bockas senare (den andra verifieringen av Planera 1.0.2, P1, och
 * Codex för 1.0.3, P1: svaret före bockarna gav ingen dag).
 * @returns {string | undefined}
 */
export const nyaElevensDag = (f, fore, idag, o = {}) => (o.uttryckligen || ((fore > 0 || (f.lamnade ?? []).length > 0 || !!f.listan) && (!f.listan || f.listan < idag) && (f.gjorda ?? []).some((d) => d < idag)) ? idag : undefined);
/** Har läraren fört in något om eleven: en skattning, ett resultat eller frånvaro. @param {Foljd} f @param {string} id */
export const elevenHarInfort = (f, id) => Object.values(f.skattning ?? {}).some((v) => v?.[id] !== undefined) || Object.values(f.resultat ?? {}).some((v) => String(v?.[id] ?? '').trim() !== '') || Object.values(f.franvaro ?? {}).some((l) => (l ?? []).includes(id));
/** Lärarens anledning till ett avslut i en mening, "Anledning: Gruppen har nått målet.", i båda lagren; tom utan (sajtens K-631). @param {string | undefined} not */
export const anledningen = (not) => (not ? `Anledning: ${mening(stor(utanPunkt(not)))}` : '');
/**
 * Utvärderingen efter insatsen, lika på sidan, i pdf:erna och i texterna som kopieras: när insatsen avslutades tidigare
 * avslutet med lärarens anledning, som är utvärderingens mening med beslutet Avsluta insatsen, och annars beslutet och
 * meningen. Tom när inget är valt eller skrivet. Ett annat beslut efter avslutet, som Förläng insatsen innan veckorna är
 * valda, står som beslut, "Beslut: Förläng insatsen.", så att det inte läses som en uppmaning eller som avslutets anledning
 * (verifieringen 2 inför lanseringen: "… efter 10 av 15 planerade pass. Förläng insatsen.").
 * @param {Plan} plan
 * @param {{ beslut?: string, not?: string } | null | undefined} u
 * @param {boolean} [pagar] insatsen pågår, sista passet har inte varit
 * @param {{ pass: number, not?: string }[] | { pass: number, not?: string } | null} [tidigare] avsluten som ett annat beslut har kommit efter (Foljd.tidigareAvslut)
 */
export function utvarderingenText(plan, u, pagar = false, tidigare) {
  const beslutet = u?.beslut || u?.not ? beslutText(u) : '';
  const avslut = avslutetText(plan, pagar);
  if (!avslut) return beslutet;
  if (u?.beslut === 'avsluta') return [avslut, anledningen(u.not)].filter(Boolean).join(' ');
  // Anledningen till avslutet står kvar när ett annat beslut har kommit efter det (tidigareAvslut; verifieringen 3 inför
  // lanseringen: skälet försvann när läraren valde Förläng insatsen, fast avslutsrutan lovar att det står i varje sammanställning).
  const anledning = anledningen(avslutenFore(tidigare).findLast((t) => arSlutet(plan, t.pass))?.not);
  return [avslut, anledning, u?.beslut ? `Beslut: ${beslutet}` : beslutet].filter(Boolean).join(' ');
}

/**
 * Veckans nummer i planen, som veckans rubrik: metodens vecka, räknad från veckan planen börjar på. En plan som börjar på
 * Läslista 2 har den listan i sin vecka 1.
 * @param {Plan} plan
 * @param {PlanVecka} v
 */
export const planvecka = (plan, v) => v.innehall - ((plan.borja ?? 1) - 1);
/**
 * Ordningen efter datum, och efter numret när två har samma datum, som passen efter att ett har flyttats.
 * @param {{ datum: string, nr?: number }} a
 * @param {{ datum: string, nr?: number }} b
 */
export const efterDatum = (a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : (a.nr ?? 0) - (b.nr ?? 0));
/** En kopia i datumordning. @template {{ datum: string, nr?: number }} T @param {T[]} lista @returns {T[]} */
export const iDatumordning = (lista) => [...lista].sort(efterDatum);
/** Veckans pass, i veckans ordning. @param {{ pass: Pass[] }} plan @param {PlanVecka} v */
export const veckansPass = (plan, v) => v.pass.map((n) => passetMedNr(plan, n)).filter(Boolean);
/**
 * En vecka där läraren har ställt in alla pass. Veckan står kvar i planen med sitt innehåll men utan pass, så sidan visar inte
 * innehållet utan säger att passen är inställda och var innehållet går (buggjakten inför lanseringen, C4: veckans fokus och
 * "I pass 2 säger du" stod kvar). @param {PlanVecka} v
 */
export const allaPassInstallda = (v) => !v.pass.length && v.bortfall.some((b) => b.varfor === 'installt');
/**
 * Passet med ett nummer, eller inget. Numren kan ha en lucka i en plan som avslutas tidigare, så ett pass slås aldrig upp på
 * sin plats i listan (Codex 2026-10-25).
 * @param {{ pass: Pass[] }} plan
 * @param {number} nr
 */
export const passetMedNr = (plan, nr) => plan.pass.find((p) => p.nr === nr);
/**
 * Passets plats i planen, "v3d3" för onsdagen i planens tredje vecka: veckans nummer i planen och veckodagen passet låg på
 * innan det flyttades. Platsen är passet självt i allt som sparas om ett pass, avslutet (val.slut), passets egen tid
 * (val.passtider), avsluten som ett annat beslut har kommit efter (Foljd.tidigareAvslut) och kalenderns id. Passets nummer
 * är passets tur och innehåll och räknas om när ett pass före det ställs in eller en dag läggs till; platsen gör det inte,
 * och den följer med passet när ett lov eller en ny start flyttar planen (Planera 1.0, M1 till M3: avslutet flyttade till
 * ett annat pass och passets egen tid föll bort när ett pass ställdes in, och kalenderns händelser fick nya id).
 * @param {Pass} p
 */
export const passetsPlats = (p) => `v${p.vecka}d${veckodag(passetsDag(p))}`;
/** Är värdet ett pass plats i en plan, som "v3d3"? @param {unknown} x @returns {x is string} */
export const arPlats = (x) => typeof x === 'string' && /^v[1-9]\d{0,2}d[1-7]$/.test(x);
/** Dagen för en plats i planen, också när platsen inte har något pass, eller ingen när planen inte har veckan. @param {{ veckor: PlanVecka[] }} plan @param {string} plats */
export const platsensDag = (plan, plats) => { const [vecka, dag] = plats.slice(1).split('d').map(Number), v = plan.veckor[vecka - 1]; return v ? plusDagar(v.mandag, dag - 1) : undefined; };
/**
 * Passet som något sparat pekar på: passet på platsen, eller passet med numret i det som sparades före Planera 1.0, som en
 * äldre länk eller plan bär och som läses som förut (medPassensPlatser gör om det till platsen när planen öppnas).
 * @param {{ pass: Pass[] }} plan
 * @param {unknown} hanvisning passets plats eller, ur en äldre plan, passets nummer
 * @returns {Pass | undefined}
 */
export const passetPa = (plan, hanvisning) => (arPlats(hanvisning) ? plan.pass.find((p) => passetsPlats(p) === hanvisning) : Number.isInteger(hanvisning) ? passetMedNr(plan, /** @type {number} */ (hanvisning)) : undefined);
/**
 * Pekar något sparat på passet som insatsen slutar med efter ett avslut (plan.slut)? En rot för avsluten som planen minns, på
 * sidan och i texterna. @param {Plan} plan @param {unknown} hanvisning passets plats eller, ur en äldre plan, passets nummer
 */
export const arSlutet = (plan, hanvisning) => { if (!plan.slut) return false; const p = passetPa(plan, hanvisning); return hanvisning === plan.slut || (!!p && passetsPlats(p) === plan.slut); };
/**
 * Valen och det införda med passens platser, när planen öppnas: det som en plan eller en länk från före Planera 1.0 sparade
 * om ett pass med passets nummer, avslutet, passens egna tider och de tidigare avsluten, får passets plats, ur planen utan
 * avslut, där numren är de som sparades. Före Planera 1.0 kunde en dag ha två pass, ett flyttat och dagens eget (M5), och
 * numren räknades med båda. Numret läses därför i planen som den räknades då, och platsen är passet på samma dag i planen
 * nu, så att ett avslut eller en egen tid efter en sådan dag står kvar på sin dag (Codex 2026-12-03, C1). Det som inte pekar
 * på något pass i planen står kvar som det är och läses som förut, så att inget som läraren har fört in försvinner. andrat
 * säger om något gjordes om.
 * @param {Metodplan} mp
 * @param {Val} val
 * @param {Foljd} [foljd]
 * @returns {{ val: Val, foljd: Foljd | undefined, andrat: boolean }}
 */
export function medPassensPlatser(mp, val, foljd) {
  const tider = rentaPasstider(val.passtider), avsluten = avslutenFore(foljd?.tidigareAvslut);
  const gamla = Number.isInteger(val.slut) || Object.values(tider).some((t) => Number.isInteger(t[2])) || avsluten.some((t) => Number.isInteger(t.pass));
  if (!gamla) return { val, foljd, andrat: false };
  const utan = { ...val, slut: undefined }, hel = planera(mp, utan);
  const forr = Object.keys(val.flytta ?? {}).length ? planen(mp, utan, new Set(), null) : hel;
  const nu = (/** @type {Pass | undefined} */ g) => (g ? hel.pass.find((x) => x.datum === g.datum && passetsDag(x) === passetsDag(g)) ?? hel.pass.find((x) => x.datum === g.datum) : undefined);
  const plats = (/** @type {unknown} */ x) => { const p = Number.isInteger(x) ? nu(passetMedNr(forr, /** @type {number} */ (x))) : undefined; return p ? passetsPlats(p) : x; };
  const passtider = Object.fromEntries(Object.entries(tider).map(([dag, t]) => { const p = Number.isInteger(t[2]) ? nu(forr.pass.find((x) => passetsDag(x) === dag && x.nr === t[2])) : undefined; return [dag, p ? [t[0], t[1], passetsPlats(p)] : t]; }));
  const nyaVal = { ...val, ...(val.slut !== undefined ? { slut: plats(val.slut) } : {}), ...(Object.keys(passtider).length ? { passtider } : {}) };
  const nyFoljd = foljd && avsluten.length ? { ...foljd, tidigareAvslut: avsluten.map((t) => ({ ...t, pass: plats(t.pass) })) } : foljd;
  return { val: nyaVal, foljd: nyFoljd, andrat: JSON.stringify([nyaVal.slut, nyaVal.passtider, nyFoljd?.tidigareAvslut]) !== JSON.stringify([val.slut, val.passtider, foljd?.tidigareAvslut]) };
}
/** Det högsta passnumret, till "pass 6 av 8", som är antalet pass när numren inte har någon lucka. @param {{ pass: Pass[] }} plan */
export const hogstaPassnr = (plan) => Math.max(0, ...plan.pass.map((p) => p.nr));

// ---------- Veckornas namn ----------
// Veckornas namn står här och bara här (sajtens K-508; Niclas 2026-10-25: "Sammanställning ska ju matcha veckor i planen
// bara på ett smidigt sätt utan drift", och "se till att utskrifter och allt plockar från samma ställe"): vecka 6 är alltid
// veckan i planen, som i planens lista och veckans rubrik, och v. 50 alltid veckans nummer i kalendern. Sidan, diagrammen,
// pdf:erna och texterna som kopieras hämtar namnen här, och sajtens planprov stannar på en vecka som skrivs ut på annat sätt.

/** Veckans nummer i kalendern: "v. 50". */
export const kalendervecka = (n) => `v. ${n}`;
/** Kalenderveckan för en skärmläsare, där förkortningen läses fel: "kalendervecka 50". */
export const kalenderveckaUtskriven = (n) => `kalendervecka ${n}`;
/**
 * Ett spann av kalenderveckor: "v. 45", "v. 45–46" och över nyår "v. 52 till v. 1", så att ett spann bakåt inte ser ut som ett fel.
 * Spannet har en form (K-851, NR4): förr tog funktionen ett tredje argument, som gav "v. 45 till v. 50" på raden Omfattning i
 * texten till åtgärdsprogrammet. Formen var kvar från radens första kod (sajtens K-489 2026-10-24, "(vecka 45 till 50)") och
 * hade inget skäl i historiken, och samma text skrev stegens veckor "v. 45–47".
 */
export const kalenderveckor = (a, b) => (b === a ? kalendervecka(a) : b < a ? `${kalendervecka(a)} till ${kalendervecka(b)}` : `${kalendervecka(a)}–${b}`);
/**
 * Kalenderveckorna för några datum: veckor i följd står ihop, och en vecka utan datum, som ett lov, bryter följden:
 * "v. 45 och v. 47", "v. 45–47" (buggjakten 2026-10-25: texten till åtgärdsprogrammet sa "v. 45–47" om ett steg före och
 * efter ett lov i v. 46).
 * @param {string[]} datum
 */
export function kalenderveckornaFor(datum) {
  const foljder = foljderna([...new Set(datum.map(mandagen))].sort(), (a, b) => plusDagar(a, 7) === b);
  return uppraknat(foljder.map((f) => kalenderveckor(isoVecka(f[0]).vecka, isoVecka(f[f.length - 1]).vecka)));
}
/**
 * Beskedet efter Upprepa veckan, en rot för sidan och provet. Flyttas planens sista vecka mer än en vecka, som när ett lov
 * ligger efter den, säger beskedet var den sista veckan och Efter insatsen hamnar (K-851, K-581 d2; de kalla testarna av
 * K-572 2026-10-27: Upprepa veckan flyttade Efter förbi sportlovet utan att beskedet sa det).
 * @param {string} vecka veckan med ordet och stor bokstav, Vecka ur planveckansNamn, som "Vecka 3 igen"
 * @param {Plan} fore planen före upprepningen
 * @param {Plan} efter planen efter
 */
export function upprepningensBesked(vecka, fore, efter) {
  const text = `${vecka} tas en gång till, och resten av planen flyttas fram en vecka.`;
  if (!fore.sistaPass || !efter.sistaPass) return text;
  const fran = mandagen(fore.sistaPass), till = mandagen(efter.sistaPass);
  if (plusDagar(fran, 7) >= till) return text;
  const lov = (efter.lovveckor ?? []).filter((m) => m > fran && m < till);
  const loven = foljderna([...lov].sort(), (a, b) => plusDagar(a, 7) === b).length;
  const sista = `den sista veckan blir ${kalendervecka(isoVecka(till).vecka)}${efter.efter ? ` och Efter insatsen ${kalendervecka(isoVecka(efter.efter).vecka)}` : ''}.`;
  return `${text} ${lov.length ? `${loven > 1 ? 'Loven' : 'Lovet'} ${kalenderveckornaFor(lov)} ligger emellan, så ${sista}` : stor(sista)}`;
}
// Vilken gång i ord: "igen" och "en tredje gång", ur standardens ordningstal (text.js).
const gangenText = (gang) => (gang === 1 ? 'igen' : ORDNINGSTAL[gang + 1] ? `en ${ORDNINGSTAL[gang + 1]} gång` : `för ${gang + 1}:e gången`);
/**
 * Vilken gång veckan tas: 0 första gången, 1 igen och 2 en tredje gång.
 * @param {Plan} plan
 * @param {PlanVecka} v
 */
export const gangen = (plan, v) => (v.igen ? plan.veckor.filter((x) => x.innehall === v.innehall && x.nr <= v.nr).length - 1 : 0);
/** Veckan i planen: "6", "3 igen" och "3 en tredje gång". */
export const planveckan = (innehall, gang = 0) => `${innehall}${gang ? ` ${gangenText(gang)}` : ''}`;
/** Metodens vecka, som skiljer sig från veckan i planen när en stege börjar högre upp: "vecka 3 i metoden". */
export const metodveckan = (innehall) => `vecka ${innehall} i metoden`;
// Metodens veckor i en text: ordet vecka eller veckorna med ett nummer, ett spann eller en lista, "vecka 4", "Vecka 1–3" och
// "vecka 1 och 4", och "från" före när det står där.
const VECKOR_I_TEXT = new RegExp(String.raw`(\b[Ff]rån\s+)?\b([Vv]ecka|[Vv]eckorna)\s+(\d+(?:${STRECK}\u2060?\d+)?(?:\s*(?:,|och)\s*\d+(?:${STRECK}\u2060?\d+)?)*)`, 'gu');
const VECKANS_LED = new RegExp(String.raw`(\d+)(?:(${STRECK}\u2060?)(\d+))?`, 'gu');
/**
 * Metodens veckor i en text ur metoden, skrivna som planens veckor (sajtens K-515: i en plan som börjar på Läslista 3 är
 * metodens vecka 3 planens vecka 1, men metodens texter sa "från vecka 4" och "Vecka 1–3 är passet bara listan"). Sidan,
 * kalendern och texterna som kopieras läser metodens texter genom den, så att en vecka heter likadant i hela planen. En plan
 * som börjar på metodens första vecka har samma nummer som metoden. I en plan som börjar högre upp blir varje vecka planens
 * (planvecka), ett spann kortas till veckorna i planen, "från vecka 2" före planens första vecka blir planens första, och en
 * hänvisning som bara gäller veckor före planen står kvar med "i metoden" efter, som metodveckan.
 * @param {string} text
 * @param {number} [borja] metodens vecka som är planens första (Plan.borja)
 */
export function veckornaIPlanen(text, borja = 1) {
  if (!(borja > 1)) return text;
  const iPlanen = (n) => n - (borja - 1);
  return String(text).replace(VECKOR_I_TEXT, (hel, fran, ord, lista) => {
    const led = [...lista.matchAll(VECKANS_LED)].map((m) => ({ a: Number(m[1]), b: Number(m[3] ?? m[1]), streck: m[2] ?? '' }));
    const kvar = led.flatMap((x) => {
      // "Från vecka 2" gäller också alla veckor efter.
      const b = fran && led.length === 1 && x.a === x.b ? Infinity : x.b;
      if (b < borja) return [];
      const a = iPlanen(Math.max(x.a, borja)), till = b === Infinity ? a : iPlanen(b);
      return [till > a ? `${a}${x.streck || '–'}${till}` : String(a)];
    });
    if (!kvar.length) return `${hel} i metoden`;
    const enVecka = kvar.length === 1 && /^\d+$/.test(kvar[0]);
    return `${fran ?? ''}${enVecka && /^[Vv]eckorna$/.test(ord) ? `${ord[0]}ecka` : ord} ${uppraknat(kvar)}`;
  });
}
/**
 * Metodens veckor i en text som planens veckor med kalenderveckan, i Lär dig metoden: "Boka specialläraren i vecka 2 och en
 * kollega i vecka 4" blir "… i vecka 2 (v. 48) och en kollega i vecka 4 (v. 51)", och veckorna följer med när ett steg förlängs
 * (den kalla läsaren 2026-10-30, nr 2: vecka 2 lästes som kalendervecka). En vecka som planen inte har står som i metoden.
 * @param {string} text
 * @param {Plan} plan
 */
export function veckornaMedDatum(text, plan) {
  const veckan = (n) => plan.veckor.find((x) => x.innehall === n);
  const namn = (n) => { const v = veckan(n); return v ? planveckansNamn(plan, v).text : `vecka ${n}`; };
  // Ett spann i metodens text, "vecka 2–4", är planens veckor från den första till den sista och heter som roten för flera
  // veckor säger, "vecka 2–4 (v. 47–49)" (K-851, NR1: förut en fjärde form, "vecka 2 (v. 47) till vecka 4 (v. 49)"). Har planen
  // inte båda veckorna står de var för sig, som förut.
  const spann = (a, b) => { const [forsta, sista] = [veckan(a), veckan(b)]; return forsta && sista && sista.nr > forsta.nr ? planveckornasNamn(plan, plan.veckor.filter((x) => x.nr >= forsta.nr && x.nr <= sista.nr)).text : `${namn(a)} till ${namn(b)}`; };
  return String(text ?? '').replace(VECKOR_I_TEXT, (hel, fran, ord, lista) => {
    const ut = uppraknat([...lista.matchAll(VECKANS_LED)].map((m) => (m[3] ? spann(Number(m[1]), Number(m[3])) : namn(Number(m[1])))));
    return `${fran ?? ''}${/^V/.test(ord) && !fran ? stor(ut) : ut}`;
  });
}
/** Veckan i planen kort, till veckoremsan och diagrammen: talet, och "igen" eller "3:e" när veckan tas om. */
export const planveckanKort = (innehall, gang = 0) => ({ tal: String(innehall), om: !gang ? '' : gang === 1 ? 'igen' : `${gang + 1}:e` });
/**
 * En vecka med sina namn: veckan i planen, den korta formen till diagrammen, kalenderveckan, och veckan i en text,
 * "vecka 6 (v. 50)" och med stor bokstav först i en mening. Diagrammen har den korta formen och kalenderveckan på var sin rad.
 * Veckan med ordet men utan kalenderveckan, "vecka 3 igen" och "Vecka 3 igen", står i vecka och Vecka: rubrikerna, remsan,
 * beskeden, listorna med planerna och kalenderfilen läser dem, så att ingen skriver ordet före numret själv (K-851, R21;
 * rotprovet inför 1.0, nr 21: formen skrevs för hand på ett tiotal ställen).
 * @param {{ innehall: number, gang?: number, vecka: number }} v en vecka i sammanställningen
 */
export const veckansNamn = (v) => {
  const plan = planveckan(v.innehall, v.gang ?? 0), k = planveckanKort(v.innehall, v.gang ?? 0), kalender = kalendervecka(v.vecka);
  const vecka = `vecka ${plan}`, Vecka = `Vecka ${plan}`;
  return { plan, kort: k.om ? `${k.tal} ${k.om}` : k.tal, kalender, vecka, Vecka, text: `${vecka} (${kalender})`, Text: `${Vecka} (${kalender})` };
};
/**
 * Namnen för en vecka i planen.
 * @param {Plan} plan
 * @param {PlanVecka} v
 */
/** Veckan i planen kort, till remsan i båda lagren: talet ur veckan i planen och vilken gång. @param {Plan} plan @param {PlanVecka} v */
export const planveckansKort = (plan, v) => planveckanKort(planvecka(plan, v), gangen(plan, v));
export const planveckansNamn = (plan, v) => veckansNamn({ innehall: planvecka(plan, v), gang: gangen(plan, v), vecka: v.vecka.vecka });
/**
 * Flera veckor i planen med sina namn, en rot för varje ställe som säger ett spann av planens veckor (K-851, NR1; rotprovet
 * inför 1.0: spannet skrevs på tre sätt, "Vecka 7–8" i Hela planen, "vecka 7 till 9 (v. 50–52)" i det ett avslut stryker och
 * "vecka 1–2 och 4" i Lär dig metoden). Veckor i följd i planen står som ett spann med streck, "vecka 7–9", som passen i
 * passensNamn och kalenderveckorna i kalenderveckor. Tas en vecka om i spannets början eller slut står till mellan namnen,
 * "vecka 2 till 2 igen", och en lucka skrivs ut, "vecka 1–2 och 4". Fälten heter som i veckansNamn: plan utan ordet, kalender
 * med kalenderveckorna för alla veckorna (kalenderveckornaFor, där ett lov syns som en lucka), vecka och Vecka utan
 * kalenderveckorna, och text och Text med kalenderveckorna bredvid varje följd, "vecka 7–9 (v. 50–52)" och "vecka 1–2 (v.
 * 45–46) och vecka 4 (v. 48)". En ensam vecka heter som i planveckansNamn, och utan veckor är alla fälten tomma.
 * @param {Plan} plan
 * @param {PlanVecka[]} veckor veckorna, i planens ordning
 */
export const planveckornasNamn = (plan, veckor) => {
  const foljder = foljderna(veckor, (a, b) => b.nr === a.nr + 1).map((f) => {
    const [a, b] = [planveckansNamn(plan, f[0]).plan, planveckansNamn(plan, f[f.length - 1]).plan];
    return { plan: f.length === 1 ? a : /\s/.test(`${a}${b}`) ? `${a} till ${b}` : `${a}–${b}`, kalender: kalenderveckornaFor(f.map((v) => v.mandag)) };
  });
  const iPlanen = uppraknat(foljder.map((f) => f.plan)), text = uppraknat(foljder.map((f) => `vecka ${f.plan} (${f.kalender})`));
  return { plan: iPlanen, kalender: kalenderveckornaFor(veckor.map((v) => v.mandag)), vecka: iPlanen && `vecka ${iPlanen}`, Vecka: iPlanen && `Vecka ${iPlanen}`, text, Text: stor(text) };
};
/**
 * En vecka i Lär dig metoden med sina namn (sajtens K-628): ett steg heter som metodens vecka, "vecka 2" och "vecka 2 igen"
 * när steget förlängs, och en vecka efter stegen heter efter, med kalenderveckan, "efter stegen (v. 2)". Diagrammen har
 * "efter" under krysset.
 * @param {{ innehall: number, gang?: number, vecka: number, efter?: boolean }} v
 */
export const larDigetsNamn = (v) => (v.efter ? { plan: 'efter stegen', kort: 'efter', kalender: kalendervecka(v.vecka), vecka: 'efter stegen', Vecka: 'Efter stegen', text: `efter stegen (${kalendervecka(v.vecka)})`, Text: `Efter stegen (${kalendervecka(v.vecka)})` } : veckansNamn(v));

/**
 * Var ett pass står i planen, som en rad i planens `passen` och en variant av passet läser det, en rot för båda (riggens
 * omgång 1 2026-10-26: Högläsning i pars visning i veckans första pass har andra tider): passets nummer, om det är planens
 * sista eller näst sista pass, metodens vecka, platsen i veckan efter datum, så att ett flyttat pass har sin nya plats, om
 * det är veckans sista av minst två, och passets längd i minuter när den är känd.
 * @param {Plan} plan
 * @param {Pass} p
 * @param {number} [minuter]
 * @returns {PassetsLage}
 */
export function passetsLage(plan, p, minuter) {
  const v = plan.veckor[p.vecka - 1];
  const iVeckan = v ? iDatumordning(veckansPass(plan, v)) : [p];
  const plats = iVeckan.findIndex((x) => x.nr === p.nr) + 1;
  // Det näst sista passet är passet före det sista efter datum, som det sista (Codex 2026-10-26: ett flyttat pass gav
  // det näst sista numret i stället för det näst sista passet).
  const iOrdning = iDatumordning(plan.pass);
  const sistaPlats = iOrdning.findIndex((x) => x.nr === plan.sistaNr);
  const nastSista = sistaPlats > 0 ? iOrdning[sistaPlats - 1].nr : undefined;
  return { nr: p.nr, sista: p.nr === plan.sistaNr, nastSista: p.nr === nastSista, vecka: v?.innehall, plats, sistIVeckan: iVeckan.length > 1 && plats === iVeckan.length, ...(minuter !== undefined ? { minuter } : {}) };
}
/**
 * Gäller en rad i planens `passen` eller en variant av passet för ett pass? Raden och varianten läses med samma ord
 * (tolkaPassen och variantensNar), och en variant kan också gälla passets längd ("ett pass på tio minuter") eller en plats
 * i vissa veckor ("veckans första pass i vecka 2–5", "sista passet i vecka 5").
 * @param {PassensNar | VariantensNar} nar
 * @param {PassetsLage} lage
 */
export function passetTraffas(nar, lage) {
  if (nar.typ === 'minuter') return lage.minuter === nar.minuter;
  const iVeckorna = (s) => lage.vecka !== undefined && lage.vecka >= s.fran && lage.vecka <= s.till;
  if ('veckor' in nar && nar.veckor && !iVeckorna(nar.veckor)) return false;
  // "efter pass N": bara ett pass med ett nummer efter N.
  const efterN = !('efter' in nar) || !nar.efter || (lage.nr !== undefined && lage.nr > nar.efter);
  if (nar.typ === 'sista') return !!lage.sista && efterN;
  if (nar.typ === 'nastSista') return !!lage.nastSista && efterN;
  if (nar.typ === 'pass') return lage.nr !== undefined && lage.nr >= nar.fran && (nar.till === undefined || lage.nr <= nar.till);
  if (nar.typ === 'veckor') return iVeckorna(nar);
  if (nar.plats === 'sista') return !!lage.sistIVeckan;
  if (nar.plats === 'ovriga') return (lage.plats ?? 0) > 1 && !lage.sistIVeckan;
  return lage.plats === nar.plats;
}
/**
 * Hur bestämt ett när är, det mest bestämda först: sista passet, det näst sista passet, ett pass med eget nummer, ett spann
 * av pass, metodens veckor, en plats i vissa veckor, platsen i veckan och sist passets längd. Sista passet går före ett eget
 * nummer, så att en insats som avslutas tidigare slutar med metodens sista pass (Codex 2026-10-25: Seriesamtal slutade med
 * Lunchen i stället för passet som avslutar perioden), och det näst sista passet likaså, eftersom passen vid slutet har
 * eget innehåll (riggens K-567 2026-10-26: Boksamtalets läspass har var sin rad, och det sista läspasset hette Läspass 14).
 * @param {PassensNar | VariantensNar} t
 */
export const narensVikt = (t) => (t.typ === 'sista' ? -1 : t.typ === 'nastSista' ? -0.5 : t.typ === 'pass' && t.till === t.fran ? 0 : t.typ === 'pass' ? 1 : t.typ === 'veckor' ? 2 : t.typ === 'minuter' ? 4 : 'veckor' in t && t.veckor ? 2.5 : 3);
/**
 * Raderna i planens `passen` som gäller ett pass, den mest bestämda först (narensVikt). Platsen i veckan räknas efter
 * datum, och veckans sista är det sista av minst två (passetsLage).
 * @param {Plan} plan
 * @param {Pass} p
 * @param {Metodplan['passen']} passen
 * @returns {number[]} radernas nummer i metodens passen
 */
export function passetsRoller(plan, p, passen) {
  const lage = passetsLage(plan, p);
  return (passen ?? []).filter((x) => passetTraffas(x.nar, lage)).sort((a, b) => narensVikt(a.nar) - narensVikt(b.nar) || a.rad - b.rad).map((x) => x.rad);
}
/**
 * Raderna som passet visar på sidan och i kalendern (passetsBeskrivning): av raderna om passets plats i insatsen, sista,
 * näst sista, ett nummer eller ett spann, bara den mest bestämda och raderna med samma när, och sedan raderna om metodens
 * veckor och platsen i veckan. Flera rader med samma när är ett pass med rader i olika delar, som Boksamtalets sista
 * läspass (den stängda frågan 2026-10-26). En rad om veckorna eller platsen i veckan med samma när som en av tidsschemats
 * varianter hör till varianten och står bara när varianten är passets: Antalsuppfattnings läxa i veckans första pass i
 * vecka 2–5 står inte i första passet i en ny period som börjar på vecka 3, där varianten Första passet säger att passet
 * börjar utan läxa (riggens K-596, sajtens K-605).
 * @param {Plan} plan
 * @param {Pass} p
 * @param {Metodplan['passen']} passen
 * @param {{ nar: string }[]} [varianter] tidsschemats varianter
 * @returns {number[]}
 */
export function passetsVisadeRoller(plan, p, passen, varianter) {
  const rader = passetsRoller(plan, p, passen);
  const nar = (r) => (passen ?? []).find((x) => x.rad === r)?.nar;
  const plats = rader.filter((r) => narensVikt(nar(r)) < 2);
  const forsta = plats.length ? JSON.stringify(nar(plats[0])) : undefined;
  const varianternas = (varianter ?? []).map((v) => JSON.stringify(variantensNar(v.nar)));
  const passets = varianternas.length ? variantenFor(varianter, passetsLage(plan, p)) : undefined;
  const horHit = (r) => !varianternas.includes(JSON.stringify(nar(r))) || (!!passets && JSON.stringify(variantensNar(passets.nar)) === JSON.stringify(nar(r)));
  return [...plats.filter((r) => JSON.stringify(nar(r)) === forsta), ...rader.filter((r) => narensVikt(nar(r)) >= 2 && horHit(r))];
}
/**
 * Platserna i veckan vars pass faller bort när planen har färre dagar än metodens minsta antal pass i veckan (K-580): en
 * plats faller bort när någon av metodens egna rader för den, en rad om platsen i veckan utan del, inte når något av veckans
 * pass med planens antal dagar, i någon av metodens veckor. Raderna avgörs av passetTraffas, som planen själv, så att det
 * som sägs falla bort är det som planen inte visar (Planera 1.0, K-851: med en rad om veckans sista pass i Avsluta sa sidan
 * att Textsamtals andra pass föll bort, fast det andra passet stod kvar och det tredje, Eleverna läser själva, aldrig kom).
 * En rad med del är ett tillägg i en del och säger inte vilket pass det är. En plats faller bort en vecka när ingen av dess
 * egna rader når något pass, och inte när en av dem gör det (riggens eb4a6cb3: med två pass är Textsamtals pass 2
 * bänkbokspasset i vecka 6–8, där samtalspassets rader om veckans övriga pass inte når något pass, och sidan sa att pass 2,
 * Paren samtalar, föll bort varje vecka). Metodens stöd för antalet pass säger vad som byter plats.
 * Varje plats har metodens veckor där den faller bort och passets namn i dem (kort), och alla när den faller bort i varje
 * vecka (riggens 3fce094b: med två pass faller Textsamtals tredje pass bort i vecka 1–5 och samtalspasset i vecka 6–8, där
 * pass 2 är bänkbokspasset, och sidan sa att båda föll bort varje vecka). Med planens veckor (metodens veckor som planen har,
 * PlanVecka.innehall) gäller det de veckorna, och annars metodens alla.
 * @param {Metodplan} mp
 * @param {{ del?: string, kort?: string }[]} rader metodens rader i plan.passen, i samma ordning som mp.passen
 * @param {number} antal planens pass i veckan
 * @param {number[]} [planensVeckor] metodens veckor som planen har
 * @returns {{ plats: number, veckor: number[], kort?: string, alla: boolean }[]} platserna, 1 för veckans första
 */
export function bortfallnaPass(mp, rader, antal, planensVeckor) {
  const full = mp.takt.min;
  if (!(antal >= 1) || antal >= full) return [];
  const egna = (mp.passen ?? []).filter((x) => x.nar.typ === 'vecka' && 'plats' in x.nar && !rader[x.rad]?.del);
  const allaVeckor = Math.max(1, mp.period.enhet === 'veckor' ? mp.period.max ?? mp.period.min : Math.ceil(mp.period.min / Math.max(1, full)));
  const veckorna = [...new Set((planensVeckor ?? []).filter((v) => Number.isInteger(v) && v >= 1))].sort((a, b) => a - b);
  const iTur = veckorna.length ? veckorna : Array.from({ length: allaVeckor }, (_, i) => i + 1);
  const lage = (plats, n, vecka) => ({ plats, vecka, sistIVeckan: n >= 2 && plats === n });
  /** @type {Map<number, { veckor: number[], kort?: string }>} */
  const ut = new Map();
  for (const vecka of iTur) {
    const nas = (x) => Array.from({ length: antal }, (_, i) => i + 1).some((k) => passetTraffas(x.nar, lage(k, antal, vecka)));
    for (let plats = 1; plats <= full; plats++) {
      const platsens = egna.filter((x) => passetTraffas(x.nar, lage(plats, full, vecka)));
      if (!platsens.length || !platsens.every((x) => !nas(x))) continue;
      const forut = ut.get(plats) ?? { veckor: [] };
      forut.veckor.push(vecka);
      forut.kort ??= platsens.map((x) => rader[x.rad]?.kort).find(Boolean);
      ut.set(plats, forut);
    }
  }
  return [...ut].sort(([a], [b]) => a - b).map(([plats, v]) => ({ plats, veckor: v.veckor, ...(v.kort ? { kort: v.kort } : {}), alla: v.veckor.length === iTur.length }));
}
/**
 * Märket i veckornas översikt för passen som faller bort en vecka, med dagen och skälet: "Tor 24/12 (julafton) faller bort"
 * (Haiku som lärare inför 1.0, P3: "Ett pass faller bort" stod utan dag och skäl, som syntes först inne i veckan).
 * @param {{ datum: string, varfor: string, namn?: string }[]} bortfall
 */
export function bortfalletsMarke(bortfall) {
  const dagar = bortfall.map((b) => `${dagKort(b.datum)} (${b.varfor === 'helgdag' ? liten(b.namn ?? 'helgdag') : b.varfor === 'installt' ? 'inställt' : 'uppehåll'})`);
  return dagar.length ? `${uppraknat(dagar.map((d, i) => (i ? liten(d) : d)))} faller bort` : '';
}
/**
 * Det som faller bort en vecka när passen blir färre än de planerade, som på en röd dag: passens namn för platserna som
 * föll bort med de kvarvarande passen men inte med de planerade (bortfallnaPass), så att meningen säger vilket innehåll det
 * gäller (Haiku som lärare inför 1.0, P3: "ta det som föll bort i nästa pass" sa inte vad som föll bort).
 * @param {Metodplan} mp @param {{ del?: string, kort?: string }[]} rader @param {number} planerade @param {number} kvar
 * @param {number} vecka metodens vecka
 */
export function bortfalletsInnehall(mp, rader, planerade, kvar, vecka) {
  if (!(vecka >= 1) || !(kvar >= 1) || kvar >= planerade) return [];
  const fore = new Set(bortfallnaPass(mp, rader, planerade, [vecka]).map((x) => x.plats));
  return bortfallnaPass(mp, rader, kvar, [vecka]).filter((x) => !fore.has(x.plats) && x.kort).map((x) => /** @type {string} */ (x.kort));
}
/** Platserna som faller bort i någon av metodens veckor (bortfallnaPass). @param {Metodplan} mp @param {{ del?: string, kort?: string }[]} rader @param {number} antal */
export const bortfallnaPlatser = (mp, rader, antal) => bortfallnaPass(mp, rader, antal).map((x) => x.plats);
/** Metodens veckor som text, spann för veckor i följd: "vecka 1–5 och 9–16". @param {number[]} nr */
export function metodveckornasText(nr) {
  /** @type {[number, number][]} */
  const spann = [];
  for (const n of [...new Set(nr)].sort((a, b) => a - b)) { const sista = spann.at(-1); if (sista && n === sista[1] + 1) sista[1] = n; else spann.push([n, n]); }
  return `vecka ${uppraknat(spann.map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`)))}`;
}
/**
 * Meningen om passen som faller bort med färre dagar, en rot för sidans stöd under Dagar: en mening för pass som faller bort
 * i samma veckor, "varje vecka" när det gäller alla planens veckor, med passets namn ur metodens rader (bortfallnaPass), och
 * pass med samma namn ihop, "Veckans andra och tredje pass, Dagens kolumn". Tom när inget pass faller bort.
 * @param {Metodplan} mp @param {{ del?: string, kort?: string, nar?: string }[]} rader @param {number} antal
 * @param {number[]} [planensVeckor] metodens veckor som planen har
 */
export function bortfallnaPassensText(mp, rader, antal, planensVeckor) {
  const kortFor = (/** @type {{ plats: number, kort?: string }} */ x) => x.kort ?? rader.find((r) => r.kort && new RegExp(`^veckans ${ORDNINGSTAL[x.plats]}( pass)?$`, 'i').test(String(r.nar ?? '').trim()))?.kort;
  /** @type {Map<string, { plats: number, veckor: number[], kort?: string, alla: boolean }[]>} */
  const grupper = new Map();
  for (const x of bortfallnaPass(mp, rader, antal, planensVeckor)) { const k = x.alla ? 'alla' : x.veckor.join(); grupper.set(k, [...(grupper.get(k) ?? []), x]); }
  return [...grupper.values()].map((g) => {
    const kort = g.map(kortFor);
    const namn = g.length > 1 && kort.every((k) => k && k === kort[0]) ? `veckans ${uppraknat(g.map((x) => ORDNINGSTAL[x.plats]))} pass, ${kort[0]},`
      : uppraknat(g.map((x, i) => `veckans ${ORDNINGSTAL[x.plats]} pass${kort[i] ? `, ${kort[i]},` : ''}`));
    return `${stor(namn)} faller då bort ${g[0].alla ? 'varje vecka' : `i ${metodveckornasText(g[0].veckor)}`}.`;
  }).join(' ');
}

// ---------- Passet ----------
// Passet är metodens tidsschema, och de veckor då passet har andra delar eller tider står de som en variant i tidsschemat
// (sajtens K-515; Niclas 2026-10-25: "Kan det inte hämtas får du skapa en standard och en rot för en sak eller egenskap som
// sedan används av metoden som rot och för modulen som rot", och "se till att det blir enhetlig och inte handgrepp").
// Metodens sida och Word skriver varianten med variantensMening, lathunden och lektionskortet säger samma mening
// (varianternasFel), och planen och kalendern visar passet de veckorna med variantens delar (passetsBeskrivning).

/** En dels tid utan "min", som i passets rader och kalendern: "0–3". @param {string} tid */
export const delensTid = (tid) => utanFogar(tid).replace(/\s*min$/, '');
/**
 * En dels tid i planen, efter hur metoden säger passets tider: en plats i passet, "0–4", när delarna följer på varandra från
 * minut 0 (delarIFoljd), och annars delens längd med minuterna, "2 min" och "3–8 min", så att en längd inte läses som en
 * plats (verifieringen 2026-10-27, K-595: Kortskrivnings första pass sa "0–4 Boken" om minuten i passet och pass 2
 * "3–8 Skriv" om delens längd).
 * @param {string} tid
 * @param {{ tid: string }[]} delar passets delar, som avgör om tiderna är platser eller längder
 */
export const delensTidI = (tid, delar) => { const t = delensTid(tid); return delarIFoljd(delar) || !/\d$/.test(t) ? t : `${t} min`; };
/**
 * Delarnas tider i ett pass, lika i veckans ruta och i kalendern (svar-konsistens 2026-12-02: rutan sa klockslagen och
 * kalendern minuterna från start): klockslaget när läraren har satt passets tid och delarna följer på varandra från minut 0 och
 * fyller passet, "9.00", och annars som delensTidI.
 * @param {{ tid: string }[]} delar
 * @param {[string, string] | undefined} tid passets tid (passetsTid)
 * @param {number} [minuter] passets längd i planen när passet inte har någon tid (passetsMinuter)
 * Delarnas slut i minuter, och passets minuter när passet är längre än delarna, som ett pass på 45 minuter med metodens delar på
 * 30 (K-582), annars 0. Längden gäller också utan klockslag, så att ett pass på 30 minuter med delar på 20 säger det när läraren
 * inte har satt någon tid (K-851, K-646 d2: Gruppstärkande aktiviteters första pass slutade på 20 utan ett ord om resten).
 * @returns {{ klockslag: boolean, slut: number, langre: number, tidFor: (t: string) => string }}
 */
export function delarnasTider(delar, tid, minuter) {
  const slut = Math.max(0, ...delar.map((d) => minuterISpann(d.tid)?.till ?? 0));
  const passet = tid ? minuterMellan(tid) : minuter ?? 0, iFoljd = slut > 0 && delarIFoljd(delar), foljer = !!tid && iFoljd;
  const klockslag = foljer && passet === slut, langre = iFoljd && passet > slut ? passet : 0;
  return { klockslag, slut, langre, tidFor: (t) => { const f = /^(\d+)/.exec(t); return klockslag && tid && f ? tidText(plusMinuter(tid[0], Number(f[1]))) : delensTidI(t, delar); } };
}
/**
 * En variant som metodens sida, Word, lathunden och lektionskortet skriver den: "Vecka 1–3: passet är bara listan, med
 * modellering 0–3 minuter, körläsning 3–6, parläsning 6–14 och avslutning 14–15." En variant för passets längd ändrar bara
 * tiderna, så de står först och variantens text efter: "Ett pass på tio minuter: första läsningen 0–2 minuter, modellering
 * 2–4, läs igen 4–9 och avslutning 9–10. Då hinner du lyssna på varje elev om gruppen har högst fyra elever." En variant
 * utan text har bara tiderna.
 * @param {Variant} v
 */
export const variantensMening = (v) => {
  const delar = uppraknat(v.delar.map((x, i) => `${liten(x.fas)} ${delensTid(x.tid)}${i === 0 ? ' minuter' : ''}`));
  if (!v.text || variantensNar(v.nar)?.typ === 'minuter') return `${stor(v.nar)}: ${delar}.${v.text ? ` ${mening(stor(v.text))}` : ''}`;
  return `${stor(v.nar)}: ${liten(utanPunkt(v.text))}, med ${delar}.`;
};
/**
 * När en variant av passet gäller, ur variantens `nar` (riggens omgång 1 2026-10-26: Upprepad läsnings pass på tio
 * minuter och Högläsning i pars visning i veckans första pass hade sina tider i en mening): metodens veckor, "vecka 1–3",
 * passets längd, "ett pass på tio minuter", eller "en stund på tio minuter" i en metod som kallar passet stunden (riggens
 * förslag 2026-11-25, Relationell vägledning), och planens ord för passen (tolkaPassen), som "pass 2" och "veckans första
 * pass", också i vissa veckor, "veckans första pass i vecka 2–5" och "sista passet i vecka 5".
 * @param {unknown} text
 * @returns {VariantensNar | null}
 */
export function variantensNar(text) {
  if (typeof text !== 'string') return null;
  const t = somPass(text.replace(/⁠/g, '').trim().toLowerCase().replace(/\s+/g, ' '));
  let m = t.match(new RegExp(String.raw`^(?:(?:ett )?pass|(?:en )?stund) på (${talIRegex(1, 120)}) minuter$`, 'u'));
  if (m) { const n = talAv(m[1]); return n >= 1 ? { typ: 'minuter', minuter: n } : null; }
  m = t.match(/^(.+?) i (vecka .+)$/);
  if (m) {
    const p = tolkaPassen(m[1]), veckor = veckorI(m[2]);
    return p && veckor && (p.typ === 'vecka' || p.typ === 'sista') ? { ...p, veckor } : null;
  }
  return tolkaPassen(t);
}
/**
 * Varianten som gäller ett pass, den mest bestämda först (narensVikt), eller ingen: passets veckor, plats och nummer, och
 * sist passets längd.
 * @template {{ nar: string }} V
 * @param {V[] | undefined} varianter
 * @param {PassetsLage | undefined} lage passets läge (passetsLage), eller bara metodens vecka och passets minuter
 * @returns {V | undefined}
 */
export const variantenFor = (varianter, lage) => {
  if (!lage) return undefined;
  const traffar = (varianter ?? []).flatMap((v, i) => { const nar = variantensNar(v.nar); return nar && passetTraffas(nar, lage) ? [{ v, i, vikt: narensVikt(nar) }] : []; });
  return traffar.sort((a, b) => a.vikt - b.vikt || a.i - b.i)[0]?.v;
};
// Passets tider i löptext, som "modelleringen tar 0–3 minuter, körläsningen 3–6": minuter och ett spann som inte är veckor,
// pass, sidor eller nivåer.
const SPANN_AV_MINUTER = new RegExp(String.raw`(?<!\b(?:vecka|veckorna|pass|passen|sidan|sidorna|s\.|kapitel|nivå|nivåerna|lista|listorna)\s+)\b\d{1,2}${STRECK}\u2060?\d{1,2}\b`, 'iu');
const tiderILoptext = (t) => (/\bminut/i.test(t) || /\d\s*min\b/i.test(t)) && SPANN_AV_MINUTER.test(t);
/**
 * Felen i metodens tidsschema, för alla metoder: en variant vars när inte går att läsa, vars veckor går in i en annan
 * variants eller vars längd en annan variant eller tidsschemat själv redan har, en del som inte är en rad i tidsschemat,
 * delar som inte följer på varandra från minut 0 eller räcker längre än passet, en variant för passets längd vars delar inte
 * slutar på den längden, och passets tider i tidsschemats text och i raden efter tidsschemat, som ska stå som en variant
 * (riggens omgång 5 2026-10-26: Kompissamtals tider för samtal 1 stod i raden efter).
 * @param {{ tid?: string, tidsschema?: { text?: string, efter?: string, rader: { tid: string, fas: string }[], varianter?: Variant[] } }} d
 * @returns {string[]}
 */
export function tidsschematsFel(d) {
  // Tidsschemats form först, så att spärren säger raden som saknar tid, fas eller vad i stället för att stanna på den
  // (planensFormFel; metodfuzzen 2026-12-02).
  const form = planensFormFel(d).filter((x) => x.startsWith('tidsschema') || x.startsWith('Metoden'));
  if (form.length) return form;
  const fel = [];
  const t = d?.tidsschema;
  if (!t) return fel;
  const minuter = tidensMatt(d.tid ?? '').minuter;
  const schematsLangd = Math.max(0, ...t.rader.map((r) => minuterISpann(r.tid)?.till ?? 0));
  const spann = [], langder = new Set();
  for (const v of t.varianter ?? []) {
    const plats = `Tidsschemats variant "${v.nar}"`;
    const nar = variantensNar(v.nar);
    if (!nar) fel.push(`${plats} går inte att läsa. Skriv den som vecka 1–3, ett pass på tio minuter, pass 2, veckans första pass eller veckans första pass i vecka 2–5.`);
    else if (nar.typ === 'veckor') {
      if (spann.some((x) => nar.fran <= x.till && x.fran <= nar.till)) fel.push(`${plats} gäller veckor som en annan variant redan gäller.`);
      else spann.push(nar);
    } else if (nar.typ === 'minuter') {
      if (langder.has(nar.minuter)) fel.push(`${plats} gäller en längd som en annan variant redan gäller.`);
      else if (nar.minuter === schematsLangd) fel.push(`${plats} gäller samma längd som tidsschemats rader.`);
      langder.add(nar.minuter);
    }
    let forra = 0;
    for (const x of v.delar) {
      const m = minuterISpann(x.tid);
      if (!t.rader.some((r) => r.fas.toLowerCase() === x.fas.toLowerCase())) fel.push(`${plats} har delen ${x.fas}, som inte är en rad i tidsschemat. Delarna heter som tidsschemats rader, så att planen hittar vad läraren gör.`);
      if (!m || m.till <= m.fran) { fel.push(`${plats} har delen ${x.fas} med tiden "${x.tid}", som inte är ett spann av minuter. Skriv den som 0–3 min.`); continue; }
      if (m.fran !== forra) fel.push(`${plats}: delen ${x.fas} börjar på minut ${m.fran}, och delen före slutar på minut ${forra}. Delarna följer på varandra från minut 0.`);
      forra = m.till;
    }
    if (nar?.typ === 'minuter') { if (forra !== nar.minuter) fel.push(`${plats} har delar till minut ${forra}, men varianten gäller ett pass på ${nar.minuter} minuter.`); }
    else if (minuter !== undefined && forra > minuter) fel.push(`${plats} har delar till minut ${forra}, men faktarutans pass är ${minuter} minuter.`);
  }
  for (const [var_, text] of [['Tidsschemats text', t.text], ['Raden efter tidsschemat', t.efter]]) for (const m of meningarna(text)) if (tiderILoptext(m)) fel.push(`${var_} säger passets tider i en mening, "${m}". Skriv dem som en variant i tidsschema.varianter, så skriver metodens sida, Word och planen dem ur samma rot (METODER.md under Tidsschemats varianter).`);
  return fel;
}
/**
 * Felen i lathundens och lektionskortens texter för en metod med varianter: lathunden säger varje variant för vissa veckor
 * med variantensMening, eftersom passet ser ut så för alla de veckorna, och ingen text säger passets tider för vissa veckor
 * på eget sätt. En variant för passets längd eller för ett visst pass behöver inte stå i lathunden. Texterna är riggens, och
 * sajten ritar dem som de är, så bygget stannar på en egen mening i stället för att skriva om den.
 * @param {{ tidsschema?: { varianter?: Variant[] } }} d
 * @param {string[]} texter lathundens eller ett lektionskorts texter
 * @param {{ lathund?: boolean, var: string }} o
 * @returns {string[]}
 */
export function varianternasFel(d, texter, o) {
  // Ett tidsschema med fel form har redan sitt fel (planensFormFel i tidsschematsFel), och läses inte här.
  if (planensFormFel(d).some((x) => x.startsWith('tidsschema') || x.startsWith('Metoden'))) return [];
  const varianter = d.tidsschema?.varianter ?? [];
  const meningar = varianter.map(variantensMening);
  const fel = [];
  if (o.lathund) for (const v of varianter.filter((x) => variantensNar(x.nar)?.typ === 'veckor')) { const m = variantensMening(v); if (!texter.some((t) => t.includes(m))) fel.push(`${o.var} säger inte tidsschemats variant med standardens mening. Skriv "${m}" där lathunden säger hur passet ser ut de veckorna.`); }
  for (const t of texter) for (const s of meningarna(t)) if (/\bvecka\s+\d/i.test(s) && tiderILoptext(s) && !meningar.includes(s)) fel.push(`${o.var} säger passets tider för vissa veckor på eget sätt: "${s}". Skriv dem som en variant i metodens tidsschema, och säg varianten med standardens mening${meningar.length ? `: "${meningar.join('" och "')}"` : ''}.`);
  return fel;
}

/**
 * Delarna i ett pass med egen tabell, som Seriesamtals pass 1 och Boksamtalets bokval (riggens omgång 1 2026-10-26: tre
 * former av tabeller i Läsningens metoder, där planen bara läste Seriesamtals). En rad är en del med delens tid, delens namn
 * och vad som händer. Tiden och namnet står i var sin kolumn ("Delen" och "Tid") eller i samma cell ("Del", "Del och tid"
 * eller "Tid och del"), på två rader ("Varför vi ses" och "0–4 min") eller med en punkt emellan ("0–5 · Var är vi?").
 * Kolumnerna efter är delens text: den första är vad som händer, och de andra står med kolumnens namn, som "Du säger". En
 * rad utan minuter ("Före passet", "Dagen före") är förberedelsen. Null när tabellen inte är ett pass i delar, också när en
 * del saknar namn: då får metodens tabell namnen, som Boksamtalets bokval fick (Niclas samma dag: metoderna får förtydligas,
 * "tydligare passdelar"), så att planen visar tunna rader med delarnas namn. Delens namn kan också stå i en kolumn Steg,
 * som Berättelseramens Fortsättningspasset (K-553). Har tabellen en kolumn per pass, som Ordverkstads Pass 2 och 3, väljer
 * kolumn passets text, och de andra kolumnerna står inte med (K-575; Codex 2026-10-27: pass 3 fick pass 2:s text).
 * @param {{ kolumner: string[], rader?: unknown[][] }} t
 * @param {string} [kolumn] passets kolumn, när tabellen har en kolumn per pass
 * @returns {{ delar: TabellDel[], fore: { namn: string, nar: string, vad: string, mer: { etikett: string, text: string }[] }[] } | null}
 */
export function tabellensDelar(t, kolumn) {
  const k = t.kolumner.map((x) => x.trim().toLowerCase());
  const tidKol = k.indexOf('tid');
  const namnKol = k.findIndex((x) => x === 'del' || x === 'delen' || x === 'steg');
  const blandad = k.findIndex((x) => x === 'del och tid' || x === 'tid och del');
  // Tiden och namnet i samma cell: en kolumn som säger båda, eller en kolumn Del när tabellen inte har någon kolumn Tid.
  const samma = blandad >= 0 ? blandad : tidKol < 0 ? namnKol : -1;
  if (samma < 0 && tidKol < 0) return null;
  const alla = k.map((_, i) => i).filter((i) => i !== samma && i !== tidKol && i !== namnKol);
  const vald = kolumn === undefined ? -1 : k.indexOf(kolumn.trim().toLowerCase());
  if (kolumn !== undefined && !alla.includes(vald)) return null;
  const textKol = kolumn === undefined ? alla : [vald];
  if (!textKol.length) return null;
  const arTid = (s) => minuterISpann(s) !== null;
  /** @type {TabellDel[]} */
  const delar = [];
  const fore = [];
  let efter = '';
  for (const r of t.rader ?? []) {
    const cell = (i) => String(r[i] ?? '').trim();
    let tid, namn;
    if (samma >= 0) {
      const leden = cell(samma).split(/\n|\s+·\s+/).map((x) => x.trim()).filter(Boolean);
      tid = leden.find(arTid) ?? leden[1] ?? '';
      namn = leden.find((x) => x !== tid) ?? '';
    } else {
      tid = cell(tidKol);
      namn = namnKol >= 0 ? cell(namnKol) : '';
    }
    const [forsta, ...andra] = textKol;
    const vad = cell(forsta);
    const mer = andra.map((i) => ({ etikett: t.kolumner[i].trim(), text: cell(i) })).filter((x) => x.text);
    if (arTid(tid)) delar.push({ tid, fas: namn, vad, mer });
    // Efter delarna är raden Efter passet passets efter, och en annan rad hör inte till passet, som Värdeskapandes Ett
    // tredje pass, som en rad i planen hämtar för sig (K-585; modulens lista efter riggens leverans 2026-10-27: raderna stod
    // under Före passet).
    else if (delar.length) { if (/^efter passet\b/i.test(namn || tid)) efter = [vad, ...mer.map((x) => x.text)].filter(Boolean).join(' '); }
    else fore.push({ namn, nar: tid, vad, mer });
  }
  return delar.length && delar.every((x) => x.fas) ? { delar, fore, ...(efter ? { efter } : {}) } : null;
}

/**
 * Passets delar ur ett fält på veckans sida (plan.veckansPass, sajtens K-553; riggens förslag 2026-10-27: veckosidan säger
 * redan varje pass minut för minut, och tabeller hade upprepat den). En rad per del: "N–M min. Delens namn: det som händer."
 * Rader utan minuter före delarna är förberedelsen, en rad som börjar med "Efter passet." efter delarna är det läraren gör
 * efter passet, och en annan rad utan minuter efter en del hör till den delen. Null när
 * fältet inte har någon del med minuter och namn.
 * @param {unknown} text
 * @returns {{ delar: TabellDel[], fore: { namn: string, nar: string, vad: string, mer: { etikett: string, text: string }[] }[], efter?: string } | null}
 */
export function faltetsDelar(text) {
  const { slag, rader } = passetsSlag(text);
  /** @type {TabellDel[]} */
  const delar = [];
  const fore = [];
  let efter = '';
  for (const r of rader) {
    const m = r.match(/^(\d+)\s*[–—-]\s*(\d+)\s*min\.?\s+([^:]+?):\s*(.*)$/u);
    // En rad som börjar med "Efter passet." efter delarna är det läraren gör efter passet (riggen samma dag).
    const e = delar.length ? r.match(/^Efter passet\.\s*(.*)$/u) : null;
    // Delens text står för sig under delens namn, så den börjar med stor bokstav, som förberedelsen, fast fältet har liten
    // efter kolon: "Läs: läs mentortexten Kalaset högt" (K-851, K-593 d15; riggens leverans 2026-10-27, avsnitt 4, nr 15).
    if (m) delar.push({ tid: `${m[1]}–${m[2]} min`, fas: m[3].trim(), vad: stor(m[4].trim()), mer: [] });
    else if (e) efter = [efter, e[1].trim()].filter(Boolean).join(' ');
    // En rad före delarna som själv börjar med "Före passet." får inte etiketten två gånger (riggens leverans 2026-10-27).
    else if (!delar.length) fore.push({ namn: FORE_PASSET, nar: '', vad: stor(r.replace(/^Före passet\.\s*/u, '')), mer: [] });
    else if (efter) efter += ` ${r}`;
    else delar[delar.length - 1].vad += ` ${r}`;
  }
  return delar.length ? { delar, fore, ...(efter ? { efter } : {}), ...(slag ? { slag } : {}) } : null;
}

// Fältets rader, och passets slag när den första meningen är ett ord på -pass, som "Planeringspass." och "Läspass med
// barnen.": slaget är passets namn och inte en förberedelse (K-585; modulens lista efter riggens leverans 2026-10-27: pass 4
// visade "Före passet: Planeringspass.").
function passetsSlag(text) {
  const rader = utanFogar(text).split('\n').map((x) => x.trim()).filter(Boolean);
  const m = rader[0]?.match(/^(\p{Lu}\p{L}*pass(?:\s[^.]*)?)\.\s*(.*)$/u);
  if (!m) return { slag: '', rader };
  return { slag: m[1].trim(), rader: [...(m[2].trim() ? [m[2].trim()] : []), ...rader.slice(1)] };
}

/**
 * Ett fält "Pass N" som bara säger det som skiljer från passets tabell, utan minuter (Sagobokens skrivpass, K-585): den
 * första meningen är passets slag, resten av första raden och rader utan etikett står överst i passet, en rad "Delens namn:
 * …" står i passets del med det namnet (delnamn), och en annan rad med etikett, som "I sex steg: …", står med sin etikett.
 * Null när fältet har delar med minuter (faltetsDelar) eller ingen text.
 * @param {unknown} text
 * @param {string[]} delnamn passets delar, ur tidsschemat och passens tabeller
 */
export function faltetsSkillnader(text, delnamn) {
  if (faltetsDelar(text)) return null;
  const { slag, rader } = passetsSlag(text);
  if (!rader.length && !slag) return null;
  const namn = new Set(delnamn.map(delnyckel));
  const texter = [], iDelar = [], ovrigt = [];
  for (const r of rader) {
    const m = r.match(/^([^:]{2,40}):\s*(.+)$/u);
    // Texten står för sig i delen, med stor bokstav som delarnas (K-851, K-593 d15).
    if (m && namn.has(delnyckel(m[1]))) iDelar.push({ del: m[1].trim(), text: stor(m[2].trim()) });
    else if (m) ovrigt.push({ etikett: m[1].trim(), text: m[2].trim() });
    else texter.push(r);
  }
  return { slag, texter, iDelar, ovrigt };
}

/**
 * Metodens passnummer i en kurs, som veckosidans fält "Pass N" (K-553): (veckan − 1) × antalet pass i veckan + passets
 * plats i veckan. I metodens sista vecka är veckans sista pass kursens sista, också när veckan har färre pass, och en
 * period i pass räknar kursens pass som planens (K-585; modulens lista efter riggens leverans 2026-10-27: Ordverkstads
 * tidning föll bort när juldagen tog ett pass i vecka 8, och Berättelseramen med tre pass i veckan visade pass 8 som
 * planens pass 11). Null när passets vecka saknas.
 * @param {Plan} plan @param {number} takt metodens antal pass i veckan @param {Pass} p
 * @param {number} [veckor] metodens veckor, så att den sista veckan slutar med kursens sista pass
 */
export function kursensPassnummer(plan, takt, p, veckor) {
  if (plan.enhet === 'pass') return p.nr;
  const v = plan.veckor[p.vecka - 1];
  const { plats } = passetsLage(plan, p);
  if (!v || !plats) return null;
  if (veckor && v.innehall === veckor && plats === veckansPass(plan, v).length) return veckor * takt;
  return (v.innehall - 1) * takt + plats;
}

/**
 * Ett pass som sidan och kalendern visar det, en rot för båda (sajtens K-515: kalendern visade både rollens tider och
 * tidsschemats delar för samma pass, eftersom sidan och kalendern valde delarna var för sig). Rollerna står den mest
 * bestämda först. Passets namn är den första rollens korta namn, eller en rolls ord före kolon, och rollernas texter står
 * utan namnet när det är deras början. Delarna är den första rollens tabell (Seriesamtals pass 1), annars tidsschemats
 * variant för passet (variantenFor: Läslistors vecka 1–3, där passet bara är listan, Högläsning i pars visning och
 * Upprepad läsnings pass på tio minuter), och annars tidsschemats. En tabell är passets egen ordning, så då gäller inte
 * tidsschemats förberedelse och fraser (egenOrdning); en variant är samma pass med andra tider, så där gäller de, och
 * variantens text står först bland texterna. En roll har sin egen text, ett citat ur metoden, och raden ur metodens tabell
 * som den hämtar sin text ur, med kolumnens namn som etikett (K-520). Ett kortare pass har variantens rubrik. En roll med
 * del står i den delen (forst), eller i förberedelsen när delen är Före passet (foreForst), och med istallet i stället för
 * delens vanliga text, tabellens andra kolumner och fraserna; utanDel är delarna som passet inte har.
 * @template {{ tid: string, fas: string, vad: string }} D
 * @param {{ text?: string, rad?: { kolumn: string, text: string }[], veckor?: Record<string, { kolumn: string, text: string }[]>, kort?: string, utanTidsschema?: boolean, del?: string, istallet?: boolean, tabell?: { namn: string, adress: string, kolumn?: string, delar?: D[], fore?: { namn: string, nar: string, vad: string }[] } }[]} roller
 * @param {{ delar: D[], fore?: string, varianter?: (Variant & { delar: D[] })[] } | undefined} passet passet ur tidsschemat
 * @param {PassetsLage} [lage] passets läge i planen (passetsLage), med passets minuter
 */
export function passetsBeskrivning(roller, passet, lage) {
  const namnet = (r) => r.kort ?? (r.text && /^[^:]{3,30}:/.test(r.text) ? forstaLedet(r.text) : '');
  const utanNamnet = (r) => (r.kort && r.text.toLowerCase().startsWith(`${r.kort.toLowerCase()}:`) ? stor(r.text.slice(r.kort.length + 1).trim()) : r.text);
  const tabell = roller.find((r) => r.tabell?.delar?.length)?.tabell;
  // Ett pass som metoden beskriver med ord och inte med tidsschemats delar, som mötet hos de yngre i Högläsning i par.
  const utan = roller.some((r) => r.utanTidsschema);
  const variant = tabell || utan ? undefined : variantenFor(passet?.varianter, lage);
  /** @type {{ etikett: string, text: string }[]} */
  // Variantens text står först bland passets texter, utom för ett kortare pass, där den står under passets rubrik.
  // En roll med veckans rad (rollensVeckor) visar passets veckas celler.
  const kortare = !!variant && variantensNar(variant.nar)?.typ === 'minuter';
  const raden = (r) => (r.veckor ? r.veckor[String(lage?.vecka)] ?? [] : r.rad ?? []);
  const innehall = (r) => [...(r.text ? [{ etikett: '', text: utanNamnet(r) }] : []), ...raden(r).map((c) => ({ etikett: c.kolumn, text: c.text }))];
  // En rad med del står i passets del och inte överst: först i delen, och med istallet i stället för delens vanliga text och
  // fraser (Rimligheten 2026-10-26: veckans rad stod överst i passet, och delen under sa emot den, som Bråkkursens sista
  // bråk och Läslistors rader i vecka 6). Före passet är förberedelsen. En rad vars del passet inte har står överst.
  const grund = utan ? [] : tabell?.delar ?? variant?.delar ?? passet?.delar ?? [];
  const placerade = new Set();
  const iDelen = (fas) => roller.filter((r) => !!r.del && delnyckel(r.del) === delnyckel(fas));
  const medRader = grund.map((d) => {
    const rr = iDelen(d.fas);
    if (!rr.length) return d;
    rr.forEach((r) => placerade.add(r));
    // En rad med sist står efter delens text, som en fråga som ställs när delen är gjord (K-596: Kortskrivnings fråga i
    // Dela stod före eleverna delade).
    const forst = rr.filter((r) => !r.sist).flatMap(innehall);
    const sist = rr.filter((r) => r.sist).flatMap(innehall);
    const ut = { ...d, forst, ...(sist.length ? { sist } : {}) };
    return rr.some((r) => r.istallet) ? { ...ut, vad: '', mer: [], istallet: true } : ut;
  });
  // Utan rader i delarna är delarna tidsschemats, variantens eller tabellens egna.
  const delar = medRader.every((d, i) => d === grund[i]) ? grund : medRader;
  const foreRoller = utan ? [] : iDelen(FORE_PASSET);
  foreRoller.forEach((r) => placerade.add(r));
  const efterRoller = iDelen(EFTER_PASSET);
  efterRoller.forEach((r) => placerade.add(r));
  const foreIstallet = foreRoller.some((r) => r.istallet);
  const texter = [...(variant?.text && !kortare ? [{ etikett: '', text: variant.text }] : []), ...roller.filter((r) => !placerade.has(r)).flatMap(innehall)];
  return {
    namn: roller.map(namnet).find(Boolean) ?? '',
    texter,
    delar,
    egenOrdning: !!tabell || utan,
    // Ett pass ur veckans fält utan egen förberedelse får tidsschemats (riggen 2026-10-27, K-553).
    fore: (tabell && !(tabell.sida && !tabell.fore?.length)) || utan || foreIstallet ? undefined : passet?.fore,
    foreRader: foreIstallet ? [] : tabell?.fore ?? [],
    ...(foreRoller.length ? { foreForst: foreRoller.flatMap(innehall) } : {}),
    ...(efterRoller.length ? { efterForst: efterRoller.flatMap(innehall), ...(efterRoller.some((r) => r.istallet) ? { efterIstallet: true } : {}) } : {}),
    utanDel: roller.filter((r) => r.del && !placerade.has(r)).map((r) => r.del),
    // Tabellen med passets delar går före en tabell som bara säger var passet står (Rimligheten 2026-10-27).
    tabell: tabell ?? roller.find((r) => r.tabell)?.tabell,
    // Ett kortare pass har variantens rubrik, "Ett pass på tio minuter", i stället för tidsschemats (Codex 2026-10-26).
    ...(kortare ? { rubrik: stor(variant.nar), ...(variant.text ? { variantText: variant.text } : {}) } : {}),
  };
}

/**
 * Ligger veckan efter metodens progression? En plan som är längre än progressionen, som efter Förläng insatsen eller med fler
 * veckor än stegen som är kvar i en stege som börjar högre upp, har veckor som metoden inte har något eget fokus för. En rot
 * för veckan, planens ruta och veckans namn, så att planen säger det där läraren står i stället för att tiga (Planera 1.0, M7;
 * sajtens K-538, K-581 och K-829: Veckans fokus och Det du gör var tomma i veckorna efter progressionen). En progression vars
 * sista rad saknar slut, som "7 till det sista", har ingen vecka efter sig.
 * @param {Metodplan} mp
 * @param {PlanVecka} v
 */
export function efterProgressionen(mp, v) {
  if (mp.stegEnhet !== 'veckor' || (v.steg !== null && v.steg !== undefined)) return false;
  const steg = mp.steg.filter((s) => !s.efter);
  return steg.length > 0 && steg.every((s) => s.till !== undefined) && v.innehall > Math.max(...steg.map((s) => /** @type {number} */ (s.till)));
}
/**
 * Det planen säger om veckorna efter metodens progression (efterProgressionen): i planens ruta hur många de är, och i veckan
 * att progressionen är slut. Planen skriver inget innehåll som metoden inte har; veckan visar metodens egen regel för beslutet
 * efter insatsen under meningen, där metoden säger vad en period till innehåller.
 * @param {number} [antal] veckorna efter progressionen i planen, till planens ruta; utan antal veckans mening
 */
export const efterProgressionenText = (antal) => (antal === undefined ? 'Metodens progression är slut, så veckan har inget eget fokus i metoden.' : antal > 0 ? `Planen är längre än metodens progression, så ${veckorText(antal)} har inget eget fokus i metoden.` : '');
/**
 * Längderna att välja i en plan som börjar högre upp i en stege (val.borja): bara de som ryms i stegen som är kvar, så att
 * planen inte bjuder på veckor som metoden inte har något för (Planera 1.0, M8, användbarheten: Upprepad läsning med Börja på
 * Draken visade 2, 6, 7 och 8 veckor under "Metoden: sex till åtta veckor", och med 6 hade vecka 3 till 6 ingen text). Från
 * första steget gäller metodens längder som de står.
 * @param {Metodplan} mp
 * @param {number[]} langder metodens längder, som knapparna visar dem
 * @param {number} [borja]
 * @returns {number[]}
 */
export function langderFranSteget(mp, langder, borja = 1) {
  if (!(borja > 1) || mp.stegEnhet !== 'veckor' || mp.period.enhet !== 'veckor' || !mp.steg.length) return langder;
  const kvar = forvaldLangd(mp, borja);
  return langder.filter((n) => n <= kvar);
}
/**
 * Progressionens steg som planen inte når: steg som börjar efter planens sista vecka (eller pass), med de steg som görs vid
 * behov för sig. Det som kommer efter insatsen räknas inte. Planen säger till, så att en kortare plan inte tyst tappar ett
 * steg (de kalla testarna 2026-10-24: sex veckor nådde inte Läslista 6).
 * @param {Metodplan} mp
 * @param {Plan} plan
 * @returns {{ rad: number, fran: number, vidBehov: boolean }[]}
 */
/**
 * Det som planen börjar på i en stege och har kvar därifrån, i beskedet efter Börja på och under Antal veckor, så att längden som
 * ett senare steg ger syns som metodens, och inte som ett val bland dess längder (K-528; användbarhetsprovet inför 1.0: Antal
 * veckor visade 2 bland metodens 6, 7 och 8 utan att säga varför). Från första steget säger den bara steget.
 * @param {Metodplan} mp
 * @param {number} borja steget planen börjar på, som progressionens första vecka
 * @param {string} steget stegets namn
 */
export const borjansText = (mp, borja, steget) => `Planen börjar på ${steget}${borja > 1 ? ` och har ${veckorText(forvaldLangd(mp, borja))} kvar i metoden` : ''}.`;
export function stegUtanfor(mp, plan) {
  const sista = mp.stegEnhet === 'pass' ? hogstaPassnr(plan) : Math.max(0, ...plan.veckor.map((v) => v.innehall));
  // Ett steg som en vecka eller ett pass har fått räknas som nått, också den sista raden som plan.sistaRaden ger planens
  // sista vecka (den kalla testaren 2026-10-27, K-572: översikten sa att sex veckor inte når Du gör själv).
  const tagna = new Set(mp.stegEnhet === 'pass' ? plan.pass.map((p) => p.steg) : plan.veckor.map((v) => v.steg));
  return mp.steg.filter((s) => !s.efter && s.fran > sista && !tagna.has(s.rad)).map((s) => ({ rad: s.rad, fran: s.fran, vidBehov: s.vidBehov }));
}
/**
 * Hur länge varje steg varar, i en mening till valet Börja på, ur progressionens veckor: "Planen tar sedan ett steg i
 * veckan." eller "Planen tar sedan ett steg varannan vecka.". Tom när stegen är olika långa eller när en rad saknar sitt
 * slut, så att meningen aldrig säger en takt som metoden inte har (Samma sak överallt inför lanseringen, E3: Problemlösnings
 * steg är två veckor, och Börja på sa ett steg i veckan).
 * @param {{ vecka: string }[]} rader progressionens rader
 */
export function stegensTakt(rader) {
  const steg = rader.map((r) => tolkaSteg(r.vecka)).filter((x) => x && !x.efter);
  const langder = [...new Set(steg.map((x) => (x && x.till !== undefined ? x.till - x.fran + 1 : 0)))];
  if (!steg.length || langder.length !== 1 || !langder[0]) return '';
  const n = langder[0];
  return `Planen tar sedan ett steg ${n === 1 ? 'i veckan' : n === 2 ? 'varannan vecka' : `var ${ORDNINGSTAL[n] ?? `${n}:e`} vecka`}.`;
}
// Mellan ledet och stegets korta namn, i stegetsNamnIPlanen och stegetsInnehall.
const LEDETS_SKILJE = ' · ';
/**
 * Stegets namn, ett och samma i Börja på, planens lista, veckan och pdf:erna: ledet som metoden kallar steget, som "Vi gör",
 * före stegets korta namn, så att utvärderingens "ni börjar i ledet Vi gör" och veckans rubrik har ett namn som Börja på och
 * listan har (Samma sak överallt inför lanseringen, E4). Utan led står det korta namnet ensamt. Raden Eleven arbetar med, i
 * texten till åtgärdsprogrammet och i pdf:ens Innehållet i insatsen, säger stegets innehåll utan ledet (stegetsInnehall).
 * @param {{ led?: string }} r progressionens rad
 * @param {string} kort stegets korta namn: rubriken, kursveckans titel eller fokus första mening
 */
export const stegetsNamnIPlanen = (r, kort) => { const led = String(r.led ?? '').trim(); return led && kort !== led ? `${led}${LEDETS_SKILJE}${kort}` : kort || led; };
/**
 * Stegets innehåll utan ledet, för raden Eleven arbetar med i texten till åtgärdsprogrammet och sammanställningens pdf: raden
 * säger vad eleven arbetar med, och ledet, som Jag gör och Vi gör, säger hur läraren och eleverna delar på arbetet, med
 * lärarens ord (verifieringen 2 inför lanseringen: "Eleven arbetar med: Jag gör · Paren berättar …", där Jag gör är läraren).
 * Planens andra vyer har ledet först (stegetsNamnIPlanen). Ett steg som bara har ledet till namn behåller det.
 * @param {{ led?: string, kort: string }} r progressionens rad, med stegets namn i planen (kort)
 */
export const stegetsInnehall = (r) => { const led = String(r.led ?? '').trim(), namn = String(r.kort ?? ''); return led && namn.startsWith(`${led}${LEDETS_SKILJE}`) ? namn.slice(led.length + LEDETS_SKILJE.length) : namn; };

/** Planens vecka för ett datum: veckan datumet ligger i, nästa vecka före start, och sista veckan efter slutet. @param {Plan} plan @param {string} datum */
export function veckanFor(plan, datum) {
  if (!plan.veckor.length) return null;
  const v = plan.veckor.find((x) => datum >= x.mandag && datum <= skolveckan(x.mandag).sondag);
  if (v) return v;
  return datum < plan.veckor[0].mandag ? plan.veckor[0] : plan.veckor.find((x) => x.mandag > datum) ?? plan.veckor[plan.veckor.length - 1];
}
/**
 * Veckan läraren är i, som remsan, märket Den här veckan och diagrammet under Räkna veckan märker den: veckanFor, till och med
 * söndagen, och ingen när planens sista vecka har varit (svar-rot-fable 2026-12-02, nr 4: diagrammet räknade själv veckan efter
 * fredagen, så att remsan och diagrammet märkte olika veckor på lördagen och söndagen).
 * @param {Plan} plan
 * @param {string} idag
 */
export const veckanNu = (plan, idag) => { const sista = plan.veckor[plan.veckor.length - 1]; return sista && idag <= skolveckan(sista.mandag).sondag ? veckanFor(plan, idag) : null; };
/** Nästa pass från och med ett datum, eller inget när planen är slut. @param {Plan} plan @param {string} datum */
export const nastaPass = (plan, datum) => iDatumordning(plan.pass).find((p) => p.datum >= datum) ?? null;
/**
 * Nästa pass som inte är bockat, från och med ett datum, och de bockade före det. Ett pass som läraren redan har bockat är
 * gjort, också ett som bockades i förväg samma vecka, så nästa pass är passet efter (användbarhetsprovet 2026-10-25: rutan
 * stod kvar på dagens pass efter bocken).
 * @param {Plan} plan
 * @param {string} datum
 * @param {(p: Pass) => boolean} gjort
 * @returns {{ pass: Pass | null, bockade: Pass[] }}
 */
export function nastaObockade(plan, datum, gjort) {
  const fran = iDatumordning(plan.pass).filter((p) => p.datum >= datum);
  const i = fran.findIndex((p) => !gjort(p));
  return { pass: i === -1 ? null : fran[i], bockade: i === -1 ? fran : fran.slice(0, i) };
}

// ---------- Länken ----------

/**
 * Planens största längd, i veckor eller pass, både i länken och när läraren förlänger, så att en förlängd plan alltid går
 * att läsa (Codex 2026-10-24: en plan som förlängdes förbi gränsen i länken föll tillbaka till förvalen).
 */
export const LANGSTA = 200;

/**
 * Veckornas lektioner i en serie (K-551): förmågans nummer för varje vecka i planen, i ordning, och 0 för en vecka utan
 * vald lektion. Ett värde som inte är ett heltal från 0 till 99 blir 0, och nollorna sist tas bort, så att samma val ger
 * samma länk.
 * @param {unknown} lektioner
 * @returns {number[]}
 */
/**
 * Veckornas lektioner efter en ändring som flyttar veckorna, som en ny start eller ett lov, när något redan är infört:
 * varje vald lektion följer sin veckas måndag, där skattningen och resultaten är sparade, så att en skattning står kvar mot
 * samma lektions mål (Codex 2026-10-27: Räkna ljuds femma blev Rims när starten flyttades en vecka). En vecka som faller ur
 * planen minns sin lektion (minne, efter måndag), så att lektionen kommer tillbaka med veckan, som bockarna och
 * skattningarna gör (verifieringen samma natt: två flyttar i rad tappade Första ljudet). En vecka som planen aldrig har haft
 * har ingen lektion, så att läraren väljer den.
 * @param {Plan} fore planen före ändringen
 * @param {Plan} efter planen efter ändringen
 * @param {number[]} lektioner veckornas lektioner i planen före ändringen
 * @param {Record<string, number>} [minne] lektionerna efter måndag för veckor som har fallit ur planen
 * @returns {{ lektioner: number[], minne: Record<string, number> }}
 */
export function lektionernaPaVeckorna(fore, efter, lektioner, minne = {}) {
  /** @type {Record<string, number>} */
  const ny = { ...minne };
  for (const v of fore.veckor) { const l = lektioner[v.nr - 1] ?? 0; if (l) ny[v.mandag] = l; else delete ny[v.mandag]; }
  return { lektioner: rentaLektioner(efter.veckor.map((v) => ny[v.mandag] ?? 0)), minne: ny };
}

export function rentaLektioner(lektioner) {
  if (!Array.isArray(lektioner)) return [];
  const ut = lektioner.slice(0, 2 * LANGSTA).map((x) => (Number.isInteger(x) && x >= 0 && x <= 99 ? x : 0));
  while (ut.length && !ut[ut.length - 1]) ut.pop();
  return ut;
}

/**
 * Bytet av en veckas lektion i en serie (sajtens K-803; Niclas 2026-11-16: "varje vecka ska alltid skattas, och om man
 * byter lektion ska nya skattningen gälla den lektionen"). Veckans lektion byts, och veckans skattning står kvar och gäller
 * den nya lektionen: skattningen är sparad på veckans måndag och lektionen på veckans nummer, så sammanställningen och
 * planens förslag läser den mot den lektion som veckan har nu. Förut togs skattningen bort vid bytet (Codex 2026-10-27), och
 * en lärare som valde lektion i en vecka som redan var skattad tappade veckans skattningar. skattad säger om veckan hade en
 * skattning när lektionen byttes, så att beskedet ber läraren se över den mot den nya lektionens mål.
 * @param {unknown} lektioner veckornas lektioner före bytet
 * @param {number} vecka veckans nummer i planen, från 1
 * @param {number} nr den nya lektionens nummer, eller 0
 * @param {Record<string, unknown> | undefined} veckansSkattning veckans skattningar, efter elev eller för gruppen
 * @returns {{ lektioner: number[], bytt: boolean, skattad: boolean }}
 */
export function bytVeckansLektion(lektioner, vecka, nr, veckansSkattning) {
  const k = rentaLektioner(lektioner);
  while (k.length < vecka) k.push(0);
  const bytt = k[vecka - 1] !== nr;
  k[vecka - 1] = nr;
  const skattad = bytt && Object.values(veckansSkattning ?? {}).some((x) => typeof x === 'number');
  return { lektioner: rentaLektioner(k), bytt, skattad };
}

/**
 * Beskedet efter bytet av en veckas lektion (bytVeckansLektion): veckan och lektionen, och när veckan var skattad att
 * skattningen står kvar och gäller lektionen nu, så att läraren ser över den mot lektionens mål.
 * @param {string} veckan veckans namn, som "Vecka 3"
 * @param {string} lektionen lektionens namn
 * @param {boolean} skattad
 * @returns {string}
 */
export const lektionsbytetsBesked = (veckan, lektionen, skattad) => `${veckan} tar ${lektionen}.${skattad ? ' Veckans skattning står kvar och gäller nu den här lektionen. Ändra den om någon ligger annorlunda mot lektionens mål.' : ''}`;

/**
 * Valen som länk: allt som avgör planen, lärarens eget mål när det finns och planens id, men aldrig gruppens eller
 * elevernas namn. Länken står efter # och skickas därför aldrig till servern eller till besöksstatistiken.
 * @param {Val} val
 * @param {{ id?: string, visa?: number | 'fore' | 'efter' }} [extra]
 */
export function kodaVal(val, extra = {}) {
  const delar = [`s=${val.start}`, `d=${[...val.dagar].sort().join('')}`, `l=${val.langd}`];
  // Planens första vecka efter regeln före Planera 1.0, i en plan som en äldre version har sparat (medForstaVeckanSomFore).
  if (arDatum(val.forsta)) delar.push(`fv=${val.forsta}`);
  if (val.niva) delar.push(`n=${val.niva}`);
  if (val.version) delar.push(`ver=${val.version}`);
  const lektioner = rentaLektioner(val.lektioner);
  if (lektioner.length) delar.push(`k=${lektioner.join('.')}`);
  if (val.borja && val.borja > 1) delar.push(`b=${val.borja}`);
  if (val.minuter) delar.push(`m=${val.minuter}`);
  if (val.lov?.length) delar.push(`lov=${[...val.lov].sort().join('.')}`);
  if (val.upprepa?.length) delar.push(`u=${[...val.upprepa].sort((a, b) => a - b).join('.')}`);
  const f = Object.entries(val.flytta ?? {}).filter(([a, b]) => arDatum(a) && arDatum(b)).sort();
  if (f.length) delar.push(`f=${f.map(([a, b]) => `${a}~${b}`).join('.')}`);
  if (val.stryk?.length) delar.push(`x=${[...val.stryk].sort().join('.')}`);
  // Förlängningens uppehåll, veckorna och dagarna som hade varit (forlangdaVal).
  if (val.uppehall?.length) delar.push(`up=${[...val.uppehall].sort().join('.')}`);
  // Veckodagarnas tider och passens egna, "1-0920-1000" och "2026-11-10-0915-0945" (tiderILanken).
  const tider = tiderILanken(rentaTider(val.tider)), passtider = tiderILanken(rentaPasstider(val.passtider));
  if (tider) delar.push(`t=${tider}`);
  if (passtider) delar.push(`pt=${passtider}`);
  if (val.mal) delar.push(`mal=${encodeURIComponent(val.mal)}`);
  if (val.mitt) delar.push(`a=${val.mitt}`);
  if (val.slut) delar.push(`e=${val.slut}`);
  const fore = rentaFore(val.fore);
  if (fore.length) delar.push(`db=${fore.map((f) => `${f.till}~${f.dagar.join('')}${f.tak ? 't' : ''}${f.fasta ? `~${Object.entries(f.fasta).map(([d, nr]) => `${d}!${nr}`).join(',')}` : ''}`).join('.')}`);
  if (extra.id) delar.push(`p=${extra.id}`);
  if (extra.visa) delar.push(`v=${extra.visa}`);
  return delar.join('&');
}

/**
 * Valen ur en länk, eller null när länken inte är en plan. Ett värde som inte går att läsa tas bort, så att en trasig
 * länk aldrig ger en felaktig plan.
 * @param {string} hash
 * @returns {{ val: Val, id?: string, visa?: number | 'fore' | 'efter' } | null}
 */
export function lasVal(hash) {
  const p = new URLSearchParams(String(hash ?? '').replace(/^#/, ''));
  const start = p.get('s');
  const dagar = [...new Set((p.get('d') ?? '').split('').map(Number).filter((x) => x >= 1 && x <= 5))].sort();
  const langd = Number(p.get('l'));
  // Datumet inom åren som sidans fält tar emot, så att en länk aldrig ger en plan som inte går att räkna (Codex 2026-10-24).
  if (!arStartdatum(start) || !dagar.length || !Number.isInteger(langd) || langd < 1 || langd > LANGSTA) return null;
  const punkter = (k) => (p.get(k) ?? '').split('.').filter(Boolean);
  const niva = p.get('n') ?? '';
  const version = p.get('ver') ?? '';
  const borja = Number(p.get('b'));
  const minuter = Number(p.get('m'));
  const id = p.get('p') ?? '';
  // Vyn som länken öppnar: en vecka i planen, Före första passet eller Efter insatsen.
  const visa = p.get('v') === 'fore' || p.get('v') === 'efter' ? /** @type {'fore' | 'efter'} */ (p.get('v')) : Number(p.get('v'));
  const mal = rentMal(p.get('mal'));
  const mitt = Number(p.get('a'));
  // Planens första vecka efter regeln före Planera 1.0 (medForstaVeckanSomFore).
  const forsta = p.get('fv') ?? '';
  // Slutet är platsen för insatsens sista pass, "v3d3", och i en länk från före Planera 1.0 passets nummer (passetsPlats).
  const slut = arPlats(p.get('e')) ? /** @type {string} */ (p.get('e')) : Number(p.get('e'));
  // Veckodagarnas tider och ett enskilt pass tid: dagen eller passets dag, början och slut (tiderUrLanken).
  const tider = rentaTider(tiderUrLanken(punkter('t')));
  const passtider = rentaPasstider(tiderUrLanken(punkter('pt')));
  // Dagarna före ett byte av dagar mitt i insatsen: bytets dag och dagarna före, "2026-11-26~24".
  const fore = rentaFore(punkter('db').map((x) => x.split('~')).map(([till, d, f]) => ({ till, dagar: String(d ?? '').split('').map(Number), ...(String(d ?? '').endsWith('t') ? { tak: true } : {}), fasta: Object.fromEntries(String(f ?? '').split(',').filter(Boolean).map((x) => x.split('!')).map(([dag, nr]) => [dag, Number(nr)])) })));
  /** @type {Val} */
  const val = {
    start, dagar, langd,
    lov: punkter('lov').filter((x) => /^\d{4}-\d{2}$/.test(x)),
    // En upprepad vecka är metodens vecka, inom planens veckor räknat från veckan planen börjar på.
    upprepa: punkter('u').map(Number).filter((x) => Number.isInteger(x) && x >= 1 && x < (Number.isInteger(borja) && borja > 1 ? borja : 1) + langd),
    flytta: Object.fromEntries(punkter('f').map((x) => x.split('~')).filter(([a, b]) => arDatum(a) && arDatum(b))),
    stryk: punkter('x').filter(arDatum),
    // Förlängningens uppehåll: veckorna, som lovet, och dagarna, som de inställda passen.
    ...(punkter('up').some((x) => /^\d{4}-\d{2}$/.test(x) || arDatum(x)) ? { uppehall: punkter('up').filter((x) => /^\d{4}-\d{2}$/.test(x) || arDatum(x)) } : {}),
    ...(/^[a-z0-9-]{1,30}$/.test(niva) ? { niva } : {}),
    ...(/^[a-z0-9-]{1,40}$/.test(version) ? { version } : {}),
    ...(rentaLektioner(punkter('k').map(Number)).length ? { lektioner: rentaLektioner(punkter('k').map(Number)) } : {}),
    ...(Number.isInteger(borja) && borja > 1 && borja <= LANGSTA ? { borja } : {}),
    ...(Number.isInteger(minuter) && minuter >= 5 && minuter <= 240 ? { minuter } : {}),
    ...(Object.keys(tider).length ? { tider } : {}),
    ...(Object.keys(passtider).length ? { passtider } : {}),
    ...(mal ? { mal } : {}),
    ...(Number.isInteger(mitt) && mitt >= 1 && mitt <= LANGSTA ? { mitt } : {}),
    ...(arPlats(slut) || (Number.isInteger(slut) && /** @type {number} */ (slut) >= 1 && /** @type {number} */ (slut) <= 999) ? { slut } : {}),
    ...(fore.length ? { fore } : {}),
    ...(arDatum(forsta) ? { forsta } : {}),
  };
  return { val, ...(/^[a-z0-9]{4,12}$/.test(id) ? { id } : {}), ...(visa === 'fore' || visa === 'efter' || (Number.isInteger(visa) && /** @type {number} */ (visa) >= 1 && /** @type {number} */ (visa) <= 2 * LANGSTA) ? { visa } : {}) };
}

/**
 * Passens tider som läraren har satt (Niclas 2026-10-24: "kan de lägga in ex 0920 till 1000 på passet?"): en början och
 * ett slut för varje veckodag, som "09:20" och "10:00". En tid som inte går att läsa, eller som slutar innan den börjar,
 * tas bort.
 * @param {unknown} tider
 * @returns {Record<string, [string, string]>}
 */
export const rentaTider = (tider) => rentaTidpar(tider, (d) => /^[1-5]$/.test(d));
/**
 * Tiderna för enskilda pass, som läraren sätter när ett pass flyttas eller får en annan tid (Niclas 2026-10-28: "Vid flytta
 * pass. Ska man inte kunna byta tid också på passet om önskas?", och "Viktigt att det bara blir det pass man ändrar"):
 * passets dag innan det flyttades, som flyttens och den inställdas nyckel, och en början och ett slut. En tid som inte går
 * att läsa tas bort.
 * @param {unknown} passtider
 * @returns {Record<string, [string, string]>}
 */
export const rentaPasstider = (passtider) => rentaTidpar(passtider, arDatum);
/**
 * Passets egen tid, när den hör till just det passet: passets dag och plats i planen, så att ett lov eller en ny start som
 * lägger ett annat pass på dagen aldrig ger det passet tiden (Codex 2026-10-28). Platsen är passet självt, så tiden står
 * kvar när ett pass före det ställs in eller en dag läggs till mitt i insatsen (passetsPlats; Planera 1.0, M1 och M2: tiden
 * krävde passets nummer, som räknas om). En tid ur en äldre plan bär passets nummer och läses som förut.
 * @param {Val} val @param {Pass} p
 * @returns {[string, string] | undefined}
 */
export const passetsEgenTid = (val, p) => { const t = rentaPasstider(val.passtider)[passetsDag(p)]; return t && (arPlats(t[2]) ? t[2] === passetsPlats(p) : t[2] === p.nr) ? [t[0], t[1]] : undefined; };
/**
 * Tider med en nyckel, veckodagen eller passets dag, och en början och ett slut, för ett enskilt pass också passets plats,
 * eller passets nummer ur en äldre plan: det som inte går att läsa, och en tid som slutar innan den börjar, tas bort.
 * @param {unknown} tider @param {(d: string) => boolean} nyckel
 * @returns {Record<string, [string, string] | [string, string, number | string]>}
 */
function rentaTidpar(tider, nyckel) {
  const klocka = (s) => (typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s) ? s : null);
  /** @type {Record<string, [string, string]>} */
  const ut = {};
  for (const [d, par] of Object.entries(tider && typeof tider === 'object' ? tider : {})) {
    const a = klocka(Array.isArray(par) ? par[0] : null), b = klocka(Array.isArray(par) ? par[1] : null);
    const nr = Array.isArray(par) && (arPlats(par[2]) || (Number.isInteger(par[2]) && par[2] > 0)) ? par[2] : undefined;
    if (nyckel(d) && a && b && a < b) ut[d] = nr ? [a, b, nr] : [a, b];
  }
  return ut;
}
/**
 * Tiderna i länken, "1-0920-1000.3-1300-1340" och "2026-11-10-0915-0945", och tillbaka: nyckeln är allt före de två
 * klockslagen.
 * @param {Record<string, [string, string]>} tider
 */
const tiderILanken = (tider) => Object.entries(tider).sort().map(([d, [a, b, nr]]) => `${d}-${a.replace(':', '')}-${b.replace(':', '')}${nr ? `-${nr}` : ''}`).join('.');
/** @param {string[]} punkterna @returns {Record<string, [string, string]>} */
const tiderUrLanken = (punkterna) => Object.fromEntries(punkterna.map((x) => x.match(/^(.+)-(\d{2})(\d{2})-(\d{2})(\d{2})(?:-(\d+|v\d+d\d))?$/)).filter((m) => m !== null).map((m) => [m[1], m[6] ? [`${m[2]}:${m[3]}`, `${m[4]}:${m[5]}`, arPlats(m[6]) ? m[6] : Number(m[6])] : [`${m[2]}:${m[3]}`, `${m[4]}:${m[5]}`]]));
/**
 * Passets tid, roten för allt som visar den (sidan, kalenderfilen, pdf:en, sammanfattningens längd och varianten efter
 * passets längd): passets egen tid när läraren har satt en, annars tiden för veckodagen det låg på innan det flyttades,
 * eller ingen (Niclas 2026-10-28: "att denna ändring syns överallt så alla läser från en rot").
 * @param {Val} val @param {Pass} p
 */
export const passetsTid = (val, p) => passetsEgenTid(val, p) ?? rentaTider(val.tider)[String(veckodag(passetsDag(p)))];
/** Minuterna mellan två klockslag: 40 ur 09:20 och 10:00. @param {[string, string] | [string, string, unknown]} par */
export const minuterMellan = (par) => minuterAv(par[1]) - minuterAv(par[0]);
/**
 * Passets längd i minuter i planen, en rot för veckans längsta pass, sammanfattningen, rutan med passet och kalenderfilen
 * (Planera 1.0, M15, Codex A13: längden räknades på tre ställen): klockslagen ur passetsTid när läraren har satt dem, och
 * annars längden utan klockslag, den valda eller metodens förvalda.
 * @param {Val} val @param {Pass} p @param {number} utanTid passets längd utan klockslag
 */
export const passetsMinuter = (val, p, utanTid) => { const t = passetsTid(val, p); return t ? minuterMellan(t) : utanTid; };
/**
 * Minuterna som passet behöver för det eleverna fyller i under det, ur metodens fält (plan.skattningar med minuter, som
 * gruppreflektionens 30 minuter varannan vecka): det största bland uppföljningens rader som har ett tillfälle på passets dag,
 * eller 0. En rot för rutan med passet, planens ruta och kalenderfilen (M9).
 * @param {Plan} plan @param {Pass} p
 */
export const passetBehover = (plan, p) => (uppfoljningenIVeckan(plan) ? 0 : Math.max(0, ...plan.uppfoljning.filter((u) => u.tillfallen.some((t) => t.datum === p.datum)).map((u) => (plan.skattningar ?? []).find((x) => x.vem === 'eleverna' && x.rad === u.rad)?.minuter ?? 0)));
/**
 * Passen som behöver längre tid än de har i planen, med vad de behöver och hur långa de är, så att planen säger det när den
 * görs och inte först på passets dag (M9, användbarheten: Gruppstärkande aktiviteters gruppreflektion varannan vecka behöver
 * 30 minuter, och planen och kalendern hade 20). behover kan lägga till det sidan vet om passet, som ett pass med egen tabell,
 * och fran ger bara passen från en dag, som de som kommer. En rot för listan, så att sidan inte räknar den själv.
 * @param {Plan} plan @param {Val} val @param {number} utanTid passets längd utan klockslag
 * @param {(p: Pass) => number} [behover] minuterna passet behöver; utan den metodens fält (passetBehover)
 * @param {string} [fran] bara passen från och med dagen
 * @returns {{ nr: number, behover: number, langd: number }[]}
 */
export const langrePass = (plan, val, utanTid, behover = (p) => passetBehover(plan, p), fran = '') => iDatumordning(plan.pass).filter((p) => p.datum >= fran).flatMap((p) => { const b = behover(p), langd = passetsMinuter(val, p, utanTid); return b > langd ? [{ nr: p.nr, behover: b, langd }] : []; });
/**
 * Passen som behöver längre tid i planens ruta: passen med samma behov och längd i en mening var, ur meningens rot
 * (passetBehoverText), som passets ruta och uppföljningen i passet också läser.
 * @param {{ nr: number, behover: number, langd: number }[]} langre passen ur langrePass
 */
export function langrePassText(langre) {
  const grupper = [...new Set(langre.map((x) => `${x.behover}-${x.langd}`))].map((k) => langre.filter((x) => `${x.behover}-${x.langd}` === k));
  return grupper.map((g) => passetBehoverText(g[0].behover, g[0].langd, g.map((x) => x.nr))).join(' ');
}
/** "9.20" ur "09:20". @param {string} s */
export const tidText = (s) => `${Number(s.slice(0, 2))}.${s.slice(3, 5)}`;
/** "9.20–10.00". @param {[string, string]} par */
export const tidsspann = (par) => `${tidText(par[0])}–${tidText(par[1])}`;
/** Minuterna från midnatt: 560 ur "09:20". @param {string} s */
export const minuterAv = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
/** Ett spann av tal i ord, "3" eller "2 till 3", som metodens pass i veckan och passets längd. @param {{ min: number, max: number }} m */
export const spannIOrd = (m) => (m.min === m.max ? `${m.max}` : `${m.min} till ${m.max}`);
/** Klockslaget ur minuterna från midnatt: "09:20" ur 560. @param {number} t */
export const klockslag = (t) => `${tvasiffrigt(Math.floor(t / 60))}:${tvasiffrigt(t % 60)}`;
/** Klockslaget m minuter efter, högst 23:59: "10:00" ur "09:20" och 40. @param {string} s @param {number} m */
export const plusMinuter = (s, m) => { const t = minuterAv(s) + m; return t >= 24 * 60 ? '23:59' : klockslag(t); };
/** Minuterna i ett spann i tidsschemat: "0–4 min" ger 0 och 4. @param {string} tid */
export const minuterISpann = (tid) => { const m = typeof tid !== 'string' ? null : tid.match(/(\d+)\s*[–-]\u2060?\s*(\d+)/); return m ? { fran: Number(m[1]), till: Number(m[2]) } : null; };
/**
 * Följer passets delar på varandra från minut 0, som "0–8 min" och "8–18 min"? Bara då är tiderna platser i passet, som
 * planen kan skriva som klockslag. En metod som säger hur lång varje del är, som Gruppstärkande aktiviteters "1–3 min" och
 * "5–20 min", har delarnas längd, och planen skriver dem som de står (Codex 2026-10-26: klockslagen gick bakåt).
 * @param {{ tid: string }[]} delar
 */
export function delarIFoljd(delar) {
  let forra = 0;
  for (const d of delar) {
    const m = minuterISpann(d.tid);
    if (!m || m.fran !== forra || m.till <= m.fran) return false;
    forra = m.till;
  }
  return delar.length > 0;
}
/**
 * Dagarna med sina tider: "måndag, onsdag och fredag kl. 9.20–10.00" när dagarna har samma tid, och annars tiden vid
 * varje dag, "måndag kl. 9.20–10.00 och onsdag kl. 13.00–13.40".
 * @param {Val} val
 * @param {{ pass: Pass[] }} [plan] planen, så att ett byte av dagar säger passens egna datum
 */
export function dagarText(val, plan) {
  // Ett pass med egen tid står efter dagarna, med sin dag och tid, så att sammanfattningen och texten till
  // åtgärdsprogrammet säger det som kalendern och veckan (Codex 2026-10-28; Niclas samma dag: "att denna ändring syns
  // överallt så alla läser från en rot"). Sidan och texterna läser delarna var för sig (dagarnasText och egnaTiderText).
  const egna = egnaTiderna(val, plan).map((e) => `${e.namn}, ${e.dag}, kl. ${e.tid}`);
  const text = dagarnasText(val, plan);
  return egna.length ? `${text}, och ${uppraknat(egna)}` : text;
}
/** Planens pass med egen tid, med passets namn, dagen och tiden, ur roten passetsEgenTid. @param {Val} val @param {{ pass: Pass[] }} [plan] */
const egnaTiderna = (val, plan) => (plan?.pass ?? []).flatMap((p) => { const t = passetsEgenTid(val, p); return t ? [{ namn: passetsNamn(p.nr).text, dag: dagText(p.datum), tid: tidsspann(t) }] : []; });
/**
 * Passen med egen tid i en egen mening, "Pass 3 är onsdag 16 december kl. 13.00–14.00.", tom utan sådana pass. Sammanfattningen,
 * raden under Dagar och raden Omfattning sätter den efter dagarna och perioden, så att dagarna, det flyttade passet och perioden
 * inte står i en enda lång mening (Sonnet i slutrundan inför 1.0, K-855: "Tisdag och torsdag, och pass 3, onsdag 16 december,
 * kl. 13.00–14.00, 8 december 2026 till 14 januari 2027.").
 * @param {Val} val @param {{ pass: Pass[] }} [plan]
 */
export function egnaTiderText(val, plan) {
  const egna = egnaTiderna(val, plan).map((e) => `${e.namn} är ${e.dag} kl. ${e.tid}`);
  return egna.length ? `${stor(uppraknat(egna))}.` : '';
}
/**
 * Omfattningen i ord, lika i planens sammanfattning, beskedet när planen ändras, texten till åtgärdsprogrammet, sammanställningen
 * och pdf:erna (svar-rot-fable 2026-12-02, nr 35: passen, minuterna och perioden sattes ihop på flera ställen): passen med
 * längden, "18 pass om 30 minuter", och perioden, "2 november till 11 december 2026", tom utan pass.
 * @param {Plan} plan
 * @param {number[]} minuter passens längd (passensMinuter)
 */
export const omfattningen = (plan, minuter) => ({ pass: `${plan.pass.length} pass om ${minuterText(minuter)} minuter`, period: plan.forstaPass && plan.sistaPass ? datumspann(plan.forstaPass, plan.sistaPass) : '' });
/** Dagarna och deras tider, med ett byte av dagar, utan passen med egen tid (egnaTiderText). @param {Val} val @param {Plan} [plan] */
export function dagarnasText(val, plan) {
  const tider = rentaTider(val.tider);
  const namn = (d) => uppraknat(d.map((x) => VECKODAGAR[x - 1]));
  // Dagarnas gemensamma tid, "" när ingen dag har en tid och null när de har olika.
  const tidFor = (d) => { const par = d.map((x) => tider[String(x)]); return !par.some(Boolean) ? '' : par.every((x) => x && x[0] === par[0]?.[0] && x[1] === par[0]?.[1]) ? tidsspann(par[0]) : null; };
  // En dag utan tid säger det, så att den inte läses som att den har nästa dags tid (buggjakten 2026-10-24).
  const medTid = (d) => { const t = tidFor(d); return t !== null ? `${namn(d)}${t ? ` kl. ${t}` : ''}` : uppraknat(d.map((x) => `${VECKODAGAR[x - 1]}${tider[String(x)] ? ` kl. ${tidsspann(tider[String(x)])}` : ' utan tid'}`)); };
  const dagar = [...new Set(val.dagar)].sort();
  const nu = medTid(dagar);
  // Ett byte av dagar mitt i insatsen: dagarna före och dagarna från bytets dag, "tisdag och torsdag, och från 26 november
  // onsdag och torsdag kl. 9.00–9.30" (sajtens K-546).
  const fore = rentaFore(val.fore);
  if (!fore.length) return nu;
  // Med planen säger meningen passens egna datum, "torsdag 5 november, sedan onsdag från 11 november, kl. 9.15–9.35"
  // (verifieringen 2026-10-26: "från 5 november onsdag" när den 5 november var en torsdag, också i texten till
  // åtgärdsprogrammet). Ett pass hör till dagarna före till och med bytets dag, när dess dag gällde före.
  if (plan?.pass.length) {
    const delar = dagarnasAvsnitt(val, plan.pass);
    if (delar.length === 1) return medTid(delar[0].dagar);
    if (delar.length) {
      const gemensam = tidFor([...new Set(delar.flatMap((x) => x.dagar))]);
      const datumdel = (x, j) => {
        const ds = x.datum, forsta = dagOchManad(ds[0]), sista = dagOchManad(ds[ds.length - 1]);
        return ds.length === 1 ? forsta : j === 0 ? `till ${sista}` : x.nu ? `från ${forsta}` : `från ${forsta} till ${sista}`;
      };
      // Har dagarna olika tider står tiderna vid sitt avsnitt.
      const delen = (x, j) => { const d = x.dagar, t = tidFor(d); return `${namn(d)} ${datumdel(x, j)}${gemensam !== null ? '' : t ? ` kl. ${t}` : t === '' ? '' : ` (${medTid(d)})`}`; };
      return `${delar.map(delen).join(', sedan ')}${gemensam ? `, kl. ${gemensam}` : ''}`;
    }
  }
  return [...fore.map((f, i) => (i ? `från ${dagOchManad(fore[i - 1].till)} ${namn(f.dagar)}` : namn(f.dagar))), `och från ${dagOchManad(fore[fore.length - 1].till)} ${nu}`].join(', ');
}
/**
 * Dagarnas avsnitt, ett före varje byte av dagar mitt i insatsen och ett med dagarna som gäller nu, med passens datum: en rot
 * för meningen om dagarna i texten till åtgärdsprogrammet och för planens namn (buggjakten inför lanseringen, C3: namnet sa
 * de nya dagarna från första passet, "Tis, ons, fre från 9 nov", när passen före bytet var på måndag, onsdag och fredag).
 * Ett pass hör till dagarna före till och med bytets dag, när dess dag gällde före. Passen står på sina vanliga dagar: ett
 * pass som har flyttats till en annan dag är ett undantag, som i en plan utan byte (Codex 2026-10-26: ett flyttat pass gav
 * sitt ursprungliga datum, och ett fast pass en dag som meningen inte sa). Dagarna före ett byte är dagarna som hade pass, så
 * att ett avsnitt med ett pass inte säger två dagar (Codex samma dag), och ett avsnitt utan pass står inte med. Ett flyttat pass
 * räknas i sitt avsnitt bara när det står kvar inom avsnittets tid, så att ett avsnitt aldrig slutar efter att nästa har börjat,
 * och avsnitt efter varandra med samma dagar är ett avsnitt, som när en dag läggs till och tas bort igen samma dag (Planera
 * 1.0, M6, sajtens K-649 och K-818: "fredag 6 november, sedan tisdag och torsdag från 5 november", och "tisdag och torsdag
 * till 15 december, sedan tisdag och torsdag från 17 december").
 * @param {Val} val
 * @param {{ datum: string, nr?: number, flyttatFran?: string }[]} pass
 * @returns {{ dagar: number[], datum: string[], nu: boolean }[]}
 */
export function dagarnasAvsnitt(val, pass) {
  const dagar = [...new Set(val.dagar)].sort();
  const fore = rentaFore(val.fore);
  const avsnitt = [...fore.map((f) => f.dagar), dagar];
  const datum = avsnitt.map(() => /** @type {string[]} */ ([]));
  for (const p of iDatumordning(pass)) {
    const dag = passetsDag(/** @type {Pass} */ (p)), i = fore.findIndex((f) => dag < f.till || (dag === f.till && f.dagar.includes(veckodag(dag))));
    const a = i < 0 ? fore.length : i;
    const inom = (a === fore.length || p.datum <= fore[a].till) && (a === 0 || p.datum >= fore[a - 1].till);
    if (inom && avsnitt[a].includes(veckodag(p.datum))) datum[a].push(p.datum);
  }
  /** @type {{ dagar: number[], datum: string[], nu: boolean }[]} */
  const ut = [];
  for (const x of avsnitt.map((_, i) => ({ dagar: i === fore.length ? dagar : [...new Set(datum[i].map(veckodag))].sort(), datum: datum[i], nu: i === fore.length })).filter((y) => y.datum.length)) {
    const forra = ut.at(-1);
    if (forra && forra.dagar.join() === x.dagar.join()) ut[ut.length - 1] = { dagar: x.dagar, datum: [...forra.datum, ...x.datum], nu: x.nu };
    else ut.push(x);
  }
  return ut;
}
/**
 * Dagarna i planens namn, när gruppen inte har något: dagarna och första passet, "Mån, ons, fre från 9 nov", och efter ett
 * byte av dagar mitt i insatsen också dagarna efter med sitt första pass, "Mån, ons, fre från 9 nov, sedan tis, ons, fre från
 * 17 nov" (Haiku som lärare inför 1.0, P3: dagarna efter bytet stod utan datum), ur samma avsnitt som
 * texten till åtgärdsprogrammet (dagarnasAvsnitt). Första passet är planens första, som efter ett lov i första veckan inte
 * är startdagen (de kalla läsarna 2026-10-24). Utan pass dagarna och startdagen. Ett flyttat pass hör till sin dag före
 * flytten, också när passen kommer ur kopians schema, som inte har den: dagen läses då ur valens flytt, så att planens namn och
 * raden i Dina insatser säger samma dagar (Codex granskning 2 inför lanseringen, fynd 4: "Mån från 2 nov" när onsdagens
 * pass var flyttat till fredagen).
 * @param {Val} val
 * @param {{ datum: string, nr?: number, flyttatFran?: string }[]} pass
 */
export function planensDagar(val, pass) {
  const kort = (d) => d.map(veckodagKort).join(', ');
  const fran = new Map(Object.entries(val.flytta ?? {}).filter(([a, b]) => arDatum(a) && arDatum(b)).map(([a, b]) => [b, a]));
  const delar = dagarnasAvsnitt(val, pass.map((p) => (p.flyttatFran || !fran.has(p.datum) ? p : { ...p, flyttatFran: fran.get(p.datum) })));
  const forsta = iDatumordning(pass)[0]?.datum ?? val.start;
  const forstaDagarna = delar[0]?.dagar ?? [...new Set(val.dagar)].sort();
  return stor([`${kort(forstaDagarna)} från ${spannKort(forsta, forsta)}`, ...delar.slice(1).map((x) => `sedan ${kort(x.dagar)}${x.datum[0] ? ` från ${spannKort(x.datum[0], x.datum[0])}` : ''}`)].join(', '));
}

/**
 * Passens längd i minuter: varje pass klockslag ur roten när läraren har satt dem, och annars passets längd (Codex 2026-10-24:
 * 9.20–10.00 gav "pass om 30 minuter"). Olika längder står var för sig, i storleksordning.
 * @param {Val} val
 * @param {number} standard passets längd utan klockslag
 * @returns {number[]}
 */
export function passensMinuter(val, standard, plan) {
  // Med planen räknas planens pass, också före ett byte av dagar (Codex 2026-10-25), med varje pass längd ur roten
  // passetsMinuter, så att ett pass med egen tid står med sin längd (Codex 2026-12-03, C7: regeln stod här en gång till).
  if (plan?.pass.length) return [...new Set(plan.pass.map((p) => passetsMinuter(val, p, standard)))].sort((a, b) => a - b);
  const tider = rentaTider(val.tider);
  return [...new Set([...new Set(val.dagar)].map((d) => { const t = tider[String(d)]; return t ? minuterMellan(t) : standard; }))].sort((a, b) => a - b);
}
/** "30", eller "30 eller 40" när dagarna har olika långa pass. @param {number[]} minuter */
export const minuterText = (minuter) => (minuter.length <= 1 ? minuter.join('') : `${minuter.slice(0, -1).join(', ')} eller ${minuter[minuter.length - 1]}`);

/** Ett mål som läraren har skrivit: en rad, högst 200 tecken, utan styrtecken. @param {unknown} s */
export const rentMal = (s) => rentText(String(s ?? ''), 200);
/**
 * Målet efter ett tryck på en av kärnans rader i Lär dig metoden: radens text, och samma rad en gång till tömmer målet. borta är
 * målet som trycket tog bort, så att sidan säger det med Ångra, eftersom det kan vara lärarens egna ord (Lär dig metoden
 * 2026-12-02, P1: ett eget mål byttes mot kärnans text utan ett ord när läraren tryckte på en kärna).
 * @param {string | undefined} forut målet före trycket
 * @param {string} karnan kärnans text
 * @returns {{ mal: string | undefined, borta: string | undefined }}
 */
export const malEfterKarnan = (forut, karnan) => {
  const mal = forut === karnan ? undefined : rentMal(karnan) || undefined;
  return { mal, borta: forut && forut !== mal ? forut : undefined };
};

// ---------- Texterna ----------

const MANADER = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];
const MANAD_KORT = MANADER.map((m) => m.slice(0, 3));
export const VECKODAGAR = ['måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag', 'söndag'];
/** Veckodagen kort, "mån" för 1; stor() ger "Mån". @param {number} d */
export const veckodagKort = (d) => VECKODAGAR[d - 1].slice(0, 3);
const delar = (s) => s.split('-').map(Number);
/** Målet som en mening: stor bokstav först och punkt sist, som "Kunna läsa mellan raderna." @param {string} [mal] */
export const malText = (mal) => { const t = rentMal(mal); return t ? mening(stor(t)) : ''; };
/**
 * Metodens övergripande mål i en mening, som metodens sida och Word skriver det under Mål (sajtens K-522): "Det
 * övergripande målet är att eleven ska kunna läsa mellan raderna, säga vad man tror och visa ledtråden i texten."
 * @param {string} mal metodens mal.overgripande, "kunna …"
 */
export const malensMening = (mal) => `Det övergripande målet är att eleven ska ${utanPunkt(liten(rentMal(mal)))}.`;
/**
 * Felen i ett lektionskorts mål: kortet säger metodens övergripande mål ordagrant, efter "Mål:" (sajtens K-522), så att
 * kortet, metodens sida och planen skattar mot samma mål. Kortet är riggens, och bygget stannar på ett annat mål.
 * @param {{ mal?: { overgripande?: string } }} d
 * @param {string[]} texter kortets texter
 * @param {string} plats
 * @returns {string[]}
 */
export function kortetsMalFel(d, texter, plats) {
  const malet = utanPunkt(rentMal(d.mal?.overgripande ?? ''));
  const malen = texter.flatMap((t) => [...t.matchAll(/\*\*Mål:\*\*\s*([^\n]+)/g)].map((m) => utanPunkt(rentMal(m[1]))));
  // Ett kort utan mål stannar också (Codex 2026-10-25: spärren släppte ett kort där målet var borttaget).
  if (!malen.length) return [`${plats} saknar målet. Kortet säger metodens övergripande mål ordagrant efter "Mål:" (METODER.md under Lektionskortet).`];
  return malen.filter((x) => x !== malet).map((x) => `${plats} har målet "${x}", men metodens övergripande mål är "${malet}". Kortet säger metodens mål ordagrant (METODER.md under Lektionskortet).`);
}

/**
 * En text utan elevernas namn: varje namn i elevlistan och dess förnamn blir "en elev", och med genitivets s "en elevs",
 * också i lärarens egna meningar (granskningen 2026-10-24: "Bea behöver mer stöd vid stoppet" följde med texten som skulle
 * sakna namn). Texterna som kopieras till dokumentationen går genom den. De elever som står kvar när några tas bort skyddas
 * med hela sina namn, så att ett borttaget förnamn inte tvättas ur en annan elevs namn (Codex 2026-10-25: "Ali S klarade
 * uppgiften" blev "En elev S klarade uppgiften" när Ali togs bort).
 * @param {string} text
 * @param {{ namn: string }[]} elever
 * @param {{ namn: string }[]} [kvar] eleverna som står kvar
 */
export function utanNamn(text, elever, kvar = []) {
  const namn = [...new Set((elever ?? []).flatMap((e) => { const n = String(e.namn ?? '').trim(); return [n, forstaOrdet(n)]; }).filter((n) => n.length >= 2))].sort((a, b) => b.length - a.length);
  const skyddade = [...new Set((kvar ?? []).map((e) => String(e.namn ?? '').trim()).filter((n) => n.length >= 2))].sort((a, b) => b.length - a.length);
  /** @type {string[]} */
  const gomda = [];
  let ut = String(text ?? '');
  // Utan lookbehind, som Safari före 16.4 inte kan: tecknet före namnet fångas och står kvar.
  for (const n of skyddade) ut = ut.replace(new RegExp(`(^|[^\\p{L}\\p{N}])${skyddaRegex(n)}(?![\\p{L}\\p{N}])`, 'giu'), (hel, fore) => { gomda.push(hel.slice(fore.length)); return `${fore}\u0000${gomda.length - 1}\u0000`; });
  for (const n of namn) {
    const monster = new RegExp(`(^|[^\\p{L}\\p{N}])${skyddaRegex(n)}(s?)(?![\\p{L}\\p{N}])`, 'giu');
    ut = ut.replace(monster, (_, fore, s) => `${fore}${s ? 'en elevs' : 'en elev'}`);
  }
  // Två eller flera namn i rad blir ett antal, så att "Ali och Bea visade ledtråden" blir "Två elever visade ledtråden" och inte
  // "En elev och en elev" (svar-utskrifter 2026-12-02).
  const antal = new Set();
  ut = ut.replace(/(^|[^\p{L}\p{N}])en elev((?:, en elev)* och en elev)(?![\p{L}\p{N}])/gu, (hel, fore, fler) => { const n = talText(fler.split('en elev').length); antal.add(n); return `${fore}${n} elever`; });
  return ut.replace(new RegExp(`(^|[.!?:]\\s+)(en elev|(?:${[...antal].join('|') || 'en'}) elever)`, 'gu'), (_, fore, x) => `${fore}${stor(x)}`).replace(/\u0000(\d+)\u0000/g, (_, i) => gomda[Number(i)]);
}

/** "2 november 2026". @param {string} s */
export const datumText = (s) => { const [a, m, d] = delar(s); return `${d} ${MANADER[m - 1]} ${a}`; };
/** "2 november". @param {string} s */
export const dagOchManad = (s) => { const [, m, d] = delar(s); return `${d} ${MANADER[m - 1]}`; };
/** "måndag 2 november". @param {string} s */
export const dagText = (s) => `${VECKODAGAR[veckodag(s) - 1]} ${dagOchManad(s)}`;
/** "Mån 2/11", i veckans lista över pass. @param {string} s */
export const dagKort = (s) => { const [, m, d] = delar(s); return `${stor(veckodagKort(veckodag(s)))} ${d}/${m}`; };
/** "2–6 nov" eller "30 nov–4 dec". @param {string} fran @param {string} till */
export function spannKort(fran, till) {
  const [, m1, d1] = delar(fran), [, m2, d2] = delar(till);
  if (fran === till) return `${d1} ${MANAD_KORT[m1 - 1]}`;
  return m1 === m2 ? `${d1}–${d2} ${MANAD_KORT[m1 - 1]}` : `${d1} ${MANAD_KORT[m1 - 1]}–${d2} ${MANAD_KORT[m2 - 1]}`;
}
/** "2 november till 11 december 2026", med båda åren när spannet går över nyår. @param {string} fran @param {string} till */
export const datumspann = (fran, till) => `${fran.slice(0, 4) === till.slice(0, 4) ? dagOchManad(fran) : datumText(fran)} till ${datumText(till)}`;
/** "måndag, onsdag och fredag". @param {string[]} ord */
export const uppraknat = (ord) => (ord.length <= 1 ? ord.join('') : `${ord.slice(0, -1).join(', ')} och ${ord[ord.length - 1]}`);
/**
 * Checklistans kryss som en lista med punkternas nummer, i ordning: en punkt kryssas, eller får sitt kryss borttaget (Foljd.bockat;
 * checklistan i Före i Planera insatsen, och i Lär dig metoden). K-850: Före start gick att kryssa i lathunden och på metodens sida
 * men inte i planen, och kryssen följde inte med planen.
 * @param {number[] | undefined} bockat de kryssade punkterna
 * @param {number} i punktens nummer
 * @param {boolean} vald kryssad eller inte
 */
export const bockaPunkt = (bockat, i, vald) => { const kvar = new Set(bockat ?? []); if (vald) kvar.add(i); else kvar.delete(i); return [...kvar].sort((a, b) => a - b); };
/**
 * Meningen när ett pass är kortare än det behöver vara, som Gruppstärkande aktiviteters gruppreflektion på 30 minuter i pass på 20:
 * i passets ruta, vid uppföljningen i passet och i Planen när planen görs, så att tiden bokas före dagen och inte först på den
 * (användbarhetsprovet inför 1.0: varningen stod bara i passets ruta på dagen). Med passens nummer säger den vilka pass det gäller.
 * @param {number} behover minuter som passet behöver
 * @param {number} langd minuter som passet är
 * @param {number[]} [nr] passen som behöver det, i Planen
 */
export const passetBehoverText = (behover, langd, nr) => (nr
  ? `${passnummerText(nr)} behöver minst ${behover} minuter, och ${nr.length === 1 ? 'passet' : 'passen'} är ${langd}. Boka längre tid ${nr.length === 1 ? 'den dagen' : 'de dagarna'}.`
  : `Det här passet behöver minst ${behover} minuter, och passet är ${langd}. Boka längre tid den dagen.`);
/**
 * Ett pass med sitt nummer, "pass 4", och med stor bokstav först i en mening och som etikett, "Pass 4": en rot för sidan,
 * listorna med planerna, kalenderfilen och texterna, så att ingen skriver ordet före numret själv (K-851, R22; rotprovet inför
 * 1.0, nr 22: formen skrevs för hand på ett tjugotal ställen). Flera pass skrivs med passensNamn.
 * @param {number | string} nr passets nummer, eller numren som de står i en text, som "4–6"
 */
export const passetsNamn = (nr) => ({ text: `pass ${nr}`, Text: `Pass ${nr}` });
/**
 * Ett pass med sitt nummer av planens pass, "pass 4 av 12", med stor bokstav, "Pass 4 av 12", och kort, "4 av 12", efter
 * veckan och passet i veckan i passets ruta: en rot för passets ruta, raden Nästa pass och kalenderfilen, så att ingen
 * sätter ihop passets namn med planens högsta passnummer själv (K-851, NR2; rotprovet inför 1.0: "av 12" med hogstaPassnr
 * skrevs på fyra ställen). Antalet är planens högsta passnummer (hogstaPassnr), som är antalet pass när numren inte har
 * någon lucka.
 * @param {{ pass: Pass[] }} plan
 * @param {number} nr passets nummer
 */
export const passetAvAlla = (plan, nr) => { const namn = passetsNamn(nr), av = ` av ${hogstaPassnr(plan)}`; return { text: `${namn.text}${av}`, Text: `${namn.Text}${av}`, kort: `${nr}${av}` }; };
/**
 * Flera pass med sina nummer, "pass 4–6", och med stor bokstav först i en mening och som etikett, "Pass 4–6": pass i följd
 * står som ett spann, och en lucka skrivs ut, "pass 4 och 6". Passen behåller sina nummer när insatsen avslutas tidigare
 * (Codex 2026-10-25), så numren läses aldrig som ett spann från det första till det sista. Ett ensamt pass heter som i
 * passetsNamn, och utan pass är fälten tomma. En rot för raderna i Hela planen, veckans ruta, meningen om det ett avslut
 * stryker och raden om passen som är bockade, så att ingen räknar upp passen ett och ett (K-851, NR3: meningen om det ett
 * avslut stryker sa "pass 8 och pass 9 samma vecka" där raden i Hela planen säger "Pass 8–9").
 * @param {number[]} nr passens nummer, i vilken ordning som helst
 */
export const passensNamn = (nr) => { const delar = foljderna([...new Set(nr)].sort((a, b) => a - b), (a, b) => b === a + 1); return delar.length ? passetsNamn(uppraknat(delar.map((d) => (d.length === 1 ? `${d[0]}` : `${d[0]}–${d[d.length - 1]}`)))) : { text: '', Text: '' }; };
/** Passens nummer i en text med stor bokstav, "Pass 4–6" och "Pass 4 och 6": namnets Text i passensNamn. @param {number[]} nr */
export const passnummerText = (nr) => passensNamn(nr).Text;
/** Veckans första och sista dag i planen: passens, eller måndag till fredag. @param {{ pass: Pass[] }} plan @param {PlanVecka} v */
export function veckansDagar(plan, v) {
  const datum = veckansPass(plan, v).map((p) => p.datum).sort();
  return { fran: datum[0] ?? v.mandag, till: datum[datum.length - 1] ?? skolveckan(v.mandag).till };
}
/**
 * Skolveckan, måndag till fredag, och veckans söndag, en rot för veckor utan pass, som Lär dig metodens steg och lovveckorna
 * i båda lagren (granskningen rot-3, fynd 10). @param {string} mandag
 */
export const skolveckan = (mandag) => ({ fran: mandag, till: plusDagar(mandag, 4), sondag: plusDagar(mandag, 6) });
/**
 * Om skolveckan har varit: fredagen är förbi, så att det som ska göras i veckan inte går att göra då, och en varning om ett
 * lov i veckan inte gäller längre (användbarhetsprovet inför lanseringen, C5: höstlovet i v. 44 varnade en lördag i v. 44).
 * @param {string} mandag @param {string} idag
 */
export const skolveckanHarVarit = (mandag, idag) => idag > skolveckan(mandag).till;
/**
 * Veckans sista skoldag: fredagen, eller dagen före när fredagen är en röd dag, som nyårsdagen eller långfredagen, så att
 * veckans stund i Lär dig metoden inte står på en dag då skolan är stängd (verifieringen av Planera 1.0.1, P2: stunden stod
 * på fredag 1 januari). En vecka där alla dagar är röda har fredagen kvar.
 * @param {string} mandag
 */
export function veckansSistaSkoldag(mandag) {
  for (let d = 4; d >= 0; d--) { const s = plusDagar(mandag, d); if (!helgdag(s)) return s; }
  return plusDagar(mandag, 4);
}
/** Skolveckan i ord: "v. 47, 16–20 nov". @param {string} mandag */
/** Första veckan efter en vecka som inte är lov: veckan efter planen, i planen och i kopian av den i lagringen. @param {string} mandag @param {Set<string>} lov veckonycklarna */
export const forstaSkolveckanEfter = (mandag, lov) => { let e = plusDagar(mandag, 7); while (lov.has(veckonyckel(e))) e = plusDagar(e, 7); return e; };
/** Måndagarna från en måndag till och med en annan. @param {string} fran @param {string} till */
export const mandagarna = (fran, till) => { const ut = []; for (let m = fran; m <= till && ut.length < 520; m = plusDagar(m, 7)) ut.push(m); return ut; };
/** Är veckan i sommarlovet, kalendervecka 26 till 32. @param {string} datum */
export const iSommarlovet = (datum) => { const v = isoVecka(datum).vecka; return v >= 26 && v <= 32; };
/**
 * Höstlovets kalendervecka i de flesta kommuner, och om dagen ligger i den. Loven skiljer sig mellan skolor, så planen föreslår
 * inget lov där men säger till (rotprovet inför Planera 1.0, nr 34: veckan stod som tal på ett ställe och som text på två).
 * @param {string} datum
 */
export const HOSTLOVETS_VECKA = 44;
export const iHostlovet = (datum) => isoVecka(datum).vecka === HOSTLOVETS_VECKA;
/**
 * Är dagen mellan jul och trettondagen, då de flesta skolor har jullov. Loven skiljer sig mellan skolor, så planen föreslår
 * inget lov där men säger till, lika i Planera insatsen och Lär dig metoden (granskningen inför lanseringen, B16).
 * @param {string} datum
 */
export const iJulen = (datum) => { const [, m, d] = delar(datum); return (m === 12 && d >= 21) || (m === 1 && d <= 6); };
/**
 * Planens dagar som är röda dagar från starten till första passet, så att planen säger varför första passet kommer senare än
 * startdagen (verifieringen av Planera 1.0, P3: en plan med fredagar från 21 december började 8 januari utan ett ord om
 * juldagen och nyårsdagen).
 * @param {{ start: string, dagar: number[] }} val @param {string | undefined} forstaPass
 * @returns {string[]}
 */
export function rodaDagarForeForsta(val, forstaPass) {
  if (!forstaPass || !arDatum(val.start) || forstaPass <= val.start) return [];
  /** @type {string[]} */
  const ut = [];
  for (let d = val.start; d < forstaPass && ut.length < 10; d = plusDagar(d, 1)) if (val.dagar.includes(veckodag(d)) && helgdag(d)) ut.push(d);
  return ut;
}
/** Ligger skolveckan med måndagen i ett långt lov: jul och nyår, också när bara veckans fredag gör det, eller sommarlovet? @param {string} mandag */
const iLangtLov = (mandag) => iJulen(mandag) || iJulen(plusDagar(mandag, 4)) || iSommarlovet(mandag);
/**
 * Första måndagen från och med en måndag som inte ligger i ett långt lov, till förslagets första dag i båda lagren (forval och
 * larDigetsForval) och till nästa termin i planen. @param {string} mandag
 */
export const forbiLangaLov = (mandag) => { let m = mandag; for (let i = 0; i < 12 && iLangtLov(m); i++) m = plusDagar(m, 7); return m; };
/** Kalenderveckorna vid jul och nyår bland dagarna som inte har varit: ["v. 52", "v. 53"]. @param {string[]} dagar @param {string} idag */
export const julveckorna = (dagar, idag) => [...new Set(dagar.filter((d) => iJulen(d) && d >= idag).map((d) => kalendervecka(isoVecka(d).vecka)))];
/**
 * Påminnelsen om jul och nyår, lika i båda lagren: "Planen har pass i v. 52 och v. 53, vid jul och nyår, när de flesta skolor
 * har jullov. Är det lov hos er, tryck på veckorna under Lov." Tom utan veckor.
 * @param {string[]} veckor julveckorna
 * @param {string} vad det planen har, som pass eller lektioner
 * @param {string} plats var läraren trycker, som "under Lov"
 */
export const julensText = (veckor, vad, plats) => (veckor.length ? `Planen har ${vad} i ${uppraknat(veckor)}, vid jul och nyår, när de flesta skolor har jullov. Är det lov hos er, tryck på ${veckor.length > 1 ? 'veckorna' : 'veckan'} ${plats}.` : '');
/**
 * Veckorna som går att trycka som lov i båda lagren (granskningen rot-3, fynd 21): från Före-veckan, där ett lov flyttar det
 * som görs före start en vecka tidigare (plan.fore), till veckan efter planen, eller till metodens sista uppföljning när den
 * kommer senare, förbi sommarlovet, och en vecka till efter den sista när den är lov, så att ett lov på flera veckor går att
 * trycka in (Niclas 2026-10-25: "markera 52 som lov ... så finns ingen till vecka som knapp efter"). Raden börjar i Före-veckan
 * räknad utan lov, så många skolveckor före planens start i valen som Före har, och växer aldrig bakåt, också när ett lov i
 * Före-veckan flyttar Före tidigare (forensFlytt säger då var Före hamnade): förut började Planera insatsen två veckor före
 * planen och raden växte bakåt med en vecka för varje lov först i den, så att veckorna såg ut att flytta bakåt fast planen
 * flyttade fram (Niclas 2026-12-02: "det fanns veckor innan starten i datum och om man tog bort vecka 1 flyttades veckan bakåt
 * istället för framåt"; andra ögat och Codex samma dag: raden följde Före bakåt en vecka per tryck). En vecka före planen som
 * redan har varit står inte i raden, utom ett valt lov som fortfarande flyttar Före, så att det går att ta bort (Codex samma
 * dag). Före-veckan heter Före på knappen (lovetsEtikett). Högst 70 veckor.
 * @param {Plan} plan
 * @param {Val} val
 * @param {string} fran måndagen i veckan planen börjar, som valen säger den
 * @param {string} [idag] dagens datum: veckor före planen som har varit står inte i raden
 */
export function lovveckornaAttValja(plan, val, fran, idag) {
  const lov = new Set(val.lov ?? []);
  const borjan = foreVeckanUtanLov(plan, val, fran);
  let forsta = borjan;
  if (idag) { const nu = mandagen(idag); const tidigast = nu < fran ? nu : fran; if (forsta < tidigast) forsta = tidigast; }
  // Ett valt lov efter Före som raden inte längre visar, för att veckan har varit eller för att planen sparades med en äldre rad,
  // flyttar ändå Före, och raden börjar då där, så att lovet går att ta bort.
  const fore = plan.fore?.mandag;
  if (fore) for (let m = plusDagar(fore, 7); m < forsta; m = plusDagar(m, 7)) if (lov.has(veckonyckel(m))) { forsta = m; break; }
  let sista = plusDagar(plan.efter, 7);
  const sistaUppf = plan.uppfoljning.flatMap((u) => u.tillfallen.map((t) => mandagen(t.datum))).reduce((a, b) => (b > a ? b : a), '');
  if (sistaUppf > sista) sista = sistaUppf;
  for (let i = 0; i < 10 && iSommarlovet(sista); i++) sista = plusDagar(sista, 7);
  for (let i = 0; i < 10 && lov.has(veckonyckel(sista)); i++) sista = plusDagar(sista, 7);
  return mandagarna(forsta, sista).slice(0, 70);
}
/**
 * Före-veckans måndag räknad utan lov: så många skolveckor före planens start i valen som Före har i planen (plan.fore, med
 * lovveckorna oräknade), och planens start när planen inget har före. Lovets rad börjar där (lovveckornaAttValja).
 * @param {Plan} plan
 * @param {Val} val
 * @param {string} fran måndagen i veckan planen börjar, som valen säger den
 */
export function foreVeckanUtanLov(plan, val, fran) {
  const lov = new Set(val.lov ?? []);
  const fore = plan.fore?.mandag, start = plan.veckor[0]?.mandag ?? fran;
  let antal = 0;
  if (fore) for (let m = fore, i = 0; m < start && i < 60; m = plusDagar(m, 7), i++) if (!lov.has(veckonyckel(m))) antal++;
  const m = plusDagar(fran, -7 * antal);
  return m < fran ? m : fran;
}
/**
 * Var Före hamnade när ett lov har flyttat det före lovets rad, som "Det du gör före start står i v. 53, 28 dec–1 jan, eftersom
 * v. 1 är lov." med veckans datum, eftersom veckan inte står i raden (verifieringen 2026-12-02: "v. 53" ensamt sa inte när),
 * under raden i båda lagren, så att läraren ser vad trycket gjorde utan att raden växer bakåt (andra ögat 2026-12-02, nr 3).
 * Tom när Före står i raden. "Det du gör före start" står i texten som lagret säger det. Har veckan varit säger texten det, som
 * Planera insatsen gör (andra ögat samma dag, nr 20: Lär dig metoden visade Före i v. 48 utan ett ord).
 * @param {Plan} plan
 * @param {Val} val
 * @param {string} fran måndagen i veckan planen börjar, som valen säger den
 * @param {string} vad det som görs före, som "Det du gör före start"
 * @param {string} [idag]
 */
export function forensFlytt(plan, val, fran, vad, idag) {
  const fore = plan.fore?.mandag, borjan = foreVeckanUtanLov(plan, val, fran);
  if (!fore || fore >= borjan) return '';
  const lov = new Set(val.lov ?? []);
  // Loven mellan Före och planens första vecka, också i ett Före på flera veckor och veckan närmast före start (verifieringen av
  // Planera 1.0.2, P2: "eftersom är lov" utan veckor i Skrivkursens tre veckor före, och v. 1 saknades före en start 18 januari).
  const start = plan.veckor[0]?.mandag ?? fran;
  const vilka = mandagarna(fore, plusDagar(start, -7)).filter((m) => lov.has(veckonyckel(m))).map((m) => kalendervecka(isoVecka(m).vecka));
  if (!vilka.length) return '';
  const varit = idag && skolveckanHarVarit(fore, idag) ? ', som redan har varit, så gör det så snart du kan' : '';
  return `${vad} står i ${skolveckansText(fore)}${varit}, eftersom ${uppraknat(vilka)} är lov.`;
}
/** Etiketten på en vecka i lovets rad: Före för veckan där det som görs före start står (plan.fore), och annars ingen. @param {Plan} plan @param {string} mandag */
export const lovetsEtikett = (plan, mandag) => (plan.fore?.mandag === mandag ? 'Före' : '');
/** Skolveckans dagar kort, "16–20 nov", måndag till fredag, lika i lovets knappar, planens lista och texterna (rotprovet inför Planera 1.0, nr 33). @param {string} mandag */
export const skolveckansDagar = (mandag) => spannKort(mandag, skolveckan(mandag).till);
export const skolveckansText = (mandag) => `${kalendervecka(isoVecka(mandag).vecka)}, ${skolveckansDagar(mandag)}`;
/**
 * Hur lång en period är i ord, som Före i Lär dig metoden: dagarna upp till fem, och sedan omkring så många veckor, aldrig färre
 * än en (granskningen rot-3, fynd 5: tio dagar gav "omkring ett veckor"). Tom för ingen dag. @param {number} dagar
 */
export const periodensText = (dagar) => (dagar <= 0 ? '' : dagar < 6 ? antalText(dagar, 'dag', 'dagar') : `omkring ${veckorText(Math.max(1, Math.round(dagar / 7)))}`);

// En rad i uppföljningen som heter efter insatsens vecka, som "Vecka 4", säger att det är insatsens vecka, så att den inte
// läses som kalenderveckan bredvid (de kalla testarna 2026-10-24: "Vecka 4, vecka 48"), och veckan heter som i planen när
// planen börjar högre upp i en stege (veckornaIPlanen).
const narIText = (nar, borja) => {
  const t = veckornaIPlanen(nar.trim(), borja);
  return veckorI(nar) && !t.endsWith(' i metoden') ? `${t} i insatsen` : t;
};
/**
 * Uppföljningens rad i en text, på sidan och i pdf:en: namnet och kalenderveckorna, "Kartläggning, v. 44" och "Efter insatsen,
 * v. 51". Den första raden efter insatsen heter Efter insatsen, så att planen inte säger metodens "Efter sex till åtta
 * veckor" om en kortare plan (buggjägarna 2026-10-25). En rad utan datum står med bara namnet, och en rad som görs i varje pass
 * eller varje vecka säger det när namnet inte redan säger när, "Det jag hör, varje pass", så att raden inte läses som en avbruten
 * mening i planens huvud och i texten till åtgärdsprogrammet (slutrundan inför 1.0, Sonnet: "Det jag hör. Diagrammet Mina
 * texter, v. 6"). "I varje samtal", "Varje fredag" och "Under boken" säger själva när.
 * @param {Plan} plan
 * @param {{ uppfoljning: { nar: string, tid?: string }[] }} info
 * @param {Plan['uppfoljning'][number]} u
 */
export function uppfoljningensRad(plan, info, u, nycklar = []) {
  const namn = uppfoljningensNamn(plan, info, u.rad);
  const datum = uppfoljningensDatum(u, nycklar);
  if (datum.length) return `${namn}, ${uppraknat([...new Set(datum.map((d) => kalendervecka(isoVecka(d).vecka)))])}`;
  const tid = u.typ === 'lopande' ? tolkaTid(info.uppfoljning[u.rad]?.tid) : null;
  return tid?.typ === 'lopande' && !SAGER_NAR.test(namn) ? `${namn}, varje ${tid.enhet}` : namn;
}
// Ord som säger när en rad i uppföljningen görs, som "Varje fredag", "I varje samtal", "I passet" och "Under boken".
const SAGER_NAR = /(^|\s)(varje|varannan|i passet|under|före|efter)(?=\s|$)/iu;
/**
 * Uppföljningens datum för en rad: tillfällena i planen, och efter insatsen också en mätning vid ett tidigare slut som en
 * förlängning har flyttat, när läraren har fört in resultat då, så att raden Uppföljning och resultatet säger samma vecka
 * (lagning-4, M2: "Efter insatsen, v. 2" i raden och "Efter insatsen, v. 53" vid resultatet).
 * @param {Plan['uppfoljning'][number]} u
 * @param {string[]} [nycklar] resultatens nycklar, "rad-datum" (resultatensNycklar)
 */
export function uppfoljningensDatum(u, nycklar = []) {
  const egna = u.tillfallen.map((t) => t.datum).sort();
  const forut = u.typ !== 'efter' ? [] : resultatensDatum(nycklar, u.rad).filter((d) => !egna.includes(d) && (!egna.length || d < egna[0]));
  return [...new Set([...forut, ...egna])].sort();
}
/** Dagarna med resultat för en rad i uppföljningen, ur resultatens nycklar, "rad-datum" (resultatensNycklar). @param {string[]} nycklar @param {number} rad */
const resultatensDatum = (nycklar, rad) => nycklar.map(urResultatetsNyckel).flatMap((m) => (m && m.rad === rad ? [m.datum] : []));
/**
 * Planen med uppföljningen där resultaten är införda: det som är infört bestämmer. En uppföljning i en av metodens veckor
 * står i den sista gången veckan tas (planera), så när läraren tar om veckan flyttar uppföljningen till den upprepade veckan.
 * Har läraren redan fört in resultat i veckan står uppföljningen kvar där, i varje lager som läser planen: veckan, Hela planen,
 * raden Uppföljning, texten till åtgärdsprogrammet, sammanställningen, pdf:erna och kalenderfilen (Planera 1.0, M16, Samma
 * sak överallt: efter Upprepa veckan stod uppföljningen i v. 6 i planen och kalendern och resultaten i v. 5 i elevens rad,
 * och veckan där de skrevs tappade rutan). Har flera av veckans gånger resultat står uppföljningen i var och en av dem.
 * @param {Plan} plan
 * @param {string[]} [nycklar] resultatens nycklar, "rad-datum" (resultatensNycklar)
 * @returns {Plan}
 */
export function medInfordaResultat(plan, nycklar = []) {
  if (!nycklar.length) return plan;
  // Hör dagen till veckan i planen: en av veckans pass, också ett som har flyttats ur veckan, eller en dag i skolveckan.
  const iVeckan = (/** @type {PlanVecka} */ w, /** @type {string} */ d) => plan.pass.some((p) => p.vecka === w.nr && p.datum === d) || (d >= w.mandag && d <= skolveckan(w.mandag).sondag);
  let andrad = false;
  const uppfoljning = plan.uppfoljning.map((u) => {
    const datum = u.typ === 'vecka' && !u.period ? resultatensDatum(nycklar, u.rad) : [];
    if (!datum.length) return u;
    const tillfallen = u.tillfallen.flatMap((t) => {
      const v = t.vecka ? plan.veckor[t.vecka - 1] : undefined;
      const forut = v ? plan.veckor.filter((w) => w.innehall === v.innehall && w.nr < v.nr).flatMap((w) => datum.filter((d) => iVeckan(w, d)).map((d) => ({ datum: d, vecka: w.nr }))) : [];
      if (!forut.length) return [t];
      andrad = true;
      return datum.includes(t.datum) ? [...forut, t] : forut;
    });
    return { ...u, tillfallen: tillfallen.filter((t, i) => tillfallen.findIndex((x) => x.datum === t.datum) === i).sort(efterDatum) };
  });
  return andrad ? { ...plan, uppfoljning } : plan;
}
/** Nycklarna till resultaten som har förts in, "rad-datum", med något värde. @param {{ resultat?: Record<string, Record<string, string>> } | null | undefined} f */
/**
 * Resultatet före start följer Före när planen flyttas (verifieringen 2026-11-23: läraren förde in längsta tiden tillbaka och
 * elevens siffra, flyttade Från och med en vecka, och fältet blev tomt medan en ny rad Före start kom till). Nyckeln är radens
 * tillfälle före och flyttas till tillfället i den nya planen, utom när den nya redan har ett resultat.
 * @param {Record<string, Record<string, string>>} resultat
 * @param {{ uppfoljning: { rad: number, typ: string, tillfallen: { datum: string }[] }[] }} forut planen före ändringen
 * @param {{ uppfoljning: { rad: number, typ: string, tillfallen: { datum: string }[] }[] }} nu planen efter
 */
export function resultatenFoljerFore(resultat, forut, nu) {
  let ut = resultat;
  for (const u of nu.uppfoljning.filter((x) => x.typ === 'fore')) {
    const gammal = forut.uppfoljning.find((x) => x.rad === u.rad && x.typ === 'fore')?.tillfallen[0]?.datum;
    const ny = u.tillfallen[0]?.datum;
    if (!gammal || !ny || gammal === ny) continue;
    const g = resultatetsNyckel(u.rad, gammal), n = resultatetsNyckel(u.rad, ny);
    if (!ut[g] || ut[n]) continue;
    const { [g]: varde, ...resten } = ut;
    ut = { ...resten, [n]: varde };
  }
  return ut;
}
/**
 * Nyckeln till ett resultat, uppföljningens rad och tillfällets datum, "2-2026-11-16", skriven och läst på ett ställe
 * (rotprovet inför Planera 1.0, nr 29: nyckeln skrevs på två ställen och lästes på fyra sätt). urResultatetsNyckel ger raden
 * och datumet, eller null för det som inte är en nyckel.
 * @param {number} rad @param {string} datum
 */
export const resultatetsNyckel = (rad, datum) => `${rad}-${datum}`;
/** @param {string} nyckel @returns {{ rad: number, datum: string } | null} */
export const urResultatetsNyckel = (nyckel) => { const m = /^(\d+)-(\d{4}-\d{2}-\d{2})$/.exec(String(nyckel)); return m ? { rad: Number(m[1]), datum: m[2] } : null; };
export const resultatensNycklar = (f) => Object.entries(f?.resultat ?? {}).filter(([, v]) => Object.values(v ?? {}).some((x) => String(x ?? '').trim())).map(([k]) => k).sort();
/**
 * Uppföljningens rad med sitt namn, i raden och vid elevens resultat: den första raden efter insatsen heter Efter insatsen,
 * en rad som heter efter insatsens vecka säger det, och metodens veckor i namnet heter som planens (narIText; Codex
 * 2026-10-25: "Avstämning vecka 4" behöll metodens nummer).
 * @param {Plan} plan
 * @param {{ uppfoljning: { nar: string }[] }} info
 * @param {number} rad
 */
export const uppfoljningensNamn = (plan, info, rad) => (rad === plan.uppfoljning.find((x) => x.typ === 'efter')?.rad ? 'Efter insatsen' : narIText(info.uppfoljning[rad]?.nar ?? '', plan.borja));
/**
 * Märket på en vecka i listan där metodens uppföljning görs: det metoden gör, och inte när. "Varannan vecka", "Var tredje vecka",
 * "Vecka 5" och "Efter vecka 4" säger när men inte vad, så märket heter Uppföljning, och "Gruppreflektion varannan vecka" heter
 * Gruppreflektion (användbarhetsprovet inför 1.0: etiketterna sa inte vad som görs; märket sitter redan på veckan, så tiden i
 * namnet säger inget mer).
 * @param {string} nar uppföljningens namn, som uppfoljningensNamn ger det
 */
export const uppfoljningensMarke = (nar) => {
  const t = utanFogar(String(nar ?? '')).trim();
  if (!t || /^(?:efter\b|före\b|varannan\b|var\s(?:tredje|fjärde|\d+:e)\b|vecka\s\d|(?:\p{L}+\s)?veckor\sefter\b)/iu.test(t)) return 'Uppföljning';
  const namn = t.replace(new RegExp(String.raw`\s+(?:varannan\svecka|var\s(?:tredje|fjärde|\d+:e)\svecka|vecka\s\d+(?:${STRECK}\d+)?)$`, 'iu'), '').trim();
  return stor(namn);
};
/** Uppföljningens rader med datum, som sammanställningen, sidan och pdf:en visar dem. @param {Plan} plan @param {{ uppfoljning: { nar: string }[] }} info @param {string[]} [nycklar] resultatens nycklar (resultatensNycklar) */
/**
 * Uppföljningens rader i en text, lika i planens sammanfattning, texten till åtgärdsprogrammet, sammanställningen och pdf:en
 * (svar-rot-fable 2026-12-02, nr 16, och svar-konsistens samma dag: sammanfattningen och den kopierade sammanställningen tog
 * raderna med datum och perioderna, texten och pdf:en också det som görs i varje pass): raderna med datum, och det som görs i
 * varje pass eller vecka. En följd av veckor, som Kort utan beröring vecka 1–4, är ingen mätning och står inte med (planera,
 * verifieringen av K-559), en rad vars tillfällen ligger efter planens slut inte heller, och villkoren, som läraren bedömer när
 * det händer, inte heller (buggjakten inför lanseringen, C1). utan är raden med metodens egen skattning när läraren följer
 * insatsen, som har en egen mening (egnaSkattningen).
 * @param {Plan} plan
 * @param {{ uppfoljning: { nar: string }[] }} info
 * @param {string[]} [nycklar] resultatens nycklar (resultatensNycklar)
 * @param {number} [utan]
 */
export const uppfoljningensRader = (plan, info, nycklar = [], utan) => plan.uppfoljning.filter((u) => (uppfoljningensDatum(u, nycklar).length || u.typ === 'lopande') && !u.period && u.rad !== utan).map((u) => uppfoljningensRad(plan, info, u, nycklar));
/**
 * Metodens egen skattning som läraren följer insatsen med, i stället för skattningen mot målet: skattningen av gruppen med en
 * skala, eller det läraren räknar om eleven (K-559, K-815). Dess rad i uppföljningen står i en egen mening i texterna.
 * @template {{ vem: string, skala?: unknown, antal?: unknown[] }} T
 * @param {{ skattningar?: T[] }} plan
 * @returns {T | undefined}
 */
export const egnaSkattningen = (plan) => (plan.skattningar ?? []).find((x) => (x.vem === 'gruppen' && !!x.skala) || (x.vem === 'eleven' && !!x.antal?.length));
/** Vad skattningen är, i en text: "skattning varje vecka, 1 till 5, av hur väl eleven klarar målet på egen hand". @param {string} vem eleven, eleverna eller gruppen @param {boolean} [varjeVecka] */
export const skattningenText = (vem, varjeVecka = true, mal = 'målet') => `skattning${varjeVecka ? ' varje vecka' : ''}, 1 till ${SKALAN.length}, av hur väl ${vem} klarar ${mal} på egen hand`;

/**
 * Texten till åtgärdsprogrammet (Niclas 2026-10-24: "kopiera text till ÅP ... mål, varaktighet, tider och dagar och vad
 * eleven ska arbeta med, alltså metodens innehåll kort och koncist"), i den ordning den står under Åtgärder: åtgärden,
 * målet, omfattningen med dagar, tider och datum, vad eleven arbetar med vecka för vecka, uppföljningen och metodens
 * adress. Den säger det planerade, och hur många pass som är bockade när läraren har bockat dem. Målet är lärarens eget
 * (val.mal) eller metodens (info.mal), och innehållet är metodens steg i korta rubriker (info.steg, en per rad i
 * progressionen). Texten har inga namn. o.minuter är passets längd utan klockslag; har läraren satt tider räknas längden
 * ur dem (passensMinuter). Raderna står i dokumentationsrader.
 * @param {Parameters<typeof dokumentationsrader>[0]} info
 * @param {Plan} plan
 * @param {Val} val
 * @param {Parameters<typeof dokumentationsrader>[3]} o
 */
export const dokumentationstext = (info, plan, val, o) => dokumentationsrader(info, plan, val, o).map(radText).join('\n');
/**
 * Etiketten för det eleverna arbetar med, i texten till åtgärdsprogrammet, som gäller en elev, och i gruppens sammanställning
 * (svar-utskrifter 2026-12-02: "Eleven arbetar med" i gruppens pdf).
 * @param {boolean} [enElev]
 */
export const arbetarMed = (enElev = true) => `${enElev ? 'Eleven' : 'Eleverna'} arbetar med`;
/** En rad med etikett som text, "Omfattning: 18 pass …", eller bara texten. @param {{ etikett?: string, text: string }} r */
export const radText = (r) => (r.etikett ? `${r.etikett}: ${r.text}` : r.text);
/**
 * Texten till åtgärdsprogrammet som rader, en rot för texten som kopieras och tabellen Innehållet i insatsen i
 * sammanställningens pdf (Niclas 2026-10-28: "Ha en rubrik om Innehållet i insatsen"), så att de aldrig säger olika saker:
 * etiketten, som Omfattning, och texten, och en mening utan etikett.
 * @param {{ titel: string, undertitel?: string, atgard?: string, adress: string, mal?: string, steg?: string[], uppfoljning: { nar: string }[], nivaNamn?: string, valet?: { varden: [string, string][] } }} info
 * @param {Plan} plan
 * @param {Val} val
 * @param {{ minuter: number, passen?: { planerade: number, gjorda: number, varit: number, gjordaVarit: number, slut: boolean }, folj?: boolean, avstamning?: { beslut?: string, not?: string }, utvardering?: { beslut?: string, not?: string }, elever?: { namn: string }[], pagar?: boolean, lektioner?: { namn: string, datum: string[] }[], lektionerSedan?: boolean, extraPass?: { datum: string }, tidigareAvslut?: { pass: number, not?: string }[] | null, resultat?: string[] }} o utvärderingen och eleverna: anledningen när insatsen avslutades tidigare, utan elevernas namn; i en serie de valda lektionerna med passens datum, och om fler väljs sedan; en versions extra pass före pass 1 (extraPassetsDag), som omfattningen räknar med (Codex 2026-10-27)
 * @returns {{ etikett?: string, text: string }[]}
 */
export function dokumentationsrader(info, plan, val, o) {
  /** @type {{ etikett?: string, text: string }[]} */
  const rader = [];
  // Undertitelns årskurser gäller metoden, inte eleven: "för åk 3–7" och "för F–6" (de kalla testarna 2026-10-24).
  const under = info.undertitel ? liten(info.undertitel.replace(/\.$/, '').replace(/,?\s*för (?:åk\s*)?[F\d][\d–-]*(?:\s*(?:och|till)\s*\d+)?$/i, '')) : '';
  // En metod där åtgärden är det de vuxna gör säger det med metodens egen mening (plan.atgard; den kalla testaren 2026-11-23).
  rader.push({ etikett: 'Åtgärd', text: info.atgard ? `${info.titel}. ${info.atgard}` : `${info.titel}${under ? `, ${under}` : ''}.` });
  const mal = val.mal || info.mal;
  if (mal) rader.push({ etikett: 'Mål', text: malText(mal) });
  // Det eleven har valt, som tecknet och den lugna platsen (K-822), med fältens namn och det läraren skrev.
  if (info.valet?.varden.length) rader.push({ text: valetsText(info.valet.varden) });
  const dagar = dagarnasText(val, plan);
  // Metodens skattning av gruppen står i meningen om att följa insatsen, och inte en gång till bland uppföljningens rader (den
  // kalla testaren av K-559 2026-10-26).
  const gruppens = o.folj ? egnaSkattningen(plan) : undefined;
  const v1 = plan.veckor[0]?.vecka.vecka, v2 = plan.veckor[plan.veckor.length - 1]?.vecka.vecka;
  const omf = omfattningen(plan, passensMinuter(val, o.minuter, plan));
  // Periodens kalenderveckor skrivs som stegens veckor längre ner i samma text och som i resten av modulen, "v. 45–50", och
  // över nyår "v. 51 till v. 2" (K-851, NR4: raden skrev ensam "v. 45 till v. 50").
  if (omf.period) rader.push({ etikett: 'Omfattning', text: `${omf.pass}, ${dagar}, ${omf.period} (${kalenderveckor(v1, v2)})${o.extraPass ? `, och det extra passet före pass 1, ${dagText(o.extraPass.datum)}` : ''}${info.nivaNamn ? `, på nivån ${info.nivaNamn}` : ''}.` });
  // Passen med egen tid i en egen mening efter omfattningen (egnaTiderText; Sonnet i slutrundan inför 1.0, K-855).
  if (omf.period && egnaTiderText(val, plan)) rader.push({ text: egnaTiderText(val, plan) });
  // Förlängningens uppehåll, med samma mening som sammanställningen (uppehalletsText; lagning-3, L3).
  if (uppehalletsText(plan, o.tidigareAvslut)) rader.push({ text: uppehalletsText(plan, o.tidigareAvslut) });
  // En insats som avslutades tidigare säger det, med lärarens anledning utan elevernas namn (K-542), också när ett annat
  // beslut har kommit efter avslutet (tidigareAvslut).
  if (avslutetText(plan)) rader.push({ text: utvarderingenText(plan, o.utvardering?.beslut === 'avsluta' ? o.utvardering : undefined, o.pagar, o.tidigareAvslut) });
  // Det eleven arbetar med: metodens steg i planens ordning, med kalenderveckorna. Pass i följd med samma steg står ihop, och
  // ett lov mitt i står inte med i veckorna (kalenderveckornaFor).
  /** @type {{ steg: number | null, datum: string[] }[]} */
  const grupper = [];
  for (const p of plan.pass) {
    const steg = p.steg ?? null;
    const sista = grupper[grupper.length - 1];
    if (sista && sista.steg === steg) sista.datum.push(p.datum);
    else grupper.push({ steg, datum: [p.datum] });
  }
  const innehall = grupper.filter((g) => g.steg !== null && info.steg?.[g.steg]).map((g) => `${veckornaIPlanen(String(info.steg?.[/** @type {number} */ (g.steg)]), plan.borja).replace(/[.;]\s*$/, '')} (${kalenderveckornaFor(g.datum)})`);
  // I en serie med lektioner vecka för vecka (K-551) är det lektionerna som är valda, och de efter väljs efter vad gruppen
  // klarar, så texten säger inte lektioner som inte är valda.
  if (o.lektioner) {
    const valda = o.lektioner.map((g) => `${g.namn} (${kalenderveckornaFor(g.datum)})`);
    rader.push({ etikett: arbetarMed(), text: `${valda.length ? `${valda.join('; ')}. ` : ''}${o.lektionerSedan ? `${valda.length ? 'Lektionerna efter' : 'Lektionerna'} väljs vecka för vecka efter vad gruppen klarar.` : ''}`.trim() });
  } else if (innehall.length) {
    // Passen efter metodens sista steg, som en förlängnings veckor, har inget eget steg i metoden, och raden säger att insatsen
    // fortsätter med stegen de veckorna (lagning-4, M3: förlängningens veckor räknades inte in).
    const sistaSteget = grupper.map((g) => g.steg !== null).lastIndexOf(true);
    const efter = grupper.slice(sistaSteget + 1).flatMap((g) => g.datum);
    rader.push({ etikett: arbetarMed(), text: `${[...innehall, ...(efter.length ? [`fortsättning på stegen (${kalenderveckornaFor(efter)})`] : [])].join('; ')}.` });
  }
  // Uppföljningens rader ur roten, som sammanfattningen och sammanställningen (uppfoljningensRader).
  const tider = uppfoljningensRader(plan, info, o.resultat, gruppens?.rad);
  if (tider.length) rader.push({ etikett: 'Uppföljning', text: `${tider.join('. ')}.` });
  if (o.folj) {
    const m = mittVeckan(plan, o.avstamning);
    // Med metodens skattning av gruppen följs insatsen med den (K-559).
    const g = gruppens;
    // I en metod med en elev räknar läraren det metoden säger, som svåra stunder och lösningar (K-815).
    const vad = g?.skala ? `${stor(uppfoljningensNamn(plan, info, g.rad))}, ${g.skala.fran} till ${g.skala.till}, av gruppen` : g?.antal?.length ? `${stor(uppfoljningensNamn(plan, info, g.rad))} räknas ${uppraknat(g.antal.map((a) => liten(a.namn)))}` : stor(skattningenText('eleven'));
    rader.push({ text: `${vad}${m ? `, med avstämning mitt i insatsen ${planveckansNamn(plan, plan.veckor[m - 1]).text}` : ''} och utvärdering efter insatsen.` });
    // Avstämningens beslut och mening, som i sammanställningen, utan elevernas namn (avstamningensRad; C16).
    const avstamningen = m ? avstamningensRad(planveckansNamn(plan, plan.veckor[m - 1]).text, o.avstamning) : null;
    if (avstamningen) rader.push(avstamningen);
    // Utvärderingens beslut och mening efter insatsen, som avstämningens och med sammanställningens etikett, när insatsen inte
    // avslutades tidigare, där raden om avslutet ovan säger den (Haiku som lärare inför 1.0, P2: texten slutade med "och
    // utvärdering efter insatsen", utan utvärderingen som läraren hade skrivit).
    if (!avslutetText(plan) && (o.utvardering?.beslut || o.utvardering?.not)) rader.push({ etikett: UTVARDERINGENS_NAMN, text: utvarderingenText(plan, o.utvardering, o.pagar, o.tidigareAvslut) });
  }
  // De bockade passen med samma mening som sammanställningen, ur roten bockadePass (svar-rot-fable nr 1, svar-konsistens).
  if (o.passen) rader.push({ etikett: 'Pass', text: passensLage(o.passen) });
  // Texten har inga namn: varje rad utom adressen går genom utanNamn, också målet som läraren har skrivit, som i
  // sammanställningens text (Codex 2026-12-02, svar-b nr 8: målet behöll namnet här men inte där).
  return [...rader.map((r) => ({ ...r, text: utanNamn(r.text, o.elever ?? []) })), { etikett: 'Metoden', text: info.adress }];
}

// ---------- Följ insatsen ----------

/**
 * Passets dag i planen: dagen det låg på innan det flyttades. Bockarna sparas på den, så att de står kvar när planen
 * ändras efteråt (en upprepad vecka eller ett lov flyttar numren men inte dagarna som har varit).
 * @param {Pass} p
 */
export const passetsDag = (p) => p.flyttatFran ?? p.datum;
/**
 * Har passet varit? Dagen före i dag, eller i dag när läraren har bockat det. Planen vet dagen och inte klockan, så dagens pass
 * har varit först när det är bockat, och annars i morgon: raden om passen som har varit räknar inte ett pass som läraren inte
 * har haft än (Planera 1.0, M12, sajtens K-525 och K-850: klockan 9 räknades passet klockan 13.15 samma dag som varit, "6 av
 * de 7 pass som har varit är bockade"). En rot för sammanställningens tal, på sidan, i pdf:erna och i texterna.
 * @param {string} datum passets dag @param {string} idag @param {boolean} gjort passet är bockat
 */
export const passetHarVarit = (datum, idag, gjort) => datum < idag || (datum === idag && gjort);
/**
 * Passet som redan ligger på en dag i veckan, utom passet som flyttas: en dag har ett pass, så en flytt dit görs inte, och
 * planen säger varför (buggjakten inför lanseringen, C18: Ändra passet till en dag med ett pass gjorde ingenting och sa inget).
 * @param {{ pass: Pass[] }} plan @param {PlanVecka} v @param {string} datum @param {string} utom passets dag före flytten
 */
export const passetPaDagen = (plan, v, datum, utom) => veckansPass(plan, v).find((p) => p.datum === datum && passetsDag(p) !== utom);
/**
 * Dagen som ett pass hade innan det flyttades till datumet. En dag har ett pass, så ett pass som har flyttats till en dag där
 * passet är inställt kom dit efter att det ställdes in, och Ångra på dagen tar tillbaka den senaste ändringen, flytten, och inte
 * inställningen (C17: Ångra gav torsdagen två pass och fredagen inget).
 * @param {Val} val @param {string} datum
 */
export const flyttatHit = (val, datum) => Object.entries(val.flytta ?? {}).find(([fran, till]) => till === datum && fran !== datum)?.[0];
/**
 * Valen när läraren ställer in passet på en dag: dagen stryks och flytten dit tas bort, och är passet insatsens sista efter ett
 * avslut slutar insatsen med passet före. Avslutet gäller dagen läraren valde, så nästa pass får inte numret och inget pass som
 * avslutet strök kommer tillbaka (rotprovet 2026-10-31, B2: fredagens pass fick numret 8 och insatsen slutade med ett pass som
 * avslutet hade strukit). Har det sista passet inget pass före sig går det inte att ställa in (null), och fore säger passet
 * insatsen nu slutar med.
 * @param {Plan} plan
 * @param {Val} val
 * @param {string} dag passets dag i planen (passetsDag)
 * @returns {{ val: Val, fore?: Pass } | null}
 */
export function installtPass(plan, val, dag) {
  const flytta = { ...(val.flytta ?? {}) };
  delete flytta[dag];
  const ut = { ...val, flytta, stryk: [...new Set([...(val.stryk ?? []), dag])] };
  const pass = plan.pass.find((p) => passetsDag(p) === dag);
  const ordning = iDatumordning(plan.pass);
  const fore = pass ? ordning.filter((p) => efterDatum(p, pass) < 0).pop() : undefined;
  if (plan.slut && pass && passetsPlats(pass) === plan.slut) return fore ? { val: { ...ut, slut: passetsPlats(fore) }, fore, avslutet: true } : null;
  // Det sista passet i en period i veckor, utan avslut: insatsen slutar med passet före, och fore säger det, så att beskedet
  // kan säga det (verifieringen 4 inför lanseringen, fynd 7: beskedet sa bara "Passet är inställt."). I en period i pass får
  // kursen ett nytt pass sist, så där slutar insatsen inte tidigare.
  return pass && fore && plan.enhet === 'veckor' && ordning[ordning.length - 1] === pass ? { val: ut, fore } : { val: ut };
}
/**
 * Beskedet när läraren ställer in ett pass, ur installtPass: slutar insatsen nu med passet före säger det vilket pass och vilken
 * dag, och efter ett avslut att passen som avslutet strök inte kommer tillbaka (rotprovet 2026-10-31, B2; verifieringen 4
 * inför lanseringen, fynd 7).
 * Annars säger beskedet vart passets innehåll går, ur planen efter inställningen (Sonnet i slutrundan inför 1.0, K-855: "Passet
 * försvinner ur veckan … men planen säger inget om vad som händer med passets bråk eller mall"): i en kurs i pass flyttas passen
 * efter fram och kursen får ett pass sist; i en progression i pass flyttas innehållet fram ett pass och planen slutar som förut,
 * eftersom ett inställt pass inte tar något nummer; annars står veckans innehåll kvar i veckans andra pass, och har veckan inga
 * pass kvar säger veckan själv vart innehållet går (installdaText på sidan).
 * @param {{ fore?: Pass, avslutet?: boolean }} inst
 * I en metod där veckans pass har var sitt innehåll tar passet sin del av veckan med sig, och beskedet säger det som veckan
 * gör på en röd dag (varSittInnehallText).
 * @param {{ efter: Plan, stegEnhet?: string, dag: string, varSittInnehall?: boolean, helt?: boolean }} [o] planen efter
 * inställningen, metodens stegEnhet, passets dag, om veckans pass har var sitt innehåll, och om passet har ett eget namn och är
 * ett helt pass (varSittInnehallText)
 */
export const installtBesked = (inst, o) => {
  if (inst.fore) return `Passet är inställt. Insatsen slutar nu med ${passetsNamn(inst.fore.nr).text}, ${dagText(inst.fore.datum)}${inst.avslutet ? ', och passen som avslutet strök kommer inte tillbaka' : ''}.`;
  if (!o) return 'Passet är inställt.';
  if (o.efter.enhet === 'pass') return `Passet är inställt. Passen efter flyttas fram ett pass, och kursens sista pass är nu ${dagText(o.efter.sistaPass ?? '')}.`;
  if (o.stegEnhet === 'pass') return 'Passet är inställt. Passens innehåll flyttas fram ett pass, och planen slutar som förut, med ett pass mindre.';
  const v = o.efter.veckor.find((w) => w.bortfall.some((b) => b.datum === o.dag && b.varfor === 'installt'));
  if (v && !v.pass.length) return 'Passet är inställt, och veckan har inga pass kvar. Veckan säger vart veckans innehåll går.';
  if (o.varSittInnehall) return `Passet är inställt. ${varSittInnehallText(o.efter.pass.some((x) => x.datum > o.dag), { angra: true, helt: o.helt })}`;
  return `Passet är inställt. Veckans innehåll står kvar i de andra passen i veckan, och planen slutar som förut. ${FLYTTA_MED_ANGRA}.`;
};
/**
 * Säger en av metodens rader under Justera att läraren lägger in fler pass i veckan, som Bråkkursens "lägger du in pass 3 i
 * veckorna som är kvar", De fyra räknesättens "Ett tredje pass" och Läslistors "gå från fyra till fem pass i veckan"? Då säger
 * planen var det görs, med en knapp till Dagar i Ändra planen (Sonnet i slutrundan inför 1.0, K-855: "Jag hittade ingen knapp
 * som lägger in ett pass"). Mellanrummen kan vara hårda i metodens text, som i Bråkkursens "pass 3".
 * @param {string} rad
 */
export const justeraMedFlerPass = (rad) => /lägger\s+du\s+in\s+pass\s+\d|ett\s+(?:tredje|fjärde|femte)\s+pass|från\s+\S+\s+till\s+\S+\s+pass\s+i\s+veckan/i.test(rad);
/** Meningen efter en sådan rad, före knappen Ändra dagarna. */
export const FLER_PASS_I_JUSTERA = 'Det gör du under Dagar i Ändra planen, och dagarna gäller från i dag.';
/**
 * Meningen när ett pass faller bort i en metod där veckans pass har var sitt innehåll, på en röd dag eller inställt, så att
 * veckan och beskedet efter Ställ in säger samma (K-855; Rimligheten 2026-10-26: Faktatextsamtals sista modellpass föll på
 * julafton utan ett ord). I beskedet efter Ställ in, med `o.angra`, säger meningen hur passet hålls en annan dag, med Ångra,
 * i stället för att säga det två gånger (genomgången i telefonen inför 1.0).
 * Ett pass med eget namn, som Läsarens prov eller Tidningens pass (`o.helt`), är ett helt pass som inte får plats i nästa, så
 * meningen säger bara att det hålls en annan dag (den andra verifieringen av Planera 1.0.2, P2: rådet om nästa pass gick emot
 * Skrivkursens regel om ett extra pass före vecka 4).
 * @param {boolean} nastaFinns finns det ett pass efter i planen
 * @param {{ angra?: boolean, helt?: boolean }} [o]
 */
export const varSittInnehallText = (nastaFinns, o) => {
  // Ett helt pass får inte plats i nästa, varken i veckan eller i beskedet efter Ställ in (Codex för 1.0.3, P1).
  const nasta = nastaFinns && !o?.helt;
  return o?.angra
    ? `${VAR_SITT_INNEHALL}. ${FLYTTA_MED_ANGRA}${nasta ? '. Annars tar ni det som föll bort i nästa pass' : ''}.`
    : `${VAR_SITT_INNEHALL}, så håll det en annan dag${o?.helt ? '' : ' i veckan'} om ni kan${nasta ? ', eller ta det som föll bort i nästa pass' : ''}.`;
};
const VAR_SITT_INNEHALL = 'Veckans pass har var sitt innehåll, och planen lägger inget pass i stället';
const FLYTTA_MED_ANGRA = 'Vill ni hålla passet en annan dag i veckan, tryck Ångra och flytta det';

/**
 * Skalan när läraren följer insatsen (Niclas 2026-10-24: "skatta enkelt 1-5 hur väl den nu klarar av metodens centrala
 * förmåga självmant"): hur väl eleven klarar insatsens mål på egen hand. Målet står ovanför skattningen (Niclas samma dag:
 * "Så man vet vad man skattar för"). Stegen har korta namn, så att två lärare skattar lika.
 */
export const SKALAN = Object.freeze(['Inte än', 'Med mycket stöd', 'Med visst stöd', 'Oftast själv', 'Själv och säkert']);
/**
 * Veckans gång, hur veckan gick för gruppen eller eleven, som läraren skattar om hen vill: en egen skala och inte målets, så
 * att en vecka som gick okej aldrig läses som "med visst stöd" (svar-utskrifter 2026-12-02). En rot för knapparna i veckan,
 * diagrammet, pdf:en, texterna och rensningen (K-651, svar-rot-fable nr 14: listan fanns bara på sidan).
 */
export const GANG = Object.freeze(['Dåligt', 'Ganska dåligt', 'Okej', 'Bra', 'Mycket bra']);
/**
 * Hur veckorna gick i en mening, lika på sidan, i pdf:en och i texten som kopieras: skalan med sina ändar, de skattade veckorna
 * med värdet och ordet, och medlet, "Hur veckorna gick, 1 dåligt till 5 mycket bra: vecka 1 (v. 45): 3 okej, vecka 2 (v. 46): 4
 * bra. Medel 3,5." Kort ger skalan och medlet, under ett diagram som visar veckorna. Ingen text utan skattade veckor.
 * @param {{ veckor: { nr: number, vecka: number, innehall: number, gang?: number, skattning?: number }[], veckomedel: number | null }} s
 * @param {boolean} [kort]
 */
export function gangensText(s, kort = false) {
  const veckorna = skattadeVeckor(s);
  if (!veckorna.length) return '';
  const steg = (/** @type {number} */ n) => `${n} ${liten(GANG[n - 1] ?? '')}`;
  const skala = `Hur veckorna gick, ${steg(1)} till ${steg(GANG.length)}`;
  if (veckorna.length === 1) return `${skala}: ${veckansNamn(veckorna[0]).text}: ${steg(/** @type {number} */ (veckorna[0].skattning))}.`;
  return kort ? `${skala}: medel ${decimal(s.veckomedel)}.` : `${skala}: ${veckorna.map((v) => `${veckansNamn(v).text}: ${steg(/** @type {number} */ (v.skattning))}`).join(', ')}. Medel ${decimal(s.veckomedel)}.`;
}
/** Avstämningen mitt i insatsen som rubrik och etikett, lika på sidan, i pdf:en och i texterna (K-651: tre etiketter för samma sak). */
export const AVSTAMNINGENS_NAMN = 'Avstämning mitt i insatsen';
/** Utvärderingens namn, som etikett i sammanställningen och i texten till åtgärdsprogrammet. */
export const UTVARDERINGENS_NAMN = 'Utvärdering efter insatsen';
/** Frågan till skattningen, om eleven eller gruppen. @param {boolean} [grupp] */
export const skattningsfragan = (grupp = false) => `Hur väl klarar ${grupp ? 'gruppen' : 'eleven'} målet på egen hand?`;
/** Gruppens nyckel i skattningen, när läraren följer insatsen utan elevlista. */
export const GRUPPEN = 'grupp';
/**
 * Orden för den planen gäller, gruppen eller i en metod med en elev eleven (arEnElev, K-816), lika på sidan, i pdf:en och i
 * texterna: gruppen, Gruppen, gruppens och Gruppens.
 * @param {boolean | undefined} enElev
 */
export const vemsOrd = (enElev) => (enElev ? { den: 'eleven', Den: 'Eleven', dens: 'elevens', Dens: 'Elevens' } : { den: 'gruppen', Den: 'Gruppen', dens: 'gruppens', Dens: 'Gruppens' });
/** Hur många elever elevlistan rymmer: en hel klass, eftersom en metod som Högläsning i par görs med klassen. */
export const ELEVLISTANS_LANGD = 32;

/**
 * Det läraren har fört in, rensat till det sidan kan visa: rätt slag av värde i varje fält, datum som är datum, skattningar
 * 1 till 5 och texter med sin längd. Det som inte går att läsa tas bort, så att en kopia som har ändrats för hand aldrig får
 * sidan att stanna (Codex 2026-10-24: en kopia med gjorda: null gjorde sidan obrukbar, också efter omladdning).
 * @param {unknown} f
 * @returns {Foljd}
 */
export function rensaFoljd(f) {
  const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const lista = somLista;
  const text = rentText;
  const id = (x) => typeof x === 'string' && /^[a-z0-9]{1,12}$/i.test(x);
  const steg = (x) => iSkalan(x, { fran: 1, till: SKALAN.length });
  const per = (x, fn) => Object.fromEntries(Object.entries(obj(x)).flatMap(([k, v]) => { const ut = fn(k, v); return ut === undefined ? [] : [[k, ut]]; }));
  const g = obj(f);
  // En elev vars namn sparades medan läraren skrev är ett utkast, som en annan flik inte sparar som ett tidigare namn (K-537).
  // En elev som kom till i en lista som redan fanns har datumet då (fran), så att närvaron räknas därifrån (verifieringen av
  // K-559 2026-10-26: en ny elev fick närvaro i passen före).
  const elev = (e) => (id(e?.id) && text(e?.namn, 30) ? [{ id: e.id, namn: text(e.namn, 30), ...(e.utkast === true ? { utkast: true } : {}), ...(arDatum(e.fran) ? { fran: e.fran } : {}) }] : []);
  const elever = lista(g.elever).flatMap(elev).filter((e, i, alla) => alla.findIndex((x) => x.id === e.id) === i).slice(0, ELEVLISTANS_LANGD);
  // Eleverna som har lämnat listan, med id, så att en elev som skrivs in igen får tillbaka det som förts in, också efter en
  // omladdning (samma verifiering: Ebbas skattning var borta när hon kom tillbaka).
  const lamnade = lista(g.lamnade).flatMap(elev).filter((e, i, alla) => alla.findIndex((x) => x.id === e.id) === i && !elever.some((x) => x.id === e.id)).slice(-64);
  const beslut = (x, tillatna) => {
    const b = obj(x), not = text(b.not, 200);
    return tillatna.includes(b.beslut) || not ? { ...(tillatna.includes(b.beslut) ? { beslut: b.beslut } : {}), ...(not ? { not } : {}) } : undefined;
  };
  const avstamning = beslut(g.avstamning, BESLUTEN.avstamning), utvardering = beslut(g.utvardering, BESLUTEN.utvardering);
  const borttagna = [...new Set(lista(g.borttagna).map((n) => text(n, 30)).filter(Boolean))].slice(-100);
  // Metodens egna skattningar per instrument och vecka, och lärarens länkar till sitt formulär och sin sammanställning, som
  // bara står i webbläsaren och i planens fil (K-559). Skalan prövas där värdet läses (linjen).
  // I en metod med en elev har det läraren räknar också veckan före start (RAKNAS_FORE, K-815).
  const matt = per(g.matt, (k, v) => (text(k, 60) ? per(v, (d, x) => ((arDatum(d) || d === RAKNAS_FORE) && Number.isInteger(x) && x >= 0 && x <= 100 ? x : undefined)) : undefined));
  const lankar = per(g.lankar, (k, v) => {
    if (!text(k, 60)) return undefined;
    const l = obj(v), formular = rensadLank(l.formular), sammanstallning = rensadLank(l.sammanstallning);
    const ut = { ...(formular ? { formular } : {}), ...(sammanstallning ? { sammanstallning } : {}) };
    return Object.keys(ut).length ? ut : undefined;
  });
  const lektionPa = per(g.lektionPa, (d, v) => (arDatum(d) && Number.isInteger(v) && v >= 1 && v <= 99 ? v : undefined));
  // Lär dig metoden (sajtens K-628): lärarens klasser och grupper, en kommentar för veckan och en per klass, svaret på Gick
  // det?, checklistans bockar, klassernas skattning, svaren Mitt i och avslutet. Fälten står bara i en plan som har dem, så att en plan i Stödundervisning är som förut.
  const klasser = lista(g.klasser).flatMap((k) => (id(k?.id) && text(k?.namn, KLASSENS_NAMN) ? [{ id: k.id, namn: text(k.namn, KLASSENS_NAMN), ...(k.borta === true ? { borta: true } : {}) }] : [])).filter((k, i, alla) => alla.findIndex((x) => x.id === k.id) === i);
  const aktiva = klasser.filter((k) => !k.borta).slice(0, KLASSLISTANS_LANGD);
  const allaKlasser = [...aktiva, ...klasser.filter((k) => k.borta).slice(-2 * KLASSLISTANS_LANGD)];
  // Kommentaren, klassens rad och svaret Mitt i skrivs i fält med flera rader, och raderna står kvar som läraren skrev dem (sajtens
  // K-851, stressprovet ST8: de blev blanksteg när planen lästes).
  const kommentar = per(g.kommentar, (d, x) => (arDatum(d) && text(x, KOMMENTARENS_LANGD, true) ? text(x, KOMMENTARENS_LANGD, true) : undefined));
  const noter = per(g.noter, (d, v) => { const n = arDatum(d) ? per(v, (k, x) => (id(k) && text(x, KLASSNOTENS_LANGD, true) ? text(x, KLASSNOTENS_LANGD, true) : undefined)) : {}; return Object.keys(n).length ? n : undefined; });
  const gick = per(g.gick, (d, x) => (arDatum(d) && GICK_DET.includes(x) ? x : undefined));
  const bockat = [...new Set(lista(g.bockat).filter((x) => Number.isInteger(x) && x >= 0 && x < 100))].sort((a, b) => a - b);
  // Klassernas skattning på klassernas skala, lärarens svar Mitt i för en klass och avslutet med dagen och anledningen
  // (sajtens K-631).
  const klassvarden = per(g.klassvarden, (d, v) => { const n = arDatum(d) ? per(v, (k, x) => (id(k) && iSkalan(x, KLASSERNAS_SKALA) ? x : undefined)) : {}; return Object.keys(n).length ? n : undefined; });
  // I ett lager: klasserna, eller Mina lektioner, där läraren lade in veckans ställen (sajtens K-741). En äldre plan har inget.
  const inlagt = per(g.inlagt, (d, v) => { const n = arDatum(d) ? per(v, (k, x) => ((id(k) || k === MINA_LEKTIONER.id) && x === true ? true : undefined)) : {}; return Object.keys(n).length ? n : undefined; });
  const mittI = per(g.mittI, (k, x) => (id(k) && text(x, MITT_I_LANGD, true) ? text(x, MITT_I_LANGD, true) : undefined));
  const avslut = obj(g.avslut), anledning = text(avslut.not, ANLEDNINGENS_LANGD);
  // Avsluten i Planera insatsen som ett annat beslut har kommit efter, i ordning, med passet och lärarens anledning, så att varje
  // anledning står kvar efter förlängningarna (verifieringen 3 inför lanseringen, och rotprovet 2026-10-31, B1: planen minns
  // varje avslut). En plan som sparades med ett enda avslut läses som en lista med ett.
  // Det eleven har valt med läraren, fält för fält, och veckan då det sparades (K-822): RAKNAS_FORE när det valdes före
  // insatsens första vecka, annars veckans måndag. Övningens bockar är måndagen och gången, "2026-12-07#2".
  const valet = obj(g.valet);
  const varden = per(valet.varden, (k, v) => (text(k, VALETS_NAMN) && text(v, VALETS_LANGD) ? text(v, VALETS_LANGD) : undefined));
  const valetRent = Object.keys(varden).length ? { varden, ...(valet.fran === RAKNAS_FORE || arDatum(valet.fran) ? { fran: valet.fran } : {}) } : undefined;
  const ovat = [...new Set(lista(g.ovat).filter((x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}#[1-9]$/.test(x) && arDatum(x.slice(0, 10))))].sort();
  // Utvärderingen som den var före ett avslut, så att Ångra avslutet lägger tillbaka den (avslutaUtvarderingen).
  const fa = obj(g.foreAvslutet), faNot = text(fa.not, 200);
  const foreAvslutet = g.foreAvslutet && typeof g.foreAvslutet === 'object' && !Array.isArray(g.foreAvslutet) ? { ...(BESLUTEN.utvardering.includes(fa.beslut) ? { beslut: fa.beslut } : {}), ...(fa.anledning === true ? { anledning: true } : {}), ...(fa.anledning === true && faNot ? { not: faNot } : {}) } : undefined;
  const tidigare = avslutenFore(g.tidigareAvslut).slice(-AVSLUTENS_LANGD).flatMap((t) => { const x = obj(t), not = text(x.not, ANLEDNINGENS_LANGD); return arPlats(x.pass) || (Number.isInteger(x.pass) && x.pass > 0) ? [{ pass: x.pass, ...(not ? { not } : {}) }] : []; });
  return {
    ...(tidigare.length ? { tidigareAvslut: tidigare } : {}),
    ...(foreAvslutet ? { foreAvslutet } : {}),
    ...(allaKlasser.length ? { klasser: allaKlasser } : {}),
    ...(Object.keys(kommentar).length ? { kommentar } : {}),
    ...(Object.keys(noter).length ? { noter } : {}),
    ...(Object.keys(gick).length ? { gick } : {}),
    ...(bockat.length ? { bockat } : {}),
    ...(Object.keys(klassvarden).length ? { klassvarden } : {}),
    ...(Object.keys(inlagt).length ? { inlagt } : {}),
    ...(Object.keys(mittI).length ? { mittI } : {}),
    ...(arDatum(avslut.datum) ? { avslut: { datum: avslut.datum, ...(anledning ? { not: anledning } : {}) } } : {}),
    gjorda: [...new Set(lista(g.gjorda).filter(arDatum))].sort(),
    elever,
    ...(g.narvaro === true ? { narvaro: true } : {}),
    franvaro: per(g.franvaro, (d, v) => (arDatum(d) && Array.isArray(v) ? [...new Set(v.filter(id))] : undefined)),
    vecka: per(g.vecka, (d, v) => {
      if (!arDatum(d)) return undefined;
      const not = text(obj(v).not, 200);
      return { ...(steg(obj(v).varde) ? { varde: obj(v).varde } : {}), ...(not ? { not } : {}) };
    }),
    skattning: per(g.skattning, (d, v) => (arDatum(d) ? per(v, (k, x) => (id(k) && steg(x) ? x : undefined)) : undefined)),
    resultat: per(g.resultat, (k, v) => (urResultatetsNyckel(k) ? per(v, (e, x) => (id(e) && text(x, RESULTATETS_LANGD) ? text(x, RESULTATETS_LANGD) : undefined)) : undefined)),
    ...(avstamning ? { avstamning } : {}),
    ...(utvardering ? { utvardering } : {}),
    // Lektionerna efter måndag i en serie, som följer veckorna när de flyttas (lektionernaPaVeckorna).
    ...(Object.keys(lektionPa).length ? { lektionPa } : {}),
    ...(arDatum(g.oppen) ? { oppen: g.oppen } : {}),
    ...(borttagna.length ? { borttagna } : {}),
    ...(lamnade.length ? { lamnade } : {}),
    ...(arDatum(g.listan) ? { listan: g.listan } : {}),
    ...(Object.values(matt).some((v) => Object.keys(v).length) ? { matt: Object.fromEntries(Object.entries(matt).filter(([, v]) => Object.keys(v).length)) } : {}),
    ...(Object.keys(lankar).length ? { lankar } : {}),
    ...(valetRent ? { valet: valetRent } : {}),
    ...(ovat.length ? { ovat } : {}),
  };
}

// Det eleven väljer och övningen (K-822; Niclas 2026-11-23 om tecknet och den lugna platsen i Relationell vägledning: "De två
// behöver också tidigt planeras och tränas i insatsen och i Planera insatsen"). Metoden ger fälten (plan.valet) och övningen
// (plan.ovning) med sina meningar, och läraren skriver in det eleven har valt. Formen valdes ur en Sonnets och en Opus idéer
// (sajtens underlag/prov/relationell-vagledning/tecknet/). Reglerna står i REGLER.md under Det eleven väljer.

/** Så långt ett fälts namn och ett värde får vara, i tecken. */
export const VALETS_NAMN = 30;
export const VALETS_LANGD = 80;
/**
 * Veckorna med övningen: så många veckor som metoden säger från veckan då valet sparades, eller från insatsens första vecka
 * när det valdes före, och sedan veckan efter varje lov, den första veckan efter ett uppehåll i planens veckor. Utan val
 * finns ingen övning, så planen visar aldrig ett tecken som övat innan det finns.
 * @param {{ veckor: { mandag: string }[] }} plan
 * @param {{ fran?: string } | undefined} valet
 * @param {{ veckor: number, lov?: string }} ovning
 * @returns {{ mandag: string, efterLov: boolean }[]}
 */
export function ovningensVeckor(plan, valet, ovning) {
  if (!valet) return [];
  const start = !valet.fran || valet.fran === RAKNAS_FORE ? 0 : plan.veckor.findIndex((v) => v.mandag >= /** @type {string} */ (valet.fran));
  if (start < 0) return [];
  const slut = start + ovning.veckor;
  // Ett uppehåll i planens veckor är ett lov, också mellan de första veckorna (Codex 2026-11-23).
  return plan.veckor.flatMap((v, i) => {
    const efterLov = !!ovning.lov && i > start && dagarMellan(plan.veckor[i - 1].mandag, v.mandag) > 7;
    return (i >= start && i < slut) || efterLov ? [{ mandag: v.mandag, efterLov }] : [];
  });
}
/**
 * Det valda som text, en mening per fält, i texten till åtgärdsprogrammet och i sammanställningen som kopieras.
 * @param {[string, string][]} varden
 */
export const valetsText = (varden) => varden.map(([n, v]) => `${n}: ${/[.!?…]$/u.test(v) ? v : `${v}.`}`).join(' ');
/** Övningens bock: måndagen och gången. */
export const ovningensBock = (mandag, gang) => `${mandag}#${gang}`;
/**
 * Övningens rad i sammanställningen, lika på sidan, i pdf:en och i texten som kopieras: hur många av gångerna i övningens
 * veckor som är bockade (användbarhetsprovet 2026-11-23: sammanställningen räknade passen men inte övningen), eller tomt
 * utan val.
 * @param {{ veckor: { mandag: string }[] }} plan
 * @param {{ fran?: string } | undefined} valet
 * @param {{ namn: string, ganger: number, veckor: number, lov?: string }} ovning
 * @param {string[] | undefined} ovat
 */
export function ovningensRad(plan, valet, ovning, ovat) {
  const alla = ovningensVeckor(plan, valet, ovning).flatMap((v) => Array.from({ length: ovning.ganger }, (_, i) => ovningensBock(v.mandag, i + 1)));
  if (!alla.length) return '';
  const bockade = new Set(ovat ?? []);
  const gjorda = alla.filter((k) => bockade.has(k)).length;
  return `${ovning.namn}: ${gjorda} av ${alla.length} gånger ${gjorda === 1 ? 'är bockad' : 'är bockade'}.`;
}
/**
 * En tabell per rad och kolumn, som klassernas skattning vecka för vecka eller metodens skattningar per instrument och vecka,
 * med ett värde satt, eller borttaget med undefined, och raden borttagen när den blir tom (sajtens K-631).
 * @template T
 * @param {Record<string, Record<string, T>> | undefined} tabell
 * @param {string} rad
 * @param {string} kolumn
 * @param {T | undefined} varde
 * @returns {Record<string, Record<string, T>>}
 */
export const medVardet = (tabell, rad, kolumn, varde) => {
  const ut = { ...(tabell ?? {}) }, r = { ...(ut[rad] ?? {}) };
  if (varde === undefined) delete r[kolumn]; else r[kolumn] = varde;
  if (Object.keys(r).length) ut[rad] = r; else delete ut[rad];
  return ut;
};
/**
 * Namnen som texterna som lämnar webbläsaren tvättar bort: eleverna i listan och de som har stått i den. Ett namn som
 * lämnar listan sparas med planen, så att det inte följer med texten som kopieras, också i en annan flik som läser listan
 * medan läraren skriver, och lärarens meningar skrivs inte om (sajtens K-537; Codex 2026-10-25).
 * @param {Foljd | undefined} f
 * @returns {{ namn: string }[]}
 */
export const elevernasNamn = (f) => [...(f?.elever ?? []).map((e) => ({ namn: e.namn })), ...(f?.borttagna ?? []).map((namn) => ({ namn }))];

/**
 * Veckan mitt i insatsen, då läraren stämmer av om eleverna rör sig i rätt riktning (Niclas 2026-10-24: "en mitt i
 * insatsen avstämning och check om man börjar röra sig i rätt riktning för det metoden tränar"): den första veckan i
 * planen med metodens mittersta vecka, eller veckan med det mittersta passet när perioden räknas i pass. Planens sista vecka
 * har utvärderingen och ingen avstämning, och regeln står här, för sidan, diagrammen, pdf:erna och texterna (Planera 1.0, M10:
 * sidan hade regeln för sig, så diagrammen, pdf:en och texten till åtgärdsprogrammet visade en avstämning som veckan inte
 * hade). En avstämning som läraren redan har gjort står kvar i sin vecka också när insatsen sedan avslutas i den veckan: det
 * som är infört försvinner inte (utskrifterna samma dag: beslutet och meningen föll ur sammanställningen, pdf:en och texterna
 * efter avslutet och kom tillbaka efter Ångra).
 * @param {Plan} plan
 * @param {{ beslut?: string, not?: string } | null} [avstamning] avstämningen som läraren har fört in (Foljd.avstamning)
 */
export function mittVeckan(plan, avstamning) {
  if (!plan.veckor.length) return null;
  const sista = plan.veckor.length;
  // En förlängd insats har kvar sin avstämning i veckan den hade (verifieringen 2026-10-25: förlängningen flyttade
  // avstämningen till en vecka som redan hade varit). Veckan står i valen sedan förlängningen. En avstämning som redan har en
  // vecka står kvar, också i en plan på färre än fyra veckor.
  if (plan.mitt && plan.mitt < sista) return plan.mitt;
  // I planens sista vecka står bara en avstämning som läraren redan har gjort.
  if (plan.mitt === sista && (avstamning?.beslut || avstamning?.not)) return plan.mitt;
  // En insats som avslutades före sin avstämning, eller i avstämningens vecka innan den gjordes, har ingen: sista veckan har
  // utvärderingen (buggjakten 2026-10-25: Mitt i stod ensamt i diagrammet).
  if (plan.slut && plan.mitt) return null;
  // En plan på färre än fyra veckor har ingen avstämning: efter en vecka finns inget att stämma av (Rimligheten 2026-10-26:
  // Kompissamtals avstämning kom efter det första samtalet).
  if (sista < 4) return null;
  if (plan.enhet === 'pass') return plan.pass[Math.ceil(plan.pass.length / 2) - 1]?.vecka ?? null;
  // Metodens veckor i planen, utan upprepningarna, så att en plan som börjar på ett senare steg har sin egen mitt.
  const unika = [...new Set(plan.veckor.map((v) => v.innehall))];
  const mitt = unika[Math.ceil(unika.length / 2) - 1];
  return plan.veckor.find((v) => v.innehall === mitt)?.nr ?? null;
}

/**
 * Sammanställningen när läraren följer insatsen: passen som blev av vecka för vecka, varje elevs skattning vecka för
 * vecka (eller gruppens), avstämningen mitt i och utvärderingen efter, och resultaten i metodens egen uppföljning. Det
 * som läraren inte har fört in räknas inte: ett pass som inte är bockat är inte bockat, och närvaron räknas bara när
 * läraren noterar den (f.narvaro).
 * @param {Plan} plan
 * @param {Foljd} f
 * @param {string} idag
 */
export function sammanstallning(plan, f, idag, lektioner) {
  const gjorda = new Set(f.gjorda ?? []);
  const gjort = (p) => gjorda.has(passetsDag(p));
  const lista = f.elever ?? [];
  // Gruppens skattningar står kvar som en egen rad när läraren skriver in eleverna efteråt.
  const gruppSkattad = plan.veckor.some((v) => f.skattning?.[v.mandag]?.[GRUPPEN] >= 1);
  const hel = { id: GRUPPEN, namn: vemsOrd(plan.enElev).Den };
  const vem = lista.length ? [...lista, ...(gruppSkattad ? [hel] : [])] : [hel];
  const narvaro = !!f.narvaro && lista.length > 0;
  const veckor = plan.veckor.map((v) => {
    const pass = veckansPass(plan, v);
    return {
      // innehall är veckans nummer i planen, som veckans rubrik (planvecka), också när planen börjar på ett senare steg.
      ...(lektioner?.[v.nr - 1] ? { lektion: lektioner[v.nr - 1].namn } : {}),
      nr: v.nr, mandag: v.mandag, vecka: v.vecka.vecka, innehall: planvecka(plan, v), igen: v.igen, gang: gangen(plan, v), pass: pass.map((p) => ({ nr: p.nr, dag: passetsDag(p), datum: p.datum, gjort: gjort(p) })),
      gjorda: pass.filter(gjort).length, planerade: pass.length, varit: pass.filter((p) => passetHarVarit(p.datum, idag, gjort(p))).length,
      installda: v.bortfall.filter((b) => b.varfor === 'installt').length, helgdagar: v.bortfall.filter((b) => b.varfor === 'helgdag').length,
      // De som faller på en helgdag som inte har varit än, så att raden säger faller och inte föll (verifieringen av K-559
      // 2026-10-26: "Ett föll på en helgdag" i december om trettondagen).
      helgdagarKvar: v.bortfall.filter((b) => b.varfor === 'helgdag' && b.datum > idag).length,
      ...(f.vecka?.[v.mandag]?.varde >= 1 && f.vecka[v.mandag].varde <= GANG.length ? { skattning: f.vecka[v.mandag].varde } : {}),
      ...(f.vecka?.[v.mandag]?.not ? { not: f.vecka[v.mandag].not } : {}),
    };
  });
  const passGjorda = plan.pass.filter(gjort);
  /** De bockade passen från dagen eleven kom till. @param {{ fran?: string }} e */
  const sedan = (e) => (e.fran ? passGjorda.filter((p) => p.datum >= /** @type {string} */ (e.fran)) : passGjorda);
  const elever = vem.map((e) => {
    const skattningar = plan.veckor.map((v) => ({ nr: v.nr, vecka: v.vecka.vecka, varde: f.skattning?.[v.mandag]?.[e.id], ...(lektioner?.[v.nr - 1] ? { lektion: lektioner[v.nr - 1].namn } : {}) })).filter((x) => x.varde >= 1 && x.varde <= SKALAN.length);
    const senaste = skattningar[skattningar.length - 1] ?? null;
    return {
      id: e.id, namn: e.namn, skattningar,
      // I en serie jämförs bara skattningar mot samma lektions mål: den första är den första i den senaste skattningens
      // lektion (Codex 2026-10-27: Rim 5 och Räkna ljud 1 blev "5 till 1, bakåt").
      forsta: senaste ? skattningar.find((x) => x.lektion === senaste.lektion) ?? null : null, senaste,
      // Närvaron räknas på de bockade passen: alla är med tills läraren har tryckt på den som inte var där.
      narvaro: narvaro && e.id !== GRUPPEN ? sedan(e).filter((p) => !(f.franvaro?.[passetsDag(p)] ?? []).includes(e.id)).length : null,
      // Passen eleven har kunnat vara med i, när eleven kom till senare.
      // Närvaron räknas på planens pass, där den går att föra, och inte på det extra passet före pass 1 (verifieringen
      // 2026-10-27: "med i 2 av 3 pass" med ett bockat extra pass).
      ...(narvaro && e.id !== GRUPPEN ? { passen: sedan(e).length, ...(e.fran ? { fran: e.fran } : {}) } : {}),
      resultat: Object.fromEntries(Object.entries(f.resultat ?? {}).map(([k, r]) => [k, (r ?? {})[e.id] ?? ''])),
    };
  });
  // Lektionerna i en serie i den ordning de kom, med sina mål och veckor, som veckorna skattades mot (K-551).
  const lektionerna = [];
  for (const v of plan.veckor) {
    const l = lektioner?.[v.nr - 1];
    if (!l) continue;
    const g = lektionerna.find((x) => x.namn === l.namn);
    if (g) g.veckor.push(v.nr); else lektionerna.push({ namn: l.namn, mal: l.mal, veckor: [v.nr] });
  }
  const laget = insatsensLageFor(plan, f, idag);
  return {
    veckor, elever, grupp: !lista.length, ...(plan.enElev ? { enElev: /** @type {const} */ (true) } : {}), narvaro, ...(lektionerna.length ? { lektioner: lektionerna } : {}),
    // Passen och de bockade, med det extra passet före pass 1, och om insatsen är slut, ur roten som texten till
    // åtgärdsprogrammet och listorna läser (bockadePass).
    ...bockadePass(plan, f.gjorda, idag),
    veckomedel: medel(veckor.filter((v) => v.skattning).map((v) => v.skattning)),
    installda: veckor.reduce((a, v) => a + v.installda, 0), helgdagar: veckor.reduce((a, v) => a + v.helgdagar, 0), helgdagarKvar: veckor.reduce((a, v) => a + v.helgdagarKvar, 0),
    // Helgdagarna med namn, så att passens rad säger vilka dagar passen föll på (verifieringen 2026-11-23: "Ett föll på en
    // helgdag och ett faller på en helgdag" om julafton och nyårsafton).
    helgdagsdagar: plan.veckor.flatMap((v) => v.bortfall.filter((b) => b.varfor === 'helgdag').map((b) => ({ namn: b.namn ?? '', kvar: b.datum > idag }))),
    mitt: mittVeckan(plan, f.avstamning),
    // Läget, som märket överst, ur lägets rot (insatsensLageFor; att passen är slut kommer ur bockadePass ovan): avslutet står i dåtid i texterna och pdf:erna bara när insatsen
    // är avslutad (Samma sak överallt inför lanseringen, E2: "avslutades" när läraren hade valt Förläng insatsen och läget var
    // Pågående).
    avslutad: laget.avslutad,
    // Avstämningen hör till veckan mitt i: en insats som avslutades i den veckan eller före har ingen, så den står inte i
    // texterna och pdf:erna, men lärarens beslut ligger kvar och kommer tillbaka med Ångra avslutet (buggjakten
    // 2026-10-25: avstämningen var borta i veckan men stod kvar i texten till åtgärdsprogrammet).
    avstamning: mittVeckan(plan, f.avstamning) ? f.avstamning ?? null : null, utvardering: f.utvardering ?? null,
    // Avslutet före ett annat beslut eller en förlängning, med lärarens anledning (uppehalletsText, utvarderingenText).
    tidigareAvslut: f.tidigareAvslut ?? null,
    // Resultaten som har förts in, med uppföljningens nyckel, så att raden Uppföljning säger en mätning vid ett tidigare slut.
    resultat: resultatensNycklar(f),
    // Namnen som texterna tvättar bort, ur en rot (elevernasNamn).
    namnen: elevernasNamn(f),
    // Metodens skattning av gruppen med linjen och reglerna (K-559).
    // Lärarens egna skattningar i Lär dig metoden står här på samma sätt, en linje för varje (sajtens K-628).
    skattningar: (plan.skattningar ?? []).filter((x) => (x.vem === 'gruppen' || x.vem === 'lararen') && x.skala).map((x) => ({ namn: x.namn, skala: /** @type {Skala} */ (x.skala), regler: x.regler, ...linjen(plan, f, x) })),
    // Det läraren räknar om eleven i en metod med en elev, med veckan före start (K-815).
    ...((plan.skattningar ?? []).some((x) => x.vem === 'eleven') ? { rakningen: rakningen(plan, f, /** @type {Skattning} */ ((plan.skattningar ?? []).find((x) => x.vem === 'eleven'))) } : {}),
  };
}

/**
 * Har eleven något infört: en skattning, ett resultat eller närvaron, när läraren noterar den och har bockat pass. Sidan och
 * pdf:en visar eleven med diagram då, och samlar de andra (den kalla testaren och Codex av K-559 2026-10-26).
 * @param {{ gjorda: number }} s
 * @param {{ id: string, skattningar: unknown[], resultat: Record<string, string>, narvaro: number | null, passen?: number }} e
 */
export const elevenHarNagot = (s, e) => e.skattningar.length > 0 || Object.values(e.resultat ?? {}).some(Boolean) || harNarvaro(s, e);
/**
 * Eleverna som sammanställningen visar med planens skattning mot målet, lika på sidan, i avstämningen, i utvärderingen och i
 * gruppens pdf (svar-rot-fable 2026-12-02, nr 15: sidan och pdf:en avgjorde det var för sig): de med något infört och de
 * utan. Med metodens egen skattning av gruppen, eller det läraren räknar om eleven, står eleverna bara när någon har något
 * infört, också gruppens skattning mot målet från före elevlistan (den kalla testaren av K-559 2026-10-26: 22 rader "Inte
 * skattad än").
 * @template {{ id: string, skattningar: unknown[], resultat: Record<string, string>, narvaro: number | null, passen?: number }} E
 * @param {{ gjorda: number, elever: E[], skattningar: unknown[], rakningen?: unknown }} s
 * @returns {{ planens: boolean, visas: E[], utan: E[] }}
 */
export function sammanstallningensElever(s) {
  const visas = s.elever.filter((e) => elevenHarNagot(s, e));
  // Gruppens rad räknas med sina skattningar mot målet; dess resultat står med metodens egen skattning eller räkning.
  const planens = !(s.skattningar.length || s.rakningen) || s.elever.some((e) => e.skattningar.length > 0 || (e.id !== GRUPPEN && elevenHarNagot(s, e)));
  return { planens, visas: planens ? visas : [], utan: planens ? s.elever.filter((e) => !elevenHarNagot(s, e)) : [] };
}
/** Riktningen från första till senaste skattningen: upp, samma eller ned, och null med färre än två. @param {{ forsta: { varde: number } | null, senaste: { varde: number } | null, skattningar: unknown[] }} e */
export const riktning = (e) => (e.skattningar.length < 2 || !e.forsta || e.forsta === e.senaste ? null : e.senaste.varde > e.forsta.varde ? 'upp' : e.senaste.varde < e.forsta.varde ? 'ned' : 'samma');
const RIKTNING = { upp: 'framåt', samma: 'som förut', ned: 'bakåt' };
/**
 * Veckorna i en serie som skattades utan vald lektion, med planens eget ord för dem (K-851, NS1): sammanställningen kallar dem
 * Veckor utan vald lektion, mot målet ovan, och riktningen "4 i veckor utan vald lektion, en skattning", så att delen som
 * inte har en lektions namn ändå säger vad den gäller.
 */
export const UTAN_VALD_LEKTION = 'veckor utan vald lektion';
/**
 * Riktningen i ord, lika på sidan och i pdf:en: "2 till 3, framåt", "3, en skattning" eller "Inte skattad än". I en serie där
 * eleven är skattad i flera lektioner står varje lektion för sig, i den ordning de skattades, så att också de tidigare
 * lektionernas skattningar syns: "3 till 5 i Rim, framåt; 1 i Räkna ljud, en skattning" (K-851, K-807 d a och K-805 d2:
 * "4 i Första ljudet, en skattning" visade bara den senaste lektionen, och stapeln sa inte vilken lektion). Veckorna utan vald
 * lektion står med sitt namn, "4 i veckor utan vald lektion, en skattning; 2 till 3 i Rim, framåt" (K-851, NS1: delen stod
 * först utan namn, och läraren såg inte vad den gällde).
 * @param {{ forsta: { varde: number, lektion?: string } | null, senaste: { varde: number, lektion?: string } | null, skattningar: { varde: number, lektion?: string }[] }} e
 * @returns {string}
 */
export const riktningText = (e) => riktningarna(e).map((d) => d.text).join('; ');
/**
 * Riktningens delar, en per lektion i en serie där eleven är skattad i flera lektioner och annars en, med riktningen och orden
 * (riktningText), så att pilen och färgen på sidan står vid sin lektion (Codex D3: "2 till 4 i Rim, framåt; 4 till 2 i Räkna
 * ljud, bakåt" fick den senaste lektionens pil och färg framför båda).
 * @param {{ forsta: { varde: number, lektion?: string } | null, senaste: { varde: number, lektion?: string } | null, skattningar: { varde: number, lektion?: string }[] }} e
 * @returns {{ r: 'upp' | 'samma' | 'ned' | null, text: string }[]}
 */
export const riktningarna = (e) => {
  const del = (x, namn) => ({ r: riktning(x), text: riktningenIDelen(x, namn) });
  const lektionerna = [...new Set(e.skattningar.map((x) => x.lektion ?? ''))];
  if (lektionerna.length > 1) return lektionerna.map((l) => { const x = e.skattningar.filter((y) => (y.lektion ?? '') === l); return del({ skattningar: x, forsta: x[0], senaste: x[x.length - 1] }, l || UTAN_VALD_LEKTION); });
  return [del(e, e.senaste?.lektion)];
};
/** En lektions del av riktningen, med lektionens namn efter "i" när det finns ett. */
const riktningenIDelen = (e, namn) => {
  const r = riktning(e); const i = namn ? ` i ${namn}` : '';
  return r ? `${e.forsta?.varde} till ${e.senaste?.varde}${i}, ${RIKTNING[r]}` : e.senaste ? `${e.senaste.varde}${i}, en skattning` : 'Inte skattad än';
};
/**
 * Lektionernas mål i en serie, som veckorna skattades mot, till sidan, texterna och pdf:erna (K-551; Codex 2026-10-27): bara
 * lektionerna med en skattning, och med eleven bara de där eleven har en.
 * @param {{ lektioner?: { namn: string, mal: string, veckor: number[] }[], veckor: { innehall: number, gang?: number, vecka: number }[], elever: { skattningar: { lektion?: string }[] }[] }} s
 * @param {{ skattningar: { lektion?: string }[] }} [e]
 */
export const lektionernasMal = (s, e) => {
  const l = (s.lektioner ?? []).filter((x) => (e ? [e] : s.elever).some((y) => y.skattningar.some((z) => z.lektion === x.namn)));
  return l.length ? `Varje vecka skattas mot veckans lektion. ${l.map((x) => `${x.namn}, ${uppraknat(x.veckor.map((nr) => veckansNamn(s.veckor[nr - 1]).text))}: ${malText(x.mal)}`).join(' ')}` : '';
};
export const BESLUT = Object.freeze({ fortsatt: 'Fortsätt som planerat', justera: 'Justera insatsen', avsluta: 'Avsluta insatsen', forlang: 'Förläng insatsen', byt: 'Byt insats' });
/** Besluten att välja mellan, mitt i insatsen och efter den. */
export const BESLUTEN = Object.freeze({ avstamning: Object.freeze(['fortsatt', 'justera']), utvardering: Object.freeze(['avsluta', 'forlang', 'byt']) });
/** Utvärderingens beslut som avslutar insatsen: gruppen slutar, eller byter till en annan insats. */
export const AVSLUTANDE = Object.freeze(['avsluta', 'byt']);
/** Dagarna efter sista passet då en insats avslutas av sig själv (Niclas 2026-10-25: "planen blir automatiskt avslutad 2 veckor efter sista datum"). */
export const AVSLUTAS_EFTER = 14;
/**
 * Dagen då insatsen avslutas av sig själv: två veckor efter planens sista dag, som är sista passet eller uppföljningen efter
 * insatsen när den kommer senare. En rot för läget (insatsenAvslutad) och planens besked om dagen (Codex 2026-12-03, C8: sidan
 * räknade dagen själv). Ingen dag utan pass.
 * @param {string | undefined} sistaPass @param {string | undefined} [sistaDag]
 */
export const avslutasAvSigSjalv = (sistaPass, sistaDag) => (sistaPass ? plusDagar(sistaDag && sistaDag > sistaPass ? sistaDag : sistaPass, AVSLUTAS_EFTER) : undefined);
/**
 * Är insatsens pass slut: sista passets dag har varit. Då visar planen Efter insatsen, och texterna säger avslutet i dåtid.
 * På sista passets dag är passet kvar att hålla, också när läraren redan har avslutat insatsen (verifieringen 2026-10-25:
 * planen visade Efter insatsen och måndagens pass när onsdagens pass var det sista).
 * @param {string | undefined} sistaPass planens sista pass
 * @param {string} idag
 */
export const insatsenSlut = (sistaPass, idag) => !!sistaPass && idag > sistaPass;
/**
 * Kan passet bli insatsens sista när läraren avslutar den i förtid: ett pass före planens sista, och aldrig före ett pass som är
 * bockat som genomfört, så att ett avslut inte stryker ett pass som har hållits (Haiku som lärare inför 1.0, P1: samma dag som
 * sista passet, med passet bockat, föreslog formuläret passet före, och avslutet strök det bockade passet). En rot för
 * formuläret Avsluta insatsen och meningen under utvärderingen. Bockarna står på passets dag före en flytt (passetsDag), så
 * passet räknas med den dag det har nu.
 * @param {Pick<Plan, 'pass' | 'sistaPass'>} plan
 * @param {string[] | undefined} gjorda de bockade passens dagar (Foljd.gjorda)
 * @param {{ datum: string }} p
 */
export function kanBliSista(plan, gjorda, p) {
  if (!plan.sistaPass || p.datum >= plan.sistaPass) return false;
  const g = new Set(gjorda ?? []);
  const bockat = plan.pass.filter((x) => g.has(passetsDag(x))).map((x) => x.datum).sort().at(-1);
  return !bockat || p.datum >= bockat;
}
/**
 * Planens sista dag: sista passet, eller metodens uppföljning efter insatsen när den kommer senare, som Seriesamtals fyra
 * veckor efter sista passet. En plan avslutas av sig själv två veckor efter den (Niclas 2026-10-25: "2 veckor efter sista
 * datum"; verifieringen samma kväll: Seriesamtal avslutades före sin uppföljning).
 * @param {Plan} plan
 * @returns {string | undefined}
 */
export const planensSistaDag = (plan) => [plan.sistaPass, ...plan.uppfoljning.filter((u) => u.typ === 'efter').flatMap((u) => u.tillfallen.map((t) => skolveckan(t.datum).till))].filter(Boolean).sort().pop();
/**
 * Är insatsen avslutad, lika i planen, i metodbanken och på metodens sida (Niclas 2026-10-25: "avslutet måste märkas när det
 * är tryckt ... när man går in på den (förutom att den då läggs som Avslutad)"): läraren har avslutat den eller bytt insats,
 * från sista passets dag, eller två veckor har gått sedan planens sista dag (planensSistaDag), också efter en förlängning,
 * och läraren har inte öppnat den igen för det sista passet (oppen; samma kväll: "blir de två veckor efter sista datum så
 * blir den avslutad oavsett. Man kan ångra det som vanligt").
 * @param {string | undefined} sistaPass planens sista pass
 * @param {string | undefined} beslut utvärderingens beslut
 * @param {string} idag
 * @param {string} [oppen] sista passet då läraren ångrade avslutet
 * @param {string} [sistaDag] planens sista dag, när uppföljningen efter kommer efter sista passet
 * @param {boolean} [iFortid] insatsen avslutades i förtid (planens slut): med beslutet Förläng insatsen är den avslutad tills
 * förlängningen är gjord, så att märket och texten säger samma sak överallt (verifieringen inför lanseringen, C15: märket bytte
 * till Pågående när Förläng insatsen var valt men inte längden)
 */
export const insatsenAvslutad = (sistaPass, beslut, idag, oppen, sistaDag, iFortid = false) => !!sistaPass && ((idag >= sistaPass && (AVSLUTANDE.includes(beslut ?? '') || (iFortid && beslut === 'forlang'))) || (idag >= /** @type {string} */ (avslutasAvSigSjalv(sistaPass, sistaDag)) && oppen !== sistaPass));
/**
 * Insatsens läge, en rot för planens sida, sammanställningen och listorna med planerna (rotprovet inför Planera 1.0, nr 8:
 * regeln för avslutet anropades för hand med sex värden på fem ställen, från planen på sidan och från kopian i listorna, och
 * två av dem lämnade värden utanför). Värdena är de som både planen och kopian av den i lagringen har: första och sista
 * passets dag, planens sista dag när uppföljningen efter kommer senare, och om planen har ett slut i förtid, som planen säger
 * det. Läget är märket: Kommande före första passet, Avslutad när läraren har avslutat insatsen eller två veckor efter planens
 * sista dag (insatsenAvslutad), och annars Pågående. En plan utan pass är avslutad.
 * @param {{ forstaPass?: string, sistaPass?: string, sistaDag?: string, slut?: boolean }} p
 * @param {{ utvardering?: { beslut?: string }, oppen?: string } | undefined} f det införda: utvärderingens beslut och passet då läraren ångrade avslutet
 * @param {string} idag
 * @returns {{ lage: 'kommande' | 'pagaende' | 'avslutad', slut: boolean, avslutad: boolean }}
 */
export function insatsensLage(p, f, idag) {
  const avslutad = insatsenAvslutad(p.sistaPass, f?.utvardering?.beslut, idag, f?.oppen, p.sistaDag, !!p.slut);
  return { slut: insatsenSlut(p.sistaPass, idag), avslutad, lage: !p.sistaPass || avslutad ? 'avslutad' : (p.forstaPass ?? p.sistaPass) > idag ? 'kommande' : 'pagaende' };
}
/** Insatsens läge ur planen (insatsensLage). @param {Plan} plan @param {Parameters<typeof insatsensLage>[1]} f @param {string} idag */
export const insatsensLageFor = (plan, f, idag) => insatsensLage({ forstaPass: plan.forstaPass, sistaPass: plan.sistaPass, sistaDag: planensSistaDag(plan), slut: !!plan.slut }, f, idag);
/** Beslutet och lärarens mening, var för sig och med punkt: "Fortsätt som planerat. Gruppen behöver mer tid." En mening utan beslut kommer med (Codex 2026-10-24). @param {{ beslut?: string, not?: string }} b */
export const beslutText = (b) => [b.beslut ? BESLUT[b.beslut] ?? b.beslut : '', b.not ?? ''].map(utanPunkt).filter(Boolean).map((x) => mening(x)).join(' ');
/**
 * Avstämningen mitt i insatsen som en rad, lika i sammanställningen som kopieras och i texten till åtgärdsprogrammet: veckan och
 * beslutet med lärarens mening, "Avstämning mitt i insatsen, vecka 4 (v. 48): Justera insatsen. Vi tar …" (filerna inför
 * lanseringen, C16: hjälptexten lovade meningen i texten som kopieras, och åtgärdstexten saknade den). Tom utan beslut och mening.
 * @param {string} veckan veckans namn i texten, som "vecka 4 (v. 48)", eller tom
 * @param {{ beslut?: string, not?: string } | null | undefined} a
 * @returns {{ etikett: string, text: string } | null}
 */
/**
 * Förlängningens uppehåll i en mening, lika i lägesraden, texten till åtgärdsprogrammet och sammanställningen på sidan, i
 * texten och i pdf:erna, som avstämningen: veckorna utan pass och dagen insatsen började igen, "Insatsen hade uppehåll v. 3–4
 * och förlängdes med pass från tisdag 2 februari." (lagning-3, L3). Avslutades insatsen före förlängningen står avslutet
 * först, med veckan, passen och lärarens anledning (verifieringen 3 inför lanseringen: skälet försvann överallt efter
 * förlängningen). Planen minns varje avslut, och texten säger dem i ordning, vart och ett med sitt uppehåll och dagen insatsen
 * började igen (rotprovet 2026-10-31, B1: det första avslutets anledning försvann efter en andra förlängning). Tom utan uppehåll
 * och utan ett avslut som en förlängning tog bort.
 * @param {Plan} plan
 * @param {{ pass: number, not?: string }[] | { pass: number, not?: string } | null} [tidigare] avsluten före förlängningarna (Foljd.tidigareAvslut)
 */
export function uppehalletsText(plan, tidigare) {
  const up = plan.uppehall ?? [];
  const veckor = uppehalletsVeckor(plan), dagar = up.filter(arDatum).sort();
  // Avsluten som en förlängning har tagit bort: passet insatsen slutade med finns, det är inte planens slut nu, och planen har
  // pass efter det. De står i passens ordning.
  const avsluten = avslutenFore(tidigare).filter((t) => !arSlutet(plan, t.pass)).map((t) => ({ t, pass: passetPa(plan, t.pass) })).filter((x) => x.pass && plan.pass.some((p) => p.nr > x.pass.nr)).sort((a, b) => efterDatum(a.pass, b.pass));
  if (!veckor.length && !dagar.length && !avsluten.length) return '';
  // Avsluten och uppehållen i datumordning, i delar: ett avslut börjar en ny del, och ett uppehåll efter ett pass också, så att
  // varje del säger sitt uppehåll och dagen insatsen började igen.
  const handelser = [...avsluten.map((x) => ({ fran: x.pass.datum, till: x.pass.datum, x })), ...veckor.map((m) => ({ fran: m, till: skolveckan(m).sondag, vecka: m })), ...dagar.map((d) => ({ fran: d, till: d, dag: d }))]
    .sort((a, b) => (a.fran < b.fran ? -1 : a.fran > b.fran ? 1 : a.x ? -1 : b.x ? 1 : 0));
  /** @type {{ x?: (typeof avsluten)[number], veckor: string[], dagar: string[], till: string }[]} */
  const delar = [];
  for (const h of handelser) {
    const forra = delar.at(-1);
    if (!forra || h.x || plan.pass.some((p) => p.datum > forra.till && p.datum < h.fran)) delar.push({ ...(h.x ? { x: h.x } : {}), veckor: [], dagar: [], till: h.till });
    const nu = /** @type {(typeof delar)[number]} */ (delar.at(-1));
    if (h.vecka) nu.veckor.push(h.vecka);
    if (h.dag) nu.dagar.push(h.dag);
    if (h.till > nu.till) nu.till = h.till;
  }
  return delar.flatMap(({ x, veckor: vk, dagar: dg, till }) => {
    const igen = iDatumordning(plan.pass).find((p) => p.datum > till);
    // Uppehållets veckor är de hela veckor som har varit utan pass; en dag i en vecka med pass sägs bara när ingen hel vecka
    // var uppehåll (verifieringen 3 inför lanseringen: "uppehåll v. 2–4" när beskedet och Hela planen sa v. 3–4).
    const uppehall = vk.length ? kalenderveckornaFor(vk) : uppraknat(dg.map(dagText));
    const forlangdes = `Insatsen ${uppehall ? `hade uppehåll ${uppehall} och ` : ''}förlängdes${igen ? ` med pass från ${dagText(igen.datum)}` : ''}.`;
    if (!x) return [forlangdes];
    const v = plan.veckor[x.pass.vecka - 1];
    return [`Insatsen avslutades${v ? ` i ${planveckansNamn(plan, v).text}` : ''}, efter ${plan.pass.filter((p) => p.nr <= x.pass.nr).length} pass.`, anledningen(x.t.not), forlangdes].filter(Boolean);
  }).join(' ');
}
/** Hur många avslut planen minns (Foljd.tidigareAvslut). */
export const AVSLUTENS_LANGD = 20;
/**
 * Avsluten som ett annat beslut har kommit efter, som en lista i ordning, ur planens fält: en lista, eller ett enda avslut som en
 * plan sparade före listan (rotprovet 2026-10-31, B1). @param {unknown} x @returns {{ pass: number, not?: string }[]}
 */
export const avslutenFore = (x) => /** @type {{ pass: number, not?: string }[]} */ ((Array.isArray(x) ? x : x && typeof x === 'object' ? [x] : []).filter((t) => t && typeof t === 'object'));
/**
 * Utvärderingen när läraren avslutar insatsen: beslutet blir Avsluta insatsen (eller Byt insats), och med en anledning, som
 * formuläret överst ger, blir den utvärderingens mening. Utvärderingen som den var före sparas i foreAvslutet, så att Ångra
 * avslutet lägger tillbaka den (angraUtvarderingen). K-850, verifieringen av K-848: Ångra lämnade anledningen, "Skolans andra
 * arbete tar över", kvar i utvärderingens fält, så att den kom med i sammanställningens pdf fast insatsen pågick, och ett
 * Förläng som var valt före avslutet var borta. Ett avslut som redan gäller sparar inte om: det som var före står kvar.
 * @param {Foljd} f
 * @param {{ not?: string, beslut?: string }} [o] not: anledningen, också ett tomt fält; beslut: det som avslutar, förvalt Avsluta insatsen
 * @returns {Foljd}
 */
export function avslutaUtvarderingen(f, o = {}) {
  const u = f.utvardering;
  const anledning = o.not !== undefined;
  const fore = AVSLUTANDE.includes(u?.beslut ?? '') ? f.foreAvslutet : { ...(u?.beslut ? { beslut: u.beslut } : {}), ...(anledning ? { anledning: true, ...(u?.not ? { not: u.not } : {}) } : {}) };
  return { ...f, ...(fore ? { foreAvslutet: fore } : {}), utvardering: { ...(u ?? {}), beslut: o.beslut ?? 'avsluta', ...(anledning ? { not: o.not } : {}) } };
}
/**
 * Utvärderingen när läraren ångrar avslutet: som den var före avslutet, beslutet och anledningen när avslutet skrev den. Utan
 * en sparad utvärdering, som i en plan från före 1.0, tas bara beslutet bort och meningen står kvar. Har läraren valt om efter
 * avslutet står det nya beslutet kvar.
 * @param {Foljd} f
 * @returns {Foljd}
 */
export function angraUtvarderingen(f) {
  const { foreAvslutet: fore, ...utan } = f;
  const u = f.utvardering;
  if (!u || !AVSLUTANDE.includes(u.beslut ?? '')) return utan;
  const { beslut: _beslut, ...resten } = u;
  const ny = { ...resten, ...(fore?.beslut ? { beslut: fore.beslut } : {}) };
  if (fore?.anledning) { delete ny.not; if (fore.not) ny.not = fore.not; }
  return { ...utan, utvardering: ny };
}
/**
 * Uppehållets veckor efter en förlängning: måndagarna i de hela veckor som har varit utan pass (valens uppehall), en rot för
 * beskedet efter förlängningen, Hela planen och texterna (uppehalletsText).
 * @param {Plan} plan
 */
export const uppehalletsVeckor = (plan) => plan.lovveckor.filter((m) => (plan.uppehall ?? []).includes(veckonyckel(m)));
export const avstamningensRad = (veckan, a) => (a?.beslut || a?.not ? { etikett: `${AVSTAMNINGENS_NAMN}${veckan ? `, ${veckan}` : ''}`, text: beslutText(a) } : null);
/**
 * Besluten i sammanställningen, i den ordning de kom och med samma etiketter på sidan, i båda pdf:erna och i texterna som
 * kopieras (svar-rot-fable 2026-12-02, nr 7, och K-651: sidan och pdf:en hade olika ordning och etiketter): avstämningen mitt i
 * med veckan, förlängningen med avslutet före den och uppehållet, och utvärderingen efter. Med en elev står de andra elevernas
 * namn som "en elev", också i avstämningens mening, som i utvärderingens (svar-konsistens: elevens pdf saknade avstämningens
 * mening men hade utvärderingens).
 * @param {Plan} plan
 * @param {{ mitt: number | null, veckor: { nr: number, vecka: number, innehall: number, gang?: number }[], avstamning: { beslut?: string, not?: string } | null, utvardering: { beslut?: string, not?: string } | null, avslutad: boolean, tidigareAvslut: { pass: number, not?: string }[] | { pass: number, not?: string } | null, namnen: { namn: string }[] }} s
 * @param {{ namn: string }} [e]
 * @returns {{ etikett: string, text: string }[]}
 */
export function beslutensRader(plan, s, e) {
  const rader = [
    avstamningensRad(s.mitt ? veckansNamn(s.veckor[s.mitt - 1]).text : '', s.avstamning),
    { etikett: 'Förlängningen', text: uppehalletsText(plan, s.tidigareAvslut) },
    { etikett: UTVARDERINGENS_NAMN, text: utvarderingenText(plan, s.utvardering, !s.avslutad, s.tidigareAvslut) },
  ].filter((r) => !!r?.text);
  return /** @type {{ etikett: string, text: string }[]} */ (rader).map((r) => (e ? { ...r, text: utanNamn(r.text, s.namnen.filter((x) => x.namn !== e.namn), [e]) } : r));
}
/**
 * Planens bockade pass, en rot för sammanställningen, texten till åtgärdsprogrammet, planens kopia och Dina insatser (svar-rot-fable
 * 2026-12-02, nr 1: listan och texten räknade alla bockade, och sammanställningen bara dem som hade varit): passen planen har,
 * också versionens extra pass före pass 1 (Codex 2026-10-27), de bockade, de som har varit och de bockade bland dem. Ett bockat
 * pass är genomfört, också ett som bockades i förväg, som för nästa pass (nastaObockade); passensLage säger dem i förväg för sig.
 * @param {Plan} plan
 * @param {string[] | undefined} gjorda dagarna som är bockade
 * @param {string} idag
 */
export function bockadePass(plan, gjorda, idag) {
  const g = new Set(gjorda ?? []);
  const passen = [...plan.pass.map((p) => ({ dag: passetsDag(p), datum: p.datum })), ...(plan.extraDag ? [{ dag: plan.extraDag, datum: plan.extraDag }] : [])];
  // Ett pass har varit dagen före i dag, eller i dag när det är bockat (passetHarVarit, M12), så att raden om passen som har
  // varit inte räknar ett pass som läraren inte har haft än.
  const bockade = passen.filter((p) => g.has(p.dag)), varit = (/** @type {{ dag: string, datum: string }} */ p) => passetHarVarit(p.datum, idag, g.has(p.dag));
  return { planerade: passen.length, gjorda: bockade.length, varit: passen.filter(varit).length, gjordaVarit: bockade.filter(varit).length, slut: insatsenSlut(plan.sistaPass, idag) };
}
/**
 * Passen som läraren har bockat, i en mening, lika på sidan, i pdf:en och i texterna som kopieras: de bockade bland passen som
 * har varit, så att ett pass som är bockat i förväg inte ger ett minustal (buggjakten 2026-10-24), och de i förväg för sig, så
 * att meningen säger lika många bockade som listan och texten till åtgärdsprogrammet (svar-rot-fable nr 1). Ett enda pass som
 * har varit sägs i singular (användbarheten 2026-12-02: "1 av de 1 pass som har varit är bockade"). Efter insatsen alla.
 * @param {{ planerade: number, gjorda: number, varit: number, gjordaVarit: number, slut: boolean }} s
 */
/**
 * Passens rad, lika på sidan, i pdf:en och i texten som kopieras (steget Samma sak överallt 2026-10-25: sidan och texten
 * hade var sitt tillägg): passens läge och de som ställdes in eller föll på en helgdag. Läget säger redan hur många av de
 * pass som har varit som är bockade, så de utan bock sägs inte en gång till (användbarhetsprovet samma dag).
 * Helgdagarna står med namn när sammanställningen har dem: "Ett pass föll på julafton och ett faller på nyårsafton."
 * @param {{ planerade: number, gjorda: number, varit: number, gjordaVarit: number, slut: boolean, installda: number, helgdagar: number, helgdagarKvar?: number, helgdagsdagar?: { namn: string, kvar: boolean }[] }} s
 */
export function passensRad(s) {
  const kvar = s.helgdagarKvar ?? 0, varit = s.helgdagar - kvar;
  /** @param {number} n @param {string} verb @param {boolean} kommer */
  const helg = (n, verb, kommer) => {
    if (!n) return '';
    const dagarna = (s.helgdagsdagar ?? []).filter((d) => d.kvar === kommer && d.namn);
    const namn = dagarna.length === n ? uppraknat([...new Set(dagarna.map((d) => d.namn))]) : n === 1 ? 'en helgdag' : 'helgdagar';
    return `${talText(n)} pass ${verb} på ${namn}`;
  };
  const bort = [s.installda ? `${talText(s.installda)} pass ställdes in` : '', helg(varit, 'föll', false), helg(kvar, 'faller', true)].filter(Boolean);
  // Ordet pass står en gång, i det första ledet (verifieringen 2026-11-23).
  const leden = bort.map((x, i) => (i > 0 ? x.replace(/^(\S+) pass /u, '$1 ') : x));
  return [passensLage(s), leden.length ? `${stor(uppraknat(leden))}.` : ''].filter(Boolean).join(' ');
}
export function passensLage(s) {
  const iForvag = s.gjorda - s.gjordaVarit, forvag = iForvag > 0 ? `, och ${talText(iForvag)} pass ${iForvag === 1 ? 'är bockat' : 'är bockade'} i förväg` : '';
  if (!s.varit) return `Inget pass har varit än${forvag}. Planen har ${s.planerade} pass.`;
  if (!s.gjorda) return `Inga pass är bockade än. Planen har ${s.planerade} pass.`;
  if (s.slut) return `${s.gjorda} av ${s.planerade} pass är bockade som genomförda.`;
  const varit = s.varit === 1 ? `Passet som har varit är ${s.gjordaVarit ? 'bockat' : 'inte bockat'}` : s.gjordaVarit === s.varit ? `Alla ${s.varit} pass som har varit är bockade` : !s.gjordaVarit ? `Inget av de ${s.varit} pass som har varit är bockat` : `${s.gjordaVarit} av de ${s.varit} pass som har varit är bockade`;
  return `${varit}${forvag}. Planen har ${s.planerade} pass.`;
}
/**
 * Har eleven närvaro att visa: läraren noterar närvaron, och eleven har kunnat vara med i ett bockat pass, så att en elev som
 * kom till i dag inte får "med i 0 av 0 pass" och står lika på sidan, i pdf:erna och i texterna (svar-rot-fable 2026-12-02,
 * nr 3). En rot för dem och elevenHarNagot.
 * @param {{ gjorda: number }} s
 * @param {{ id: string, narvaro: number | null, passen?: number }} e
 */
export const harNarvaro = (s, e) => e.id !== GRUPPEN && e.narvaro !== null && (e.passen ?? s.gjorda) > 0;
/** Elevens närvaro i en mening: "Var med i 5 av 6 bockade pass." @param {{ narvaro: number | null }} e @param {{ gjorda: number }} s */
export const narvaronText = (e, s) => `Var med i ${e.narvaro} av ${e.passen ?? s.gjorda} bockade pass.`;
/** Närvaron kort, på elevens rad: "med i 3 av 4 pass", från dagen eleven kom till. @param {{ narvaro: number | null, passen?: number }} e @param {{ gjorda: number }} s */
export const narvaronKort = (e, s) => `med i ${e.narvaro} av ${e.passen ?? s.gjorda} pass`;
/**
 * Elevens närvaro pass för pass i sammanställningens veckor: med, borta eller inte (inte bockat, eller före dagen eleven kom
 * till), lika i diagrammen på sidan och i pdf:en.
 * @param {{ veckor: { pass: { dag: string, datum: string, gjort: boolean }[] }[] }} s
 * @param {{ id: string, fran?: string }} e
 * @param {Record<string, string[]>} franvaro
 * @returns {('med' | 'borta' | 'inte')[][]}
 */
/** Prickarnas förklaring under elevens diagram, lika på sidan och i pdf:en, med strecket före dagen eleven kom till när eleven
 * kom till senare (Codex 2026-10-26). @param {{ fran?: string }} e */
export const prickarnasText = (e) => `Prickarna under veckan är passen: fylld var med, ring var inte med, streck inte bockat${e.fran ? ' eller före eleven kom till' : ''}.`;
export const passensNarvaro = (s, e, franvaro) => s.veckor.map((v) => v.pass.map((p) => (!p.gjort || (e.fran && p.datum < e.fran) ? 'inte' : (franvaro?.[p.dag] ?? []).includes(e.id) ? 'borta' : 'med')));
/**
 * Delarna i en mätnings resultat, som metoden skriver dem i uppföljningens `resultat` med semikolon mellan, "nivå i screeningen;
 * klarade uppgifter av 9; påhittade ord av 4 i uppgift 9". Ett resultat utan semikolon har en del.
 * @param {string | undefined} resultat
 * @returns {string[]}
 */
export const resultatetsDelar = (resultat) => String(resultat ?? '').split(';').map((x) => x.trim()).filter(Boolean);
// Ett värde som är ett tal, 6 eller 6,5.
const ETT_TAL = /^\d+(?:[,.]\d+)?$/;
/**
 * Det läraren förde in vid en mätning, med vad varje värde står för ur metodens delar (resultatetsDelar), lika på sidan, i
 * texterna och i pdf:erna (verifieringen 4 inför lanseringen, fynd 3: "Före insatsen, v. 6: 2; 6; 3"). "2; 6; 3" blir "nivå i
 * screeningen 2, klarade uppgifter 6 av 9, påhittade ord 3 av 4 i uppgift 9": ett tal står före delens "av", och efter delen
 * när den inte har något "av"; en del med två "av", som "ord av 8 och delar av 19", tar två tal, som "5/14"; ett annat värde
 * står efter delen med ett kolon. Värdena skiljs med semikolon, eller med komma eller mellanslag när alla är tal. Har metoden
 * en enda del, eller är värdena fler eller färre än delarna, står värdena som läraren skrev dem.
 * @param {string | undefined} resultat metodens resultat, med delarna
 * @param {string} varde det läraren skrev
 */
export function resultatMedDelar(resultat, varde) {
  const v = utanPunkt(String(varde ?? '').trim());
  const delar = resultatetsDelar(resultat);
  if (delar.length < 2) return v;
  const semikolon = v.split(/\s*;\s*/), tal = v.split(/,\s+|\s+/);
  const varden = semikolon.length === delar.length ? semikolon : tal.length === delar.length && tal.every((x) => ETT_TAL.test(x)) ? tal : null;
  if (!varden || varden.every((x) => !x)) return v;
  // En del utan värde står inte med, så att ett fält som läraren lämnade tomt inte blir ett semikolon i texten (fälten per
  // del, användbarhetsprovet 2026-11-23).
  const parade = delar.map((d, i) => {
    const matt = d.match(/\sav\s+\d/g)?.length ?? 0;
    const x = varden[i], xs = matt > 1 ? x.split(/\s*\/\s*|\s+och\s+|,\s+|\s+/) : [x];
    if (!x) return '';
    if (!xs.every((y) => ETT_TAL.test(y)) || (matt > 1 && xs.length !== matt)) return `${d}: ${x}`;
    // Slutar delen med ett tal, som "elevens siffra från 0 till 10", skiljer ett kolon talen åt (K-815).
    if (!matt) return /\d$/.test(d) ? `${d}: ${x}` : `${d} ${x}`;
    let n = 0;
    return d.replace(/\s(av\s+\d)/g, (_, av) => ` ${xs[n++]} ${av}`);
  }).filter(Boolean);
  return parade.join(delar.some((d) => d.includes(',')) ? '; ' : ', ');
}
/**
 * Ett resultat med flera delar skrivs i ett fält per del, med delens namn vid fältet (användbarhetsprovet 2026-11-23: ett fält
 * med semikolon mellan delarna blev lätt fel i telefon). Det sparas som förut, med semikolon mellan, så att planer och filer
 * från före fälten läses likadant. Värdena per del läses som resultatMedDelar läser dem; går det sparade inte att dela står
 * det i det första fältet.
 * @param {string | undefined} resultat metodens resultat, med delarna
 * @param {string | undefined} varde det som är sparat
 * @returns {string[]}
 */
export function resultatetsVarden(resultat, varde) {
  const delar = resultatetsDelar(resultat);
  // Som resultatMedDelar läser värdet, utan punkten sist, så att "2, 6, 3." blir tre fält (Codex 2026-11-23).
  const v = utanPunkt(String(varde ?? '').trim());
  const tomma = delar.map(() => '');
  if (!v || !delar.length) return tomma;
  const semikolon = v.split(/\s*;\s*/), tal = v.split(/,\s+|\s+/);
  if (semikolon.length === delar.length) return semikolon.map((x) => x.trim());
  if (tal.length === delar.length && tal.every((x) => ETT_TAL.test(x))) return tal;
  return [v, ...tomma.slice(1)];
}
/** Fältens värden som ett resultat, med semikolon mellan delarna, eller tomt när inget fält är ifyllt. @param {string[]} varden */
export const resultatAvDelar = (varden) => (varden.some((x) => x.trim()) ? varden.map((x) => x.trim()).join('; ').trim() : '');
/** En del som är ett tal, som "elevens siffra från 0 till 10" eller "klarade uppgifter av 9", får telefonens sifferknappar. @param {string} del */
export const delenArTal = (del) => { const av = del.match(/\sav\s+\d/g)?.length ?? 0; return av === 1 || (av === 0 && /\d$/.test(del)); };
/** Det läraren förde in vid uppföljningens rad, med radens delar (resultatMedDelar). @param {{ uppfoljning: { resultat?: string }[] }} info @param {{ rad: number, varde: string }} t */
export const resultatetsVarde = (info, t) => resultatMedDelar(info.uppfoljning[t.rad]?.resultat, t.varde);
/** Ett resultat i metodens uppföljning, med radens namn som i uppföljningens rad och vad talen står för: "Före insatsen, v. 6: nivå i screeningen 2, klarade uppgifter 6 av 9, påhittade ord 3 av 4 i uppgift 9". @param {Plan} plan @param {{ uppfoljning: { nar: string, resultat?: string }[] }} info @param {{ rad: number, datum: string, varde: string }} t */
export const resultatText = (plan, info, t) => `${uppfoljningensNamn(plan, info, t.rad)}, ${kalendervecka(isoVecka(t.datum).vecka)}: ${resultatetsVarde(info, t)}`;
/** Veckorna där läraren har skattat hur veckan gick. @template {{ skattning?: number }} T @param {{ veckor: T[] }} s @returns {T[]} */
export const skattadeVeckor = (s) => s.veckor.filter((v) => v.skattning);
/**
 * Elevens skattning i avstämningens vecka, eller ingen, som stapeln under Mitt i i diagrammen och veckan i elevens rad
 * (steget Samma sak överallt 2026-10-25: sidan tog veckan före när eleven inte var skattad mitt i).
 * @param {Sammanstallning} s
 * @param {SammanstallningElev} e
 */
export const skattningenMittI = (s, e) => (s.mitt ? e.skattningar.find((x) => x.nr === s.mitt) : undefined);
/** En elevs skattningar vecka för vecka, med ett tomt värde för en vecka utan, till diagrammen. @param {{ veckor: { nr: number }[] }} s @param {{ skattningar: { nr: number, varde: number }[] }} e */
export const elevensVarden = (s, e) => s.veckor.map((v) => e.skattningar.find((x) => x.nr === v.nr)?.varde);
/**
 * Uppföljningens tillfällen med datum, med sin nyckel för elevernas resultat: radens nummer och tillfällets datum, som
 * "2-2026-12-14". Ett resultat hör till dagen det gällde, så att det står kvar på den dagen när planen ändras efteråt
 * (Codex 2026-10-24: efter en förlängning visades resultatet efter insatsen som nästa mätning).
 * @param {Plan} plan
 */
export const uppfoljningensTillfallen = (plan) => plan.uppfoljning.flatMap((u) => u.tillfallen.map((t) => ({ nyckel: resultatetsNyckel(u.rad, t.datum), rad: u.rad, datum: t.datum, vecka: t.vecka })));
/**
 * En elevs resultat i metodens uppföljning, i datumordning: också de som gäller ett tillfälle som inte står i planen längre,
 * som resultatet efter insatsen före en förlängning. typ säger om raden är uppföljningen före eller efter.
 * @param {Plan} plan
 * @param {Record<string, string>} resultat elevens, nyckel som i uppfoljningensTillfallen
 */
export function elevensResultat(plan, resultat) {
  return Object.entries(resultat ?? {}).flatMap(([nyckel, varde]) => {
    const m = /^(\d+)-(\d{4}-\d{2}-\d{2})$/.exec(nyckel);
    const u = m && plan.uppfoljning.find((x) => x.rad === Number(m[1]));
    // Ett resultat i en vecka som planen inte längre har, som efter ett avslut, står kvar men visas inte; före och efter
    // insatsen gäller det alltid (Codex 2026-10-25: vecka 4 i insatsen stod i sammanställningen efter ett avslut i vecka 3).
    const iPlanen = !!u && (u.typ === 'fore' || u.typ === 'extra' || u.typ === 'efter' || !plan.sistaPass || m[2] <= plan.sistaPass);
    return m && u && iPlanen && typeof varde === 'string' && varde.trim() ? [{ nyckel, rad: u.rad, typ: u.typ, datum: m[2], varde: varde.trim() }] : [];
  }).sort((a, b) => efterDatum(a, b) || a.rad - b.rad);
}
/**
 * Resultaten som en rad om eleven visar, ur elevensResultat: det första före insatsen, och i utvärderingen och sammanställningen
 * resultaten efter insatsen, annars de under insatsen. fler är elevens andra resultat, som sammanställningens hopfällda rad räknar
 * med flerResultatText, så att läraren ser att raden har mer när den fälls ut (slutrundan inför 1.0, Opus: Kompissamtals rad
 * visade bara Före, och Gruppstärkandes nio resultat syntes inte alls).
 * @param {Plan} plan
 * @param {Record<string, string>} resultat elevens, som i elevensResultat
 * @param {string} plats 'efter' i utvärderingen och sammanställningen
 */
export function resultatensUrval(plan, resultat, plats) {
  const alla = elevensResultat(plan, resultat);
  const fore = alla.find((x) => x.typ === 'fore');
  const sedan = alla.filter((x) => (plats === 'efter' ? x.typ === 'efter' : x.typ !== 'fore' && x.typ !== 'efter'));
  const visade = [...(fore ? [fore] : []), ...sedan];
  return { visade, fler: alla.length - visade.length };
}
/** Resultaten som raden inte visar, i ord: "ett resultat till" efter de visade, och "nio resultat" utan dem. @param {{ visade: unknown[], fler: number }} u */
export const flerResultatText = (u) => (u.fler > 0 ? `${talText(u.fler)} resultat${u.visade.length ? ' till' : ''}` : '');
/** Medelvärdet med en decimal, eller inget utan värden: veckornas skattning i Planera insatsen och klassernas i Lär dig metoden (sajtens K-631). @param {number[]} x */
export const medel = (x) => (x.length ? Math.round((x.reduce((a, b) => a + b, 0) / x.length) * 10) / 10 : null);
// Skattningarna vecka för vecka i en text, "vecka 1 (v. 45): 2, vecka 2 (v. 46): 3", med veckornas namn ur roten.
const skattningarna = (s, e) => e.skattningar.map((x) => `${veckansNamn(s.veckor[x.nr - 1]).text}${x.lektion ? `, ${x.lektion}` : ''}: ${x.varde}`).join(', ');

// ---------- Diagrammet ----------
// Staplarna vecka för vecka ritas lika på sidan och i pdf:en: stapeln mitt i veckans fack, och passens prickar under den
// med sju punkter mellan.

/** Stapelns vänsterkant i veckans fack. @param {number} x0 diagrammets vänsterkant @param {number} i veckans plats @param {number} steg fackets bredd @param {number} b stapelns bredd */
export const stapelnsKant = (x0, i, steg, b) => x0 + i * steg + (steg - b) / 2;
/** Det högsta antalet i en sak som läraren räknar om eleven, minst 2, som sakens ruta räknar sin höjd ur, lika på sidan och i pdf:en (svar-rot-fable nr 28). @param {{ fore?: number, varden: (number | undefined)[] }} x */
export const seriensHogsta = (x) => Math.max(2, x.fore ?? 0, ...x.varden.map((v) => v ?? 0));
/** Det högsta antalet i hela räkningen, minst 3, som diagrammets skala räknas ur. @param {{ serier: { fore?: number, varden: (number | undefined)[] }[] }} r */
export const rakningensHogsta = (r) => Math.max(3, ...r.serier.map(seriensHogsta));
/** Vart en sak ska, i ord, vid sakens namn i diagrammet: "ska bli färre" eller "ska bli fler". @param {'ned' | 'upp'} mot */
export const riktningensOrd = (mot) => `ska bli ${mot === 'ned' ? 'färre' : 'fler'}`;
/**
 * Värdena vecka för vecka i ord, "vecka 1 (v. 45): 3, vecka 2 (v. 46): 4", eller en text för inga, som diagrammen läser upp för
 * en skärmläsare på sidan (svar-rot-fable nr 26: meningen stod i varje diagram för sig).
 * @param {(number | undefined | null)[]} varden
 * @param {{ text: string }[]} namnen veckornas namn
 * @param {string} [inga]
 */
export const vardenaIOrd = (varden, namnen, inga = 'inte skattad än') => varden.flatMap((x, i) => (x === undefined || x === null ? [] : [`${namnen[i].text}: ${x}`])).join(', ') || inga;
/** Skalan mot målet i ord, eller metodens skala: "1 inte än, 2 med mycket stöd …" och "1–2 fungerar inte, …" (svar-rot-fable nr 25). @param {Skala} [skala] */
export const skalanIOrd = (skala) => (skala ? skala.steg.map((x) => `${stegetsSpann(x)} ${liten(x.namn)}`) : SKALAN.map((x, i) => `${i + 1} ${liten(x)}`)).join(', ');
/** Ett steg på skalan mot målet eller på metodens skala, med namnet när steget har ett: "3, med visst stöd". @param {number} n @param {Skala} [skala] */
export const stegetIOrd = (n, skala) => { const namn = skala ? stegetsNamn(skala, n) : SKALAN[n - 1]; return namn ? `${n}, ${liten(namn)}` : String(n); };
/** Veckans pass som prickar under stapeln: mitten för varje pass, och hur det gick. @template T @param {number} bx stapelns vänsterkant @param {number} b stapelns bredd @param {T[]} pass veckans pass @returns {{ x: number, slag: T }[]} */
export const prickarna = (bx, b, pass) => pass.map((slag, j) => ({ x: bx + b / 2 + (j - (pass.length - 1) / 2) * 7, slag }));

/**
 * Sammanställningen som text till dokumentationen, utan elevernas namn: målet, passen som är bockade, skattningarna som
 * medel vid första och senaste tillfället, hur många som rör sig framåt, avstämningen, utvärderingen och uppföljningen.
 * Med minuter, passens längd (passensMinuter), säger raden om passen också hur långa de är.
 * @param {{ titel: string, mal?: string, uppfoljning: { nar: string }[], valet?: { varden: [string, string][] }, ovning?: string, minuter?: number[] }} info
 * @param {Plan} plan
 * @param {ReturnType<typeof sammanstallning>} s
 */
export function sammanstallningstext(info, plan, s) {
  const rader = [];
  const period = omfattningen(plan, []).period;
  if (period) rader.push(`Sammanställning: ${info.titel}, ${period}.`);
  if (info.mal) rader.push(`Mål: ${malText(info.mal)}`);
  // Det eleven har valt (K-822; Codex 2026-11-23: kopian saknade det som sidan och pdf:en har).
  if (info.valet?.varden.length) rader.push(valetsText(info.valet.varden));
  if (lektionernasMal(s)) rader.push(lektionernasMal(s));
  // Passens längd står med passen, så att texten som kopieras säger det som planens rad om passen säger (K-851, K-833 d1:
  // kopian sa inte hur långa passen är).
  rader.push(`Pass: ${passensRad(s)}${info.minuter?.length ? ` Passen är ${minuterText(info.minuter)} minuter.` : ''}`);
  if (info.ovning) rader.push(info.ovning);
  const elever = s.elever.filter((e) => e.id !== GRUPPEN);
  const skattade = (s.grupp ? s.elever : elever).filter((e) => e.skattningar.length);
  if (skattade.length) {
    if (s.grupp) {
      const e = skattade[0];
      rader.push(`${stor(skattningenText(vemsOrd(s.enElev).den))}: ${skattningarna(s, e)}.`);
    } else if (s.lektioner) {
      // I en serie står medlet för varje lektion, eftersom lektionerna har olika mål, och veckor utan vald lektion för sig, mot
      // seriens mål (Codex 2026-10-27).
      rader.push(`${stor(skattningenText('eleverna', true, 'lektionens mål'))}:`);
      for (const l of [...s.lektioner, { namn: undefined }]) {
        const iL = skattade.map((e) => e.skattningar.filter((x) => x.lektion === l.namn)).filter((x) => x.length);
        if (!iL.length) continue;
        const namn = l.namn ?? `${stor(UTAN_VALD_LEKTION)}, mot målet ovan`;
        const jamforda = iL.filter((x) => x.length > 1);
        const upp = jamforda.filter((x) => x[x.length - 1].varde > x[0].varde).length;
        rader.push(jamforda.length ? `${namn}: medel ${decimal(medel(iL.map((x) => x[0].varde)))} vid första skattningen och ${decimal(medel(iL.map((x) => x[x.length - 1].varde)))} vid den senaste. ${upp} av ${jamforda.length} ${jamforda.length === 1 ? 'elev' : 'elever'} med två skattningar eller fler har gått framåt.` : `${namn}: medel ${decimal(medel(iL.map((x) => x[0].varde)))}, en skattning.`);
      }
    } else {
      const fore = medel(skattade.map((e) => e.forsta.varde)), sedan = medel(skattade.map((e) => e.senaste.varde));
      // Framåt räknas bland eleverna med två skattningar eller fler, så att en elev som har skattats en gång inte räknas som
      // en som står still (buggjakten 2026-10-25: "0 av 1 elever" med fyra elever i listan).
      const jamforda = skattade.filter((e) => riktning(e) !== null);
      const upp = jamforda.filter((e) => riktning(e) === 'upp').length;
      // Med en skattning per elev finns ingen första och senaste att jämföra (verifieringen av 1.0, P3: "medel 3 vid första
      // skattningen och 3 vid den senaste" efter en enda skattning).
      rader.push(!jamforda.length ? `${stor(skattningenText('eleverna'))}: medel ${decimal(fore)}, en skattning per elev.`
        : `${stor(skattningenText('eleverna'))}: medel ${decimal(fore)} vid första skattningen och ${decimal(sedan)} vid den senaste. ${upp} av ${jamforda.length} ${jamforda.length === 1 ? 'elev' : 'elever'} med två skattningar eller fler har gått framåt.`);
    }
  }
  const gruppen = s.grupp ? null : s.elever.find((e) => e.id === GRUPPEN && e.skattningar.length);
  if (gruppen) rader.push(`Gruppen skattades också: ${skattningarna(s, gruppen)}.`);
  // Metodens skattning av gruppen, med reglerna som gällde (K-559).
  for (const sk of s.skattningar ?? []) {
    const t = skattningensText(s, sk, info);
    if (t.varden) rader.push(`${t.varden}.`);
    if (t.reglerna) rader.push(t.reglerna);
  }
  // Det läraren har räknat om eleven, med veckan före start och reglerna som gällde (K-815).
  if (s.rakningen) {
    const t = rakningensText(s.rakningen, s.veckor.map(veckansNamn));
    for (const x of t.serier) rader.push(`${x}.`);
    for (const x of elevensResultat(plan, s.elever[0]?.resultat ?? {})) rader.push(mening(resultatText(plan, info, x)));
    if (t.reglerna) rader.push(t.reglerna);
  }
  // Eleverna som har kunnat vara med i något pass, så att en elev som kom till efter de bockade passen inte räknas som en som
  // var med i alla (Codex 2026-10-26), ur roten harNarvaro.
  const medPass = s.narvaro ? elever.filter((e) => harNarvaro(s, e)) : [];
  if (medPass.length) {
    const borta = medPass.filter((e) => e.narvaro < (e.passen ?? s.gjorda));
    rader.push(borta.length ? `Närvaro i de bockade passen: ${medPass.length - borta.length} av ${medPass.length} elever var med i alla; ${borta.length === 1 ? 'en elev' : `${borta.length} elever`} missade ${uppraknat(borta.map((e) => String((e.passen ?? s.gjorda) - e.narvaro)))} pass.` : `Närvaro i de bockade passen: alla elever var med i alla.`);
  }
  const veckorna = skattadeVeckor(s);
  if (veckorna.length) rader.push(gangensText(s));
  const noter = s.veckor.filter((v) => v.not);
  if (noter.length) rader.push(`Anteckningar: ${noter.map((v) => mening(`${veckansNamn(v).text}: ${v.not}`)).join(' ')}`);
  // Besluten i ordning, med etiketterna ur roten (beslutensRader).
  for (const r of beslutensRader(plan, s)) rader.push(radText(r));
  const tider = uppfoljningensRader(plan, info, s.resultat, egnaSkattningen(plan)?.rad);
  if (tider.length) rader.push(`Uppföljning: ${tider.join('. ')}.`);
  return utanNamn(rader.join('\n'), s.namnen);
}

/**
 * En elevs rad, utan namnet, för elevens egen dokumentation: målet, skattningen vecka för vecka och resultaten i metodens
 * uppföljning, och närvaron när läraren noterar den.
 * @param {{ mal?: string, uppfoljning: { nar: string }[] }} info
 * @param {Plan} plan
 * @param {ReturnType<typeof sammanstallning>} s
 * @param {string} id
 */
export function elevtext(info, plan, s, id) {
  const e = s.elever.find((x) => x.id === id);
  if (!e) return '';
  const delar = [];
  if (info.mal) delar.push(`Mål: ${malText(info.mal)}`);
  if (lektionernasMal(s, e)) delar.push(lektionernasMal(s, e));
  if (harNarvaro(s, e)) delar.push(narvaronText(e, s));
  if (e.skattningar.length) delar.push(`${stor(skattningenText('eleven', false))}: ${skattningarna(s, e)}.`);
  for (const t of elevensResultat(plan, e.resultat)) delar.push(mening(resultatText(plan, info, t)));
  // Utvärderingen, med avslutet och anledningen när insatsen avslutades tidigare, står också i elevens rad (K-542; Niclas
  // 2026-10-25: "kommer med på totala sammaställningen och för varje elev").
  // Besluten, med avstämningen som i elevens pdf (beslutensRader).
  for (const r of beslutensRader(plan, s, e)) delar.push(radText(r));
  return utanNamn(delar.join(' '), s.namnen);
}

// ---------- Kalendern ----------

// Text i en kalenderfil (RFC 5545, 3.3.11): bakstreck, semikolon, komma och radbyte skrivs med bakstreck.
const kalText = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
// En rad i filen är högst 75 byte; resten fortsätter på nästa rad efter ett blanksteg (RFC 5545, 3.1), och ett tecken
// delas aldrig mellan två rader.
function vik(rad) {
  const ut = [];
  let nu = '', byte = 0;
  for (const tecken of rad) {
    const b = new TextEncoder().encode(tecken).length;
    if (byte + b > (ut.length ? 74 : 75)) { ut.push(nu); nu = ''; byte = 0; }
    nu += tecken; byte += b;
  }
  ut.push(nu);
  return ut.join('\r\n ');
}
const kalDatum = (s) => s.replace(/-/g, '');

/**
 * Dagen för en versions extra pass före pass 1, som Berättelseramens egna ram, där gruppen fyller i ramen veckan före pass 1
 * (Rimligheten 2026-10-27, K-576): den första av planens dagar i skolveckan före första passet som inte är en röd dag,
 * förbi lovveckor, också ett sommarlov. Dagarna är de som gällde då (passdagar), så att ett byte av dagar senare i planen
 * inte flyttar passet bakåt (Codex 2026-10-27). En rot för sidan, kalenderfilen och texterna som kopieras.
 * @param {Plan} plan
 * @param {Val} val
 * @returns {string | undefined}
 */
export function extraPassetsDag(plan, val) {
  if (!plan.forstaPass) return undefined;
  const lov = new Set(val.lov ?? []);
  const pa = passdagar(val);
  for (let mandag = plusDagar(mandagen(plan.forstaPass), -7), i = 0; i < 26; i++, mandag = plusDagar(mandag, -7)) {
    if (lov.has(veckonyckel(mandag))) continue;
    const dag = [1, 2, 3, 4, 5, 6, 7].map((d) => [plusDagar(mandag, d - 1), d]).find(([datum, d]) => pa(datum, d) && !helgdag(datum));
    if (dag) return dag[0];
  }
  return undefined;
}

/**
 * Kalenderfilen: en händelse för varje pass, med klockslaget när läraren har satt tider, i lärarens egen tid (en tid utan
 * tidszon, RFC 5545 3.3.5), och annars som heldagshändelse på passets dag (buggjakten 2026-10-24: en händelse per vecka
 * visade bara veckans första pass i kalendern). Dessutom en heldagshändelse för varje tillfälle i uppföljningen som har ett
 * datum. Varje händelse länkar till sin vecka i planen. Samma plan ger samma id (UID), så att en kalender som läser filen
 * igen kan känna igen händelserna; SEQUENCE växer med tiden, så att den senaste filen gäller. Ett pass id är passets plats i
 * planen (passetsPlats) och inte passets nummer, så att de andra passen behåller sina id när ett pass ställs in eller en dag
 * läggs till, och ett lov eller en ny start flyttar händelsen med passet (Planera 1.0, M3, sajtens K-830). Beskrivningen har veckans hela
 * fokus och, när sidan ger det, passets delar (info.passet), så att ett möte i andra meningen syns (de kalla testarna
 * 2026-10-24). Det som görs före första passet är en händelse över hela veckan före.
 * Ett pass som behöver mer tid än planens pass, som ett pass med egen tabell (info.minuter), säger det i händelsen (K-595:
 * Kortskrivnings första pass på 25 minuter bokades på 15).
 * @param {{ titel: string, uppfoljning: { nar: string }[], fokus: (string | null)[], passet?: (p: Pass) => string, minuter?: (p: Pass) => number, langd?: (p: Pass) => number, extraPass?: { datum: string, text: string }, fore?: string }} info
 * @param {Plan} plan
 * @param {{ id: string, lank: (vecka?: number | 'fore' | 'efter') => string, namn?: string, nu: Date, tider?: Val['tider'], passtider?: Val['passtider'], elever?: { namn: string, fran?: string }[], minuter?: number, idag?: string }} o minuter: planens passlängd utan klockslag; idag: dagen filen görs, i lärarens tid
 */
export function kalenderfil(info, plan, o) {
  const stamp = o.nu.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const sekvens = Math.max(0, Math.floor((o.nu.getTime() - Date.UTC(2026, 0, 1)) / 60000));
  const vem = o.namn ? ` (${o.namn})` : '';
  const rader = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//niclasfohlin.se//Planera insatsen//SV', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  // Elevernas namn först i händelsen, när läraren har skrivit in dem, så att de inte försvinner under passet (Niclas
  // 2026-10-27: "Om läraren valt elever så finns detta: Elever: Namn 1, Namn 2, Namn 3", och "Högt upp så det inte
  // försvinner i infon som finns efter om passet"). En elev som kom senare står med från sin dag.
  const elever = (datum) => { const n = (o.elever ?? []).filter((e) => !e.fran || datum >= e.fran).map((e) => e.namn.trim()).filter(Boolean); return n.length ? `Elever: ${n.join(', ')}\n` : ''; };
  const handelse = (uid, datum, titel, text, lank, tid, dagar = 1) => {
    const nar = tid ? [`DTSTART:${kalDatum(datum)}T${tid[0].replace(':', '')}00`, `DTEND:${kalDatum(datum)}T${tid[1].replace(':', '')}00`] : [`DTSTART;VALUE=DATE:${kalDatum(datum)}`, `DTEND;VALUE=DATE:${kalDatum(plusDagar(datum, dagar))}`];
    rader.push('BEGIN:VEVENT', `UID:${uid}@niclasfohlin.se`, `DTSTAMP:${stamp}`, `SEQUENCE:${sekvens}`, ...nar,
      `SUMMARY:${kalText(titel)}`, `DESCRIPTION:${kalText(elever(datum) + text)}`, `URL:${lank}`, `TRANSP:${tid ? 'OPAQUE' : 'TRANSPARENT'}`, 'END:VEVENT');
  };
  // Passets tid ur roten, med passens egna tider (passetsTid).
  /** @type {Val} */
  const tiderna = { start: '', dagar: [], langd: 0, tider: o.tider, passtider: o.passtider };
  const hel = (s) => { const t = s.replace(/\s+/g, ' ').trim(); return t.length <= 600 ? t : `${t.slice(0, 600).replace(/\s+\S*$/, '')} …`; };
  for (const p of plan.pass) {
    const v = plan.veckor[p.vecka - 1];
    const steg = p.steg ?? v.steg;
    // Metodens texter med planens veckor, som på sidan (veckornaIPlanen).
    const fokus = steg !== null && steg !== undefined && info.fokus[steg] ? `\n${hel(veckornaIPlanen(/** @type {string} */ (info.fokus[steg]), plan.borja))}` : '';
    const passet = info.passet ? veckornaIPlanen(info.passet(p), plan.borja) : '';
    const tid = passetsTid(tiderna, p);
    // Händelsen har passets tid som veckan, sammanfattningen och texten till åtgärdsprogrammet, och säger som rutan när
    // passet behöver längre tid (samma sak överallt 2026-10-28: kalendern bokade längre än planen sa).
    // Det passet behöver är det sidan säger om passet (info.minuter), och alltid det metodens fält säger (passetBehover).
    const behover = Math.max(info.minuter?.(p) ?? 0, passetBehover(plan, p));
    // Utan klockslag jämförs passet med sin längd i planen (användbarheten 2026-11-23: händelserna utan tid sa alla att passet
    // behövde längre tid).
    const forLangt = behover > (tid ? minuterMellan(tid) : info.langd?.(p) ?? behover);
    // Ett pass med klockslag som behöver längre tid än planens pass har sin längd i händelsen, från passets början, och säger
    // det (M9, användbarheten 2026-12-02: kalendern bokade planens 20 minuter för gruppreflektionens 30). Planens ruta säger
    // samma pass när planen görs (langrePass och passetBehoverText), så att planen och kalendern säger samma sak. Har läraren satt kortare
    // klockslag än planens pass är det hennes val: händelsen har hennes tid och säger att passet behöver mer (samma sak
    // överallt 2026-10-28). Utan klockslag är händelsen en heldag.
    const forlangs = !!tid && forLangt && o.minuter !== undefined && behover > o.minuter;
    const bokad = tid && forlangs ? /** @type {[string, string]} */ ([tid[0], plusMinuter(tid[0], behover)]) : tid;
    const langre = !forLangt ? '' : forlangs ? `\nPasset behöver ${behover} minuter den här dagen. Händelsen är så lång.` : `\nPasset behöver minst ${behover} minuter. Boka längre tid den dagen.`;
    handelse(`${o.id}-${passetsPlats(p)}`, p.datum, `${info.titel}, ${passetAvAlla(plan, p.nr).text}${vem}`, `${planveckansNamn(plan, v).Vecka} i planen.${langre}${fokus}${passet ? `\n${passet}` : ''}\nVeckan i planen: ${o.lank(v.nr)}`, o.lank(v.nr), bokad);
  }
  // En versions extra pass före pass 1, med passets klockslag den dagen (extraPassetsDag).
  if (info.extraPass) handelse(`${o.id}-extra`, info.extraPass.datum, `${info.titel}: det extra passet före pass 1${vem}`, `${hel(info.extraPass.text)}\nFöre första passet i planen: ${o.lank('fore')}`, o.lank('fore'), rentaTider(o.tider)[String(veckodag(info.extraPass.datum))]);
  // Det du gör före första passet står också i uppföljningens första händelse före första passet, när den finns (granskaren av
  // 1.0.2, P3: Sagoboken, Boksamtal och Ordverkstad fick inte Före-texten i kalendern).
  let foreTexten = info.fore ?? '';
  for (const u of plan.uppfoljning.filter((x) => !x.period)) u.tillfallen.forEach((t, i) => {
    const fore = t.vecka === 0;
    const medFore = fore && u.typ !== 'extra' && foreTexten ? `${hel(foreTexten)}\n` : '';
    if (medFore) foreTexten = '';
    // Raden heter som på sidan, Efter insatsen för den första efter insatsen (buggjakten 2026-10-25: kalendern sa "efter sista
    // passet" där sidan sa Efter insatsen).
    const nar = uppfoljningensNamn(plan, info, u.rad).toLocaleLowerCase('sv');
    // Händelsen leder till sin vy i planen: Före första passet, veckan, och för uppföljningen efter insatsen Efter insatsen
    // (M14, sajtens K-527: den ledde till planen utan vy).
    const vy = fore ? 'fore' : u.typ === 'efter' ? 'efter' : t.vecka ?? undefined;
    const veckan = (fore && u.typ !== 'extra') || u.typ === 'efter' || uppfoljningenIVeckan(plan);
    // Görs planen i veckan före start, eller helgen före, står Före första passet på dagarna som är kvar före första passet och
    // inte på dagar som har varit (M14, sajtens K-526). När första passet har varit står händelsen kvar på sin vecka.
    const kvar = fore && u.typ !== 'extra' && !!o.idag && !!plan.forstaPass && o.idag > t.datum && o.idag < plan.forstaPass;
    const borjan = kvar ? /** @type {string} */ (o.idag) : !fore && u.typ !== 'efter' && uppfoljningenIVeckan(plan) ? mandagen(t.datum) : t.datum;
    // Dagarna som är kvar: till och med veckans fredag, eller på helgen fram till första passet.
    const lordag = kvar ? plusDagar(mandagen(borjan), 5) : '', forsta = /** @type {string} */ (plan.forstaPass);
    const dagar = kvar ? dagarMellan(borjan, borjan < lordag && lordag < forsta ? lordag : forsta) : veckan ? 5 : 1;
    handelse(`${o.id}-u${u.rad}-${i + 1}`, borjan, `${info.titel}: ${fore ? `före första passet, ${nar}` : `uppföljning, ${nar}`}${vem}`, `${medFore}${fore ? 'Före första passet' : 'Uppföljningen'} i planen: ${o.lank(vy)}`, o.lank(vy), undefined, dagar);
  });
  // Det som görs före första passet, som att boka läsarna tre veckor före i Skrivkurs: värdeskapande skrivande, är en
  // heldagshändelse i Före-veckan när metoden har något att göra före (info.fore) och uppföljningen inte redan har en händelse
  // där, med samma dagar som uppföljningens händelse före första passet (verifieringen av Planera 1.0.1, P3, sajtens K-878:
  // det du gör före första passet stod inte i kalendern).
  const foreFinns = plan.uppfoljning.some((u) => !u.period && u.typ !== 'extra' && u.tillfallen.some((t) => t.vecka === 0));
  if (info.fore && plan.forstaPass && plan.fore && !foreFinns) {
    const forsta = plan.forstaPass;
    const kvar = !!o.idag && o.idag > plan.fore.mandag && o.idag < forsta;
    const borjan = kvar ? /** @type {string} */ (o.idag) : plan.fore.mandag;
    // Veckans lördag, och en lördag eller söndag nästa veckas, så att ett Före på flera veckor inte blir en händelse till första
    // passet (granskaren av 1.0.2, P3: en helg gav 17 dagar); en helg före första passet går till passet.
    const lordag = plusDagar(mandagen(plusDagar(borjan, 2)), 5);
    const dagar = dagarMellan(borjan, lordag < forsta ? lordag : forsta);
    if (dagar > 0) handelse(`${o.id}-fore`, borjan, `${info.titel}: före första passet${vem}`, `${hel(info.fore)}\nFöre första passet i planen: ${o.lank('fore')}`, o.lank('fore'), undefined, dagar);
  }
  rader.push('END:VCALENDAR');
  return rader.map(vik).join('\r\n') + '\r\n';
}

/**
 * @typedef {{ typ: 'fore' } | { typ: 'extra' } | { typ: 'efter', veckor: number, till?: number } | { typ: 'lopande', enhet: 'pass' | 'vecka' } | { typ: 'intervall', var: number } | { typ: 'vecka', veckor: number[], plats?: 'forsta' | 'sista' } | { typ: 'sista-veckan', plats?: 'forsta' | 'sista' } | { typ: 'pass', pass: number[], till?: number, kurs?: true } | { typ: 'sista-passet', efter?: number } | { typ: 'villkor' }} Tid
 * @typedef {{ rad: number, fran: number, till?: number, vidBehov: boolean, efter?: true }} Steg
 * @typedef {{ typ: 'vecka', plats: number | 'sista' | 'ovriga' } | { typ: 'pass', fran: number, till?: number } | { typ: 'sista', efter?: number } | { typ: 'veckor', fran: number, till: number }} PassensNar
 * @typedef {{ takt: { min: number, max: number }, minuter: { min: number, max: number }, period: { min: number, max?: number, enhet: 'veckor' | 'pass', mer: boolean, perKurs: boolean }, stegEnhet: 'veckor' | 'pass' | 'nar', steg: Steg[], uppfoljning: { rad: number, tid: Tid, perElev?: true }[], passen: { rad: number, nar: PassensNar }[], forvaldaVeckor?: number, forvaldTakt?: number, foreVeckor?: number, sistaRaden?: true, extraPass?: true }} Metodplan
 * @typedef {{ grupp?: string, uppfoljning?: { text?: string, rader: { nar: string, vad: string }[] }, progression?: { rader: { vecka: string, fokus?: string, roll?: string, led?: string, eleverna?: string, vidare?: string }[] }, checklista?: { punkter: string[] }, plan?: { passen?: { nar: string, text?: string, ur?: { tabell: string, rad: string, kolumner?: string[] }, kort?: string, tabell?: string }[], fore?: string[], justera?: string[], utvardering?: string[], upprepa?: string, atgard?: string, utan?: string[], stege?: boolean, veckansPass?: string, nivaval?: { text: string, mer: string }, langdval?: { text: string, mer: string }, veckoval?: { text: string, mer: string, forval?: number }, taktval?: { text: string, mer: string, forval?: number }, lektionsval?: { text: string, mer: string, ingangar?: { lektion: number, namn: string }[] }, valet?: { rubrik: string, nar: string, senare?: string, fraga?: string, falt: string[] }, ovning?: { namn: string, text: string, ganger: number, veckor: number, lov?: string }, skattningar?: { namn: string, vem: string, rad: string, text?: string, skala?: { fran: number, till: number, tabell: string }, regler?: { om: string, rad?: string, antal?: string, text?: string }[], minuter?: number, antal?: { namn: string, mot: 'ned' | 'upp', text?: string }[], fore?: string }[] }, ramar?: { ramar?: { rubrik: string, oversikt?: { rader?: unknown[][] } }[] }, tidsschema?: { text?: string, efter?: string, rader: { tid: string, fas: string, vad: string }[], varianter?: Variant[] }, gruppen?: { text: string }, passrutin?: { efterPasset?: string }, principer?: { text: string }, hem?: { text: string[] }, tabeller?: { rubrik: string, kolumner: string[], rader?: unknown[][] }[], nivaer?: { namn: string }[], tid?: string }} MetodensTexter
 * @typedef {{ nar: string, text?: string, delar: { fas: string, tid: string }[] }} Variant
 * @typedef {{ tid: string, fas: string, vad: string, mer: { etikett: string, text: string }[] }} TabellDel
 * @typedef {{ typ: 'vecka', plats: number | 'sista' | 'ovriga' } | { typ: 'pass', fran: number, till?: number } | { typ: 'sista', efter?: number } | { typ: 'nastSista', efter?: number } | { typ: 'veckor', fran: number, till: number }} PassensNar
 * @typedef {PassensNar | { typ: 'minuter', minuter: number } | { typ: 'vecka', plats: number | 'sista' | 'ovriga', veckor: { fran: number, till: number } } | { typ: 'sista', veckor: { fran: number, till: number } }} VariantensNar
 * @typedef {{ nr?: number, sista?: boolean, nastSista?: boolean, vecka?: number, plats?: number, sistIVeckan?: boolean, minuter?: number }} PassetsLage
 * @typedef {{ start: string, dagar: number[], langd: number, lektioner?: number[], niva?: string, borja?: number, minuter?: number, lov?: string[], upprepa?: number[], flytta?: Record<string, string>, stryk?: string[], uppehall?: string[], tider?: Record<string, [string, string]>, passtider?: Record<string, [string, string] | [string, string, number | string]>, mal?: string, mitt?: number, slut?: string | number, fore?: { till: string, dagar: number[], fasta?: Record<string, number> }[], forsta?: string }} Val
 * @typedef {{ nr: number, datum: string, vecka: number, steg?: number | null, flyttatFran?: string }} Pass
 * @typedef {{ nr: number, innehall: number, igen: boolean, mandag: string, vecka: { ar: number, vecka: number }, pass: number[], bortfall: { datum: string, varfor: 'helgdag' | 'installt' | 'uppehall', namn?: string }[], steg?: number | null }} PlanVecka
 * @typedef {{ typ: 'nedat' | 'uppat', veckor: number } | { typ: 'under', grans: number, veckor: number } | { typ: 'underIRad', grans: number, veckor: number } | { typ: 'minst', grans: number, veckor: number }} Regel
 * @typedef {{ fran: number, till: number, tabell: string, steg: { fran: number, till: number, namn: string }[] }} Skala
 * @typedef {{ namn: string, vem: 'gruppen' | 'eleverna' | 'eleven' | 'lararen', rad: number, skala?: Skala, regler: (Regel & { rad: number })[], text?: string, antal?: { namn: string, mot: 'ned' | 'upp', text?: string }[], antalsregler?: (Regel & { antal: number, text: string })[], fore?: number }} Skattning
 * @typedef {{ namn: string, rad: number, foreRad?: number, foreVecka?: string, serier: { namn: string, mot: 'ned' | 'upp', text?: string, fore?: number, varden: (number | undefined)[] }[], regler: (Regel & { antal: number, text: string })[], galler: number[][] }} Rakningen
 * @typedef {{ start: string, enhet: 'veckor' | 'pass', borja: number, forstaPass?: string, sistaPass?: string, sistaNr?: number, efter: string, pass: Pass[], veckor: PlanVecka[], lovveckor: string[], uppfoljning: { rad: number, typ: Tid['typ'], tillfallen: { datum: string, vecka: number | null }[], period?: true }[], fore: { mandag: string, overLov: boolean }, efterSteg?: number, mitt?: number, slut?: string, planerade?: number, struket?: { pass: Pass[], veckor: PlanVecka[] }, uppehall?: string[], skattningar?: Skattning[] }} Plan
 * @typedef {{ gjorda?: string[], elever?: { id: string, namn: string, utkast?: true }[], narvaro?: boolean, franvaro?: Record<string, string[]>, vecka?: Record<string, { varde?: number, not?: string }>, skattning?: Record<string, Record<string, number>>, resultat?: Record<string, Record<string, string>>, avstamning?: { beslut?: string, not?: string }, utvardering?: { beslut?: string, not?: string }, oppen?: string, borttagna?: string[], listan?: string, lamnade?: { id: string, namn: string, utkast?: true, fran?: string }[], matt?: Record<string, Record<string, number>>, lankar?: Record<string, { formular?: string, sammanstallning?: string }>, tidigareAvslut?: { pass: number, not?: string }[], foreAvslutet?: { beslut?: string, anledning?: true, not?: string }, valet?: { varden: Record<string, string>, fran?: string }, ovat?: string[] }} Foljd
 */
