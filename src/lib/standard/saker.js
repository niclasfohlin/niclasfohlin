/**
 * En text med metodens saker, där saken blir det sidan gör av den, som en länk, och resten det sidan gör av en text: en rot
 * för planens sidor i båda lagren, Planera insatsen och Lär dig metoden (sajtens K-630; samma följd stod i båda). Med
 * enAdress leder en adress dit en gång i texten, som på stödmetodens sida en gång under varje rubrik: en sak till med samma
 * adress står som text (sajtens K-822: "tecknet och den lugna platsen med dig i vecka 1 (del 2)" gav tre länkar till del 2
 * i en mening i Planera insatsen). Står en sak med hellre i texten, som "del 2", är det den som blir länken, och ordet som
 * delen förklarar står som text (länkgranskningen 2026-11-23). Metoder länkar varje omnämnande, och metoderprovet kräver det.
 * Med tagna gäller en adress en gång under en rubrik, också när rubrikens stycken skrivs var för sig: en adress som redan
 * har blivit en länk står som text, och adressen som blir en länk här läggs i mängden (sajtens K-828: veckans fokus och
 * Efter veckan länkade del 2 två gånger under samma rubrik).
 * @template {{ namn: string, former?: string[], versal?: boolean, forst?: boolean, adress?: string, hellre?: boolean }} S
 * @param {string} text
 * @param {S[]} saker
 * Den som ritar en sak får också veckan som meningen säger, när den säger exakt en (meningensVecka), så att en sak för
 * några veckor kan leda till rätt vecka också utanför veckorna (sajtens K-873).
 * @param {(s: S, text: string, o: { vecka?: number }) => string} sak
 * @param {(text: string) => string} annat
 * @param {{ enAdress?: boolean, tagna?: Set<string> }} [o]
 */
export const sakernasText = (text, saker, sak, annat, o = {}) => {
  const delar = sakdelar(text, saker);
  // Varje dels mening, ur delens plats i texten.
  const platser = [];
  delar.reduce((plats, x) => { platser.push(plats); return plats + x.text.length; }, 0);
  const meningen = (plats) => { const fore = text.slice(0, plats).search(/[^.!?]*$/); const slut = text.slice(plats).search(/[.!?](\s|$)/); return text.slice(fore, slut < 0 ? text.length : plats + slut + 1); };
  /** @type {Map<string, number>} */
  const vald = new Map();
  const tagen = (s) => s.adress !== undefined && !!o.tagna?.has(s.adress);
  if (o.enAdress) delar.forEach((x, i) => {
    if (x.sak === undefined) return;
    const s = saker[x.sak];
    if (s.adress === undefined) return;
    const forut = vald.get(s.adress);
    if (forut === undefined || (s.hellre && !saker[/** @type {number} */ (delar[forut].sak)].hellre)) vald.set(s.adress, i);
  });
  return delar.map((x, i) => {
    if (x.sak === undefined) return annat(x.text);
    const s = saker[/** @type {number} */ (x.sak)];
    if (tagen(s) || (o.enAdress && s.adress !== undefined && vald.get(s.adress) !== i)) return annat(x.text);
    if (s.adress !== undefined) o.tagna?.add(s.adress);
    return sak(s, x.text, { vecka: meningensVecka(meningen(platser[i])) });
  }).join('');
};
/**
 * Veckan som en mening säger, när den säger exakt en: "i Kommunicera i vecka 2" ger 2, och "vecka 1–2", "vecka 2 och 3",
 * två veckor och ingen vecka ger undefined. Veckorna är metodens, som i metodens text (sajtens K-873).
 * @param {string} mening
 * @returns {number | undefined}
 */
