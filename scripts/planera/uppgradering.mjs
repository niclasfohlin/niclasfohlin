#!/usr/bin/env node
// Uppgraderingsprovet för Planera: planerna som lärare har sparat med versionen som ligger ute ska gå att öppna i den nya
// versionen, med allt de har, och säga samma sak som förut (Niclas 2026-12-02: "när den uppdaterade versionen ska pushas så
// kommer de som finns funka och inte bli trasiga. Sker kanske rättas på dem som var fel. Men deras data får inte bli korrupt.").
// Baslinjen (scripts/planera/baslinje.mjs) jämför den nya koden med sig själv före en lagning. Det här provet jämför den med
// koden som ligger ute, genom det lärarna faktiskt har: lagringen i webbläsaren och filerna de har laddat ner.
//
// Provet har tre steg:
//   1. Den utlagda koden sparar. En egen arbetskopia av det som ligger ute (origin/main, som git worktree utanför repot, med en
//      länk till repots node_modules) får göra det en lärare sparar, för varje metod och varje fall i baslinjen: planen med
//      sparadPlan och det läraren har fört in i följden, in i lagringen med skrivPlanen ({ v, planer } under nyckeln insatser),
//      sedan Ladda ner planen för varje plan (planfilen, som sätter kopians datum och sparar planen igen) och Ladda ner planer
//      (allaPlanerna, en zip). Lagringen före och efter nedladdningen, filerna, zip-filen och den utlagda kodens utfall, det
//      baslinjen räknar ur planen som den koden själv läser den, sparas under <ut>/utlagd/.
//   2. Den nya koden läser. Koden i arbetskopian där skriptet ligger läser just den lagringen och de filerna från disken, med
//      lasPlaner, lasPlanfil, lasPlanfilerna och zip-vägen (lasPlanfilerna och sparaPlanerna i en tom webbläsare), räknar samma
//      utfall ur de inlästa planerna, skriver tillbaka dem med skrivPlaner och läser igen, och sparar varje plan igen som sidan
//      gör första gången läraren trycker på något (sparadPlan). Det den skrev står under <ut>/ny/.
//   3. Jämförelsen. Inget fält i planen som den utlagda koden läser den får försvinna eller ändras, varje väg in ska ge samma
//      plan, en flik med den utlagda koden får inte skriva över det den nya har sparat, och utfallet ska vara detsamma. Undantagen
//      står i AVSEDDA nedan: formatets version, och rättelserna som en lagning avsåg. Varje avsedd skillnad prövas, så att bara
//      just den räknas som avsedd. Allt annat skrivs per metod och fall, som baslinjens --jamfor.
//
//   node scripts/planera/uppgradering.mjs [--ut <mapp>]    hela provet; förval: underlag/prov/uppgradering
//   --utlagd <mapp>      arbetskopian med den utlagda koden; förval: planera-utlagd bredvid repot
//   --ref <ref>          det som ligger ute; förval: origin/main
//   --utan-hamtning      hämtar inte från GitHub först (git fetch origin)
//   --metod <id>[,<id>]  bara de metoderna
//   --utan-pdf           utan pdf:ernas text, som kräver pdftotext
//   --visa-avsedda       skriver också varje avsedd skillnad, och inte bara antalen
//
// Slutkod 0 när inget skiljer utöver det avsedda, och 1 annars. En lagning som avser att ändra något i utfallet får en rad i
// AVSEDDA i samma commit, med ärendet. Vad provet inte ser står sist i filen.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fallenI, fallets, fastTid, felet, foljerFranBorjan, laddaRotterna, lasMetoderna, PLANERAD, skillnader, urvalet } from './baslinje.mjs';

const rot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const varde = (flagga) => (args.includes(flagga) ? args[args.indexOf(flagga) + 1] : undefined);
const UT = resolve(varde('--ut') ?? join(rot, 'underlag', 'prov', 'uppgradering'));
const UTLAGD = resolve(varde('--utlagd') ?? join(rot, '..', 'planera-utlagd'));
const REF = varde('--ref') ?? 'origin/main';
const bara = varde('--metod')?.split(',');
const PDF = !args.includes('--utan-pdf');
const VISA_AVSEDDA = args.includes('--visa-avsedda');
/** Dagen då listorna med planerna läses, mitt i de flesta insatserna i fallen, och dagen zip-filen laddas ner. */
const LISTANS_DAG = '2026-11-25';
const ZIPENS_DAG = '2026-12-02';

const lika = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const forsok = (gor) => { try { return gor(); } catch (e) { return felet(e); } };
const passnr = (text) => { const m = /pass (\d+)/.exec(String(text ?? '')); return m ? Number(m[1]) : null; };

// ---------- Det som en lagning har avsett att ändra ----------

// Varje rad säger vad som är avsett och varför, med ärendet, och prövar själv att skillnaden är just den: gor får den utlagda
// kodens bild av fallet (g), en kopia av den nya kodens (n) och sammanhanget (c), tar bort det avsedda ur kopian och ger antalet
// ställen. Det som står kvar efter alla rader är inte avsett. En rad kan i stället ha vag, ett mönster för vägen i bilden, och
// vid behov metod och fall: då räknas varje skillnad där som avsedd och skrivs med --visa-avsedda. Använd gor när det går, så
// att en annan ändring på samma ställe inte göms.
/**
 * Skiljer två länkar bara i hur de pekar på ett pass, numret i den utlagda och passets plats i den nya (Planera 1.0, M1 och M2)?
 * Antalet ställen, eller 0 när något annat skiljer. Avslutet står i e och passets egen tid sist i varje del av pt. slutet säger om
 * numret är avslutets pass, och platsFor ger platsen för passet med ett nummer på en dag, när den som frågar har planen.
 * @param {string} a den utlagda kodens länk @param {string} b den nya kodens
 * @param {{ slutet?: (nr: number) => boolean, platsFor?: (nr: number, dag: string) => string | null }} [o]
 */
