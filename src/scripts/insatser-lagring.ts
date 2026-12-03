// Lärarens planer (Planera insatsen, K-489) sparas bara i webbläsaren, under nyckeln insatser: valen som länkens form
// (kodaVal i src/lib/standard/plan.js), gruppens namn, bockarna för genomförda pass och en kopia av passens och veckornas
// datum, så att metodbanken och metodens sida kan visa Dina insatser utan att räkna om planen. Inget av det skickas
// någonstans, utom att en plan som pågår säger det till besöksstatistiken med bara metodens namn (pagaende nedan).
// Lagringen kan vara avstängd eller rensas (privat läge, en skola som rensar webbläsaren); då säger sidan det, och
// länken till planen är kopian som håller.
import { goatcounter, idagLokalt, LISTANS_KNAPPAR, PLANERNAS_NYCKEL } from './raknare.ts';
import { begarVaraktigLagring } from './webblasaren.ts';
import { uppraknat, passetAvAlla, PLANKNAPPAR, lovenUrPlanerna, arPlats, passetPa, platsensDag, iDatumordning, nastaObockade, passetsDag, flyttatHit, larDigetsSteg, liten, arDatum, talText, filnamnet, forstaLektionensDag, forstaSkolveckanEfter, SAMLINGARNAS_LED, skolveckan, kodaVal, dagarMellan, larDigetsLaget, datumText, dagText, gangen, insatsensLage, lasVal, planensSistaDag, mandagen, nastaStegetsText, stegetsLage, passetsTid, planvecka, plusDagar, rensaFoljd, planensDagar, rentText, stor, tidText, tvasiffrigt, utanPunkt, veckansDagar, veckanFor, veckonyckel, type Foljd, type Plan, type Val, LANGSTA, veckansNamn, isoVecka, medForstaVeckanSomFore } from '../lib/standard/index.js';

export interface SparadPlan {
  id: string;
  metod: string;
  /**
   * Samlingen planen hör till: Planera insatsen i Stödundervisning, eller Lär dig metoden i Metoder (K-628). En plan som
   * sparades före fältet hör till Stödundervisning (rensaPlan), och Dina insatser och Dina planer visar bara sin samlings.
   */
  samling?: Samling;
  titel: string;
  /** Metodens område, för färgen i Dina insatser. */
  omrade?: string;
  namn: string;
  /** Valen i länkens form. */
  val: string;
  /** Följer läraren insatsen (Niclas 2026-10-24: "man enkelt bara kan ha en planläggare", och följa insatsen som ett val). */
  folj?: boolean;
  /** Bockarna, närvaron, skattningarna, resultaten och besluten. Elevernas namn står bara här och i lärarens kopia. */
  foljd?: Foljd;
  /** När läraren senast sparade en kopia som fil, ÅÅÅÅ-MM-DD. */
  kopia?: string;
  /** När planen senast ändrades, ÅÅÅÅ-MM-DDTHH:MM:SS i läsarens tid, så att två kopior från samma dag går att skilja åt (granskningen 2026-10-24). */
  andrad: string;
  /** Dagen planen sparades första gången, ÅÅÅÅ-MM-DD, där Före börjar i Lär dig metoden (K-628). En plan utan fältet börjar Före när den senast ändrades. */
  skapad?: string;
  /** Metodens datum när planen gjordes, så att planen kan säga till när metoden har ändrats efteråt. */
  uppdaterad?: string;
  /** Passen (dag, vecka, nummer, tiden när läraren har satt en eller tomt, och för ett flyttat pass dagen före flytten, som bocken sparas under), veckorna (nummer, metodens vecka, upprepad, första och sista dagen), planens sista dag, när uppföljningen efter kommer efter sista passet, och veckan efter stegen, som läget i Lär dig metoden läser (larDigetsLaget). */
  schema: { pass: ([string, number, number] | [string, number, number, string] | [string, number, number, string, string])[]; veckor: [number, number, number, string, string, number?][]; sista?: string; efter?: string; slut?: boolean };
  /** Hur många av planens pass som är bockade, till Dina insatser (Codex 2026-10-24: bockar på dagar som inte längre har pass räknades med). */
  bockade?: number;
}

// Nyckeln står i src/scripts/raknare.ts, som appens skript läser utan standarden (harSparadePlaner).
const NYCKEL = PLANERNAS_NYCKEL;

/** Samlingarna med planer: Stödundervisning med Planera insatsen och Metoder med Lär dig metoden (K-628). */
export const SAMLINGAR = ['stodundervisning', 'metoder'] as const;
export type Samling = (typeof SAMLINGAR)[number];
/**
 * Samlingens ord i listan med planerna, på metodens sida och i beskedet efter Öppna planer, en tabell för båda samlingarna
 * (K-628). På appens sida står listan också utan planer, med raden tom och banken där planerna görs (K-644).
 */
export const SAMLINGENS_ORD: Record<Samling, { led: string; listan: string; din: string; dina: (n: number) => string; enLank: string; avslutade: (n: number) => string; lista: string; pagar: string; tom: string; bank: { namn: string; adress: string } }> = {
  stodundervisning: { led: SAMLINGARNAS_LED.stodundervisning, listan: 'Dina insatser', din: 'Din insats', dina: (n) => `Dina insatser · ${n} planer`, enLank: 'Veckan i planen', avslutade: (n) => (n === 1 ? 'En avslutad insats' : `${n} avslutade insatser`), lista: 'Metodbanken: en plan under Dina insatser', pagar: 'Din insats på metodens sida', tom: 'Inga insatser med Planera insatsen än. Du planerar en på en metods sida i', bank: { namn: 'Stöd', adress: '/stodundervisning' } },
  metoder: { led: SAMLINGARNAS_LED.metoder, listan: 'Dina planer', din: 'Din plan', dina: (n) => `Dina planer · ${n}`, enLank: 'Lär dig metoden', avslutade: (n) => (n === 1 ? 'En avslutad plan' : `${n} avslutade planer`), lista: 'Metoder: en plan under Dina planer', pagar: 'Din plan på metodens sida', tom: 'Inga planer med Lär dig metoden än. Du gör en på en metods sida i', bank: { namn: 'Metoder', adress: '/metoder' } },
};
/**
 * Nyckeln för beskedet som en sida lämnar när den skickar läraren till en plan i en annan samling, så att beskedet visas på
 * planens sida, Planera insatsen eller Lär dig metoden (lanseringen 2026-10-31: en plan ur Lär dig metoden som öppnades på
 * Planera insatsens sida fick beskedet under Planeras nyckel).
 */
export const BESKEDETS_NYCKEL: Record<Samling, string> = { stodundervisning: 'pl-besked', metoder: 'ld-besked' };
/** Beskedet som en annan sida lämnade till planens sida, läst en gång och sedan borta, i båda lagren (rotprovet inför 1.0, nr 30: nyckeln skrevs som text och beskedet lästes för hand på tre ställen). */
export function lamnatBesked(nyckel: string): string {
  try { const b = sessionStorage.getItem(nyckel) ?? ''; sessionStorage.removeItem(nyckel); return b; } catch { return ''; }
}
/**
 * Raden på en bank när webbläsaren inte har några planer, med Öppna planer under, så att planerna går att öppna ur en fil på
 * varje sida, också på en ny dator (Niclas 2026-10-31: "ladda upp kan ta emot zip eller enskilda filer oavsett vilken sida man
 * är på"; planprovet i en tom webbläsare).
 */
export const PLANERNA_I_EN_FIL = 'Har du planer i en fil, från en annan dator eller telefon?';
/** Raden i listorna när det som är sparat inte går att läsa, med vägen vidare: en plan som är nedladdad (K-851; användbarhetsprovet inför 1.0: /app sa Inga insatser än). */
export const OLASBARA_PLANER = 'Det som är sparat i den här webbläsaren går inte att läsa. Öppna en plan du har laddat ner.';
/** Planens samling, med Stödundervisning för en plan utan fältet. */
export const samlingen = (p: { samling?: unknown }): Samling => (p.samling === 'metoder' ? 'metoder' : 'stodundervisning');
/** Planerna i en samling. */
export const iSamlingen = <T extends { samling?: unknown }>(planer: T[], samling: Samling) => planer.filter((p) => samlingen(p) === samling);
/**
 * Hör planen till metoden i samlingen, och metodens planer i samlingen, ur planerna som de är nu eller ur en lista: en rot för
 * planens sidor och listorna (rotprovet inför 1.0, nr 20: Planera insatsen valde bara på metodens id, och Lär dig metoden och
 * raden på metodens sida på samlingen och metoden).
 */
export const horTill = (p: { samling?: unknown; metod: string }, samling: Samling, metod: string) => samlingen(p) === samling && p.metod === metod;
export const metodensPlaner = (samling: Samling, metod: string, planer: SparadPlan[] = lasPlaner().planer) => planer.filter((p) => horTill(p, samling, metod));

/** Är två värden lika, som text, och är ett värde ett objekt: en rot för sammanslagningen och rensningen nedan. */
const lika = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y);
const obj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const tidpunkt = (x: unknown) =>(typeof x === 'string' && /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?)?$/.test(x) ? x : undefined);
/**
 * Det största nummer som en vecka eller ett pass i kopian kan ha: fem pass i var och en av planens veckor, och metodens vecka
 * när planen börjar högre upp, ryms med marginal (K-851, stressprovet ST14: "pass 1e+21 i dag" godtogs som ett heltal).
 */
const STORSTA_NUMRET = 10 * LANGSTA;
const heltal = (x: unknown) => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= STORSTA_NUMRET;
/**
 * Så långt valen i länkens form får vara: plats för fem pass i varje vecka med flytt, inställt pass och egen tid, och veckans
 * lov, uppehåll, lektion och dagbyte, i planens högst LANGSTA veckor. Med varje del fylld så långt länken tar den blir valen
 * omkring 87 000 tecken, så det kodaVal ger ryms, och en längre text är ändrad för hand. Den kapas efter en hel del, så att det
 * som står först, start, dagar och längd, går att läsa (K-851, stressprovet ST9: valen kapades vid 20 000 tecken mitt i, och den
 * sista passtiden, målet, avstämningen och slutet föll bort).
 */
export const VALENS_LANGD = 500 * LANGSTA;
const rentaValen = (x: unknown) => { if (typeof x !== 'string') return ''; if (x.length <= VALENS_LANGD) return x; const i = x.lastIndexOf('&', VALENS_LANGD); return i > 0 ? x.slice(0, i) : ''; };
/**
 * En plan ur lagringen eller ur en kopia som fil, rensad till det sidorna kan visa, så att ett fält som har ändrats för hand
 * aldrig får sidorna att stanna (Codex 2026-10-24). En plan utan id eller metod är ingen plan.
 */
export function rensaPlan(x: unknown): SparadPlan | null {
  const p = (x && typeof x === 'object' ? x : {}) as Record<string, any>;
  if (typeof p.id !== 'string' || !/^[a-z0-9]{4,12}$/.test(p.id) || typeof p.metod !== 'string' || !/^[a-z0-9-]{1,80}$/.test(p.metod)) return null;
  const schema = p.schema && typeof p.schema === 'object' ? p.schema : {};
  const rader = (y: unknown) => (Array.isArray(y) ? y.filter((r) => Array.isArray(r)) : []) as unknown[][];
  const pass = rader(schema.pass).filter((r) => arDatum(r[0]) && heltal(r[1]) && heltal(r[2]) && (r[3] === undefined || r[3] === '' || (typeof r[3] === 'string' && /^\d{2}:\d{2}$/.test(r[3]))) && (r[4] === undefined || arDatum(r[4]))) as SparadPlan['schema']['pass'];
  const veckor = rader(schema.veckor).filter((r) => heltal(r[0]) && heltal(r[1]) && (r[2] === 0 || r[2] === 1) && arDatum(r[3]) && arDatum(r[4]) && (r[5] === undefined || heltal(r[5]))) as SparadPlan['schema']['veckor'];
  const kopia = tidpunkt(p.kopia), uppdaterad = tidpunkt(p.uppdaterad);
  return {
    id: p.id, metod: p.metod, samling: samlingen(p), titel: rentText(p.titel, 160), ...(typeof p.omrade === 'string' ? { omrade: rentText(p.omrade, 40) } : {}),
    namn: rentText(p.namn, 40), val: rentaValen(p.val), folj: p.folj === true, foljd: rensaFoljd(p.foljd),
    ...(kopia ? { kopia } : {}), andrad: tidpunkt(p.andrad) ?? '', ...(arDatum(p.skapad) ? { skapad: p.skapad } : {}), ...(uppdaterad ? { uppdaterad } : {}), schema: { pass, veckor, ...(arDatum(schema.sista) ? { sista: schema.sista } : {}), ...(arDatum(schema.efter) ? { efter: schema.efter } : {}), ...(typeof schema.slut === 'boolean' ? { slut: schema.slut } : {}) },
    ...(heltal(p.bockade) ? { bockade: p.bockade } : {}),
  };
}