export function meningensVecka(mening) {
  // Riggens ordfog i ett spann, "vecka 1–\u20602", tas bort först (granskaren 2026-12-04).
  const m = String(mening ?? '').replace(/\u2060/g, '');
  if (/\bvecka\s+\d+\s*(?:[–-]|,|och|eller|till)\s*\d/i.test(m)) return undefined;
  const nr = [...new Set([...m.matchAll(/\bvecka\s+(\d+)\b/gi)].map((x) => Number(x[1])))];
  return nr.length === 1 ? nr[0] : undefined;
}
// Metodens saker i en text (sajtens K-493; Niclas 2026-10-24: "Om något är specifikt namngivet från metoden. Ett test. Ett
// papper. En text. En specifik lektion. Då ska det vara hyperlänkat från planen", och "Du får försöka skapa en definition
// vad namngivet och specifikt är som bör länkas"). En sak är något som metoden har ett namn på och sajten en egen adress
// för: ett blad, ett kort, en mall, ett test, en text i banken, en lektion. Sajten bygger listan över sakerna ur metodens
// fil och ger dem adresserna; här hittas namnen i en text, i de former svenskan ger dem, och här finns spärren mot ett
// namn som ingen sak har, så att sajten och riggen prövar lika. Reglerna står i sajtens STIL.md under Hänvisningar.

// Huvudord som gör ett ord till ett namn på en sak, med grundformen först och sedan de bestämda formerna och deras
// genitiv: lyssningsbladet, ledtrådsbladen, samtalskortets, planeringsmallarna. Ett namn i grundform, som Sifferkort,
// får formerna av sitt huvudord (Codex 2026-10-24).
import { skyddaRegex as skydda } from './text.js';