function platsernaILanken(a, b, o = {}) {
  const da = a.split('&'), db = b.split('&');
  if (da.length !== db.length) return 0;
  let antal = 0;
  for (let i = 0; i < da.length; i++) {
    if (da[i] === db[i]) continue;
    const e = /^e=(\d+)$/.exec(da[i]);
    if (e && /^e=v\d+d\d$/.test(db[i]) && (!o.slutet || o.slutet(Number(e[1])))) { antal++; continue; }
    if (!da[i].startsWith('pt=') || !db[i].startsWith('pt=')) return 0;
    const ta = da[i].slice(3).split('.'), tb = db[i].slice(3).split('.');
    if (ta.length !== tb.length) return 0;
    for (let j = 0; j < ta.length; j++) {
      if (ta[j] === tb[j]) continue;
      const x = /^(\d{4}-\d{2}-\d{2})-(\d{4}-\d{4})-(\d+)$/.exec(ta[j]), y = /^(\d{4}-\d{2}-\d{2})-(\d{4}-\d{4})-(v\d+d\d)$/.exec(tb[j]);
      if (!x || !y || x[1] !== y[1] || x[2] !== y[2] || (o.platsFor && o.platsFor(Number(x[3]), x[1]) !== y[3])) return 0;
      antal++;
    }
  }
  return antal;
}
const AVSEDDA = [
  {
    namn: 'en ny rad sist i uppföljningen',
    varfor: 'Riggens a6f244c2 (sajtens K-806 d): Ljudlek i grupp har en ny rad sist i uppföljningen, Under passet varje vecka, med skalans steg i lektionens steg. En ny rad står sist, så att ett sparat resultat behåller sin rad (K-596, som metodprovet prövar). Raden räknas bara när de andra raderna är desamma.',
    gor: (g, n) => {
      const a = g.plan?.uppfoljning, b = n.plan?.uppfoljning;
      if (!Array.isArray(a) || !Array.isArray(b) || b.length !== a.length + 1 || !lika(a, b.slice(0, a.length)) || !String(b.at(-1)).startsWith(`rad ${a.length} · `)) return 0;
      b.pop();
      return 1;
    },
  },
  {
    namn: 'uppföljningens rader i tidsordning i Metoder',
    varfor: 'Riggens a6f244c2 (sajtens fynd före 1.0, rad 9): Testbaserat lärandes uppföljning står i den ordning den görs. Lär dig metoden sparar inget efter uppföljningens rader, så ordningen rör inget som läraren har fört in; i Stödundervisning hör ett resultat till radens plats, och där räknas ingen ny ordning. Raderna räknas bara när de är samma rader med samma datum.',
    gor: (g, n, c) => {
      const a = g.plan?.uppfoljning, b = n.plan?.uppfoljning;
      const utanRad = (x) => [...x].map((r) => String(r).replace(/^rad \d+ · /, '')).sort();
      if (c.samling !== 'metoder' || !Array.isArray(a) || !Array.isArray(b) || lika(a, b) || !lika(utanRad(a), utanRad(b))) return 0;
      n.plan.uppfoljning = structuredClone(a);
      return 1;
    },
  },
  {
    namn: 'kopians slut',
    varfor: 'K-851: kopian av planens datum bär motorns svar på om planen har ett slut i förtid (schema.slut, schemaAv), så att listan säger samma läge som sidan utan att räkna fram slutet ur kopian. Att värdet är motorns prövar planprovet (K-851: kopian bär motorns slut).',
    gor: (g, n) => {
      const a = g.lagring?.schema, b = n.lagring?.schema;
      if (!a || !b || typeof b !== 'object' || 'slut' in a || typeof b.slut !== 'boolean') return 0;
      delete b.slut;
      return 1;
    },
  },
  {
    namn: 'kopians femte värde',
    varfor: 'K-851: kopian av ett flyttat pass har dagen före flytten sist (schemaAv), så att listorna vet vilka pass som är bockade. Raden är annars densamma, med en tom tid när passet inte har någon.',
    gor: (g, n) => {
      const a = g.lagring?.schema?.pass, b = n.lagring?.schema?.pass;
      if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return 0;
      let antal = 0;
      b.forEach((rad, i) => { if (!Array.isArray(rad) || rad.length !== 5) return; const utan = rad[3] ? rad.slice(0, 4) : rad.slice(0, 3); if (lika(utan, a[i])) { b[i] = a[i]; antal++; } });
      return antal;
    },
  },
  {
    namn: 'lovknapparnas data-mandag',
    varfor: 'K-851: lovknappen bär veckans måndag (data-mandag), så att spärren prövas igen när knappen trycks (lovknappLast). Knappen är annars densamma.',
    gor: (g, n) => {
      const a = g.lagring?.lovknapparna, b = n.lagring?.lovknapparna;
      if (!Array.isArray(a) || !Array.isArray(b)) return 0;
      let antal = 0;
      b.forEach((html, i) => { const utan = String(html).replace(/ data-mandag="\d{4}-\d{2}-\d{2}"/, ''); if (utan !== html && utan === a[i]) { b[i] = a[i]; antal++; } });
      return antal;
    },
  },
  {
    namn: 'listans nästa pass',
    varfor: 'K-851: Dina insatser och raden överst säger nästa pass som inte är bockat (nastaObockade), där den utlagda koden sa ett bockat pass. Prövat: den utlagda kodens nästa pass är bockat, och den nya säger det första som inte är det.',
    gor: (g, n, c) => {
      if (c.samling !== 'stodundervisning' || !c.nastaBockat) return 0;
      let antal = 0;
      // Planen som sidan sparar den, med den nya kopian: raden säger passet som nastaObockade ger.
      if (g.lagring && n.lagring && !lika(g.lagring.lage, n.lagring.lage) && passnr(n.lagring.lage) === c.vantat) { for (const k of ['lage', 'veckan', 'adress', 'raden']) n.lagring[k] = g.lagring[k]; antal++; }
      // Planen som den ligger i lagringen, med den utlagda kodens kopia: raden säger aldrig ett pass som kopian visar som bockat.
      if (g.listan && n.listan && !lika(g.listan.lage, n.listan.lage) && !c.bockade.includes(passnr(n.listan.lage))) { for (const k of ['lage', 'vecka', 'adress']) n.listan[k] = g.listan[k]; antal++; }
      return antal;
    },
  },
  {
    namn: 'passets plats i länken',
    varfor: 'Planera 1.0, M1 och M2 (K-818): avslutet, passets egen tid och avsluten som planen minns pekar på passets plats i planen, som v3d3, och inte på passets nummer, som räknas om när ett pass ställs in eller en dag läggs till. Sidan gör om numret när planen öppnas (medPassensPlatser). Prövat: länken är densamma utom i e och sist i pt, där den utlagda har ett nummer och den nya platsen för just det passet, och planens avslut är detsamma. I planen som sidan sparar igen är det samma ställen i länken och passet i tidigareAvslut.',
    gor: (g, n) => {
      const a = g.val?.lank, b = n.val?.lank;
      if (typeof a !== 'string' || typeof b !== 'string' || a === b) return 0;
      // Passets plats ur planens bild: veckan i planen och veckodagen passet låg på innan det flyttades.
      const veckodag = (d) => ((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
      const platsFor = (nr, dag) => { const rad = (g.plan?.pass ?? []).map((r) => /^pass (\d+) · (\d{4}-\d{2}-\d{2}) · vecka (\d+)(?:.*flyttat från (\d{4}-\d{2}-\d{2}))?/.exec(r)).find((m) => m && Number(m[1]) === nr && (m[4] ?? m[2]) === dag); return rad ? `v${rad[3]}d${veckodag(rad[4] ?? rad[2])}` : null; };
      // Avslutet: planens avslut är samma pass i båda bilderna, och numret i den utlagda länken är det passet.
      const antal = platsernaILanken(a, b, { slutet: (nr) => lika(g.plan?.slut, n.plan?.slut) && passnr(g.plan?.slut) === nr, platsFor });
      if (antal) n.val.lank = a;
      return antal;
    },
  },
  {
    namn: 'dagens pass har varit när det är bockat',
    varfor: 'Planera 1.0, M12 (K-525, K-850): sammanställningen räknar dagens pass som varit först när läraren har bockat det, så att raden om passen som har varit inte räknar ett pass före sitt klockslag. Prövat: talen är desamma utom antalet pass som har varit, som är just så många färre som planen har pass i dag utan bock.',
    gor: (g, n, c) => {
      const a = g.sammanstallning?.tal, b = n.sammanstallning?.tal;
      if (typeof a !== 'string' || typeof b !== 'string' || a === b) return 0;
      const delar = (t) => /^(.*?, )(\d+) har varit( \(.*)$/s.exec(t);
      const x = delar(a), y = delar(b);
      if (!x || !y || x[1] !== y[1] || x[3] !== y[3]) return 0;
      // Passen i dag utan bock, ur planens bild och de bockade passens nummer; det extra passet före pass 1 har inget nummer.
      const idag = (g.plan?.pass ?? []).map((r) => /^pass (\d+) · (\d{4}-\d{2}-\d{2})/.exec(r)).filter((m) => m && m[2] === g.idag && !c.bockade.includes(Number(m[1]))).length;
      if (idag < 1 || Number(x[2]) - Number(y[2]) !== idag) return 0;
      n.sammanstallning.tal = a;
      return 1;
    },
  },
];
/** Formatets version får vara en annan: en ny version av formatet stoppar en flik med den utlagda koden från att skriva (K-851). */
const FORMATET = 'formatets version';

// ---------- Webbläsaren ----------

// Lagringen som sidorna skriver i, localStorage, som ett minne här, så att den utlagda och den nya koden läser och skriver samma
// text som i lärarens webbläsare.
const NYCKEL = 'insatser';
const lager = new Map();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: { getItem: (k) => (lager.has(k) ? lager.get(k) : null), setItem: (k, v) => { lager.set(k, String(v)); }, removeItem: (k) => { lager.delete(k); } } });
globalThis.navigator ??= { userAgent: 'node' };
/** En webbläsare med den här lagringen, eller en tom. */
const webblasare = (text) => { lager.clear(); if (text !== undefined) lager.set(NYCKEL, text); };
const lagringen = () => lager.get(NYCKEL) ?? '';
const medTid = (idag, gor) => { const aterstall = fastTid(idag); try { return gor(); } finally { aterstall(); } };

// ---------- Den utlagda koden ----------

const git = (a, cwd = rot) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
/** Arbetskopian med det som ligger ute: hämtad, på rätt commit, och med repots node_modules. Ger commiten. */
function hamtaUtlagd() {
  if (!args.includes('--utan-hamtning')) { try { git(['fetch', 'origin']); } catch (e) { console.log(`git fetch origin gick inte (${String(e?.message ?? e).split('\n')[0]}), så ${REF} är som den var senast.`); } }
  const commit = git(['rev-parse', REF]);
  if (!existsSync(join(UTLAGD, '.git'))) git(['worktree', 'add', '--detach', UTLAGD, commit]);
  else if (git(['rev-parse', 'HEAD'], UTLAGD) !== commit) git(['checkout', '--detach', commit], UTLAGD);
  const andrat = git(['status', '--porcelain', '--untracked-files=no'], UTLAGD);
  if (andrat) throw new Error(`Arbetskopian ${UTLAGD} har ändringar, så den är inte det som ligger ute:\n${andrat}`);
  if (!existsSync(join(UTLAGD, 'node_modules'))) symlinkSync(realpathSync(join(rot, 'node_modules')), join(UTLAGD, 'node_modules'), 'junction');
  return commit;
}

/** Planens id i provet, ur metoden och fallet, så att samma fall har samma plan varje gång. */
const planId = (m, nyckel) => `u${createHash('sha1').update(`${m.samling}|${m.id}|${nyckel}`).digest('hex').slice(0, 7)}`;
const filnamn = (nyckel) => nyckel.replace(/\//g, '--');
const TOM_FOLJD = () => ({ gjorda: [], elever: [], franvaro: {}, vecka: {}, skattning: {}, resultat: {} });

/**
 * Planen som sidan sparar den (sparadAv i planera.ts och lardig.ts): valen, det läraren har fört in som det står i sidans följd,
 * och kopian av planens datum. I Lär dig metoden låses veckan Mitt i när den har börjat, som planen() gör. Med kopia är planen
 * nedladdad den dagen, och uppdaterad är metodens datum som en öppnad plan redan bär.
 */
function planenSomSidan(R, m, post, x, id, { kopia, uppdaterad } = {}) {
  const { s, lagring } = R;
  const aktiv = { id, ...(kopia ? { kopia } : {}), ...(uppdaterad ? { uppdaterad } : {}) };
  if (m.samling === 'metoder') {
    let val = x.val, plan = s.planera(post.g.mp, val);
    const mitt = val.mitt ? undefined : s.larDigetsMittLast(plan, x.idag);
    if (mitt) { val = { ...val, mitt }; plan = s.planera(post.g.mp, val); }
    return lagring.sparadPlan({ ...aktiv, val, foljd: { ...s.rensaFoljd({}), ...(x.foljd ?? {}) } }, { id: m.id, titel: post.g.data.titel, uppdaterad: post.g.data.uppdaterad }, plan, { samling: 'metoder', namn: '', folj: true, skapad: x.skapad ?? PLANERAD, bockade: 0 });
  }
  // Den nya sidan gör om passens nummer till passens platser när planen räknas (passensPlatser i src/scripts/planera.ts, med
  // medPassensPlatser i standarden). Den utlagda koden har inte roten och sparar som den gör.
  const { val, foljd } = s.medPassensPlatser ? s.medPassensPlatser(post.g.mp, x.val, { ...TOM_FOLJD(), ...(x.foljd ?? {}) }) : { val: x.val, foljd: { ...TOM_FOLJD(), ...(x.foljd ?? {}) } };
  const plan = s.planera(post.g.mp, val);
  return lagring.sparadPlan({ ...aktiv, val, foljd }, { id: m.id, titel: post.g.u.titel, uppdaterad: post.g.u.uppdaterad }, plan, { omrade: post.g.u.omrade, namn: x.namn ?? '', folj: x.folj ?? foljerFranBorjan(post.g.mp), bockade: s.bockadePass ? s.bockadePass(plan, foljd.gjorda, x.idag).gjorda : s.antalBockade(plan, foljd.gjorda) });
}

/** Det sidan gör av en sparad plan när den öppnas (aktivUr i planera.ts och lardig.ts): valen ur länkens form och det införda. */
function somSidan(R, samling, p, idag) {
  const val = R.s.lasVal(p.val)?.val;
  if (!val) throw new Error('Planens val går inte att läsa, så sidan skulle visa förvalet i stället för planen.');
  if (samling === 'metoder') return { val, foljd: R.s.rensaFoljd(p.foljd), idag, skapad: p.skapad ?? (R.s.arDatum(String(p.andrad ?? '').slice(0, 10)) ? p.andrad.slice(0, 10) : idag) };
  return { val, folj: !!p.folj, foljd: { ...TOM_FOLJD(), ...(p.foljd ?? {}) }, namn: p.namn ?? '', idag };
}

/** Det listorna säger om planen som den ligger i lagringen, med kopian av datumen som den sparades med. */
function listan(R, p, idag) {
  const { lagring } = R, status = lagring.statusAv(p, idag), lage = lagring.lageAv(p, idag);
  return { status: lagring.STATUSNAMN[status], lage: lage.text, vecka: lage.vecka ?? null, namn: lagring.planensNamn(p), adress: lagring.planensAdress(p, lage.vecka) };
}
/**
 * Fakta i utfallet, det som jämförs mellan den utlagda och den nya koden: valen, planens veckor och pass med datum och nummer,
 * läget, uppföljningens tillfällen, sammanställningens tal, skattningar och närvaro, och det listorna vet om planen. Texterna
 * jämförs inte här, eftersom en lagning får ändra en formulering; de granskas i baslinjens jämförelse (baslinje.mjs --jamfor)
 * av den som lagar. Provet ska visa att lärarnas data öppnas med allt och att det som räknas ur dem är detsamma (Niclas
 * 2026-12-02: "deras data får inte bli korrupt"). Ett fel i en text som den utlagda koden inte kan räkna, som en rot som har
 * kommit till sedan, stör då inte jämförelsen av fakta.
 */
const FAKTA = {
  stodundervisning: { val: true, plan: true, laget: ['veckan', 'nastaPass', 'nastaObockade', 'bockadeFore', 'slut', 'avslutad', 'sistaDag', 'mitt', 'dagar', 'minuter', 'hogstaPassnr'], uppfoljning: ['tillfallen'], sammanstallning: ['tal', 'skattningar', 'narvaron'], lagring: ['status', 'veckan', 'schema', 'bockade'], listan: ['status', 'vecka'] },
  metoder: { val: true, plan: true, laget: ['fas', 'vecka', 'lage', 'nu', 'steg', 'mitt', 'sistaInfort', 'spann'], sammanstallning: ['tal'], lagring: ['status', 'veckan', 'schema'], listan: ['status', 'vecka'] },
};
const fakta = (bild, samling) => {
  if (!bild || typeof bild !== 'object' || bild.fel) return bild;
  const ut = {};
  for (const [k, vilka] of Object.entries(FAKTA[samling] ?? FAKTA.stodundervisning)) {
    const v = bild[k];
    if (v === undefined) continue;
    ut[k] = vilka === true || !v || typeof v !== 'object' || v.fel ? v : Object.fromEntries(vilka.filter((x) => x in v).map((x) => [x, v[x]]));
  }
  // Skattningarnas regler är text, som en lagning får formulera om; värdena är fakta.
  if (Array.isArray(ut.sammanstallning?.skattningar)) ut.sammanstallning = { ...ut.sammanstallning, skattningar: ut.sammanstallning.skattningar.map((x) => (x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([k]) => k !== 'reglerna')) : x)) };
  return ut;
};
/** Utfallet för ett fall ur en sparad plan: det baslinjen räknar ur valen och det införda, och det listorna säger. */
async function utfallet(R, B, samling, post, p, f) {
  try { return { vad: f.vad, idag: f.idag, ...(await B.fallets(R, samling, post, somSidan(R, samling, p, f.idag), { pdf: PDF, fall: 'alla', oppet: true })), listan: forsok(() => listan(R, p, f.idag)) }; } catch (e) { return { vad: f.vad, idag: f.idag, ...felet(e) }; }
}
/** Listan med metodens planer en dag: ordningen under Dina insatser och händelserna för planerna som pågår. */
const listorna = (R, planer) => forsok(() => ({ ordning: [...planer].sort(R.lagring.iTurOrdning(LISTANS_DAG)).map((p) => p.id), pagar: R.lagring.pagaendeHandelser(planer, LISTANS_DAG).map((h) => `${h.id} ${h.path}`) }));