/**
 * Planens format, lika i lagringen och i planen som fil. Det som har sparats eller laddats ner från Planera 0.2.7 och framåt
 * öppnas alltid i en senare version, med allt det har (Niclas 2026-10-25: "bakåtkompatibilitet med äldre json filer. Så nya
 * itterationer funkar med den och lägger in data som finns och varnar bara när data inte finns i den gamla om det behövs",
 * och "från och med den som är uppe nu ska det bara bakåtkompatibilitet från den och framåt"). Ett fält som läggs till får
 * sitt standardvärde när det saknas. Ett fält som byter betydelse eller tas bort höjer formatets version och får en
 * konvertering från versionen före i KONVERTERINGAR. Provfilerna i scripts/planera/filer/ är formatet som varje version skrev
 * det, och planprovet öppnar dem (PLANERA.md under Planens fil och lagringen).
 */
export const PLANFORMAT = 6;
/**
 * Meningen när en nyare version av Planera insatsen har sparat planen eller planerna i webbläsaren, och meningen när en ändring
 * därför inte sparades, i båda lagren (planfilerna inför 1.0: beskedet sa inte att det läraren just gjorde inte sparades).
 */
const NYARE_HAR_SPARAT = 'Planen är sparad i en nyare version av Planera insatsen', LADDA_OM = 'Ladda om sidan, så kommer allt med.';
export const NYARE_VERSION = `${NYARE_HAR_SPARAT}. ${LADDA_OM}`;
export const EJ_SPARAT_NYARE = `${NYARE_HAR_SPARAT}, så det du gjorde nu sparades inte. ${LADDA_OM}`;
export const PLANFILENS_TYP = 'planera-insatsen';
/**
 * Konverteringarna från en version av formatet till nästa: KONVERTERINGAR[1] gör en plan i version 1 till version 2 och
 * säger vad som saknades, när läraren behöver veta det. Version 1 gällde från 0.2.7 till 0.8.2. Version 2, från Planera
 * 0.9.0, har samma fält och de nya för Lär dig metoden (samling, skapad och klasserna i följden), så en plan i version 1 är
 * en plan i version 2 som den är. Versionen höjdes så att en flik med en äldre version, som står öppen när sajten laddas
 * upp, säger till och inte skriver tillbaka planerna utan de nya fälten (lagringenArNyare; Codex 2026-10-31). Version 3, från
 * Planera 0.10.0, har samma fält och lagrets svar i Lär dig metoden (inlagt i följden, K-741), så en plan i version 2 är en plan
 * i version 3 som den är, och versionen höjdes av samma skäl. Version 4, från Planera 0.11.0, har samma fält och veckan före start
 * i det läraren räknar om en elev (matt med nyckeln fore, K-815), som en äldre version rensar bort. Version 5, från Planera
 * 0.12.0, har samma fält och det eleven väljer och övningens bockar (valet och ovat i följden, K-822), av samma skäl. Version 6,
 * från Planera 1.0 (K-851), slår ihop flikarnas listor post för post (sammanTre) och har dagen före en flytt i kopian av passen,
 * så att en flik med 0.13.0 eller äldre, som står öppen när 1.0 laddas upp, ser lagringen som nyare och inte skriver över det
 * som 1.0 har sparat (Niclas 2026-12-02: insatserna som pågår "kommer de som finns funka och inte bli trasiga"). Det som 1.0
 * ändrar i hur något sparas konverteras här, från 5 till 6, och provfilerna i scripts/planera/filer/ prövar varje version.
 * Från 5 till 6 behåller en plan sin första vecka när regeln i 1.0 skulle börja den en annan vecka (medForstaVeckanSomFore,
 * Codex C3, raden CC3), så att det läraren har fört in står kvar vid samma innehåll vilken dag 1.0 än laddas upp.
 */
export const KONVERTERINGAR: Record<number, (plan: Record<string, unknown>) => { plan: Record<string, unknown>; varningar: string[] }> = {
  1: (plan) => ({ plan, varningar: [] }),
  2: (plan) => ({ plan, varningar: [] }),
  3: (plan) => ({ plan, varningar: [] }),
  4: (plan) => ({ plan, varningar: [] }),
  5: (plan) => {
    const v = typeof plan.val === 'string' ? lasVal(plan.val)?.val : undefined, fast = v ? medForstaVeckanSomFore(v) : v;
    return { plan: fast && fast !== v ? { ...plan, val: kodaVal(fast) } : plan, varningar: [] };
  },
};
/**
 * Det en äldre version av formatet tappar när den läser en plan i versionen efter: DET_ALDRE_TAPPAR[5] är planen som Planera
 * 0.12.0 och 0.13.0 (format 5) läser en plan som 1.0 har sparat. Den läsaren kastar avslutet och passets egen tid när de
 * pekar på passets plats, de tidigare avsluten som gör det och utvärderingen före ett avslut (foreAvslutet), och planens
 * första vecka som förut (forsta i valen). En flik med en
 * äldre version kan inte spara i en nyare lagring (lagringenArNyare), men den laddar ner planen som den visar den, i sitt
 * format, och medDetAldreTappade lägger tillbaka det filen saknar (K-851, Codex fynd 2, raden CC2). Ett fält som en ny
 * version av formatet lägger till och som en äldre läsare tappar får en rad här.
 */
export const DET_ALDRE_TAPPAR: Record<number, (p: SparadPlan) => SparadPlan> = {
  5: (p) => {
    const v = lasVal(p.val)?.val;
    const val = v ? kodaVal({ ...v, forsta: undefined, slut: arPlats(v.slut) ? undefined : v.slut, passtider: Object.fromEntries(Object.entries(v.passtider ?? {}).filter(([, t]) => !arPlats(t[2]))) }) : p.val;
    const { foreAvslutet: _fore, tidigareAvslut, ...ovrigt } = (p.foljd ?? {}) as Foljd;
    const kvar = (tidigareAvslut ?? []).filter((t) => !arPlats(t.pass));
    return { ...p, val, foljd: rensaFoljd({ ...ovrigt, ...(kvar.length ? { tidigareAvslut: kvar } : {}) }) };
  },
};
/**
 * En plan ur en fil i ett äldre format, när samma plan står i webbläsaren och filen inte är äldre än den: det som det äldre
 * formatet tappar läggs tillbaka ur planen i webbläsaren, och det som filen har ändrat gäller. Basen för sammanslagningen
 * (slaSamman) är planen i webbläsaren som det äldre formatet läser den (K-851, Codex fynd 2, raden CC2: en flik med den
 * utlagda koden, som stod öppen när 1.0 laddades upp, laddade ner planen utan avslutet och passets egen tid, och filen
 * ersatte planen i webbläsaren, så att insatsen slutade den 19 februari i stället för den 27 januari). En fil från en annan
 * dator är ändrad där, och det den har ändrat står kvar.
 * @param fil planen ur filen @param v filens version av formatet @param finns planen med samma id i webbläsaren
 */
export function medDetAldreTappade(fil: SparadPlan, v: number, finns: SparadPlan | undefined): SparadPlan {
  if (!finns || v >= PLANFORMAT || (fil.andrad ?? '') < (finns.andrad ?? '')) return fil;
  let bas = finns;
  for (let x = PLANFORMAT - 1; x >= v; x--) bas = DET_ALDRE_TAPPAR[x]?.(bas) ?? bas;
  return planensInnehall(bas) === planensInnehall(finns) ? fil : slaSamman(bas, finns, fil);
}
/**
 * Formatets version ur lagringen eller en fil, en tolkning för alla som läser den (stressprovet inför 1.0: versionen som text
 * eller decimal lästes på tre sätt, så att lagringen räknades som nyare utan att sidan sa det): ett tal från 1, avrundat uppåt,
 * så att "7" och 6.5 är nyare än 6, och 1 för det som inte är en version.
 */
export const formatetsVersion = (v: unknown): number => { const n = typeof v === 'string' && v.trim() ? Number(v) : v; return typeof n === 'number' && Number.isFinite(n) && n >= 1 ? Math.ceil(n) : 1; };
/** En plan i en äldre version av formatet, konverterad till den här, med varningarna, och en varning för en plan ur en nyare version. */
export function konverteraPlan(plan: unknown, v: unknown): { plan: unknown; varningar: string[] } {
  const fran = formatetsVersion(v);
  const varningar: string[] = [];
  let ut = plan;
  for (let x = fran; x < PLANFORMAT; x++) {
    const k = KONVERTERINGAR[x];
    if (k && ut && typeof ut === 'object') { const r = k(ut as Record<string, unknown>); ut = r.plan; varningar.push(...r.varningar); }
  }
  if (fran > PLANFORMAT) varningar.push(NYARE_VERSION);
  return { plan: ut, varningar };
}
/** Planen som fil: typen, formatets version, modulens version och planen. */
export const planfilen = (plan: SparadPlan, modul: string) => JSON.stringify({ typ: PLANFILENS_TYP, v: PLANFORMAT, modul, sparad: plan.andrad, plan }, null, 1);
/** Är innehållet en plans fil ur en nyare version av formatet än den här? */
export const arNyareFil = (f: unknown) => !!f && typeof f === 'object' && (f as Record<string, unknown>).typ === PLANFILENS_TYP && formatetsVersion((f as Record<string, unknown>).v) > PLANFORMAT;
/** En nedladdad plan, konverterad och rensad, med varningarna, eller null när filen inte är en plan eller kommer ur en nyare version (arNyareFil). */
export function lasPlanfil(innehall: unknown): { plan: SparadPlan; varningar: string[] } | null {
  const f = innehall && typeof innehall === 'object' ? (innehall as Record<string, unknown>) : null;
  if (!f || f.typ !== PLANFILENS_TYP) return null;
  // En fil ur en nyare version av formatet öppnas inte: den här versionen skulle tappa det den inte känner till och spara planen
  // i sitt äldre format (K-851, Codex A2). Den som läser filen säger NYARE_FIL, och efter en omladdning öppnas filen med allt.
  if (arNyareFil(f)) return null;
  const { plan, varningar } = konverteraPlan(f.plan, f.v);
  const p = rensaPlan(plan);
  return p ? { plan: p, varningar } : null;
}

/**
 * Planerna i webbläsaren, konverterade från lagringens version och rensade, om lagringen gick att läsa, och varningarna, som när en
 * nyare version har sparat dem (Codex 2026-10-25). olasbar: det som är sparat är en text som inte går att läsa som planer, och
 * inte en webbläsare som saknar lagring (K-851: listorna sa Inga insatser än).
 */
export function lasPlaner(): { planer: SparadPlan[]; ok: boolean; olasbar: boolean; varningar: string[] } {
  try {
    const varde = JSON.parse(localStorage.getItem(NYCKEL) ?? `{"v":${PLANFORMAT},"planer":[]}`);
    const varningar = new Set<string>();
    const planer = Array.isArray(varde?.planer) ? varde.planer.map((x: unknown) => { const k = konverteraPlan(x, varde.v); k.varningar.forEach((w) => varningar.add(w)); return rensaPlan(k.plan); }).filter((p: SparadPlan | null): p is SparadPlan => !!p) : [];
    // Står samma plan två gånger, gäller den nyaste, så att sidan aldrig öppnar den äldre och en sparning aldrig tar bort den
    // nyare (stressprovet inför 1.0; nyasteAvVarje).
    // En tom lagring, {}, är som en lagring utan planer och inte en som inte går att läsa (Opus 2026-12-03: /app sa att det
    // sparade inte gick att läsa).
    const tom = !!varde && typeof varde === 'object' && !Array.isArray(varde) && !Object.keys(varde).length;
    return { planer: nyasteAvVarje<SparadPlan>(planer).valda, ok: true, olasbar: !tom && !Array.isArray(varde?.planer), varningar: [...varningar] };
  } catch (e) {
    return { planer: [], ok: false, olasbar: e instanceof SyntaxError, varningar: [] };
  }
}

/**
 * Om planerna i webbläsaren är sparade av en nyare version. Då skriver den här versionen inget, så att det som den nyare
 * versionen sparade och den här inte känner till inte går förlorat (Codex 2026-10-25).
 */
export function lagringenArNyare(): boolean {
  try {
    return formatetsVersion(JSON.parse(localStorage.getItem(NYCKEL) ?? '{}')?.v) > PLANFORMAT;
  } catch {
    return false;
  }
}
/** Planerna som de står i lagringen, orörda, med lagringens version, till en zip ur en nyare version (allaPlanerna). */
function lagringensPlaner(): { v: number; planer: unknown[] } | null {
  try { const x = JSON.parse(localStorage.getItem(NYCKEL) ?? 'null'); return x && Array.isArray(x.planer) ? { v: formatetsVersion(x.v), planer: x.planer } : null; } catch { return null; }
}
/** Nyckeln där en lagring som inte gick att läsa sparas undan innan något skrivs över den (K-851, Codex A1). */
export const RESERVENS_NYCKEL = 'insatser-reserv';
/**
 * En lagring som inte går att läsa, som en halv eller ändrad text, sparas undan under RESERVENS_NYCKEL innan planerna skrivs,
 * så att det som stod där aldrig skrivs över som om lagringen var tom (K-851, Codex A1: en ny plan ersatte allt). false när
 * den inte gick att spara undan; då skrivs inget.
 */