const HUVUDORD = {
  blad: ['blad', 'bladet', 'bladen', 'bladets', 'bladens'],
  kort: ['kort', 'kortet', 'korten', 'kortets', 'kortens'],
  mall: ['mall', 'mallen', 'mallar', 'mallarna', 'mallens', 'mallarnas'],
  protokoll: ['protokoll', 'protokollet', 'protokollen', 'protokollets', 'protokollens'],
  schema: ['schema', 'schemat', 'scheman', 'schemats', 'schemana'],
  kontrakt: ['kontrakt', 'kontraktet', 'kontrakten', 'kontraktets'],
  lista: ['lista', 'listan', 'listor', 'listorna', 'listans', 'listornas'],
  test: ['test', 'testet', 'testen', 'testets'],
  diplom: ['diplom', 'diplomet', 'diplomen', 'diplomets'],
  lathund: ['lathund', 'lathunden', 'lathundar', 'lathundarna', 'lathundens'],
  bild: ['bild', 'bilden', 'bilder', 'bilderna', 'bildens', 'bildernas'],
  // Räknemattan och kursintyget (länkgranskningen 2026-10-25: "räknemattans ark" och "kursintyget" blev ingen länk).
  matta: ['matta', 'mattan', 'mattor', 'mattorna', 'mattans', 'mattornas'],
  intyg: ['intyg', 'intyget', 'intygen', 'intygets'],
  // Affischen, lappen hem, röstsedlarna och läsplanen (länkgranskningen av omgång 1 2026-10-26: namnen stod med liten
  // bokstav och blev ingen länk).
  affisch: ['affisch', 'affischen', 'affischer', 'affischerna', 'affischens', 'affischernas'],
  lapp: ['lapp', 'lappen', 'lappar', 'lapparna', 'lappens', 'lapparnas'],
  sedel: ['sedel', 'sedeln', 'sedlar', 'sedlarna', 'sedelns', 'sedlarnas'],
  plan: ['plan', 'planen', 'planer', 'planerna', 'planens'],
  // Ljudkollen i Ljudlek i grupp (de kalla testarna 2026-10-27: "ljudkollens uppgift" stod utan länk). Spärren letar inte
  // efter formerna, eftersom "kollen" också är ett vanligt ord.
  koll: ['koll', 'kollen', 'kollar', 'kollarna', 'kollens'],
  // Screeningen i Ljudlek i grupp, version A och B (länkgranskningen 2026-10-27: "screeningen, version A" stod utan länk i
  // Före). Spärren letar inte efter formerna, som för kollen.
  screening: ['screening', 'screeningen', 'screeningar', 'screeningarna', 'screeningens'],
  // Ljudrutorna och Bokstavskartan i Ljudlek (riggens leverans 2026-10-27): rutor och kartor är också vanliga ord i
  // lektionerna, som bildrutan och rutorna på tavlan, så spärren letar inte efter formerna.
  ruta: ['ruta', 'rutan', 'rutor', 'rutorna', 'rutans', 'rutornas'],
  karta: ['karta', 'kartan', 'kartor', 'kartorna', 'kartans', 'kartornas'],
  // Ordverkstads förlaga och Värdeskapandes inbjudan, en för varje vecka (riggens leverans 2026-10-27).
  forlaga: ['förlaga', 'förlagan', 'förlagor', 'förlagorna', 'förlagans', 'förlagornas'],
  inbjudan: ['inbjudan', 'inbjudningar', 'inbjudningarna', 'inbjudans'],
  // Läxorna i Antalsuppfattning i grupp, som "läxa 3 och 4" mitt i en mening (Sonnet i slutrundan inför 1.0, K-855: "Läxa 1 och
  // 2" blev en länk men inte "läxa 3 och 4"). Läxan är också ett vanligt ord, så spärren letar inte efter formerna.
  laxa: ['läxa', 'läxan', 'läxor', 'läxorna', 'läxans', 'läxornas'],
};
// De bestämda formerna, som spärren letar efter; en grundform som "kort" är också ett vanligt ord.
const BESTAMDA = Object.entries(HUVUDORD).filter(([k]) => !['koll', 'screening', 'ruta', 'karta', 'forlaga', 'inbjudan', 'laxa'].includes(k)).flatMap(([, f]) => f.slice(1)).filter((f) => !['mallar', 'scheman', 'listor', 'lathundar', 'bilder', 'affischer', 'lappar', 'sedlar', 'planer'].includes(f)).sort((a, b) => b.length - a.length);
// Ett pronomen i genitiv är inget namn på en sak ("Hennes bok"), men ett substantiv i genitiv är det ("Lärarens sida").
const PRONOMEN = new Set(['hans', 'hennes', 'deras', 'dess', 'ens']);
// Huvudordet som ett ord slutar på, med den längsta formen först, så att "kortet" inte läses som "kort" och "et".
const huvudordet = (ord) => {
  const sma = ord.toLowerCase();
  let bast;
  for (const former of Object.values(HUVUDORD)) for (const f of former) if (sma.endsWith(f) && (!bast || f.length > bast.form.length)) bast = { former, form: f };
  return bast;
};

/**
 * Är namnet ett ord för en sak: ett ord som slutar på ett av huvudorden (Lyssningsbladet, Sifferkort, Lathunden), ett
 * långt sammansatt ord (Samtalsreglerna) eller ett substantiv i genitiv och sakens namn (Lärarens sida, Bokens tavla)? Ett
 * sådant namn hittas också med liten bokstav; ett annat namn, som "Min huvudperson", bara som en titel, med stor bokstav
 * mitt i en mening (Codex 2026-10-24: "min huvudperson" i en mening om lärarens figur blev en länk till bladet).
 * @param {string} namn
 */
export function arSaksord(namn) {
  const n = String(namn ?? '').trim();
  // Skiljetecknen hör inte till orden: "Screeningen," i "Screeningen, version A" är screeningen (riggens leverans 2026-10-27).
  const ord = n.split(/\s+/).map((o) => o.replace(/[,:;.]+$/u, ''));
  // Ett av orden är ett ord för en sak (Läslista 1, Kartläggningens protokoll), namnet är ett långt sammansatt ord, eller
  // två ord där det första är ett substantiv i genitiv (länkgranskningen av omgång 1 2026-10-26: "lärarens sida").
  const genitiv = ord.length === 2 && /^\p{Lu}\p{L}{3,}s$/u.test(ord[0]) && !PRONOMEN.has(ord[0].toLocaleLowerCase('sv'));
  return ord.some((o) => !!huvudordet(o)) || (ord.length === 1 && n.length >= 12) || genitiv;
}