/** Steg 1: den utlagda koden sparar metodens planer, laddar ner dem och räknar sitt utfall. Allt skrivs i mappen. */
async function denUtlagdaSparar(Rg, m, alla, mapp) {
  const { s, lagring } = Rg;
  mkdirSync(join(mapp, 'filer'), { recursive: true });
  webblasare();
  const fall = {}, poster = {}, utan = {};
  // Läraren gör planen och för in det fallet säger, och sidan sparar den.
  const { bild, poster: allaPoster } = Bg.fallenI(Rg, m, alla, { fall: 'alla' });
  if (!allaPoster.length) utan.metoden = bild.metoden?.fel ?? 'Metoden har inga fall.';
  for (const post of allaPoster) {
    if (post.fel) { utan[post.nyckel] = post.fel.fel; continue; }
    try {
      const x = post.gor(), id = planId(m, post.nyckel);
      if (!medTid(x.idag, () => lagring.skrivPlanen(planenSomSidan(Rg, m, post, x, id)))) throw new Error('Lagringen tog inte planen.');
      fall[post.nyckel] = { id, vad: post.vad, idag: x.idag };
      poster[post.nyckel] = { post, x };
    } catch (e) { utan[post.nyckel] = String(e?.message ?? e); }
  }
  writeFileSync(join(mapp, 'lagring.json'), lagringen());
  const lasta = Object.fromEntries(lagring.lasPlaner().planer.map((p) => [p.id, p]));
  const listor = listorna(Rg, Object.values(lasta));
  // Utfallet, ur planen som den utlagda koden själv läser den ur lagringen.
  for (const [nyckel, f] of Object.entries(fall)) {
    f.bild = await utfallet(Rg, Bg, m.samling, poster[nyckel].post, lasta[f.id], f);
    // Sammanhanget som de avsedda skillnaderna prövas mot: är nästa pass bockat, och vilka pass är bockade.
    f.sammanhang = forsok(() => {
      const x = somSidan(Rg, m.samling, lasta[f.id], f.idag), plan = s.planera(poster[nyckel].post.g.mp, x.val), gjorda = x.foljd?.gjorda ?? [];
      const nasta = s.nastaPass(plan, f.idag), gjort = (p) => gjorda.includes(s.passetsDag(p));
      return { nastaBockat: !!nasta && gjort(nasta), bockade: plan.pass.filter(gjort).map((p) => p.nr) };
    });
  }
  // Ladda ner planen, för varje plan: kopians datum sätts, planen sparas igen och filen skrivs.
  for (const [nyckel, f] of Object.entries(fall)) medTid(f.idag, () => { const egen = planenSomSidan(Rg, m, poster[nyckel].post, poster[nyckel].x, f.id, { kopia: f.idag }); lagring.skrivPlanen(egen); writeFileSync(join(mapp, 'filer', `${filnamn(nyckel)}.json`), lagring.planfilen(egen, s.PLANERA.version)); });
  writeFileSync(join(mapp, 'lagring-efter-nedladdning.json'), lagringen());
  const lastaEfter = Object.fromEntries(lagring.lasPlaner().planer.map((p) => [p.id, p]));
  // Ladda ner planer: alla metodens planer i en zip.
  const zip = lagring.allaPlanerna(s.PLANERA.version, ZIPENS_DAG, m.samling);
  if (zip) writeFileSync(join(mapp, 'alla-planer.zip'), Buffer.from(await zip.blob.arrayBuffer()));
  writeFileSync(join(mapp, 'utfall.json'), `${JSON.stringify({ metod: m.id, samling: m.samling, fall, utan, lasta, lastaEfter, listor }, null, 1)}\n`);
}