function sakraOlasbar(): boolean {
  try {
    const r = localStorage.getItem(NYCKEL);
    if (r === null) return true;
    try { const v = JSON.parse(r); if (v && typeof v === 'object' && Array.isArray(v.planer)) return true; } catch { /* oläsbar */ }
    if (localStorage.getItem(RESERVENS_NYCKEL) !== r) localStorage.setItem(RESERVENS_NYCKEL, r);
    return true;
  } catch {
    return false;
  }
}
/**
 * Skriver planerna i formatets version; false när lagringen är avstängd, full eller nyare (lagringenArNyare), eller när en
 * oläsbar lagring inte gick att spara undan (sakraOlasbar). Varje skrivning av planerna går hit, genom operationerna nedan.
 */
export function skrivPlaner(planer: SparadPlan[]): boolean {
  if (lagringenArNyare() || !sakraOlasbar()) return false;
  try {
    localStorage.setItem(NYCKEL, JSON.stringify({ v: PLANFORMAT, planer }));
    if (planer.length) begarVaraktigLagring({ fraga: true });
    return true;
  } catch {
    return false;
  }
}
/**
 * Planens innehåll som text, med nycklarna i ordning och det införda rensat, så att samma plan ger samma text var den än
 * kommer ifrån: lagringen, en fil eller sidan. En rot för båda lagren (Codex 2026-10-31, fynd 2 och 4).
 */
export const planensInnehall = (p: { val: string; namn?: string; folj?: boolean; foljd?: unknown }) => JSON.stringify([p.val, p.namn ?? '', !!p.folj, rensaFoljd(p.foljd)], (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : v));
/** När en plan ändrades, i ord: "30 oktober 2026 kl. 9.15", och "tidigare" utan tid. */
export const andradText = (andrad?: string) => (!andrad ? 'tidigare' : andrad.includes('T') ? `${datumText(andrad.slice(0, 10))} kl. ${tidText(andrad.slice(11, 16))}` : datumText(andrad.slice(0, 10)));
/**
 * Skulle en plan ur en fil ersätta en plan i webbläsaren som har ändrats efter filen, också samma dag? Då frågar sidan först,
 * med frågan i filensFraga, i båda lagren (granskningen 2026-10-24, och Codex 2026-10-31, fynd 4).
 */
export const filenErsatterNyare = (finns: SparadPlan | undefined, fil: SparadPlan) => !!finns && planensInnehall(finns) !== planensInnehall(fil) && (finns.andrad ?? '') >= (fil.andrad ?? '');
/**
 * Frågan före en äldre fil, med vad läraren gör om hon behåller planen här: filen saknar det som har förts in sedan, så hon
 * laddar ner planen igen (Niclas 2026-10-31: "säga att de bör ladda ner … igen då det finns nyare data som försvinner").
 */
export const filensFraga = (finns: SparadPlan, fil: SparadPlan) => {
  // Frågan säger rakt ut vilken som är nyare, med sekunderna när minuten är densamma (planfilerna inför 1.0: frågan visade samma
  // klockslag för båda, när läraren hade laddat ner planen och ändrat den strax efter).
  const a = finns.andrad ?? '', b = fil.andrad ?? '';
  const sekunder = a.length >= 19 && b.length >= 19 && a !== b && a.slice(0, 16) === b.slice(0, 16);
  const nar = (x: string) => `${andradText(x)}${sekunder ? `.${x.slice(17, 19)}` : ''}`;
  const laget = a > b ? `Planen här är nyare än filen: den ändrades ${nar(a)}, och filen ${nar(b)}.` : a ? `Planen här och planen i filen ändrades samtidigt, ${nar(a)}, men har olika innehåll.` : 'Planen här och planen i filen har olika innehåll, och det går inte att se vilken som är nyare.';
  return `${laget} Ersätta planen här med planen i filen? Behåller du planen här, ${liten(PLANKNAPPAR.laddaNer)} igen, så har filen det senaste.`;
};
/**
 * Den nyaste av varje plan, när samma plan står flera gånger, som i flera filer eller två gånger i lagringen: en rot för valet
 * (rotprovet inför 1.0, nr 10: valet gjordes på två ställen, och det ena räknade aldrig de äldre). Den senast ändrade gäller.
 * Med samma tid och olika innehåll gäller den som har mest infört, och sedan innehållets ordning, så att valet aldrig beror på
 * i vilken ordning filerna valdes (stressprovet: den som valdes först vann). aldre är de som inte valdes och hade annat innehåll.
 */
export function nyasteAvVarje<T>(alla: T[], plan: (x: T) => SparadPlan = (x) => x as unknown as SparadPlan): { valda: T[]; aldre: number } {
  const valda = new Map<string, T>();
  let aldre = 0;
  for (const x of alla) {
    const p = plan(x), forut = valda.get(p.id);
    if (forut === undefined) { valda.set(p.id, x); continue; }
    const q = plan(forut), a = planensInnehall(p), b = planensInnehall(q);
    if (a !== b) aldre++;
    if (p.andrad > q.andrad || (p.andrad === q.andrad && (a.length > b.length || (a.length === b.length && a > b)))) valda.set(p.id, x);
  }
  return { valda: [...valda.values()], aldre };
}
/**
 * En annan flik med samma plan, i båda lagren (Codex 2026-10-24 och 2026-10-31, fynd 2): det den sparar visas här också, så att
 * den här fliken inte skriver över det med det den hade, utom det den här fliken har skrivit men inte sparat än, som vinner. En
 * plan som tas bort i en annan flik stängs här. senast är planens innehåll när fliken senast läste eller sparade den.
 */
/**
 * Det fliken minns om sin plan: innehållet när den senast läste eller sparade den, som vidAndraFlikar jämför med, och att spara
 * den, i båda lagren (Codex 2026-10-31, fynd 2). sidans gör en sparad plan till planen i sidans form, som när Planera insatsen
 * ger passen sina platser i en plan från före Planera 1.0: basen och den andra flikens plan läses i samma form som sidans, så
 * att det sidan gör om när planen öppnas inte blir en ändring som vinner över den andra flikens (Codex 2026-12-03, C4: ett
 * avslut som en annan flik hade ångrat kom tillbaka).
 */
export function flikensPlan(sidans: (p: SparadPlan) => SparadPlan = (p) => p) {
  let senast = '', bas: SparadPlan | null = null;
  // Basen är en kopia av planen och aldrig sidans egen, så att det läraren för in efteråt, som sidan skriver in i samma följd,
  // inte blir basen också, och sammanslagningen då tar den andra flikens i stället (rotprovet 2026-10-31, R4: en mening om veckan
  // som väntade försvann när en annan flik förlängde planen, eftersom basen var sidans egen följd).
  const kopia = (p: SparadPlan): SparadPlan => structuredClone(sidans(p));
  return {
    senast: () => senast,
    minns: (p: SparadPlan) => { senast = planensInnehall(p); bas = kopia(p); },
    // Har en annan flik sparat planen sedan fliken läste den, läggs flikens egna ändringar på den andra flikens plan, så att
    // inget av det den andra fliken förde in skrivs över (Codex 2026-10-31, nr 2). Den sammanslagna planen går till sidan
    // (tillSidan), som visar den och ger tillbaka den med kopian av datumen räknad ur de sammanslagna valen, och det är den som
    // sparas, en väg för båda lagren (rotprovet 2026-10-31, Codex fynd 1: en förlängning i en annan flik skrevs bort, eftersom
    // Planera insatsen inte tog den sammanslagna planen och kopian av datumen var den gamla).
    skriv: (p: SparadPlan, tillSidan: (sammanslagen: SparadPlan) => SparadPlan) => {
      const lagrad = lasPlaner().planer.find((x) => x.id === p.id);
      const ny = lagrad && bas && planensInnehall(lagrad) !== senast ? tillSidan(slaSamman(bas, sidans(lagrad), p)) : p;
      const ok = skrivPlanen(ny);
      if (ok) { senast = planensInnehall(ny); bas = kopia(ny); }
      return ok;
    },
    // Före en ändring som prövas mot det som är infört, som ett steg till eller ett lov: har en annan flik sparat planen sedan
    // fliken läste den, får sidan den sammanslagna planen först, så att beslutet tar med det den andra fliken förde in (Codex
    // 2026-11-08, nr 3). Basen blir den andra flikens plan, så att det den här fliken har och inte har sparat står kvar när den
    // sparar.
    hamta: (p: SparadPlan, tillSidan: (sammanslagen: SparadPlan) => void) => {
      const lagrad = lasPlaner().planer.find((x) => x.id === p.id);
      if (!lagrad || !bas || planensInnehall(lagrad) === senast) return;
      const ihop = slaSamman(bas, sidans(lagrad), p);
      senast = planensInnehall(lagrad); bas = kopia(lagrad);
      tillSidan(ihop);
    },
  };
}
/**
 * Tre värden slås samman, en rot för flikarna: det fliken (v) har ändrat sedan basen (b) går före, och annars står den andra
 * flikens (d) (Codex 2026-10-31, nr 2). Objekt slås samman nyckel för nyckel. En lista där varje post har ett id, som eleverna
 * och klasserna, slås samman post för post: en post som en flik lade till eller ändrade står kvar, och en post som en flik tog
 * bort är borta, så att två flikar som lägger till var sin elev får båda (K-851, Codex A3). Med mangd är en lista av texter och
 * tal en mängd på samma sätt, som de genomförda passen och frånvaron i följden. Annars är en lista ett helt värde.
 */
export function sammanTre(b: unknown, d: unknown, v: unknown, mangd = false): unknown {
  // En nyckel som ingen av flikarna hade i basen, som en ny veckas skattningar i båda, slås samman som om basen var tom, så att
  // båda flikarnas införda står kvar (stressprovet K-851: skattningar av olika elever i en ny vecka försvann).
  if (b === undefined && obj(d) && obj(v)) b = {};
  if (b === undefined && Array.isArray(d) && Array.isArray(v)) b = [];
  if (lika(v, b)) return d;
  if (lika(d, b)) return v;
  if (Array.isArray(b) && Array.isArray(d) && Array.isArray(v)) {
    const idAv = (x: unknown) => (obj(x) && typeof x.id === 'string' ? x.id : null);
    if ([...b, ...d, ...v].every((x) => idAv(x) !== null)) {
      const perId = (a: unknown[]) => new Map(a.map((x) => [idAv(x)!, x]));
      const B = perId(b), D = perId(d), V = perId(v);
      const ut: unknown[] = [];
      for (const x of d) { const id = idAv(x)!; if (B.has(id) && !V.has(id) && lika(B.get(id), x)) continue; ut.push(V.has(id) ? sammanTre(B.get(id), x, V.get(id), mangd) : x); }
      for (const x of v) { const id = idAv(x)!; if (!D.has(id) && (!B.has(id) || !lika(B.get(id), x))) ut.push(x); }
      return ut;
    }
    if (mangd && [...b, ...d, ...v].every((x) => typeof x === 'string' || typeof x === 'number')) {
      const iB = new Set(b), iD = new Set(d), iV = new Set(v);
      return [...d.filter((x) => !(iB.has(x) && !iV.has(x))), ...v.filter((x) => !iB.has(x) && !iD.has(x))];
    }
    return v;
  }
  if (!obj(v) || !obj(d) || !obj(b)) return v;
  const ut: Record<string, unknown> = {};
  for (const k of new Set([...Object.keys(b), ...Object.keys(d), ...Object.keys(v)])) { const x = sammanTre(b[k], d[k], v[k], mangd); if (x !== undefined) ut[k] = x; }
  return ut;
}
/**
 * Tre planer slås samman, fältet för fältet, med sammanTre: följden med listorna som mängder, och valen avkodade, så att två
 * flikar som ändrar var sitt val, som minuterna och dagarna, får båda (K-851, Codex A3: valen var en enda text).
 */