/**
 * Ett namn som bara är ett huvudord, som Planen och Lapparna: ordet är också ett vanligt ord, så på metodens sida länkas bara
 * namnet som det står (sajtens K-767; andra ögat 2026-11-14: "viker sitt bästa plan" ledde till mallen Planen).
 * @param {string} namn
 */
export function arBaraHuvudord(namn) {
  const n = String(namn ?? '').trim();
  if (/\s/.test(n)) return false;
  const h = huvudordet(n);
  if (!h || h.form.length !== n.length) return false;
  // Grundformen, som inbjudan, är också det vanliga ordet ("en riktig inbjudan"), och då är namnet en titel.
  return h.form === h.former[0] ? 'grundform' : 'bestamd';
}

/**
 * Formerna av en saks namn, som metodens rubriker skriver det i bestämd form: "Samtalskortet" ger samtalskortet,
 * samtalskortets och samtalskorten, och "Startmeningarna" ger startmeningen. Första bokstaven får vara stor eller liten.
 * @param {string} namn
 * @returns {string[]}
 */
export function sakensFormer(namn) {
  const n = String(namn ?? '').trim();
  if (!n) return [];
  const former = new Set([n, `${n}s`]);
  // Ett namn i flera ord som börjar med ett huvudord, som "Mallen med fyra rutor", får det första ordets andra former: en
  // mall med fyra rutor (länkgranskningen 2026-10-25).
  const [forsta, ...resten] = n.split(/\s+/);
  const forstasHuvud = resten.length ? huvudordet(forsta) : undefined;
  if (forstasHuvud) {
    const stam = forsta.slice(0, forsta.length - forstasHuvud.form.length);
    for (const f of forstasHuvud.former) former.add(`${stam}${f} ${resten.join(' ')}`);
  }
  const huvud = /\s/.test(n) ? undefined : huvudordet(n);
  if (huvud) {
    const stam = n.slice(0, n.length - huvud.form.length);
    for (const f of huvud.former) former.add(`${stam}${f}`);
  } else if (/arna$/.test(n)) {
    const stam = n.slice(0, -4);
    for (const f of ['en', 'ens', 'arnas']) former.add(`${stam}${f}`);
  } else if (/et$/.test(n)) {
    const stam = n.slice(0, -2);
    for (const f of ['en', 'ens', 'ets']) former.add(`${stam}${f}`);
  } else if (/ning$/.test(n)) {
    for (const f of ['en', 'ens', 'ar', 'arna']) former.add(`${n}${f}`);
  } else if (/ion$/.test(n)) {
    // Gruppreflektionen och gruppreflektionerna (länkgranskningen av omgång 5 2026-10-26).
    for (const f of ['en', 'ens', 'er', 'erna']) former.add(`${n}${f}`);
  }
  return [...former];
}