// ---------- Den nya koden ----------

/** Det som har försvunnit eller ändrats från den utlagda kodens plan till den nya, och det som har kommit till. */
function planskillnad(gammal, ny, vag = '', ut = { borta: [], nytt: [] }) {
  const sammansatt = (x) => !!x && typeof x === 'object';
  if (sammansatt(gammal) && sammansatt(ny) && Array.isArray(gammal) === Array.isArray(ny)) {
    for (const k of Object.keys(gammal)) planskillnad(gammal[k], ny[k], Array.isArray(gammal) ? `${vag}[${k}]` : vag ? `${vag}.${k}` : k, ut);
    for (const k of Object.keys(ny)) if (!(k in gammal)) ut.nytt.push(Array.isArray(ny) ? `${vag}[${k}]` : vag ? `${vag}.${k}` : k);
  } else if (!lika(gammal, ny)) ut.borta.push({ vag, fore: gammal, efter: ny });
  return ut;
}
const kortText = (x) => { const t = x === undefined ? 'finns inte längre' : typeof x === 'string' ? x : JSON.stringify(x); return t.length > 200 ? `${t.slice(0, 200)}…` : t; };
/** En plan med valen i länkens form som koden själv skriver dem, så att två vägar in jämförs på valen och inte på textens ordning. */
const medSammaVal = (R, p) => ({ ...p, val: forsok(() => R.s.kodaVal(R.s.lasVal(p.val).val)) });