export function slaSamman(bas: SparadPlan, deras: SparadPlan, vara: SparadPlan): SparadPlan {
  // Versionen, som variant i Lär dig metoden, byts bara när inget är infört, eftersom den ändrar vad varje vecka är. Har den ena
  // fliken bytt version och den andra fört in något sedan basen, står den andra flikens val kvar med det införda (Codex
  // 2026-12-02, nr 1: kommentaren ur en vecka i metoden hamnade under variantens vecka).
  const version = (val: string) => lasVal(val)?.val.version ?? '';
  const valIhop = () => {
    if (vara.val === bas.val) return deras.val;
    if (deras.val === bas.val) return vara.val;
    const [b, d, v] = [bas.val, deras.val, vara.val].map((x) => lasVal(x)?.val);
    return b && d && v ? kodaVal(sammanTre(b, d, v) as Val) : vara.val;
  };
  const valen = version(vara.val) !== version(bas.val) && !lika(deras.foljd, bas.foljd) ? deras.val : version(deras.val) !== version(bas.val) && !lika(vara.foljd, bas.foljd) ? vara.val : valIhop();
  return { ...vara, val: valen, namn: sammanTre(bas.namn, deras.namn, vara.namn) as string, foljd: sammanTre(bas.foljd, deras.foljd, vara.foljd, true) as Foljd };
}
/** En plan läggs tillbaka i stället för en annan i listan som den är nu, så att Ångra inte tar bort det andra flikar har sparat sedan (Codex 2026-10-31, nr 1). Utan ut läggs planen bara till. */
export const bytPlanen = (ut: string | undefined, tillbaka: SparadPlan | undefined) => skrivPlaner([...(tillbaka ? [tillbaka] : []), ...lasPlaner().planer.filter((x) => x.id !== ut && x.id !== tillbaka?.id)]);
/** Beskedet när planen togs bort i en annan flik. */
export const BORTTAGEN_I_ANNAN_FLIK = 'Planen togs bort i en annan flik.';
export function vidAndraFlikar(o: { aktiv: () => { id: string; sparad: boolean }; minne: ReturnType<typeof flikensPlan>; vantar: () => boolean; borta: (besked: string) => void; andrad: (p: SparadPlan) => void; ovrigt?: () => void }) {
  addEventListener('storage', (e) => {
    if (e.key !== null && e.key !== NYCKEL) return;
    const a = o.aktiv();
    const p = a.sparad ? lasPlaner().planer.find((x) => x.id === a.id) : undefined;
    if (a.sparad && !p) { o.borta(BORTTAGEN_I_ANNAN_FLIK); return; }
    if (p && planensInnehall(p) !== o.minne.senast() && !o.vantar()) { o.andrad(p); return; }
    o.ovrigt?.();
  });
}
/** En plan sparas först bland planerna och ersätter planen med samma id, i båda lagren (K-630); false när lagringen inte tar den. */
export const skrivPlanen = (p: SparadPlan) => { const planer = lasPlaner().planer; return skrivPlaner([medSammaAndrad(p, planer.find((x) => x.id === p.id)), ...planer.filter((x) => x.id !== p.id)]); };
/**
 * Planen med tiden då innehållet senast ändrades: har innehållet inte ändrats sedan planen som står (planensInnehall), behåller den
 * planens tid, så att en sparning som bara ändrar dagen för nedladdningen inte gör planen nyare. En rot för lagringen och filen
 * (Fable 2026-12-03, slutrundan P1: Ladda ner planen stämplade filen med nedladdningens tid, så att en fil med innehåll från
 * 4 december, nedladdad 7 december, räknades som nyare och skrev över det som skrevs 6 december).
 */
export const medSammaAndrad = (p: SparadPlan, forut?: SparadPlan): SparadPlan => (forut?.andrad && planensInnehall(forut) === planensInnehall(p) ? { ...p, andrad: forut.andrad } : p);
/** Planen som den står i lagringen efter en sparning, med tiden då innehållet ändrades, till filen som laddas ner, i båda lagren. */
export const somLagrad = (p: SparadPlan) => medSammaAndrad(p, lasPlaner().planer.find((x) => x.id === p.id));
// Operationerna på planerna i webbläsaren, en rot för båda lagren och listorna (K-851, Codex A5 och B1): var och en läser
// planerna som de är när den körs, så att den aldrig skriver tillbaka en lista som lästes innan en annan flik sparade.
/** Beskedet när Ångra skulle lägga tillbaka en plan som har kommit in nyare sedan, i båda lagren (laggTillbaka). */
export const NYARE_SEDAN = 'En nyare version av planen har sparats sedan, och den står kvar.';
/** Planen med id tas bort; false när lagringen inte tar ändringen. */
export const taBortPlanen = (id: string) => skrivPlaner(lasPlaner().planer.filter((x) => x.id !== id));
/**
 * En borttagen plan läggs tillbaka, med Ångra, utom när en plan med samma id har kommit in sedan och är nyare: då står den kvar,
 * så att Ångra aldrig lägger en äldre plan över en nyare (Codex A5: en plan som öppnades ur en fil i en annan flik skrevs över).
 * Svaret säger om planen lades tillbaka, om den nyare stod kvar eller om lagringen inte tog den.
 */
export function laggTillbaka(p: SparadPlan): 'tillbaka' | 'nyare' | false {
  const planer = lasPlaner().planer, finns = planer.find((x) => x.id === p.id);
  if (finns && (finns.andrad ?? '') > (p.andrad ?? '')) return 'nyare';
  return skrivPlaner([p, ...planer.filter((x) => x.id !== p.id)]) ? 'tillbaka' : false;
}
/**
 * I Lär dig metoden har läraren en plan per metod: planen ersätter den plan i samlingen som har samma metod, ur listan som den är
 * nu (Codex B1: Ersätt med filen skrev tillbaka listan som lästes före frågan, och en annan metods plan försvann).
 */
export const skrivMetodensPlan = (p: SparadPlan) => skrivPlaner([p, ...lasPlaner().planer.filter((x) => x.id !== p.id && !horTill(x, samlingen(p), p.metod))]);
/** Varje plan räknas om med fn, ur listan som den är nu, och sparas när någon ändrades; false när lagringen inte tog ändringen. */
export function andraPlanerna(fn: (p: SparadPlan) => SparadPlan): boolean {
  const planer = lasPlaner().planer, nya = planer.map(fn);
  return nya.some((p, i) => p !== planer[i]) ? skrivPlaner(nya) : true;
}
/**
 * Kopian av datumen som listorna läser görs om för metodens planer när sidan öppnas, i båda lagren, så att Dina planer och appens
 * lista följer metoden som den är nu, också efter ett omtag av metoden (Codex 2026-10-24 och 2026-10-25; rotprovet 2026-12-02,
 * nr 9: Lär dig metoden gjorde aldrig om kopian). kopia räknar kopian ur en plan med sidans motor, eller ger null när planens val
 * inte går att läsa. Det är ingen ändring av planen, så tiden för den senaste ändringen och ordningen står kvar.
 */
export function friskaUppKopiorna(metod: string, samling: Samling, kopia: (p: SparadPlan) => Pick<SparadPlan, 'schema'> & Partial<Pick<SparadPlan, 'bockade'>> | null): boolean {
  return andraPlanerna((p) => {
    if (!horTill(p, samling, metod)) return p;
    const k = kopia(p);
    if (!k) return p;
    const ny = { ...p, ...k };
    return JSON.stringify([p.schema, p.bockade]) === JSON.stringify([ny.schema, ny.bockade]) ? p : ny;
  });
}

/**
 * Lovveckorna i lärarens sparade planer som inte har varit, till en ny plans förval (lovenUrPlanerna i standarden; Planera 1.0,
 * M13: en ny plan mindes inte loven från den förra). En lagring som inte går att läsa ger inga.
 */
export const sparadeLov = (idag: string): string[] => lovenUrPlanerna(lasPlaner().planer.map((p) => lasVal(p.val)?.val), idag);

/** Ett nytt id för en plan, sex tecken. Det står i länken, så att samma plan känns igen på en annan enhet. */
export const nyttId = () => Math.random().toString(36).slice(2, 8).padEnd(6, '0');
/**
 * Planen med ett eget id när en plan för en annan metod har samma id, bland planerna i webbläsaren och i filerna före den, så
 * att den läggs till och inte byter ut den andra metodens plan (Fable i slutrundan inför 1.0, P3: Formativ bedömning försvann
 * när en plan för Textsamtal med samma id öppnades). Id:t räknas ur metoden och det gamla id:t, så att samma fil får samma id
 * varje gång den öppnas och inte blir en plan till.
 */
export function medEgetId<P extends { id: string; metod: string }>(p: P, andra: { id: string; metod: string }[]): P {
  const upptaget = (id: string) => andra.some((x) => x.id === id && x.metod !== p.metod);
  if (!upptaget(p.id)) return p;
  for (let n = 1; ; n++) {
    let h = 2166136261;
    for (const c of `${p.metod}:${p.id}:${n}`) h = Math.imul(h ^ c.codePointAt(0)!, 16777619) >>> 0;
    const id = h.toString(36).slice(0, 6).padEnd(6, '0');
    // Samma metod med samma id är samma plan, som när filen öppnas en gång till.
    if (!upptaget(id)) return { ...p, id };
  }
}

// Dagens datum i läsarens egen tid och GoatCounter står i src/scripts/raknare.ts, som appens skript läser utan standarden.
export { goatcounter, idagLokalt, LISTANS_KNAPPAR };
/**
 * När planerna i webbläsaren kan ha ändrats utan att sidan gjorde det: en annan flik sparade eller tog bort en plan, eller
 * läraren kommer tillbaka till sidan. gor körs då, bara när det som är sparat är ett annat än sist, så att listorna med planerna
 * ritas om ur planerna som de är (Codex B7 inför Planera 1.0: en plan som togs bort i en annan flik stod kvar i appens lista,
 * också när läraren kom tillbaka samma dag). Planens sidor har sin egen plan att slå samman och läser flikarna med vidAndraFlikar.
 */