// Ord för en del av en sak eller ett grepp, som står före delens eller greppets namn: "greppet Två texter halvvägs" och
// "i delen Läsarna lyssnar" är inte Två texter och Läsarna (Rimligheten och länkgranskningen 2026-10-27).
const DELENS_ORD = /(?:^|[^\p{L}])(?:stapeln|staplarna|kolumnen|kolumnerna|spalten|raden|raderna|rubriken|rutan|rutorna|delen|delarna|greppet|greppen)\s+$/iu;
// En form som söks: hela ord, och första bokstaven stor eller liten om inte saken är en titel, som bara står som den är.
// Ett blanksteg i namnet kan vara ett hårt mellanslag i texten, som riggen sätter före en siffra, "del 5" (K-814).
const formMonster = (f, versal) => (versal ? skydda(f) : `[${skydda(f.charAt(0).toLocaleLowerCase('sv'))}${skydda(f.charAt(0).toLocaleUpperCase('sv'))}]${skydda(f.slice(1))}`).replace(/ /g, '[ \u00a0]');
// Först i en mening, där varje ord har stor bokstav, är en titel inte säkert en titel ("Inte än har eleverna …").
const forstIMening = (fore) => /(^|[.!?:]\s*|\n\s*)$/.test(fore);
// På stödmetodens sida räknas också ett citat som slutar en mening, så att Läsaren i "”Gör det som står.” Läsaren gör" är
// början på en mening (andra ögat 2026-11-14, K-767). Planen och Lär dig metoden läser som förut.
const forstEfterCitat = (fore) => /(^|[.!?:][”"»’]?\s*|\n\s*)$/.test(fore);

/**
 * Texten i delar, där en del med sak är ett namn på en av sakerna: den längsta träffen först, och bara hela ord. En titel
 * (versal) hittas bara som den står och inte först i en mening, utom när saken säger forst: en strategis namn i en metod
 * som lär ut strategierna, där "Plocka fram och Sprid ut är ramen" är strategierna och inte verben (andra ögat på
 * Strategier 2026-11-03).
 * @param {string} text
 * @param {{ namn: string, former?: string[], versal?: boolean, forst?: boolean }[]} saker
 * @returns {{ text: string, sak?: number }[]}
 */
export function sakdelar(text, saker, o = {}) {
  const forst = o.citat ? forstEfterCitat : forstIMening;
  if (!text || !saker?.length) return [{ text: text ?? '' }];
  const traffar = [];
  saker.forEach((s, i) => {
    for (const f of s.former ?? sakensFormer(s.namn)) {
      if (!f) continue;
      for (const m of text.matchAll(new RegExp(`(^|[^\\p{L}\\p{N}])(${formMonster(f, s.versal)})(?![\\p{L}\\p{N}])`, 'gu'))) {
        const start = m.index + m[1].length;
        // En titel med en siffra, som Addition 1, är en titel också först i en mening.
        if (s.versal && !s.forst && !/\d/.test(f) && forst(text.slice(0, start))) continue;
        // Ett namn med en siffra som börjar ett spann, som "Bildserie 2–6", är spannet och inte saken (betan 2026-10-24).
        if (/\d$/.test(f) && /^\s*[–-]⁠?\s*\d/.test(text.slice(start + m[2].length))) continue;
        // Ett namn efter ett ord för en del av något, som "stapeln Efter kursen" i ett diagram och "rutan Till läraren" i en
        // ram, är delen och inte saken med samma namn (länkgranskningen av texttypskurserna 2026-10-27). Skriv "greppet" före
        // ett grepp vars namn börjar som en sak.
        if (DELENS_ORD.test(text.slice(0, start))) continue;
        // Ett namn som börjar ett längre citat, som ”En gång när jag var liten …”, är början på en mening och inte bladet En
        // gång när; ett citat som bara är namnet, ”Kvart i åtta”, är saken (riggens leverans 2026-10-27).
        if (/[”“"«]$/u.test(text.slice(0, start)) && !/^[”“"»]/u.test(text.slice(start + m[2].length))) continue;
        traffar.push({ start, slut: start + m[2].length, sak: i });
      }
    }
  });
  if (!traffar.length) return [{ text }];
  const valda = [];
  for (const t of traffar.sort((a, b) => a.start - b.start || b.slut - a.slut)) if (!valda.some((v) => t.start < v.slut && v.start < t.slut)) valda.push(t);
  valda.sort((a, b) => a.start - b.start);
  const ut = [];
  let fran = 0;
  for (const t of valda) {
    if (t.start > fran) ut.push({ text: text.slice(fran, t.start) });
    ut.push({ text: text.slice(t.start, t.slut), sak: t.sak });
    fran = t.slut;
  }
  if (fran < text.length) ut.push({ text: text.slice(fran) });
  return ut;
}

// Lärarens och elevernas egna saker, som ser ut som namn på saker men inte är metodens och inte länkas (STIL.md under
// Hänvisningar: "elevens egna saker (bänkboken)"): klasslistan är lärarens lista över klassen (riggens omgång 1
// 2026-10-26, Högläsning i par), och namnkortet är elevens eget kort med namnet (sajtens K-596, Säg, skriv och läs).
// Kursplanen är Skolverkets, inte en sak i metoden (Lärande på kognitionsvetenskaplig grund 2026-11-03: "det kommer från dig,
// kursplanen och läromedlet"), och läroplanen likaså (Skriva för att lära 2026-11-08: "bygger på läroplanen"). Kontaktlistan
// skriver klassen själv på väggen, med vem den frågar, vem som tar kontakten och svaret (Värdeskapande lärande 2026-11-15:
// "Häng upp en kontaktlista med vem ni frågar"), och den har ingen fil att skriva ut.
export const EGNA_SAKER = Object.freeze(['klasslista', 'namnkort', 'kursplan', 'läroplan', 'kontaktlista']);
const EGNA_FORMER = new Set(EGNA_SAKER.flatMap((n) => sakensFormer(n)).map((f) => f.toLocaleLowerCase('sv')));

/**
 * Namn i texten som ser ut som en sak i metoden men inte är någon av sakerna: ett sammansatt ord på blad, kort, mall,
 * protokoll, schema, kontrakt, lista, test eller diplom i bestämd form, som "lyssningsbladet". Bygget stannar på dem, så att
 * en text aldrig nämner ett blad som metoden inte har, också efter en ändring i metoden. Ett ord för sig, som "korten",
 * säger inte vilken sak det är och prövas inte, och inte heller lärarens och elevernas egna saker (`EGNA_SAKER`).
 * @param {string} text
 * @param {{ namn: string, former?: string[], versal?: boolean, forst?: boolean }[]} saker
 * @returns {string[]}
 */
export function olankadeSaker(text, saker) {
  const fritt = sakdelar(text ?? '', saker ?? []).filter((d) => d.sak === undefined).map((d) => d.text).join('\n');
  // Utan lookbehind, som Safari före 16.4 inte kan: tecknet före ordet fångas.
  const ord = [...fritt.matchAll(new RegExp(`(^|[^\\p{L}])(\\p{L}{3,}(?:${BESTAMDA.join('|')}))(?![\\p{L}])`, 'giu'))].map((m) => m[2]);
  // Ett namn som inte blev en länk för att ordet före säger att det gäller något annat, som "Raden Helklassbladet i Utveckla
  // metoden", har ändå en sak med det namnet.
  const kanda = new Set((saker ?? []).flatMap((s) => s.former ?? sakensFormer(s.namn)).map((f) => f.toLocaleLowerCase('sv')));
  return [...new Set(ord)].filter((o) => !EGNA_FORMER.has(o.toLocaleLowerCase('sv')) && !kanda.has(o.toLocaleLowerCase('sv')));
}

/**
 * Spannen av saker med nummer i en text, som "Bildserie 2–6": namnen som spannet kan gälla, första och sista numret och var
 * spannet står. Namnet är ett eller två ord; står ett ord med stor bokstav före ett namn på ett ord, som i "Laminerat
 * Bildserie 1–6", kan namnet vara det sista ordet (de kalla testarna 2026-10-24). Ett spann har högst åtta saker. Planens
 * sida länkar varje sak i spannet, och bygget bär sakerna till sidan (sajtens src/scripts/planera.ts och src/lib/insatsplan.ts).
 * @param {string} text
 * @returns {{ index: number, langd: number, text: string, namn: string[], fran: number, till: number, nummer: number[] }[]}
 */
export function sakspann(text) {
  return [...String(text ?? '').matchAll(/(\p{Lu}\p{L}+(?: \p{L}+)?) (\d+)\s*[–-]\u2060?\s*(\d+)/gu)].flatMap((m) => {
    const fran = Number(m[2]), till = Number(m[3]);
    return till > fran && till - fran <= 7 ? [{ index: /** @type {number} */ (m.index), langd: m[0].length, text: m[1], namn: [...new Set([m[1], /** @type {string} */ (m[1].split(' ').pop())])], fran, till, nummer: Array.from({ length: till - fran + 1 }, (_, i) => fran + i) }] : [];
  });
}

/**
 * Raderna i rutan Ladda ner och skriv ut på en metods sida, i ordning och lika i Stödundervisning och Metoder (Niclas
 * 2026-11-02: "Det har blivit run off av detta ... Man behöver väl hela metoden, bara metoden ... lathunden och filmerna",
 * "Allt material behövs inte" och "Den finns väl hela metoden utskriften"). Materialet och mallarna står i Allt om metoden,
 * och en enskild sak, som lektionskortet, en mall, kontraktet eller grovplaneringen, har sin knapp där den står på sidan och
 * ingen rad här. Filmen heter Filmen när metoden har en. Bankernas tabeller i Stödundervisning står efter raderna och hör
 * inte hit. scripts/metoderprov.mjs stannar på en rad som inte står här.
 */
export const NEDLADDNINGENS_RADER = Object.freeze(['Skriv ut', 'Allt om metoden', 'Bara metoden', 'Bara lathunden', 'Filmen', 'Filmerna']);

/**
 * Knapparnas namn och färg, lika i Stödundervisning och Metoder (Niclas 2026-11-02: "Kan de inte bara heta Lathund.
 * Lektionskort ... En standard här med och samma rot för namnet på knappen", och om färgen: "Blå knapp ett verktyg/sida",
 * "Vit knapp är en pdf"). Namnen är ett kort ord i obestämd form, i plural när saken är många, och färgen säger vad ett
 * tryck gör: en blå knapp går till en sida eller ett verktyg, en vit knapp öppnar en fil, pdf eller Word.
 */
export const KNAPPARNAS_NAMN = Object.freeze({ larDig: 'Lär dig metoden', planera: 'Planera insatsen', lathund: 'Lathund', lektionskort: 'Lektionskort', strukturer: 'Strukturer' });
export const KNAPPENS_KLASS = Object.freeze({ sida: 'knapp', fil: 'knapp sekundar' });
/**
 * Planera insatsen och Lär dig metoden som den breda knappen överst på metodens sida (Niclas 2026-12-03: "knappen för
 * planera insatsen och Lär dig metoden sticker ut mer. En gul skylt i den med 'Ny' kanske", och "en standardiserad text
 * tidigt i varje intro ... ska synas första sidan med mobilen"). Knappen står först, direkt efter ingressen och över hela
 * bredden, med namnet, skylten Ny och en mening om vad den ger, lika i alla metoder. Meningen står bara på sidan, inte i
 * Word-filerna eller pdf:erna, och den säger det som planens egen ingress säger (src/components/Planera.astro och
 * LarDig.astro). Skylten står till dagen NY_TILL och går tidigare bort för en lärare som har en plan i samlingen
 * (src/scripts/insatser.ts).
 */
export const KNAPPARNAS_MENINGAR = Object.freeze({
  planera: 'Välj dagarna ni träffas, så räknar planen fram veckorna, passen och uppföljningen.',
  larDig: 'Ett steg i taget: klasserna övar en rutin, du övar ett drag och skattar hur det gick.',
});
export const NY_TILL = '2027-03-01';
/** Verktygens namn som också är vanliga ord: först i en mening är de ingen hänvisning till verktyget, och de har egna delar
 *  eller egna kort (”Strategier hjälper inte om de används mekaniskt”, andra ögat 2026-11-07; ”Innehåll som går att använda”,
 *  Codex 2026-11-15). En rot för länkningen (src/lib/boklankar.ts) och metodernas prov (scripts/metoderprov.mjs). */
export const VANLIGA_VERKTYGSORD = Object.freeze(['Strategier', 'Strukturer', 'Innehåll']);