/** Steg 2 och 3: den nya koden läser det den utlagda sparade, räknar, skriver och läser igen, och skillnaderna samlas. */
async function denNyaLaser(Rn, Rg, m, allaNya, mapp, nyMapp) {
  const { lagring } = Rn;
  mkdirSync(nyMapp, { recursive: true });
  const gammal = JSON.parse(readFileSync(join(mapp, 'utfall.json'), 'utf8'));
  /** @type {{ lagringen: { var: string, rader: string[], avsedd?: string }[], fall: Record<string, { var: string, rader: string[], avsedd?: string }[]> }} */
  const ut = { lagringen: [], fall: {} };
  const iLagringen = (plats, rader, avsedd) => ut.lagringen.push({ var: plats, rader, ...(avsedd ? { avsedd } : {}) });
  const iFallet = (nyckel, plats, rader, avsedd) => (ut.fall[nyckel] ??= []).push({ var: plats, rader, ...(avsedd ? { avsedd } : {}) });
  const nyckelAv = Object.fromEntries(Object.entries(gammal.fall).map(([nyckel, f]) => [f.id, nyckel]));
  for (const [nyckel, varfor] of Object.entries(gammal.utan)) iFallet(nyckel, 'den utlagda koden', [`Den utlagda koden kunde inte spara fallet: ${varfor}`]);
  const nyMetod = allaNya.find((x) => x.id === m.id);
  const nyaPoster = nyMetod ? Object.fromEntries(fallenI(Rn, { ...m, d: nyMetod.d }, allaNya, { fall: 'alla' }).poster.map((p) => [p.nyckel, p])) : {};
  if (!nyMetod) iLagringen('metoden', ['Metoden finns inte i den nya koden, så planerna har ingen sida att öppnas på.']);

  // Lagringen, före och efter att läraren har laddat ner planerna: läst, skriven och läst igen.
  let lasta = {};
  for (const [fil, forut, namn] of [['lagring.json', gammal.lasta, 'lagringen'], ['lagring-efter-nedladdning.json', gammal.lastaEfter, 'lagringen efter nedladdningen']]) {
    const text = readFileSync(join(mapp, fil), 'utf8');
    webblasare(text);
    const r = lagring.lasPlaner();
    if (!r.ok) iLagringen(namn, ['Den nya koden kan inte läsa lagringen.']);
    if (r.varningar.length) iLagringen(namn, r.varningar.map((v) => `Varning när lagringen läses: ${v}`));
    const nya = Object.fromEntries(r.planer.map((p) => [p.id, p]));
    for (const id of Object.keys(forut)) if (!nya[id]) iFallet(nyckelAv[id], namn, ['Planen finns inte kvar när den nya koden läser lagringen.']);
    for (const id of Object.keys(nya)) if (!forut[id]) iLagringen(namn, [`En plan har kommit till som den utlagda koden inte läste: ${id}`]);
    // Skriven med den nya koden och läst igen.
    if (!lagring.skrivPlaner(r.planer)) iLagringen(namn, ['Den nya koden kan inte skriva planerna tillbaka (skrivPlaner).']);
    const skriven = lagringen(), igen = lagring.lasPlaner();
    if (!lika(igen.planer, r.planer)) iLagringen(namn, ['Planerna är inte desamma när den nya koden har skrivit dem och läser dem igen.']);
    const ra = JSON.parse(skriven), fore = JSON.parse(text);
    if (ra.v !== fore.v) iLagringen(namn, [`- v: ${fore.v}`, `+ v: ${ra.v}`], FORMATET);
    for (const [id, p] of Object.entries(forut)) {
      const skrivet = (ra.planer ?? []).find((x) => x?.id === id);
      for (const [vad, ny] of [['läst av den nya koden', nya[id]], ['skriven av den nya koden', skrivet]]) {
        if (!ny) continue;
        const d = planskillnad(p, ny);
        if (d.borta.length) iFallet(nyckelAv[id], `${namn}, planen ${vad}`, d.borta.map((x) => `${x.vag}: ${kortText(x.fore)} → ${kortText(x.efter)}`));
        if (d.nytt.length) iFallet(nyckelAv[id], `${namn}, planen ${vad}`, [`Nya fält, som inte tar bort något: ${d.nytt.join(', ')}`], 'nya fält');
      }
    }
    // En flik med den utlagda koden som står öppen när den nya har sparat: den får inte skriva bort något.
    const nyare = forsok(() => Rg.lagring.lagringenArNyare());
    const skrev = forsok(() => Rg.lagring.skrivPlaner(Rg.lagring.lasPlaner().planer));
    if (lagringen() !== skriven) {
      const efter = JSON.parse(lagringen());
      const tappat = (ra.planer ?? []).flatMap((x) => { const y = (efter.planer ?? []).find((z) => z?.id === x.id); return y ? planskillnad(x, y).borta.map((b) => `${nyckelAv[x.id] ?? x.id}, ${b.vag}: ${kortText(b.fore)} → ${kortText(b.efter)}`) : [`${nyckelAv[x.id] ?? x.id}: planen är borta`]; });
      if (tappat.length) iLagringen(`${namn}, en öppen flik med den utlagda koden`, ['En flik med den utlagda koden skriver i lagringen som den nya har sparat, och det här går förlorat:', ...tappat.slice(0, 20), ...(tappat.length > 20 ? [`och ${tappat.length - 20} till`] : [])]);
    } else if (ra.v !== fore.v && (nyare !== true || skrev !== false)) iLagringen(`${namn}, en öppen flik med den utlagda koden`, [`Formatet är nytt, men den utlagda koden ser inte lagringen som nyare (lagringenArNyare: ${JSON.stringify(nyare)}, skrivPlaner: ${JSON.stringify(skrev)}).`]);
    if (fil === 'lagring.json') { lasta = nya; writeFileSync(join(nyMapp, 'lagring.json'), skriven); }
    else {
      // Filerna, mot planerna i lagringen efter nedladdningen: varje fil för sig, alla filerna på en gång och zip-filen.
      const filer = readdirSync(join(mapp, 'filer')).filter((f) => f.endsWith('.json')).sort();
      const perFil = {};
      for (const f of filer) {
        const innehall = JSON.parse(readFileSync(join(mapp, 'filer', f), 'utf8')), nyckel = nyckelAv[innehall.plan?.id] ?? f;
        const last = forsok(() => lagring.lasPlanfil(innehall));
        if (!last || last.fel) { iFallet(nyckel, 'planen som fil', [`Den nya koden kan inte öppna filen (lasPlanfil)${last?.fel ? `: ${last.fel}` : '.'}`]); continue; }
        perFil[last.plan.id] = last.plan;
        if (last.varningar.length) iFallet(nyckel, 'planen som fil', last.varningar.map((v) => `Varning när filen öppnas: ${v}`));
        if (innehall.v !== lagring.PLANFORMAT) iFallet(nyckel, 'planen som fil', [`- v: ${innehall.v}`, `+ v: ${lagring.PLANFORMAT}`], FORMATET);
        const d = planskillnad(forut[last.plan.id] ?? {}, last.plan);
        if (d.borta.length) iFallet(nyckel, 'planen som fil', d.borta.map((x) => `${x.vag}: ${kortText(x.fore)} → ${kortText(x.efter)}`));
        if (!lika(last.plan, nya[last.plan.id])) iFallet(nyckel, 'planen som fil', ['Planen ur filen är inte densamma som planen ur lagringen.', ...skillnader(nya[last.plan.id], last.plan).flatMap((x) => [x.vag, ...x.rader.map((r) => `  ${r}`)]).slice(0, 12)]);
      }
      const somFiler = filer.map((f) => new File([readFileSync(join(mapp, 'filer', f))], f, { type: 'application/json' }));
      const vagar = [['alla filerna på en gång (lasPlanfilerna)', somFiler]];
      if (existsSync(join(mapp, 'alla-planer.zip'))) vagar.push(['zip-filen (lasPlanfilerna)', [new File([readFileSync(join(mapp, 'alla-planer.zip'))], 'alla-planer.zip', { type: 'application/zip' })]]);
      else if (filer.length) iLagringen('zip-filen', ['Den utlagda koden gav ingen zip med planerna.']);
      for (const [vagen, in_] of vagar) {
        const l = await lagring.lasPlanfilerna(in_).catch((e) => felet(e));
        if (l.fel) { iLagringen(vagen, [`Den nya koden kastar: ${l.fel}`]); continue; }
        if (l.inte || l.nyare) iLagringen(vagen, [`${l.inte} filer lästes inte som planer, och ${l.nyare ?? 0} som ur en nyare version.`]);
        const ur = Object.fromEntries(l.planer.map((x) => [x.plan.id, x.plan]));
        for (const id of Object.keys(perFil)) {
          if (!ur[id]) iFallet(nyckelAv[id], vagen, ['Planen kom inte med.']);
          else if (!lika(medSammaVal(Rn, ur[id]), medSammaVal(Rn, perFil[id]))) iFallet(nyckelAv[id], vagen, ['Planen är inte densamma som när filen öppnas för sig.', ...skillnader(medSammaVal(Rn, perFil[id]), medSammaVal(Rn, ur[id])).flatMap((x) => [x.vag, ...x.rader.map((r) => `  ${r}`)]).slice(0, 12)]);
        }
        // In i en tom webbläsare, som på en ny dator, och läst därifrån.
        webblasare();
        const sparat = forsok(() => lagring.sparaPlanerna(l.planer.map((x) => x.plan)));
        const dar = Object.fromEntries(lagring.lasPlaner().planer.map((p) => [p.id, p]));
        if (sparat.fel || !sparat.ok || sparat.sparade !== l.planer.length) iLagringen(vagen, [`Planerna gick inte att spara i en tom webbläsare (sparaPlanerna: ${JSON.stringify(sparat)}).`]);
        for (const id of Object.keys(ur)) if (!lika(dar[id], ur[id])) iFallet(nyckelAv[id], vagen, ['Planen i den tomma webbläsaren är inte planen ur filen.']);
      }
    }
  }

  // Utfallet ur planerna som den nya koden läste ur lagringen, mot den utlagda kodens.
  const bilder = {};
  for (const [nyckel, f] of Object.entries(gammal.fall)) {
    const post = nyaPoster[nyckel], p = lasta[f.id];
    if (!p) continue;
    if (!post || post.fel) { iFallet(nyckel, 'utfallet', [post?.fel ? `Den nya koden kan inte räkna fallet: ${post.fel.fel}` : 'Metoden har inte fallet i den nya koden, som när en version eller en variant är borta, så planen har inget att öppnas i.']); continue; }
    // Planen sparad igen av den nya sidan, som första gången läraren trycker på något i den nya versionen, och läst igen: allt
    // står kvar, och kopian av datumen får sitt femte värde för ett flyttat pass.
    const omsparad = forsok(() => lagring.rensaPlan(JSON.parse(JSON.stringify(medTid(f.idag, () => planenSomSidan(Rn, m, post, somSidan(Rn, m.samling, p, f.idag), p.id, { kopia: p.kopia, uppdaterad: p.uppdaterad }))))) ?? (() => { throw new Error('Planen går inte att läsa igen (rensaPlan).'); })());
    if (omsparad.fel) iFallet(nyckel, 'planen sparad igen av den nya sidan', [`Den nya koden kastar: ${omsparad.fel}`]);
    else {
      const d = planskillnad(gammal.lasta[f.id], omsparad), femte = d.nytt.filter((v) => /^schema\.pass\[\d+\]\[[34]\]$/.test(v)), andra = d.nytt.filter((v) => !femte.includes(v));
      // Passens platser i stället för passens nummer (raden passets plats i länken i AVSEDDA): länken skiljer bara i e och pt, och
      // ett avslut som planen minns har platsen där det hade numret. Att planen är densamma prövar utfallet nedan.
      const platser = d.borta.filter((x) => (x.vag === 'val' && typeof x.fore === 'string' && typeof x.efter === 'string' && platsernaILanken(x.fore, x.efter) > 0) || (/^foljd\.tidigareAvslut\[\d+\]\.pass$/.test(x.vag) && Number.isInteger(x.fore) && /^v\d+d\d$/.test(String(x.efter))));
      const borta = d.borta.filter((x) => !platser.includes(x));
      if (borta.length) iFallet(nyckel, 'planen sparad igen av den nya sidan', borta.map((x) => `${x.vag}: ${kortText(x.fore)} → ${kortText(x.efter)}`));
      if (platser.length) iFallet(nyckel, 'planen sparad igen av den nya sidan', platser.map((x) => `${x.vag}: ${kortText(x.fore)} → ${kortText(x.efter)}`), 'passets plats i länken');
      if (femte.length) iFallet(nyckel, 'planen sparad igen av den nya sidan', [`Kopians pass har fått dagen före flytten: ${femte.join(', ')}`], 'kopians femte värde');
      if (andra.length) iFallet(nyckel, 'planen sparad igen av den nya sidan', [`Nya fält, som inte tar bort något: ${andra.join(', ')}`], 'nya fält');
    }
    const ny = await utfallet(Rn, Bn, m.samling, post, p, f);
    bilder[nyckel] = ny;
    const rensad = structuredClone(ny), sammanhang = { samling: m.samling, nastaBockat: false, bockade: [], ...(f.sammanhang?.fel ? {} : f.sammanhang) };
    // Passet som den nya koden ska säga, ur dess egen rot.
    sammanhang.vantat = forsok(() => { const x = somSidan(Rn, m.samling, p, f.idag); return m.samling === 'metoder' ? null : Rn.s.nastaObockade(Rn.s.planera(post.g.mp, x.val), f.idag, (y) => (x.foljd?.gjorda ?? []).includes(Rn.s.passetsDag(y))).pass?.nr ?? null; });
    for (const a of AVSEDDA.filter((x) => x.gor)) { const fore = structuredClone(rensad), antal = forsok(() => a.gor(f.bild, rensad, sammanhang)); if (antal > 0) iFallet(nyckel, 'utfallet', VISA_AVSEDDA ? skillnader(rensad, fore).flatMap((x) => [x.vag, ...x.rader.map((r) => `  ${r}`)]) : [`${antal} ställen`], a.namn); }
    for (const d of skillnader(fakta(f.bild, m.samling), fakta(rensad, m.samling))) {
      const a = AVSEDDA.find((x) => x.vag && x.vag.test(d.vag) && (!x.metod || x.metod.test(m.id)) && (!x.fall || x.fall.test(nyckel)));
      iFallet(nyckel, `utfallet${d.vag ? `, ${d.vag}` : ''}`, d.rader, a?.namn);
    }
  }
  writeFileSync(join(nyMapp, 'utfall.json'), `${JSON.stringify({ metod: m.id, samling: m.samling, fall: bilder }, null, 1)}\n`);

  // Listan med metodens planer: ordningen och det som räknas som pågående. Planerna ordnas efter nästa pass, så en plan vars
  // nästa pass den dagen är bockat får stå på en annan plats (listans nästa pass), och ordningen jämförs utan de planerna.
  const listor = listorna(Rn, Object.values(lasta));
  if (!lika(listor, gammal.listor)) {
    const nastaBockat = (p) => { const d = (p.schema?.pass ?? []).map((x) => x[0]).filter((x) => x >= LISTANS_DAG).sort()[0]; return !!d && (p.foljd?.gjorda ?? []).includes(d); };
    const flyttade = new Set(Object.values(gammal.lasta).filter(nastaBockat).map((p) => p.id));
    const utan = (l) => (l?.ordning ?? []).filter((id) => !flyttade.has(id));
    const avsedd = m.samling === 'stodundervisning' && lika(listor.pagar, gammal.listor.pagar) && lika(utan(listor), utan(gammal.listor)) && flyttade.size > 0;
    iLagringen('listan med metodens planer', skillnader({ ordning: (gammal.listor.ordning ?? []).map((id) => nyckelAv[id] ?? id), pagar: gammal.listor.pagar }, { ordning: (listor.ordning ?? []).map((id) => nyckelAv[id] ?? id), pagar: listor.pagar }).flatMap((x) => [x.vag, ...x.rader.map((r) => `  ${r}`)]), avsedd ? 'listans nästa pass' : undefined);
  }
  return ut;
}