export function vidAndradePlaner(gor: () => void) {
  const sparat = () => { try { return localStorage.getItem(NYCKEL) ?? ''; } catch { return ''; } };
  let senast = sparat();
  const prova = () => { const nu = sparat(); if (nu === senast) return; senast = nu; gor(); };
  addEventListener('storage', (e) => { if (e.key === null || e.key === NYCKEL) prova(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') prova(); });
  addEventListener('pageshow', prova);
  addEventListener('focus', prova);
  return prova;
}
/**
 * Ett nytt dygn medan sidan står öppen, en rot för Planera insatsen, Lär dig metoden och listorna med planerna (rotprovet
 * 2026-10-31, Codex fynd 3: dagens datum lästes en gång när sidan öppnades, så Avsluta i dag och en förlängning sparade
 * gårdagens datum när sidan hade stått öppen över midnatt, som en telefon gör). Sidan prövar datumet när den visas igen, när
 * fönstret får fokus och en gång i minuten, och gor får det nya datumet, så att sidan räknar och ritar om med det.
 * @returns prova, som sidan också kan anropa själv
 */
export function vidNyttDygn(gor: (idag: string) => void, idag = idagLokalt()) {
  let senast = idag;
  const prova = () => { const nu = idagLokalt(); if (nu === senast) return; senast = nu; gor(nu); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') prova(); });
  addEventListener('pageshow', prova);
  addEventListener('focus', prova);
  window.setInterval(prova, 60000);
  return prova;
}

/** Klockslaget nu, ÅÅÅÅ-MM-DDTHH:MM:SS i läsarens tid. */
const nuTid = () => {
  const d = new Date();
  return `${d.getFullYear()}-${tvasiffrigt(d.getMonth() + 1)}-${tvasiffrigt(d.getDate())}T${tvasiffrigt(d.getHours())}:${tvasiffrigt(d.getMinutes())}:${tvasiffrigt(d.getSeconds())}`;
};

/** När planen senast laddades ner och kopian av dess datum, som båda lagren sparar med planen (K-630). */
export const kopianOchSchemat = (kopia: string | undefined, plan: Plan, val: Val) => ({ ...(kopia ? { kopia } : {}), schema: schemaAv(plan, val) });
/** Hur många dagar sedan planen laddades ner, eller inget när den inte har laddats ner, i båda lagren (K-630). */
export const kopiansAlder = (kopia: string | undefined, idag: string) => (kopia ? dagarMellan(kopia.slice(0, 10), idag) : null);
/** Dagarna efter en nedladdning då planen påminner om att ladda ner igen, som Safaris sju dagar (granskningen 2026-10-24). */
export const KOPIANS_GRANS = 7;
/** När planen senast laddades ner, och att ladda ner igen när filen är äldre än gränsen, i båda lagren (granskningen rot-3, fynd 18). */
export const kopiansText = (kopia: string, idag: string) => `Planen laddades senast ner ${datumText(kopia.slice(0, 10))}.${(kopiansAlder(kopia, idag) ?? 0) > KOPIANS_GRANS ? ' Ladda ner den igen, så kommer det senaste med.' : ''}`;
/**
 * Planen som sparas, i båda lagren (granskningen rot-3, fynd 13): det sidan vet om planen, när den ändrades, när den senast
 * laddades ner och kopian av dess datum. uppdaterad är metodens datum när planen gjordes, så att planen kan säga till när
 * metoden har ändrats efteråt.
 */
export const sparadPlan = (aktiv: { id: string; val: Val; foljd: Foljd; kopia?: string; uppdaterad?: string }, metod: { id: string; titel: string; uppdaterad?: string }, plan: Plan, egna: Pick<SparadPlan, 'namn' | 'bockade'> & Partial<Pick<SparadPlan, 'samling' | 'omrade' | 'folj' | 'skapad'>>): SparadPlan => ({
  id: aktiv.id, metod: metod.id, titel: metod.titel, ...egna, val: kodaVal(aktiv.val), foljd: aktiv.foljd, andrad: nuTid(), uppdaterad: aktiv.uppdaterad ?? metod.uppdaterad, ...kopianOchSchemat(aktiv.kopia, plan, aktiv.val),
});
/** Kopian av planens datum som sparas med planen, med passets tid när läraren har satt en. */
export const schemaAv = (plan: Plan, val?: Val): SparadPlan['schema'] => ({
  // Ett flyttat pass har dagen före flytten sist, eftersom bocken sparas under den (passetsDag), så att listorna vet vilka pass
  // som är gjorda (K-851, Codex A14 och buggjakten: Din insats sa ett bockat pass som nästa pass).
  pass: plan.pass.map((p) => { const tid = val ? passetsTid(val, p) : undefined; const t = tid ? `${tid[0]}` : ''; return p.flyttatFran ? [p.datum, p.vecka, p.nr, t, p.flyttatFran] : t ? [p.datum, p.vecka, p.nr, t] : [p.datum, p.vecka, p.nr]; }),
  // Stegets nummer som sjätte värde i en plan med steg, ur samma rot som sidan (larDigetsSteg), så att kortet under Dina planer
  // säger samma steg som sidan också när ett steg är flera veckor (buggjakten 2026-11-09).
  veckor: ((st) => plan.veckor.map((v): SparadPlan['schema']['veckor'][number] => { const d = veckansDagar(plan, v); const n = st.antal ? st.nummer(v) : 0; return n ? [v.nr, planvecka(plan, v), v.igen ? 1 : 0, d.fran, d.till, n] : [v.nr, planvecka(plan, v), v.igen ? 1 : 0, d.fran, d.till]; }))(larDigetsSteg(plan)),
  ...(planensSistaDag(plan) && planensSistaDag(plan) !== plan.sistaPass ? { sista: planensSistaDag(plan) } : {}),
  ...(plan.efter ? { efter: plan.efter } : {}),
  // Har planen ett slut i förtid, som motorn räknar det (plan.slut), så att listan säger samma läge som sidan utan att räkna fram
  // slutet ur kopian (sammanslagningen inför 1.0: ett slut på planens sista pass gav Avslutad i listan och Pågående på sidan).
  slut: !!plan.slut,
});

/** "i dag", "i morgon" eller "onsdag 18 november". */
export function narText(datum: string, idag: string) {
  if (datum === idag) return 'i dag';
  if (datum === plusDagar(idag, 1)) return 'i morgon';
  // Datumet ur standarden, som överallt i modulen (K-508).
  return dagText(datum);
}

/**
 * Passen i kopian av planens datum, i datumordning, med dagen före en flytt, en rot för listorna (K-851; rotprovet nr 33: passens
 * datum ordnades på fyra ställen). En kopia från före Planera 1.0 har inte dagen före en flytt, och då läses den ur planens
 * flyttade pass, så att ett flyttat pass som är bockat inte är nästa pass i listorna innan planen har öppnats (Codex 2026-12-03,
 * C5). En kopia från 1.0 har slut och dagen före varje flytt, så där är ett pass utan den ett vanligt pass, också när valen har
 * kvar en flytt som nya passdagar har gjort till ett vanligt pass (Codex D1: tisdagens bockade pass var nästa pass i listan). Flytten
 * läses med standardens flyttatHit, som sidans Ångra.
 */
export const kopiansPass = (p: SparadPlan) => {
  const val = typeof p.schema.slut === 'boolean' ? undefined : lasVal(p.val)?.val;
  return iDatumordning(p.schema.pass.map(([datum, vecka, nr, tid, fran]) => { const f = fran ?? (val ? flyttatHit(val, datum) : undefined); return { datum, vecka, nr, ...(tid ? { tid } : {}), ...(f ? { flyttatFran: f } : {}) }; }));
};
type KopiansPass = ReturnType<typeof kopiansPass>[number];
/** Nästa pass i kopian som inte är bockat, från och med i dag, med standardens nastaObockade som planens sida (K-851, Codex A14 och B6). */
const kopiansNasta = (p: SparadPlan, idag: string) => nastaObockade({ pass: kopiansPass(p) } as unknown as Plan, idag, (x) => (p.foljd?.gjorda ?? []).includes(passetsDag(x))).pass as unknown as KopiansPass | null;
/** Dagen när planen inte har något pass kvar, som listorna ordnar sist. */
export const INGET_PASS = '9999';

/** Första passet i en mening, lika i listorna med planerna och i raden överst i planen: "Första passet i morgon kl. 9.15" (rotprovet inför 1.0, nr 23: listan sa i morgon med klockslaget och sidan bara dagen). */
export const forstaPassetsText = (datum: string, idag: string, tid?: string) => `Första passet ${narText(datum, idag)}${tid ? ` kl. ${tidText(tid)}` : ''}`;

/** Var planen står i dag, ur kopian: veckan i planen och nästa pass som inte är bockat, eller att den inte har börjat eller är slut. */
export function lageAv(p: SparadPlan, idag: string): { text: string; vecka?: number } {
  if (samlingen(p) === 'metoder') return larDigetsLage(p, idag);
  const pass = kopiansPass(p);
  const nasta = kopiansNasta(p, idag);
  if (!pass.length) return { text: 'Planen har inga pass' };
  // En avslutad plan öppnas på Efter insatsen, utan vecka i länken. Märket Avslutad står före texten (statusAv).
  const sista = pass[pass.length - 1].datum;
  if (statusAv(p, idag) === 'avslutad') return { text: `Sista passet ${sista < idag ? 'var' : 'är'} ${narText(sista, idag)}` };
  // Efter sista passet pågår insatsen tills läraren avslutar den, eller två veckor har gått (insatsenAvslutad).
  if (!nasta) return { text: `Utvärderingen återstår. Sista passet var ${narText(sista, idag)}` };
  const v = p.schema.veckor.find((x) => x[0] === nasta.vecka);
  const kl = nasta.tid ? ` kl. ${tidText(nasta.tid)}` : '';
  if (nasta.nr === pass[0].nr && nasta.datum > idag) return { text: forstaPassetsText(nasta.datum, idag, nasta.tid), vecka: v?.[0] };
  // Vilken gång veckan tas räknas av standardens gangen, som i planen, ur kopians veckor. Veckan heter som i planen, ur samma
  // rot (veckansNamn, "Vecka 3 igen"), och passet ur passetAvAlla (K-851, R21 och R22: raden skrev orden före numren själv).
  const veckan = (x: SparadPlan['schema']['veckor'][number]) => veckansNamn({ innehall: x[1], gang: gangen({ veckor: p.schema.veckor.map(([nr, innehall]) => ({ nr, innehall })) }, { nr: x[0], innehall: x[1], igen: x[2] === 1 }), vecka: isoVecka(x[3]).vecka });
  // Veckan som gruppen är i, ur samma rot som planen (veckanFor): på helgen före ett lov är det veckan som just har slutat,
  // och nästa pass i en senare vecka säger sin vecka, så att raden och länken visar samma vecka som planen (Samma sak överallt
  // inför lanseringen, E5: söndagen före jullovet sa planen vecka 4 igen, och raden vecka 5).
  const nu = veckanFor({ veckor: p.schema.veckor.map(([nr, , , fran]) => ({ nr, mandag: mandagen(fran) })) } as unknown as Plan, idag);
  const iVeckan = nu ? p.schema.veckor.find((x) => x[0] === nu.nr) : undefined;
  // Passet heter som på planens översta rad, i passets ruta och i kalenderfilen, "pass 4 av 12", ur roten passetAvAlla med
  // kopians pass (Sonnet i slutrundan inför 1.0, K-855: appens lista sa "pass 4").
  const namn = passetAvAlla({ pass } as unknown as Plan, nasta.nr).text;
  if (iVeckan && v && iVeckan[0] !== v[0]) return { text: `${veckan(iVeckan).Vecka} i planen. Nästa pass, ${namn}, är ${narText(nasta.datum, idag)}${kl}, i ${veckan(v).vecka}`, vecka: iVeckan[0] };
  return { text: `${v ? veckan(v).Vecka : 'Vecka ?'} i planen, ${namn} ${narText(nasta.datum, idag)}${kl}`, vecka: v?.[0] };
}

/**
 * Var en plan i Lär dig metoden står i dag, ur kopian, med stegen i stället för passen (K-628): Före till första lektionen,
 * steget i veckan, och efter stegen. Första lektionen är dagen läraren valde, eller den första veckan med lektioner när den
 * dagen är en helg (forstaLektionen i standarden).
 */
// Lägets värden ur kopian av planen: första lektionen ur dagen läraren valde, stegens måndagar och veckan efter stegen, som
// sidan läser ur planen (larDigetsLaget i standarden). En äldre kopia utan veckan efter stegen räknar den med planens regel
// (forstaSkolveckanEfter).
function larDigetsLagetsVarden(p: SparadPlan, veckor = [...p.schema.veckor].sort((a, b) => a[0] - b[0])) {
  const mandagar = veckor.map((x) => mandagen(x[3]));
  const start = lasVal(p.val)?.val.start ?? veckor[0]?.[3];
  return { forsta: mandagar.length && start ? forstaLektionensDag(start, mandagar[0]) : null, mandagar, efter: p.schema.efter ?? (mandagar.length ? forstaSkolveckanEfter(mandagar[mandagar.length - 1], new Set(lasVal(p.val)?.val.lov ?? [])) : ''), avslutad: !!p.foljd?.avslut };
}
function larDigetsLage(p: SparadPlan, idag: string): { text: string; vecka?: number } {
  const veckor = [...p.schema.veckor].sort((a, b) => a[0] - b[0]);
  if (!veckor.length) return { text: 'Planen har inga steg' };
  // En plan som läraren har avslutat säger när (K-631). Märket Avslutad står före texten (statusAv).
  if (p.foljd?.avslut) return { text: `Du avslutade planen ${narText(p.foljd.avslut.datum, idag)}` };
  const varden = larDigetsLagetsVarden(p, veckor), l = larDigetsLaget(varden, idag);
  // Dagen utan startens namn, som efter metodens slag heter första lektionen eller första samarbetet (planensStart), eftersom
  // kopian inte har metodens slag (rotprovet 2026-12-02, nr 2: listan sa Första lektionen i strukturerna).
  if (l.fas === 'fore') return { text: varden.forsta ? `Före. Stegen börjar ${narText(varden.forsta, idag)}` : 'Före' };
  const v = l.vecka ? veckor[l.vecka - 1] : undefined;
  // En vecka utan steg, som ett lov, säger steget som kommer, som raden överst i planen (nastaStegetsText; K-648).
  if (l.fas === 'under' && v && l.mellan) return { text: utanPunkt(nastaStegetsText({ lov: (lasVal(p.val)?.val.lov ?? []).includes(veckonyckel(mandagen(idag))), nummer: v[5] ?? v[1], mandag: varden.mandagar[l.vecka! - 1] })), vecka: v[0] };
  // Läget ur stegetsLage, som raden överst och rubriken över veckan (K-851, R23b); kopian har numret men inte antalet.
  return l.fas === 'under' && v ? { text: stegetsLage({ nummer: v[5] ?? v[1], igen: !!v[2] }), vecka: v[0] } : { text: 'Efter stegen' };
}

/** Dagen för planens nästa pass som inte är bockat, från och med i dag, eller INGET_PASS när planen är slut: planerna ordnas efter den. */
export const nastaPassAv = (p: SparadPlan, idag: string) => kopiansNasta(p, idag)?.datum ?? INGET_PASS;
/**
 * Insatsens läge ur planens pass och utvärderingens beslut, lika i metodbanken, på metodens sida och i planen (Niclas
 * 2026-10-25: "tre knappar: KOMMANDE PÅGÅENDE, AVSLUTAD"): kommande före första passet, avslutad när läraren har avslutat
 * insatsen eller två veckor efter sista passet (insatsenAvslutad i standarden), och pågående däremellan.
 */
export type Status = 'pagaende' | 'kommande' | 'avslutad';
export const STATUSNAMN: Record<Status, string> = { pagaende: 'Pågående', kommande: 'Kommande', avslutad: 'Avslutad' };
export function statusAv(p: SparadPlan, idag: string): Status {
  // En plan i Lär dig metoden har läget ur samma regel som sidan: Kommande i Före, Avslutad när läraren har avslutat den, och
  // annars Pågående, också efter stegen, där läraren skattar vidare (K-631; granskningen rot-3, fynd 3).
  if (samlingen(p) === 'metoder') return larDigetsLaget(larDigetsLagetsVarden(p), idag).lage;
  // Läget ur standardens rot, med kopians värden, som planens sida läser det ur planen (insatsensLage; rotprovet inför 1.0, nr 8).
  // Planen har ett slut i förtid när slutet, passets plats eller ett nummer ur en äldre plan, står i den, läst med motorns egna
  // rötter (passetPa och platsensDag): pekar valet på ett pass och en vecka som planen inte har, ger motorn planen utan slut,
  // och då säger listan samma sak som sidan.
  const pass = kopiansPass(p), slut = lasVal(p.val)?.val.slut;
  const kopian = { pass, veckor: [...p.schema.veckor].sort((a, b) => a[0] - b[0]).map(([nr, , , fran]) => ({ nr, mandag: mandagen(fran) })) } as unknown as Plan;
  // En kopia från 1.0 har motorns svar (schemaAv); en äldre räknas fram tills planen öppnas och kopian görs om (friskaUppKopiorna).
  const harSlut = typeof p.schema.slut === 'boolean' ? p.schema.slut : !!slut && (!!passetPa(kopian, slut) || (arPlats(slut) && !!platsensDag(kopian, slut)));
  return insatsensLage({ forstaPass: pass[0]?.datum, sistaPass: pass[pass.length - 1]?.datum, sistaDag: p.schema.sista, slut: harSlut }, p.foljd, idag).lage;
}
const STATUSORDNING: Record<Status, number> = { pagaende: 0, kommande: 1, avslutad: 2 };
/**
 * Planerna i tur och ordning: först efter läget, pågående, kommande och avslutade, inom läget efter datum, med nästa pass,
 * första passet och den senast avslutade först, och sedan efter område och metod (Niclas 2026-10-25: "Först dessa tre med
 * datumsortering, sedan efter insatstyp och metod"), och sist den senast ändrade.
 */
export const iTurOrdning = (idag: string) => (a: SparadPlan, b: SparadPlan) => {
  const sa = statusAv(a, idag), sb = statusAv(b, idag);
  if (sa !== sb) return STATUSORDNING[sa] - STATUSORDNING[sb];
  const datum = (p: SparadPlan) => {
    const d = kopiansPass(p).map((x) => x.datum);
    return sa === 'avslutad' ? d[d.length - 1] ?? '' : sa === 'kommande' ? d[0] ?? '' : nastaPassAv(p, idag);
  };
  const da = datum(a), db = datum(b);
  if (da !== db) return (da < db ? -1 : 1) * (sa === 'avslutad' ? -1 : 1);
  return (a.omrade ?? '').localeCompare(b.omrade ?? '', 'sv') || a.titel.localeCompare(b.titel, 'sv') || (a.andrad < b.andrad ? 1 : a.andrad > b.andrad ? -1 : 0);
};

/** Namnen på flera planer, där två likadana skiljs åt med ett nummer: "Mån, ons, fre från 26 okt" och "… · 2" (buggjakten 2026-10-24). */
export function skiljNamnen(namn: string[]): string[] {
  const sedda = new Map<string, number>();
  return namn.map((n) => { const i = (sedda.get(n) ?? 0) + 1; sedda.set(n, i); return i > 1 ? `${n} · ${i}` : n; });
}

/**
 * Planernas namn, där planer med samma namn skiljs åt med ett nummer i den ordning de gjordes eller börjar, en rot för listan, Din
 * insats och planens grupper, så att samma plan har samma nummer överallt och från dag till dag (Opus 2026-12-03: samma Ljudlek
 * hette · 9 den 25 november och · 4 den 19 december, eftersom numret följde listans ordning, och sidorna numrerade i tre ordningar).
 */
export function planernasNamn(planer: SparadPlan[]): Map<string, string> {
  const borjar = (p: SparadPlan) => `${p.skapad ?? ''}|${lasVal(p.val)?.val.start ?? ''}|${p.id}`;
  const ordnade = [...planer].sort((a, b) => (borjar(a) < borjar(b) ? -1 : borjar(a) > borjar(b) ? 1 : 0));
  const namn = skiljNamnen(ordnade.map(planensNamn));
  return new Map(ordnade.map((p, i) => [p.id, namn[i]]));
}

/** Planens namn: gruppens, eller dagarna och första passet, som "Mån, ons, fre från 2 nov" (granskningen 2026-10-24: två planer utan namn såg likadana ut). */
export function planensNamn(p: { namn?: string; val: string; schema?: SparadPlan['schema']; samling?: unknown }): string {
  if (p.namn) return p.namn;
  // En plan i Lär dig metoden är lärarens egen, en per metod, och heter som sidan (K-628).
  if (samlingen(p) === 'metoder') return 'Lär dig metoden';
  const v = lasVal(p.val)?.val;
  if (!v) return 'Plan utan namn';
  // Dagarna ur samma rot som texten till åtgärdsprogrammet, med dagarna före och efter ett byte mitt i insatsen (planensDagar
  // i standarden; buggjakten inför lanseringen, C3).
  return planensDagar(v, (p.schema?.pass ?? []).map(([datum, , nr]) => ({ datum, nr })));
}

/** Adressen till en sparad plan, och till en vecka i den. En plan i Metoder öppnas på metodens Lär dig metoden (K-628). */
export const planensAdress = (p: { metod: string; val: string; id: string; samling?: unknown }, vecka?: number) => (samlingen(p) === 'metoder' ? `/metoder/${encodeURIComponent(p.metod)}/lar-dig#p=${encodeURIComponent(p.id)}` : `/stodundervisning/${encodeURIComponent(p.metod)}/planera#${p.val}&p=${encodeURIComponent(p.id)}${vecka ? `&v=${vecka}` : ''}`);

// Pågående insatser i statistiken (K-504, Niclas 2026-10-25: "en lista på pågående Planerade insatser just nu i antal för
// sin metod"). En sparad plan som är inne i sina veckor, från veckan med första passet till veckan med det sista, säger
// det till GoatCounter en gång i veckan, måndag till söndag, när en sida som läser planerna öppnas: händelsen
// planera:<metod>:pagar, och :2 och :3 för en andra och tredje plan för samma metod i samma webbläsare, eftersom
// GoatCounter räknar besökare och inte händelser. Händelsen bär bara metoden, aldrig planens namn, gruppen eller
// eleverna. Statistiksidan räknar dem under Pågående insatser (src/pages/statistik.astro, DRIFT.md under
// Besöksstatistik).
const PAGAR = 'insatser-pagar';
export const PAGAR_HOGST = 3;
/** Händelserna för planerna som pågår den här veckan, med planens id, i en fast ordning så att numret står kvar veckan ut. */
// Statistikens regel för en plan som pågår är en avsiktligt annan än märket Pågående (statusAv): statistiken räknar veckorna
// med pass, från måndagen i första passets vecka till söndagen i sista, och inte veckorna efter, när insatsen väntar på
// utvärderingen (granskningen rot-3, fynd 20).
export function pagaendeHandelser(planer: SparadPlan[], idag: string): { id: string; path: string; title: string }[] {
  const perMetod = new Map<string, number>();
  const ut: { id: string; path: string; title: string }[] = [];
  // Bara insatserna i Stödundervisning: en plan i Lär dig metoden är ingen insats (K-628).
  for (const p of iSamlingen([...planer], 'stodundervisning').sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    const dagar = kopiansPass(p).map((x) => x.datum);
    if (!dagar.length || idag < mandagen(dagar[0]) || idag > skolveckan(mandagen(dagar[dagar.length - 1])).sondag) continue;
    const n = (perMetod.get(p.metod) ?? 0) + 1;
    perMetod.set(p.metod, n);
    if (n <= PAGAR_HOGST) ut.push({ id: p.id, path: `${SAMLINGARNAS_LED.stodundervisning}:${p.metod}:pagar${n > 1 ? `:${n}` : ''}`, title: `${p.titel}: en insats pågår` });
  }
  return ut;
}
/**
 * Säger GoatCounter vilka planer som pågår, en gång per plan och vecka. count.js laddas bara på sajtens egen adress
 * (Base.astro) och kan vara stoppad av en annonsblockerare; då räknas inget, och veckan prövas igen nästa gång.
 */
export function raknaPagaende(planer: SparadPlan[], idag = idagLokalt()) {
  const skicka = () => {
    const gc = goatcounter();
    if (!gc?.count) return;
    let skickade: Record<string, string>;
    try { skickade = JSON.parse(localStorage.getItem(PAGAR) ?? '{}') ?? {}; } catch { return; }
    const vecka = veckonyckel(mandagen(idag));
    const handelser = pagaendeHandelser(planer, idag);
    const nya: Record<string, string> = {};
    for (const h of handelser) {
      if (skickade[h.id] !== vecka) gc.count({ path: h.path, title: h.title, event: true });
      nya[h.id] = vecka;
    }
    try { localStorage.setItem(PAGAR, JSON.stringify(nya)); } catch { /* räknas igen nästa gång */ }
  };
  // count.js laddas asynkront; sidans load-händelse väntar in det.
  if (document.readyState === 'complete') skicka();
  else addEventListener('load', skicka, { once: true });
}

// ---------- Alla planer som en fil, och flera planer in på en gång ----------
// Niclas 2026-10-28: "Det bör finnas en knapp för Ladda ner alla mina planer ... som laddar ner alla i en zip eller samlat
// med datum och bra namn", "Den knappen finns bara när man har en plan sparad", och "En Ladda upp alla planer knapp brevid
// som kan läsa in en zip eller enskilda filer. Även ladda upp planer bör kunna göra samma sak i en metod så allt har en rot".
// Zip-filen har varje plans fil ur planfilen, så att varje fil i den också öppnas för sig, och inget nytt format behövs.
// Zip-filen skrivs och läses här, utan beroenden: filerna lagras utan komprimering, och en zip som datorn har packat om
// läses också när den är komprimerad (deflate), med webbläsarens egen DecompressionStream.

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b: Uint8Array) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

/** En fil i en zip: text, som en plans fil, eller filens bytes, som en Word-fil. */
export type ZipFil = { namn: string; text: string } | { namn: string; data: ArrayBuffer | Uint8Array };

/**
 * En zip med filerna, utan komprimering. En rot för sajtens zip-filer i webbläsaren: planerna här och de valda metodernas
 * Word-filer i Metoder, som förut gjordes med JSZip (K-851, raden K-643). Varje fil bär tiden då zip:en gjordes, i datorns
 * egen tid som zip-formatet vill, så att filerna som packas upp har dagens datum och inte 1980.
 */
export function zipa(filer: ZipFil[], nu = new Date()): Blob {
  const kod = new TextEncoder();
  const delar: Uint8Array[] = [], katalog: Uint8Array[] = [];
  const tid = (nu.getHours() << 11) | (nu.getMinutes() << 5) | Math.floor(nu.getSeconds() / 2);
  const datum = (Math.max(0, nu.getFullYear() - 1980) << 9) | ((nu.getMonth() + 1) << 5) | nu.getDate();
  let plats = 0;
  for (const fil of filer) {
    const namn = kod.encode(fil.namn), data = 'text' in fil ? kod.encode(fil.text) : new Uint8Array(fil.data), crc = crc32(data);
    const lokal = new DataView(new ArrayBuffer(30));
    // Lokalt huvud: signatur, version 20, flagga 0x0800 (namnet i UTF-8), metod 0, tid och datum, crc, storlekarna, namnets längd.
    [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [10, tid, 2], [12, datum, 2], [14, crc, 4], [18, data.length, 4], [22, data.length, 4], [26, namn.length, 2]].forEach(([o, v, n]) => (n === 4 ? lokal.setUint32(o, v, true) : lokal.setUint16(o, v, true)));
    const central = new DataView(new ArrayBuffer(46));
    [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [12, tid, 2], [14, datum, 2], [16, crc, 4], [20, data.length, 4], [24, data.length, 4], [28, namn.length, 2], [42, plats, 4]].forEach(([o, v, n]) => (n === 4 ? central.setUint32(o, v, true) : central.setUint16(o, v, true)));
    delar.push(new Uint8Array(lokal.buffer), namn, data);
    katalog.push(new Uint8Array(central.buffer), namn);
    plats += 30 + namn.length + data.length;
  }
  const storlek = katalog.reduce((n, d) => n + d.length, 0);
  const slut = new DataView(new ArrayBuffer(22));
  [[0, 0x06054b50, 4], [8, filer.length, 2], [10, filer.length, 2], [12, storlek, 4], [16, plats, 4]].forEach(([o, v, n]) => (n === 4 ? slut.setUint32(o, v, true) : slut.setUint16(o, v, true)));
  return new Blob([...delar, ...katalog, new Uint8Array(slut.buffer)] as BlobPart[], { type: 'application/zip' });
}

/**
 * Filerna i en zip, som text: lagrade eller komprimerade (deflate). En zip som inte går att läsa ger inga filer. Varje fil
 * prövas för sig, med gränserna i zip:en och kontrollsumman, så att en skadad fil aldrig stoppar de andra och aldrig läses
 * som en plan (K-851, Codex A10 och A11): en skadad fil kommer ut med tom text, som läsaren räknar som en fil som inte är en plan.
 */
export async function packaUpp(b: Uint8Array): Promise<{ namn: string; text: string }[]> {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), avkod = new TextDecoder();
  const inom = (fran: number, langd: number) => Number.isInteger(fran) && fran >= 0 && langd >= 0 && fran + langd <= b.length;
  let e = b.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) return [];
  const antal = v.getUint16(e + 10, true);
  let c = v.getUint32(e + 16, true);
  const ut: { namn: string; text: string }[] = [];
  for (let i = 0; i < antal && inom(c, 46) && v.getUint32(c, true) === 0x02014b50; i++) {
    const metod = v.getUint16(c + 10, true), crc = v.getUint32(c + 16, true), storlek = v.getUint32(c + 20, true), uppackad = v.getUint32(c + 24, true), nl2 = v.getUint16(c + 28, true), xl = v.getUint16(c + 30, true), kl = v.getUint16(c + 32, true), lokal = v.getUint32(c + 42, true);
    if (!inom(c + 46, nl2)) break;
    const namn = avkod.decode(b.subarray(c + 46, c + 46 + nl2));
    c += 46 + nl2 + xl + kl;
    if (namn.endsWith('/')) continue;
    let text = '';
    try {
      if (!inom(lokal, 30) || v.getUint32(lokal, true) !== 0x04034b50) throw new Error('huvudet');
      const start = lokal + 30 + v.getUint16(lokal + 26, true) + v.getUint16(lokal + 28, true);
      if (!inom(start, storlek)) throw new Error('utanför');
      const data = b.subarray(start, start + storlek);
      const rad = metod === 0 ? data : metod === 8 && typeof DecompressionStream !== 'undefined' ? new Uint8Array(await new Response(new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : null;
      if (rad && rad.length === uppackad && crc32(rad) === crc) text = avkod.decode(rad);
    } catch { /* en skadad fil får tom text */ }
    ut.push({ namn, text });
  }
  return ut;
}

/**
 * Planerna i en eller flera filer, en plans fil eller en zip med flera, en rot för Öppna en nedladdad plan i metoden och
 * Öppna nedladdade planer på Stödundervisning. Varje plan läses med lasPlanfil och valen kodas om, som när en fil öppnas
 * för sig. En fil som inte är en plan räknas, så att beskedet kan säga det.
 */
export async function lasPlanfilerna(filer: File[]): Promise<{ planer: { plan: SparadPlan; varningar: string[] }[]; inte: number; nyare: number; aldre: number; skadade: number; namnen: { inte: string[]; skadade: string[] } }> {
  const texter: { text: string; namn: string; urZip?: true }[] = [];
  let inte = 0, nyare = 0, skadade = 0;
  // Filernas namn, så att beskedet säger vilken fil som är skadad eller inte är en plan (Fable i slutrundan inför 1.0, P3).
  const namnen: { inte: string[]; skadade: string[] } = { inte: [], skadade: [] };
  const ejPlan = (namn: string) => { inte++; namnen.inte.push(namn); };
  for (const fil of filer) {
    let b: Uint8Array;
    try { b = new Uint8Array(await fil.arrayBuffer()); } catch { ejPlan(fil.name); continue; }
    if (b[0] === 0x50 && b[1] === 0x4b) {
      const i = await packaUpp(b);
      if (!i.length) ejPlan(fil.name);
      texter.push(...i.filter((x) => /\.json$/i.test(x.namn) && !macensFil(x.namn)).map((x) => ({ text: x.text, namn: x.namn.split('/').pop() || x.namn, urZip: true as const })));
    } else texter.push({ text: new TextDecoder().decode(b), namn: fil.name });
  }
  const planer: { plan: SparadPlan; varningar: string[] }[] = [];
  const iWebblasaren = lasPlaner().planer;
  for (const t of texter) {
    let innehall: unknown;
    // En fil som börjar som en plan men inte går att läsa, som en avklippt fil eller en fil i en zip med fel kontrollsumma
    // (packaUpp), är skadad och räknas för sig, så att beskedet säger det (planfilerna inför 1.0: en halv planfil fick samma
    // besked som en fil som inte är en plan).
    // En tom fil är också skadad: den är en nedladdning som inte blev klar (Fable i slutrundan inför 1.0, P3).
    try { innehall = JSON.parse(t.text); } catch { if (t.text.includes(`"${PLANFILENS_TYP}"`) || !t.text.trim()) { skadade++; namnen.skadade.push(t.namn); } else ejPlan(t.namn); continue; }
    // En fil ur en nyare version räknas för sig, så att beskedet säger att sidan ska laddas om (arNyareFil).
    if (arNyareFil(innehall)) { nyare++; continue; }
    const last = lasPlanfil(innehall);
    if (!last) { ejPlan(t.namn); continue; }
    last.plan = medEgetId(last.plan, [...iWebblasaren, ...planer.map((x) => x.plan)]);
    const valen = lasVal(last.plan.val);
    if (valen) last.plan.val = kodaVal(valen.val);
    else {
      // Valen går inte att läsa, men det som förts in är helt: planen öppnas med det, som en plan i lagringen gör, och med valen
      // som står i webbläsaren när planen finns där, annars med sidans förval, och beskedet säger det (K-851, stressprovet ST10:
      // filen räknades som en fil som inte är en plan, och det som förts in gick förlorat).
      const har = iWebblasaren.find((x) => x.id === last.plan.id && lasVal(x.val));
      if (har) last.plan.val = har.val;
      last.varningar.push(VALEN_OLASTA);
    }
    // En fil i ett äldre format får tillbaka det formatet tappar ur planen i webbläsaren (medDetAldreTappade; K-851, raden CC2),
    // och beskedet säger det, så att läraren som tog bort avslutet eller tiden i den äldre versionen ser att de står kvar (Codex D2).
    const medTappade = medDetAldreTappade(last.plan, formatetsVersion((innehall as Record<string, unknown>).v), iWebblasaren.find((x) => x.id === last.plan.id));
    if (planensInnehall(medTappade) !== planensInnehall(last.plan)) last.varningar.push(DET_ALDRE_TAPPADE);
    last.plan = medTappade;
    planer.push(last);
  }
  // Samma plan i flera filer: den nyaste versionen, efter när planen senast ändrades (Niclas 2026-10-28: "Om en och samma
  // plan väljs som har flera filer ska uppladdningen ladda upp den nyaste versionen av en metods insats"), ur rotens val
  // (nyasteAvVarje), som också räknar de äldre filerna, så att beskedet säger dem.
  const { valda, aldre } = nyasteAvVarje(planer, (x) => x.plan);
  return { planer: valda, inte, nyare, aldre, skadade, namnen };
}
/**
 * Filerna som en Mac lägger i en zip vid sidan av de riktiga, mappen __MACOSX och filer vars namn börjar med ._, med filens
 * egenskaper och inget annat: de hoppas över, så att beskedet inte säger att en fil inte var en plan (K-851, stressprovet ST7).
 */
const macensFil = (namn: string) => /(^|\/)__MACOSX\//.test(namn) || /(^|\/)\._[^/]*$/.test(namn);
/** Beskedet när valen i en plans fil inte går att läsa, men det som förts in går att öppna (lasPlanfilerna; stressprovet ST10). */
export const VALEN_OLASTA = 'Valen i filen gick inte att läsa. Planen öppnas med allt som förts in. Se över valen.';
/** Beskedet när en fil ur en äldre version har fått tillbaka avslutet eller passens egna tider ur webbläsaren (medDetAldreTappade; Codex D2). */
export const DET_ALDRE_TAPPADE = 'Filen kommer från en äldre version av sidan, som inte sparar avslutet och passens egna tider. Planen har kvar dem som de står i den här webbläsaren. Ändrade du dem innan filen laddades ner, ändra dem igen.';
/**
 * Beskeden när en fil inte är en plan, och när den är skadad eller inte hel, i båda lagren (lasPlanfilerna), med filens namn
 * när det är känt, som beskedet efter flera filer (Haiku som lärare inför 1.0, P3: "Filen är inte en nedladdad plan." sa inte
 * vilken fil).
 */
export const inteEnPlan = (namn?: string) => `${namn ? `Filen ${namn}` : 'Filen'} är inte en nedladdad plan.`;
export const skadadFil = (namn?: string) => `${namn ? `Filen ${namn}` : 'Filen'} är skadad eller inte hel. Ladda ner planen igen.`;
export const INTE_EN_PLAN = inteEnPlan();
export const SKADAD_FIL = skadadFil();
/** Beskedet när en fil kommer ur en nyare version av Planera än sidan som är öppen (arNyareFil). */
export const NYARE_FIL = 'Filen kommer ur en nyare version av Planera. Ladda om sidan och öppna filen igen, så kommer allt med.';

/**
 * Planerna sparas, och en plan med samma id ersätts, utom när planen i webbläsaren är nyare än filen, så att en gammal fil
 * aldrig skriver över det läraren har fört in sedan. Har flera filer samma plan, gäller den nyaste av dem, så att planen
 * står en gång (Niclas 2026-10-31: "Och den tar alltid nyaste versionen om personen markerar flera filer?"). Svaret säger om
 * det gick, hur många som sparades och hur många som var äldre, i webbläsaren eller bland filerna.
 */
export function sparaPlanerna(nya: SparadPlan[]): { ok: boolean; sparade: number; aldre: number; lika: number; ersatta: SparadPlan[] } {
  const finns = lasPlaner().planer, har = (n: SparadPlan) => finns.find((x) => x.id === n.id);
  // Den nyaste av varje plan bland filerna, och en regel för om filen är äldre än planen här, som frågan på planens sida:
  // filenErsatterNyare, där samma tid med annat innehåll räknas som äldre, eftersom tiden bara har sekunder (Codex 2026-10-31,
  // nr 4; rotprovet inför 1.0, nr 10: två regler sa olika om en plan som var ändrad senare med samma innehåll). En plan som redan
  // står här med samma innehåll skrivs inte och räknas för sig, så att beskedet säger att den är oförändrad.
  const { valda, aldre } = nyasteAvVarje<SparadPlan>(nya);
  const lika = valda.filter((n) => { const f = har(n); return !!f && planensInnehall(f) === planensInnehall(n); });
  const aldreAnHar = valda.filter((n) => filenErsatterNyare(har(n), n));
  const att = valda.filter((n) => !lika.includes(n) && !aldreAnHar.includes(n));
  const ok = att.length ? skrivPlaner([...att, ...finns.filter((x) => !att.some((n) => n.id === x.id))]) : !lagringenArNyare();
  // Planerna här som filerna byter ut, med annat innehåll, så att beskedet säger det och Ångra kan lägga tillbaka dem (Fable
  // 2026-12-03, slutrundan P2: en nyare fil bytte ut planen här med samma besked som en ny plan och utan Ångra).
  const ersatta = att.flatMap((n) => { const f = har(n); return f ? [f] : []; });
  return { ok, sparade: att.length, aldre: aldre + aldreAnHar.length, lika: lika.length, ersatta: ok ? ersatta : [] };
}

/**
 * I appen Metodbanken: planerna finns bara i appen och försvinner när appen tas bort, i iPhone och i Android, där Chrome varnar men
 * varningen går att trycka bort (Niclas 2026-10-28). Sajten märker inte när appen tas bort, så den säger det före, på högst
 * två rader under knapparna Ladda ner planer och Öppna planer, som säger vad läraren gör (Niclas samma dag: "kortare text").
 */
export const APPENS_PLANER = 'Planerna finns bara i appen. Tar du bort appen, försvinner de.';

/** Filerna ur ett filfält, som töms, så att samma fil går att välja igen. */
export const valdaFiler = (e: Event) => { const input = e.target as HTMLInputElement; const filer = [...(input.files ?? [])]; input.value = ''; return filer; };

/**
 * Planen ur filfältet Öppna en nedladdad plan, en rot för båda lagren (K-630): flera filer eller en zip sparas och sidan laddas
 * om med beskedet (oppnaPlanerna), och en fil läses med lasPlanfilerna. Inget när inget valdes, när sidan laddas om och när
 * filen inte är en plan; då säger visa det, med NYARE_FIL för en fil ur en nyare version, och visa säger också när planerna ur
 * flera filer inte gick att spara.
 */
export async function planenUrFaltet(e: Event, nyckel: string, samling: Samling, visa: (text: string) => void): Promise<{ plan: SparadPlan; varningar: string[] } | null> {
  const filer = valdaFiler(e);
  if (!filer.length) return null;
  if (filer.length > 1 || /\.zip$/i.test(filer[0].name)) { await oppnaPlanerna(filer, nyckel, samling, visa); return null; }
  const { planer, nyare, skadade } = await lasPlanfilerna(filer);
  if (!planer[0]) visa(nyare ? NYARE_FIL : skadade ? skadadFil(filer[0].name) : inteEnPlan(filer[0].name));
  return planer[0] ?? null;
}
/**
 * Planerna ur filerna sparas, och sidan laddas om med beskedet under nyckeln, en rot för metoden, bankerna och appens sida.
 * Beskedet säger listorna som planerna står under, efter planernas egna samlingar, så att en zip med båda samlingarna, som
 * Ladda ner planer på appens sida ger, nämner båda listorna (lagningen inför lanseringen, A1). Gick planerna inte att spara
 * laddas sidan inte om, så att det som inte är sparat på sidan står kvar, och visa visar beskedet (K-851, Codex A6). Det gäller
 * också när ingen plan behövde sparas, som när filernas planer redan stod här likadana: sidan har då inget nytt att visa
 * (Codex 2026-12-03, C6: en anteckning som inte gick att spara försvann när sidan laddades om ändå).
 */
export async function oppnaPlanerna(filer: File[], nyckel: string, samling: Samling | null = 'stodundervisning', visa: (text: string) => void = () => {}, harSida?: (p: SparadPlan) => boolean) {
  const { text, ok, sparade, ersatta } = oppnadePlaner(await lasPlanfilerna(filer), samling, harSida);
  if (!ok || !sparade) { visa(text); return; }
  try { sessionStorage.setItem(nyckel, text); if (ersatta.length) sessionStorage.setItem(ERSATTA(nyckel), JSON.stringify(ersatta)); } catch { /* utan lagring */ }
  location.reload();
}
/** Nyckeln i sessionen för planerna som filerna bytte ut, till Ångra efter omladdningen (sparaPlanerna; Fable, slutrundan P2). */
const ERSATTA = (nyckel: string) => `${nyckel}:ersatta`;
/**
 * Planerna som filerna bytte ut, ur sessionen och en gång, med Ångra som lägger tillbaka dem och läser om sidan med beskedet
 * somFore, en rot för appen, bankerna och båda lagren (Fable 2026-12-03, slutrundan P2). false när planerna inte gick att
 * spara. Utan planer finns inget att ångra.
 */
export function ersattaPlaner(nyckel: string): { planer: SparadPlan[]; angra: () => boolean; somFore: string } {
  let planer: SparadPlan[] = [];
  try { const t = sessionStorage.getItem(ERSATTA(nyckel)); sessionStorage.removeItem(ERSATTA(nyckel)); const x: unknown = t ? JSON.parse(t) : []; planer = Array.isArray(x) ? x.map(rensaPlan).filter((p): p is SparadPlan => !!p) : []; } catch { planer = []; }
  const somFore = planer.length === 1 ? PLANEN_SOM_FIL.somFore : 'Planerna är som före filerna.';
  const angra = () => {
    if (!skrivPlaner([...planer, ...lasPlaner().planer.filter((x) => !planer.some((p) => p.id === x.id))])) return false;
    try { sessionStorage.setItem(nyckel, somFore); } catch { /* utan lagring */ }
    location.reload();
    return true;
  };
  return { planer, angra, somFore };
}
/** Beskedet när en plan är öppnad ur en fil, i båda lagren, före filens varningar (oppnadUrFilen). */
export const OPPNAD_UR_FILEN = 'Planen är öppnad ur filen, med allt som förts in.';
export const oppnadUrFilen = (varningar: string[] = []) => [OPPNAD_UR_FILEN, ...varningar].join(' ');
/**
 * Meningarna om planen som fil, en uppsättning för Planera insatsen och Lär dig metoden (rotprovet inför 1.0, nr 11: samma
 * mening stod med olika ord i de två lagren, "där du har skolans filer" och "bland skolans filer", och fyra besked stod
 * ordagrant i båda filerna). Det som bara gäller ett lager, som elevernas namn i filen och länken, säger lagret efter meningen.
 */
export const PLANEN_SOM_FIL = Object.freeze({
  sparaForst: 'Spara planen, så finns den i den här webbläsaren och går att ladda ner som fil. Har du laddat ner en plan på en annan dator? Öppna den här.',
  laddaNer: 'Det du för in finns bara i den här webbläsaren. Ladda ner planen och lägg filen bland skolans filer, så finns den kvar och går att öppna på en annan dator.',
  nedladdad: 'Planen är nedladdad. Lägg filen bland skolans filer, så går den att öppna på en annan dator.',
  ersatt: 'Ersätt med filen',
  gickInte: 'Planen i filen gick inte att spara i den här webbläsaren.',
  // Fable 2026-12-03, slutrundan P3: beskedet efter en fil i en webbläsare med en nyare version sa inte att filen inte öppnades.
  inteOppnad: 'Planen i filen är inte öppnad.',
  somFore: 'Planen är som före filen.',
  borttagen: 'Planen är borttagen ur den här webbläsaren.',
  tillbaka: 'Planen är tillbaka.',
  oforandrad: 'Planen i filen fanns redan här och är oförändrad.',
});
/** Planen för en metod som inte har någon sida med planen längre, i listorna och när en fil öppnas, en rot för båda (Fable, slutrundan P2). */
export const UTAN_SIDA = 'Metoden har ingen sida med planen här längre, så planen går inte att öppna. Den följer med i';
/** Om sidan på adressen finns, med en fråga om bara sidans huvud. Utan nät eller svar går planen till sidan som förut. */
const sidanFinns = async (adress: string) => { try { return (await fetch(adress.split('#')[0], { method: 'HEAD' })).status !== 404; } catch { return true; } };
/**
 * En plan ur en fil som hör till en annan sida, en annan metod eller den andra samlingen, sparas och öppnas där, med beskedet
 * och filens varningar, en rot för båda lagren (rotprovet 2026-10-31, R4: Lär dig metoden sparade en sådan plan med
 * sparaPlanerna, som låter en nyare plan i webbläsaren stå kvar, och sa ändå att planen var öppnad, utan att fråga och utan
 * filens varningar, medan Planera insatsen frågade först). Sidan frågar före en äldre fil (filenErsatterNyare) innan den
 * anropar den här. false när planen inte gick att spara.
 */
export async function oppnaPaSinSida(p: SparadPlan, varningar: string[]): Promise<boolean | 'utan sida'> {
  // En plan för en metod som inte har någon sida med planen längre sparas, och sidan står kvar med appens besked (UTAN_SIDA;
  // Fable 2026-12-03, slutrundan P2: Planera insatsen gick till Sidan finns inte, utan ett ord om att planen fanns kvar).
  const sida = await sidanFinns(planensAdress(p));
  if (!skrivPlanen(p)) return false;
  if (!sida) return 'utan sida';
  try { sessionStorage.setItem(BESKEDETS_NYCKEL[samlingen(p)], oppnadUrFilen(varningar)); } catch { /* utan lagring */ }
  location.href = planensAdress(p);
  return true;
}
/**
 * Planerna ur filerna sparas, och beskedet säger det, med varningarna ur filerna, som när en fil kommer ur en nyare version av
 * formatet, så att samma fil ger samma besked oavsett om den öppnas för sig eller med flera (rotprovet 2026-10-31, Codex fynd 4:
 * zip-vägen tappade varningen och sa bara "med allt som förts in").
 */
export function oppnadePlaner(l: { planer: { plan: SparadPlan; varningar: string[] }[]; inte: number; nyare?: number; aldre?: number; skadade?: number; namnen?: { inte: string[]; skadade: string[] } }, samling: Samling | null = 'stodundervisning', harSida?: (p: SparadPlan) => boolean): { text: string; ok: boolean; sparade: number; ersatta: SparadPlan[] } {
  const samlingarna = SAMLINGAR.filter((s) => l.planer.some((x) => samlingen(x.plan) === s));
  const r = sparaPlanerna(l.planer.map((x) => x.plan));
  // De äldre är filerna som var äldre än planen här och filerna som var äldre än en annan fil med samma plan (lasPlanfilerna).
  return { text: planernasBesked({ ...r, aldre: r.aldre + (l.aldre ?? 0), ersatta: r.ersatta.length }, l.inte, samlingarna.length ? samlingarna : samling ?? 'stodundervisning', [...new Set(l.planer.flatMap((x) => x.varningar))], l.nyare ?? 0, l.skadade ?? 0, { ...(l.namnen ?? { inte: [], skadade: [] }), utanSida: !!harSida && l.planer.some((x) => !harSida(x.plan)) }), ok: r.ok, sparade: r.sparade , ersatta: r.ersatta };
}

/**
 * Beskedet efter att planer har lästs in, lika i metoden och på bankerna, med listan eller listorna som planerna står under, de
 * planer som redan stod här likadana, filerna med en äldre version, ur en nyare version av Planera, de skadade och de som inte
 * är planer, och filernas varningar sist (oppnadePlaner). En plan sägs i ental, med samma mening som när en fil öppnas på planens
 * sida (planfilerna inför 1.0: "En plan är öppnad ur filerna ... De står", och samma besked när inget ändrades).
 */
export const planernasBesked = (r: { ok: boolean; sparade: number; aldre: number; lika?: number; ersatta?: number }, inte: number, samling: Samling | readonly Samling[] = 'stodundervisning', varningar: string[] = [], nyare = 0, skadade = 0, o: { inte?: string[]; skadade?: string[]; utanSida?: boolean } = {}) => (!r.ok ? (lagringenArNyare() ? `Planerna i filerna är inte öppnade. ${NYARE_VERSION}` : 'Planerna gick inte att spara i den här webbläsaren. Det som stod här står kvar.')
  : [r.sparade ? `${r.sparade === 1 ? `${OPPNAD_UR_FILEN} Den` : `${stor(talText(r.sparade))} planer är öppnade ur filerna, med allt som förts in. De`} står under ${(typeof samling === 'string' ? [samling] : samling).map((s) => SAMLINGENS_ORD[s].listan).join(' och ')}${o.utanSida ? '' : `${typeof samling !== 'string' && samling.length > 1 ? ',' : ''} och under sin metod`}.` : '',
    r.ersatta ? `${r.ersatta === 1 ? 'En plan som stod här är bytt mot den nyare i filen' : `${stor(talText(r.ersatta))} planer som stod här är bytta mot de nyare i filerna`}. Tryck på Ångra, så kommer ${r.ersatta === 1 ? 'den' : 'de'} tillbaka.` : '',
    r.lika ? `${r.lika === 1 ? 'En plan fanns redan här och är oförändrad' : `${stor(talText(r.lika))} planer fanns redan här och är oförändrade`}.` : '',
    r.aldre ? `${r.aldre === 1 ? 'En fil' : `${stor(talText(r.aldre))} filer`} hade en äldre version av en plan, och den nyaste står kvar. ${LISTANS_KNAPPAR.laddaNer} igen, så har filen det senaste.` : '',
    nyare ? `${nyare === 1 ? 'En fil' : `${stor(talText(nyare))} filer`} kommer ur en nyare version av Planera. Ladda om sidan och öppna ${nyare === 1 ? 'den' : 'dem'} igen, så kommer allt med.` : '',
    // Filernas namn när de är kända, så att läraren vet vilken fil som ska laddas ner igen (Fable i slutrundan inför 1.0, P3).
    skadade ? `${skadade === 1 ? `${o.skadade?.length === 1 ? `Filen ${o.skadade[0]}` : 'En fil'} är skadad eller inte hel. Ladda ner den igen` : `${stor(talText(skadade))} filer är skadade eller inte hela${o.skadade?.length === skadade ? `: ${uppraknat(o.skadade)}` : ''}. Ladda ner dem igen`}.` : '',
    inte ? `${inte === 1 ? (o.inte?.length === 1 ? `Filen ${o.inte[0]}` : 'En fil') : `${stor(talText(inte))} filer`} var inte en nedladdad plan${inte > 1 && o.inte?.length === inte ? `: ${uppraknat(o.inte)}` : ''}.` : '', ...varningar].filter(Boolean).join(' ') || 'Filerna hade ingen plan.');

/**
 * Zip-filen med alla sparade planer i samlingen, en plans fil i taget ur planfilen, och filens namn med dagens datum. Utan
 * samling (null) har den planerna i båda samlingarna, som Ladda ner planer på appens sida, så att en flytt till appen tar
 * med allt (lagningen inför lanseringen, A1). Varje plans fil heter efter planens egen samling.
 */
export function allaPlanerna(modul: string, idag: string, samling: Samling | null = 'stodundervisning'): { blob: Blob; namn: string } | null {
  const planer = samling ? iSamlingen(lasPlaner().planer, samling) : lasPlaner().planer;
  if (!planer.length) return null;
  // Har en nyare version sparat planerna, får filerna planerna som de står i lagringen, med lagringens version, så att inget som
  // den nyare versionen sparade tappas i zip:en (K-851, Codex A2). Annars planerna i formatets version.
  const ra = lagringenArNyare() ? lagringensPlaner() : null;
  const tagna = new Set<string>();
  const filer = planer.map((p) => {
    // Två planer med samma namn får ett nummer efter datumet, ur filens eget namn, så att datumet står helt (stressprovet K-851:
    // den andra filen fick "2026-12-2").
    const bas = filnamnet('plan', { samling: samlingen(p), vem: p.namn, metod: p.metod, datum: idag });
    let namn = bas;
    for (let i = 2; tagna.has(namn); i++) namn = bas.replace(/\.json$/, `-${i}.json`);
    tagna.add(namn);
    const orord = ra?.planer.find((x) => x && typeof x === 'object' && (x as { id?: unknown }).id === p.id);
    return { namn, text: orord ? JSON.stringify({ typ: PLANFILENS_TYP, v: ra!.v, modul, sparad: p.andrad, plan: orord }, null, 1) : planfilen(p, modul) };
  });
  return { blob: zipa(filer), namn: filnamnet('planer', { samling: samling ?? 'alla', datum: idag }) };
}