// ---------- Körningen ----------

const commit = hamtaUtlagd();
// Baslinjens funktioner i den version som skrevs mot den utlagda koden räknar dess utfall, och skriptet som det är nu den nya
// kodens, så att en rot som en lagning har lagt till, och som baslinjen nu läser, inte får den utlagda koden att kasta. Versionen
// står i BASLINJEN_FOR_UTLAGDA och flyttas fram när det utlagda flyttas fram (K-851).
const BASLINJEN_FOR_UTLAGDA = '55b6b47a';
const Bg = await (async () => { const fil = join(UTLAGD, 'scripts', 'planera', 'baslinje-utlagd.mjs'); writeFileSync(fil, `${git(['show', `${BASLINJEN_FOR_UTLAGDA}:scripts/planera/baslinje.mjs`])}
`); return import(pathToFileURL(fil).href); })();
const Bn = { fallenI, fallets };
const Rg = await laddaRotterna(UTLAGD), Rn = await laddaRotterna(rot);
const utlagda = lasMetoderna(UTLAGD), nya = lasMetoderna(rot);
const metoder = urvalet(Rg, utlagda).filter((m) => !bara || bara.includes(m.id));
if (!metoder.length) { console.error('Ingen metod med en sida i den utlagda koden heter så.'); process.exit(2); }
mkdirSync(UT, { recursive: true });
const huvud = { utlagd: { ref: REF, commit, modul: Rg.s.PLANERA.version, format: Rg.lagring.PLANFORMAT }, ny: { commit: forsok(() => git(['rev-parse', 'HEAD'])), gren: forsok(() => git(['branch', '--show-current'])), modul: Rn.s.PLANERA.version, format: Rn.lagring.PLANFORMAT }, pdf: PDF && !!Rn.pdftotext };
writeFileSync(join(UT, 'provet.json'), `${JSON.stringify(huvud, null, 1)}\n`);
console.log(`uppgradering: det utlagda är ${REF} vid ${commit.slice(0, 8)} (Planera ${huvud.utlagd.modul}, format ${huvud.utlagd.format}), och det nya är ${huvud.ny.gren || 'arbetskopian'} vid ${String(huvud.ny.commit).slice(0, 8)} (Planera ${huvud.ny.modul}, format ${huvud.ny.format}).`);
if (PDF && !Rn.pdftotext) console.log('pdftotext hittades inte, så pdf:ernas text jämförs inte.');
const nyaMetoder = urvalet(Rn, nya).filter((m) => !urvalet(Rg, utlagda).some((x) => x.id === m.id && x.samling === m.samling)).map((m) => m.id);
if (nyaMetoder.length && !bara) console.log(`Nya metoder, som ingen har planer i än: ${nyaMetoder.join(', ')}.`);

let antalFall = 0, antalPlaner = 0, oavsedda = 0, metoderMed = 0;
const avsedda = new Map();
for (const m of metoder) {
  const namn = `${m.samling === 'metoder' ? 'metoder' : 'stod'}-${m.id}`;
  await denUtlagdaSparar(Rg, m, utlagda[m.samling], join(UT, 'utlagd', namn));
  const r = await denNyaLaser(Rn, Rg, m, nya[m.samling], join(UT, 'utlagd', namn), join(UT, 'ny', namn));
  const sparade = JSON.parse(readFileSync(join(UT, 'utlagd', namn, 'utfall.json'), 'utf8'));
  antalFall += Object.keys(sparade.fall).length; antalPlaner += Object.keys(sparade.lasta).length;
  const grupper = [['lagringen och filerna', r.lagringen], ...Object.entries(r.fall).map(([nyckel, s]) => [`fall ${nyckel}${sparade.fall[nyckel] ? ` (${sparade.fall[nyckel].vad}; i dag ${sparade.fall[nyckel].idag})` : ''}`, s])];
  for (const [, s] of grupper) for (const x of s.filter((y) => y.avsedd)) { const a = avsedda.get(x.avsedd) ?? { stallen: 0, metoder: new Set() }; a.stallen++; a.metoder.add(m.id); avsedda.set(x.avsedd, a); }
  const visade = grupper.map(([rubrik, s]) => [rubrik, s.filter((x) => !x.avsedd || VISA_AVSEDDA)]).filter(([, s]) => s.length);
  const fel = grupper.reduce((n, [, s]) => n + s.filter((x) => !x.avsedd).length, 0);
  oavsedda += fel;
  if (fel) metoderMed++;
  console.log(`${m.samling === 'metoder' ? 'Lär dig metoden ' : 'Planera insatsen'}  ${m.id}: ${Object.keys(sparade.lasta).length} planer${fel ? `, ${fel} skillnader som inte är avsedda` : ', inget skiljer utöver det avsedda'}`);
  for (const [rubrik, s] of visade) {
    if (!s.some((x) => !x.avsedd) && !VISA_AVSEDDA) continue;
    console.log(`  ${rubrik}`);
    for (const x of s) { console.log(`    ${x.var}${x.avsedd ? ` (avsedd: ${x.avsedd})` : ''}`); for (const rad of x.rader) console.log(`      ${rad}`); }
  }
}
console.log(`\n${metoder.length} metoder, ${antalPlaner} planer i lagringen, lika många filer och ${metoder.length} zip-filer, ur ${antalFall} fall.`);
if (avsedda.size) {
  console.log('\nAvsedda skillnader:');
  for (const [namn, a] of avsedda) console.log(`  ${namn}: ${a.stallen} ställen i ${a.metoder.size} metoder. ${namn === FORMATET ? `Format ${huvud.utlagd.format} blir ${huvud.ny.format}.` : namn === 'nya fält' ? 'Fält som den nya koden lägger till i planen, utan att ta bort något.' : AVSEDDA.find((x) => x.namn === namn)?.varfor ?? ''}`);
}
console.log(oavsedda ? `\n${oavsedda} skillnader i ${metoderMed} metoder är inte avsedda. Lagringen, filerna och utfallen står i ${UT}.` : `\n0 skillnader utöver det avsedda. Lagringen, filerna och utfallen står i ${UT}.`);
process.exit(oavsedda ? 1 : 0);

// Det provet inte ser:
//   - Sidornas egen kod (src/scripts/planera.ts och lardig.ts): hur sidan öppnar planen, ritar den och sparar den igen, flikarna
//     som slår ihop sina ändringar, beskeden och frågan före en äldre fil. Provet gör det sidan gör med rötterna (sparadPlan,
//     skrivPlanen, lasVal och rensaFoljd), och planprovet prövar sidan i Chrome.
//   - Lagringar från äldre versioner än den som ligger ute. Dem prövar planprovet med filerna i scripts/planera/filer/.
//   - En skadad fil i en zip och en lagring som inte går att läsa (planprovet).
//   - En zip som datorn har packat om och komprimerat (deflate, som packaUpp läser med webbläsarens DecompressionStream). Den
//     utlagda koden skriver zip-filen utan komprimering, så provet läser den så, och planprovet har inget prov för den heller.
//   - Det som byggets lager lägger till (src/lib/insatsplan.ts och src/lib/lardig.ts), som baslinjen inte heller ser.
//   - Planer som lärare har gjort med val som fallen inte har. Fallen är baslinjens, ur Scenarierna i PLANERA.md.
