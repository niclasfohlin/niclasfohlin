#!/usr/bin/env node
// Baslinjen för modulen Planera: en ögonblicksbild av allt modulen räknar, för varje metod som kan planeras, i en fast
// uppsättning fall. Den tas före en lagning och efter den, och jämförelsen säger vad lagningen ändrade i de andra metoderna
// (Niclas 2026-12-02: "Du måste testa efter att den funkar och du inte förstör modulen i de olika metoderna. Känns som det
// finns risk att laga en sak i en metod som kan leda till att en annan får något fel. Viktigt med robusthet för det som finns
// och för metoder som ännu inte lagts upp än."). Robustheten för metoder som inte finns än prövar scripts/planera/metodfuzz.mjs,
// som kör sina varianter genom samma fall.
//
// Bilden räknas med samma rötter som planprovet och sidorna: standarden (src/lib/standard/index.js), webbläsarens rötter
// (src/scripts/insatser-lagring.ts, byggstenar.ts och skattning.ts) och pdf:erna (src/scripts/planpdf.ts och lardigpdf.ts),
// ur metodernas filer i src/content/stodundervisning/ och src/content/undervisningsmetoder/. Urvalet är sidornas: en metod
// i Stödundervisning som kan planeras (planbar i src/lib/planbar.ts) har Planera insatsen, en undervisningsmetod med lärarens
// skattningar har Lär dig metoden, och ett utkast har ingen sida. Inget räknas här: skriptet sätter bara ihop det sidorna
// sätter ihop (mpAv, atgardsunderlag, pdfInfo och kalenderfilen i src/scripts/planera.ts, och planen, veckan och
// sammanställningen i src/scripts/lardig.ts), och det som sajten lägger till ur bygget (src/lib/insatsplan.ts och
// src/lib/lardig.ts) härmas bara där en rot behöver det: passets delar ur tidsschemat, planens rader och versionens
// uppföljning.
//
// Fallen följer Scenarierna i PLANERA.md: start en måndag, en onsdag och en lördag, ett lov mitt i, över nyår med vecka 53,
// påsken, en upprepad vecka, ett flyttat och ett inställt pass med egna tider, byte av dagar mitt i, avslut tidigare och
// Ångra, en förlängning, också efter ett avslut, elever med skattningar, bockar och kommentarer, metodens egna skattningar,
// nivå, längd, årskurs eller annan version, stege och lektionsval där metoden har dem, och i Lär dig metoden ett steg till,
// Gick det?, klasserna, lagret, varianterna, efter stegen och ett avslut. Dagens datum är fast i varje fall, också klockan
// (new Date), så att samma kod ger samma bild varje gång. Ett undantag sparas som felet i bilden, i den del där det kom, så
// att provet aldrig stannar halvvägs.
//
//   node scripts/planera/baslinje.mjs --ut <mapp>               en JSON per metod, och _baslinje.json med antalen
//   node scripts/planera/baslinje.mjs --jamfor <före> <efter>   varje skillnad per metod och fall; slutkod 0 när inget skiljer
//   node scripts/planera/baslinje.mjs --ut <mapp> --metod <id>  bara en metod (flera med komma mellan)
//   node scripts/planera/baslinje.mjs --ut <mapp> --utan-pdf    utan pdf:ernas text, som kräver pdftotext
//
// Så används den: ta en bild före lagningen, laga, ta en bild till och jämför. En skillnad som lagningen skulle ge är
// lagningen, och varje annan skillnad är ett fel i en annan metod eller ett annat fall. Vad bilden inte täcker står sist i
// filen, under Det bilden inte ser.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { register } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse as parseYaml } from 'yaml';

// Datumen räknas i svensk tid på varje dator, som i lärarens webbläsare.
process.env.TZ = 'Europe/Stockholm';
const rot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BILDENS_TYP = 'planera-baslinje';
/** Dagen läraren gör planen i fallen: onsdag 28 oktober 2026, så att förvalet börjar måndag 2 november. */
export const PLANERAD = '2026-10-28';

// ---------- Rötterna ----------

/**
 * Standarden, webbläsarens rötter och pdf:erna, som planprovet läser dem (Node läser .ts). Sidornas skript importerar
 * varandra utan filändelse, som Vite tillåter, så en krok lägger till .ts där Node inte hittar filen; den rör bara
 * relativa importer. Med en annan mapp läses rötterna ur den arbetskopian, som den utlagda koden i uppgraderingsprovet
 * (scripts/planera/uppgradering.mjs).
 */
export async function laddaRotterna(mapp = rot) {
  register(`data:text/javascript,${encodeURIComponent("export async function resolve(s, c, n) { try { return await n(s, c); } catch (e) { if (e?.code === 'ERR_MODULE_NOT_FOUND' && /^\\.{1,2}\\//.test(s) && !/\\.[a-z]+$/.test(s)) return n(s + '.ts', c); throw e; } }")}`);
  const fran = (rel) => import(pathToFileURL(join(mapp, rel)).href);
  const [s, lagring, bygg, skatt, pdf, planbarhet] = await Promise.all(['src/lib/standard/index.js', 'src/scripts/insatser-lagring.ts', 'src/scripts/byggstenar.ts', 'src/scripts/skattning.ts', 'src/scripts/planpdf.ts', 'src/lib/planbar.ts'].map(fran));
  const ldpdf = await fran('src/scripts/lardigpdf.ts').catch((e) => ({ fel: String(e?.message ?? e) }));
  const lagret = JSON.parse(readFileSync(join(mapp, 'src/data/lagret.json'), 'utf8'));
  return { s, lagring, bygg, skatt, pdf, ldpdf, planbar: planbarhet.planbar, lagret, pdftotext: hittaPdftotext() };
}

/** pdftotext, som planprovet läser pdf:ernas text med, eller inget när det saknas. */
function hittaPdftotext() {
  for (const p of ['pdftotext', 'C:/Program Files/Git/mingw64/bin/pdftotext.exe']) {
    // pdftotext -v slutar med en felkod också när programmet finns, så bara ett program som inte går att starta saknas.
    try { execFileSync(p, ['-v'], { stdio: 'ignore' }); return p; } catch (e) { if (e?.code !== 'ENOENT' && e?.status != null) return p; }
  }
  return null;
}

// ---------- Metoderna ----------

const SAMLINGAR = { stodundervisning: { mapp: 'src/content/stodundervisning', lager: 'Planera insatsen' }, metoder: { mapp: 'src/content/undervisningsmetoder', lager: 'Lär dig metoden' } };

/** Metodernas filer, som planprovet läser dem: varje .yaml som inte börjar med _. Med en annan mapp ur den arbetskopian. */
export function lasMetoderna(fran = rot) {
  const las = (mapp) => readdirSync(join(fran, mapp)).filter((f) => f.endsWith('.yaml') && !f.startsWith('_')).sort().map((f) => ({ id: f.replace(/\.yaml$/, ''), d: parseYaml(readFileSync(join(fran, mapp, f), 'utf8').replace(/\r\n/g, '\n')) }));
  return { stodundervisning: las(SAMLINGAR.stodundervisning.mapp), metoder: las(SAMLINGAR.metoder.mapp) };
}
/** Har undervisningsmetoden Lär dig metoden? Som harLarDig i src/lib/lardig.ts, som inte går att läsa utanför bygget. */
export const harLarDig = (R, d) => R.s.somLista(d?.plan?.skattningar).some((x) => x?.vem === 'lararen');
/** Får metoden en sida: planbar i Stödundervisning, lärarens skattningar i Metoder, och aldrig ett utkast. */
export const harSida = (R, samling, d) => { try { return d?.utkast !== true && (samling === 'metoder' ? harLarDig(R, d) : R.planbar(d)); } catch { return false; } };
/** Metoderna som har en sida i modulen, i båda samlingarna. */
export function urvalet(R, alla = lasMetoderna()) {
  return Object.keys(SAMLINGAR).flatMap((samling) => alla[samling].filter((m) => harSida(R, samling, m.d)).map((m) => ({ samling, ...m })));
}

/**
 * Spärrarna som stannar bygget innan en sida finns, de som står i standarden: i Stödundervisning planFel (som insatsplanFel
 * börjar med), tidsschematsFel, lararensFragorFel och lathundens varianter (schemat i src/content.config.ts), och i Metoder
 * undervisningsmetodensFel och lagretsFel. Schemats egna typer (Zod) och det som bara bygget kan pröva, som bankens taggar
 * och sakernas register, går inte att köra här.
 */
export function sparrarna(R, samling, id, d) {
  const { s } = R;
  if (samling === 'metoder') return [...s.undervisningsmetodensFel(d), ...s.lagretsFel(d, R.lagret[id])];
  return [...s.planFel(d), ...s.tidsschematsFel(d), ...s.lararensFragorFel(d), ...(d.lathund ? s.varianternasFel(d, s.allaTexter(d.lathund), { lathund: !!d.tidsschema?.varianter?.length, var: 'Lathunden' }) : [])];
}

// ---------- Byggstenarna i bilden ----------

const stacken = (e) => String(e?.stack ?? '').split('\n').slice(1).map((r) => r.trim().replace(/^at /, '').replace(/file:\/\/\/?[^)\s]*?niclasfohlin-site-starter\//g, '')).filter((r) => /(?:^|\()(?:src|scripts)\//.test(r) && !r.includes('metodfuzz.mjs')).slice(0, 8);
/** Ett undantag som felet i bilden. Stacken står med för den som lagar, och jämförelsen hoppar över den, eftersom raderna flyttar sig. */
export const felet = (e) => ({ fel: `${e?.name ?? 'Fel'}: ${e?.message ?? e}`, stack: stacken(e) });
const forsok = (gor) => { try { return gor(); } catch (e) { return felet(e); } };
const forsokSedan = async (gor) => { try { return await gor(); } catch (e) { return felet(e); } };
/** Varje del av ett fall för sig, så att ett undantag i en del inte tar de andra med sig. */
const delar = (o) => Object.fromEntries(Object.entries(o).map(([k, gor]) => [k, forsok(gor)]));
const kort = (x) => createHash('sha1').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex').slice(0, 10);
/** Det ritade som text, och en kontrollsumma av allt, så att en ändring i märkningen också syns. */
const ritat = (html) => ({ text: String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), summa: kort(String(html)) });

/** Dagens datum och klockan fasta medan fallet räknas: new Date() och Date.now() ger klockan 12 den dagen. */
const RiktigDate = Date;
export function fastTid(idag) {
  const nu = new RiktigDate(`${idag}T12:00:00`).getTime();
  globalThis.Date = class extends RiktigDate {
    constructor(...a) { if (a.length) super(...a); else super(nu); }
    static now() { return nu; }
  };
  return () => { globalThis.Date = RiktigDate; };
}

/** Pdf:ens text, som planprovet läser den, med pdftotext. */
function pdfText(R, bytes) {
  if (!R.pdftotext) return 'pdftotext saknas, så pdf:ens text är inte läst';
  const fil = join(tmpdir(), `baslinje-${process.pid}-${kort(String(Math.random()))}.pdf`);
  writeFileSync(fil, bytes);
  try { return execFileSync(R.pdftotext, ['-enc', 'UTF-8', fil, '-'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).replace(/\s+/g, ' ').trim(); } finally { rmSync(fil, { force: true }); }
}

const veckorad = (v) => `vecka ${v.nr} · ${v.mandag} (v. ${v.vecka?.vecka}, ${v.vecka?.ar}) · metodens vecka ${v.innehall}${v.igen ? ' igen' : ''} · steg ${v.steg ?? '–'} · pass ${v.pass?.join(', ') || '–'}${v.bortfall?.length ? ` · bortfall ${v.bortfall.map((b) => `${b.datum} ${b.varfor}${b.namn ? ` (${b.namn})` : ''}`).join(', ')}` : ''}`;
const passrad = (p) => `pass ${p.nr} · ${p.datum} · vecka ${p.vecka} · steg ${p.steg ?? '–'}${p.flyttatFran ? ` · flyttat från ${p.flyttatFran}` : ''}`;
/** Planen som motorn ger den: veckorna, passen med datum och nummer, före och efter, uppföljningens tillfällen och det strukna. */
const planbild = (plan, slutpassetsNr) => ({
  spann: `första passet ${plan.forstaPass ?? '–'}, sista passet ${plan.sistaPass ?? '–'} (pass ${plan.sistaNr ?? '–'}), före ${plan.fore?.mandag}${plan.fore?.overLov ? ' över lov' : ''}, efter ${plan.efter}, börjar på vecka ${plan.borja}, räknad i ${plan.enhet}`,
  ...(plan.extraDag ? { extraDag: plan.extraDag } : {}), ...(plan.mitt ? { mitt: plan.mitt } : {}),
  ...(plan.slut ? { slut: `pass ${slutpassetsNr ?? plan.slut} av ${plan.planerade} planerade`, struket: [...(plan.struket?.pass ?? []).map(passrad), ...(plan.struket?.veckor ?? []).map(veckorad)] } : {}),
  ...(plan.uppehall ? { uppehall: plan.uppehall } : {}), ...(plan.lovveckor?.length ? { lovveckor: plan.lovveckor } : {}), ...(plan.efterSteg !== undefined ? { efterSteg: plan.efterSteg } : {}),
  veckor: plan.veckor.map(veckorad),
  pass: plan.pass.map(passrad),
  uppfoljning: plan.uppfoljning.map((u) => `rad ${u.rad} · ${u.typ}${u.period ? ' · period' : ''}${u.plats ? ` · ${u.plats}` : ''} · ${u.tillfallen.map((t) => `${t.datum} (vecka ${t.vecka ?? '–'})`).join(', ') || 'utan datum'}`),
});
/** Kalenderfilens händelser: dagen eller klockslagen, rubriken och beskrivningen, utan stämpeln. */
function handelser(ics) {
  const rader = ics.replace(/\r\n /g, '').split('\r\n');
  const ut = [];
  let h = null;
  for (const r of rader) {
    if (r === 'BEGIN:VEVENT') h = {};
    else if (r === 'END:VEVENT') { ut.push(`${h.DTSTART}–${h.DTEND} · ${h.SUMMARY} · ${h.DESCRIPTION} · ${h.URL} · ${h.TRANSP} · ${h.UID}`); h = null; }
    else if (h) { const i = r.indexOf(':'); h[r.slice(0, i).replace(/;VALUE=DATE$/, '')] = r.slice(i + 1); }
  }
  return ut;
}

// ---------- Planera insatsen ----------

const slug = (R, t) => R.s.slugAv(t);
/** Lektionens namn i en serie, som lektionsnamn i src/lib/serie.ts: titeln efter kolon. */
const lektionsnamn = (titel) => String(titel).match(/^[^:]+:\s*(.+)$/)?.[1] ?? String(titel);

/**
 * Sidans data ur metodens fil, det som planensData i src/lib/insatsplan.ts ger sidan, för de fält som rötterna läser: tiden,
 * perioden, gruppen, progressionen med stegens namn, uppföljningen i versionen, planens rader med sina citat och tabeller,
 * passet ur tidsschemat med varianterna, metodens egna skattningar, nivåerna, versionerna och seriens lektioner.
 */
export function stodetsUnderlag(R, id, d, alla, version) {
  const { s } = R;
  const versioner = s.versionernasNamn(d);
  const versionen = d.plan?.versionsval?.versioner?.find((x) => x.namn === version);
  const iV = (t) => s.iVersionen(t, version, versioner);
  const uppfRader = (d.uppfoljning?.rader ?? []).filter((r) => iV(r.nar)).map((r) => ({ ...r, vad: iV(r.vad) })).map((r) => (versionen?.tider?.[r.nar] ? { ...r, tid: versionen.tider[r.nar] } : r));
  const medMer = ({ mer, ...x }) => ({ ...x, ...(mer?.length ? { mer } : {}) });
  const tabell = (namn, kolumn) => { const t = s.metodensTabell(d, namn), x = t ? s.tabellensDelar(t, kolumn) : null; return x ? { namn, adress: `/stodundervisning/${id}`, delar: x.delar.map(medMer), fore: x.fore.map(medMer), ...(x.efter ? { efter: x.efter } : {}) } : { namn, adress: `/stodundervisning/${id}` }; };
  const del = (r) => { const t = s.minuterISpann(r.tid); return { tid: r.tid, fas: r.fas, vad: iV(r.vad), ...(t ? { minuter: Math.max(1, t.till - t.fran) } : {}) }; };
  const ts = d.tidsschema;
  const vadFor = (fas) => ts.rader.find((r) => r.fas.toLowerCase() === fas.toLowerCase())?.vad ?? '';
  const forerad = ts?.rader.find((r) => /^före/i.test(String(r.tid).trim()));
  const passet = ts ? {
    delar: ts.rader.filter((r) => s.arDelensTid(r.tid)).map(del),
    ...(ts.varianter ? { varianter: ts.varianter.map((v) => ({ nar: v.nar, text: v.text, delar: v.delar.map((x) => del({ ...x, vad: vadFor(x.fas) })) })) } : {}),
    ...(forerad && iV(forerad.vad) ? { fore: iV(forerad.vad) } : {}),
    ...(d.passrutin?.efterPasset && iV(d.passrutin.efterPasset) ? { efter: iV(d.passrutin.efterPasset) } : {}),
  } : undefined;
  const passen = d.plan?.passen ? d.plan.passen.filter((p) => !p.text || iV(p.text) || p.ur || p.tabell || (p.del && p.istallet)).map((p) => ({
    nar: p.nar, ...(p.text && iV(p.text) ? { text: iV(p.text) } : {}),
    ...(p.ur ? (p.ur.rad === s.VECKANS_RAD ? { veckor: s.rollensVeckor(d, p.ur) ?? {} } : { rad: s.iVersionensKolumner(s.rollensRad(d, p.ur) ?? [], version, versioner).map((c) => ({ ...c, text: iV(c.text) })).filter((c) => c.text) }) : {}),
    ...(p.kort ? { kort: p.kort } : {}), ...(p.utanTidsschema ? { utanTidsschema: true } : {}), ...(p.del ? { del: p.del } : {}), ...(p.istallet ? { istallet: true } : {}), ...(p.sist ? { sist: true } : {}),
    ...(p.tabell ? { tabell: tabell(p.tabell, p.kolumn) } : {}),
  })) : undefined;
  const lektioner = d.plan?.lektionsval ? alla.filter((x) => x.d?.serie === id && x.d?.formaga !== undefined).sort((a, b) => a.d.formaga - b.d.formaga).map((x) => ({ nr: x.d.formaga, id: x.id, namn: lektionsnamn(x.d.titel), mal: x.d.mal?.overgripande ?? '', ...(x.d.veckor ? { veckor: x.d.veckor } : {}) })) : [];
  return {
    id, titel: d.titel, omrade: d.omrade, undertitel: d.undertitel, ingress: d.ingress, adress: `niclasfohlin.se/stodundervisning/${id}`, uppdaterad: s.dagAv(d.uppdaterad),
    mal: d.mal?.overgripande, tid: d.tid, period: d.period, grupp: d.grupp,
    ...(d.progression ? { progression: { enhet: d.progression.enhet, rader: d.progression.rader.map((r) => ({ ...r, kort: s.stegetsNamnIPlanen(r, r.rubrik ?? (String(r.fokus ?? '').match(/^([^:.!?]{3,40}):\s/u)?.[1] || s.postensRad(r.fokus, Infinity))) })) } } : {}),
    uppfoljning: { rader: uppfRader },
    ...(passen ? { passen } : {}), ...(passet ? { passet } : {}),
    // Det du gör före första passet, som sidans Före och kalenderns händelse för Före (K-878).
    ...(d.plan?.fore || versionen?.fore ? { fore: [...(d.plan?.fore ?? []).map(iV).filter(Boolean), ...(versionen?.fore ?? [])] } : {}),
    // Veckans pass på veckornas sidor ur samma rot som sidan (veckornasPass, K-879).
    ...(s.veckornasPass(d, version, () => `/stodundervisning/${id}`) ? { veckansPass: s.veckornasPass(d, version, () => `/stodundervisning/${id}`) } : {}),
    skattningar: s.metodensSkattningar(d).skattningar,
    nivaer: (d.nivaer ?? []).map((n) => ({ namn: n.namn, slug: slug(R, n.namn) })),
    ...(d.plan?.versionsval?.versioner ? { versionsval: { versioner: d.plan.versionsval.versioner.map((v) => ({ namn: v.namn, slug: slug(R, v.namn), ...(v.veckor ? { veckor: v.veckor } : {}) })) }, ...(versionen ? { version: { namn: versionen.namn, slug: slug(R, versionen.namn), ...(versionen.veckor ? { veckor: versionen.veckor } : {}) } } : {}) } : {}),
    ...(versionen?.extraPass ? { extraPass: { rubrik: versionen.extraPass.rubrik, delar: s.faltetsDelar(versionen.extraPass.text ?? '')?.delar.map(({ tid, fas, vad }) => ({ tid, fas, vad })), fore: versionen.fore?.[0] } } : {}),
    ...(d.plan?.veckoval ? { veckoval: d.plan.veckoval } : {}), ...(d.plan?.taktval ? { taktval: d.plan.taktval } : {}), ...(d.plan?.foreVeckor ? { foreVeckor: d.plan.foreVeckor } : {}), ...(d.plan?.sistaRaden ? { sistaRaden: true } : {}),
    ...(d.plan?.atgard ? { atgard: d.plan.atgard } : {}), ...(d.plan?.valet ? { valet: d.plan.valet } : {}), ...(d.plan?.ovning ? { ovning: d.plan.ovning } : {}), ...(d.plan?.upprepa ? { upprepa: d.plan.upprepa } : {}),
    ...(d.plan?.stege ? { stege: true } : {}), ...(d.plan?.utanUpprepa ? { utanUpprepa: true } : {}), ...(lektioner.length ? { lektioner } : {}),
    // En serie vars kurser har egna planer: sidan visar bara valet av kurs (PlaneraKurser.astro).
    ...(d.plan?.versionsval && !d.plan.versionsval.versioner && d.lektionsbank ? { baraKursval: true } : {}),
  };
}

/** Metodens plan ur sidans data, som mpAv i src/scripts/planera.ts. */
export function stodetsMetodplan(R, u) {
  const { s } = R;
  const ut = s.metodplan({ grupp: u.grupp, tid: u.tid, period: u.period, progression: u.progression, uppfoljning: u.uppfoljning, plan: { passen: u.passen, ...(u.extraPass ? { extraPass: true } : {}), ...(u.veckoval?.forval ? { veckoval: { text: u.veckoval.text, mer: u.veckoval.mer, forval: u.veckoval.forval } } : {}), ...(u.taktval?.forval ? { taktval: { text: u.taktval.text, mer: u.taktval.mer, forval: u.taktval.forval } } : {}), ...(u.foreVeckor ? { foreVeckor: u.foreVeckor } : {}), ...(u.sistaRaden ? { sistaRaden: true } : {}), ...(u.versionsval ? { versionsval: { versioner: u.versionsval.versioner.map((v) => ({ namn: v.namn, ...(v.veckor ? { veckor: v.veckor } : {}) })) } } : {}) } });
  if (!ut.plan) throw new Error(`Metodens plan går inte att läsa: ${ut.fel.join(' ')}`);
  return { ...ut.plan, skattningar: u.skattningar ?? [] };
}

/** Det rötterna säger om metoden själv, innan någon plan är gjord. */
function stodetsMetod(R, d, u, mp) {
  const { s } = R;
  const rader = d.progression?.rader ?? [];
  return delar({
    metodplan: () => mp,
    enElev: () => s.arEnElev({ grupp: u.grupp }),
    passetsLangder: () => s.passetsLangder(mp.minuter),
    forvaldLangd: () => s.forvaldLangd(mp),
    stegensTakt: () => s.stegensTakt(rader),
    stegen: () => (u.progression?.rader ?? []).map((r) => `${r.vecka} · ${r.kort} · innehåll: ${s.stegetsInnehall(r)}${r.vidare ? ` · ${s.vidareMening(r.vidare)}` : ''}`),
    upprepa: () => [s.upprepaIVeckan(d.plan?.upprepa, rader.some((r) => r.vidare), true), s.upprepaIVeckan(d.plan?.upprepa, rader.some((r) => r.vidare), false)],
    uppfoljning: () => (u.uppfoljning.rader ?? []).map((r) => `${r.nar} · ${r.tid} · ${JSON.stringify(s.tolkaTid(r.tid))}${r.resultat ? ` · resultat: ${s.resultatetsDelar(r.resultat).map((x) => `${x}${s.delenArTal(x) ? ' (tal)' : ''}`).join(' | ')}` : ''}`),
    planensRader: () => (d.plan?.passen ?? []).map((p) => `${p.nar} · ${JSON.stringify(s.variantensNar(p.nar))}`),
    passetsDelar: () => (u.passet?.delar ?? []).map((x) => `${x.fas} ${s.delensTidI(x.tid, u.passet.delar)}`),
    delarIFoljd: () => s.delarIFoljd(u.passet?.delar ?? []),
    varianter: () => (d.tidsschema?.varianter ?? []).map((v) => s.variantensMening(v)),
    passetsDelnamn: () => s.passetsDelnamn(d),
    veckansPass: () => s.veckansPassFalt(d).map(({ del, f }) => { const x = s.faltetsDelar(f.text), sk = x ? null : s.faltetsSkillnader(f.text, s.passetsDelnamn(d)); return `${del}, ${f.rubrik}: ${x ? `${x.delar.length} delar${x.slag ? `, ${x.slag}` : ''}` : sk ? `det som skiljer, ${sk.texter.length + sk.iDelar.length + sk.ovrigt.length} rader${sk.slag ? `, ${sk.slag}` : ''}` : 'ingen text'}`; }),
    kursensVeckor: () => Object.fromEntries((s.versionernasNamn(d).length ? s.versionernasNamn(d) : [undefined]).map((v) => [v ?? 'metoden', Object.entries(s.kursensVeckodelar(d, v)).map(([vecka, x]) => `vecka ${vecka}: ${x.titel}`)])),
    texterna: () => ({ planens: s.planensTexter(d).length, visade: s.visadeTexter(d).length, summa: kort(s.visadeTexter(d)) }),
    skattningar: () => mp.skattningar.map((x) => `${x.namn} · ${x.vem} · rad ${x.rad}${x.skala ? ` · ${x.skala.fran} till ${x.skala.till} (${x.skala.steg.map((g) => `${s.stegetsSpann(g)} ${g.namn}`).join(', ')}) · gränser ${s.skattningensGranser(x).join(', ') || '–'}` : ''}${x.regler?.length ? ` · regler: ${x.regler.map((r) => `${s.regelnIOrd(r)} → rad ${r.rad}`).join('; ')}` : ''}${x.antal ? ` · räknar ${x.antal.map((a) => `${a.namn} (${a.mot})`).join(', ')}${x.fore !== undefined ? `, före på rad ${x.fore}` : ''} · regler: ${(x.antalsregler ?? []).map((r) => `${x.antal[r.antal]?.namn} ${s.regelnIOrd(r)}`).join('; ')}` : ''}${x.minuter ? ` · ${x.minuter} minuter` : ''}`),
    stodenForValen: () => Object.fromEntries(['nivaval', 'langdval', 'taktval', 'veckoval', 'lektionsval', 'versionsval'].filter((f) => d.plan?.[f]).map((f) => [f, JSON.stringify(s.stodetsPlats(d, d.plan[f].mer) ?? null)])),
    ord: () => s.vemsOrd(s.arEnElev({ grupp: u.grupp })).den,
    anledningar: () => s.AVSLUTETS_ANLEDNINGAR[s.arEnElev({ grupp: u.grupp }) ? 'enElev' : 'stodundervisning'].join(' | '),
  });
}

/** Följer en ny plan insatsen från början? Som foljerFranBorjan i planera.ts: metoden har en egen skattning av gruppen, eller läraren räknar något om en elev. */
export const foljerFranBorjan = (mp) => mp.skattningar.some((x) => (x.vem === 'gruppen' && !!x.skala) || (x.vem === 'eleven' && !!x.antal?.length));

/**
 * Ett fall i Planera insatsen: planen ur valen och allt lagren ovanför visar ur den, med samma indata till alla. Med o.oppet står
 * kopian av planens datum och lovknapparna som de är, och inte som kontrollsummor, så att uppgraderingsprovet kan säga vad i dem
 * som skiljer.
 */
async function stodetsFall(R, u, mp, f, o) {
  const { s, lagring, bygg, skatt } = R;
  const { idag } = f;
  // Som sidan när planen räknas (passensPlatser i src/scripts/planera.ts): det som fallet sparar om ett pass med passets nummer,
  // som en plan från före Planera 1.0, får passets plats, så att bilden också prövar att planen blir densamma.
  const { val, foljd } = s.medPassensPlatser(mp, f.val, s.rensaFoljd(f.foljd ?? {}));
  const folj = f.folj ?? foljerFranBorjan(mp);
  const namn = f.namn ?? '';
  // Som sidan (planenNu i src/scripts/planera.ts): uppföljningen står där resultaten är införda.
  const plan = s.medInfordaResultat(s.planera(mp, val), s.resultatensNycklar(foljd));
  const harElever = folj && foljd.elever.length > 0;
  const metodensNamn = u.version ? `${u.titel}, ${u.version.namn}` : u.titel;
  const minuter = val.minuter ?? s.passetsLangder(mp.minuter).forval;
  const nivaNamn = u.nivaer.find((n) => n.slug === val.niva)?.namn;
  const lektionen = (nr) => (u.lektioner ?? []).find((l) => l.nr === nr);
  const veckansLektion = (v) => (val.lektioner ?? [])[v.nr - 1] ?? 0;
  const veckornasLektioner = u.lektioner ? plan.veckor.map((v) => { const l = lektionen(veckansLektion(v)); return l ? { namn: l.namn, mal: l.mal } : null; }) : undefined;
  const valetsVarden = (u.valet?.falt ?? []).flatMap((n) => { const x = foljd.valet?.varden[n]; return x ? [[n, x]] : []; });
  const ovningsRaden = u.ovning ? s.ovningensRad(plan, foljd.valet, u.ovning, foljd.ovat) : '';
  const aktivtMal = val.mal || u.mal;
  const avslutad = () => s.insatsenAvslutad(plan.sistaPass, foljd.utvardering?.beslut, idag, foljd.oppen, s.planensSistaDag(plan), !!plan.slut);
  const info = { titel: metodensNamn, mal: aktivtMal, uppfoljning: u.uppfoljning.rader, ...(valetsVarden.length ? { valet: { varden: valetsVarden } } : {}), ...(ovningsRaden ? { ovning: ovningsRaden } : {}) };
  // Texten till åtgärdsprogrammet, med underlaget som atgardsunderlag i planera.ts.
  const lektionernasText = () => {
    if (!u.lektioner) return {};
    const grupper = [];
    let forra = 0;
    for (const v of plan.veckor) {
      const nr = veckansLektion(v), l = lektionen(nr), datum = s.veckansPass(plan, v).map((x) => x.datum);
      if (!l) { forra = 0; continue; }
      if (nr === forra && grupper.length) grupper[grupper.length - 1].datum.push(...datum); else grupper.push({ namn: l.namn, datum });
      forra = nr;
    }
    return { lektioner: grupper.filter((g) => g.datum.length), lektionerSedan: plan.veckor.some((v) => !lektionen(veckansLektion(v))) };
  };
  const atgardsunderlag = () => [{ titel: metodensNamn, undertitel: u.undertitel, ...(u.atgard ? { atgard: u.atgard } : {}), adress: u.adress, mal: u.mal, steg: (u.progression?.rader ?? []).map(s.stegetsInnehall), uppfoljning: u.uppfoljning.rader, nivaNamn, ...(valetsVarden.length ? { valet: { varden: valetsVarden } } : {}) }, plan, val,
    { minuter, folj, avstamning: foljd.avstamning, utvardering: foljd.utvardering, elever: s.elevernasNamn(foljd), pagar: !!plan.sistaPass && !avslutad(), ...(folj && foljd.gjorda.length ? { passen: s.bockadePass(plan, foljd.gjorda, idag) } : {}), ...lektionernasText(), ...(plan.extraDag ? { extraPass: { datum: plan.extraDag } } : {}), tidigareAvslut: foljd.tidigareAvslut, resultat: s.resultatensNycklar(foljd) }];
  // Passet som rutan och kalendern visar det (rollerFor, passetFor och passetIKalendern i planera.ts), med veckans fält ur
  // standardens rot (medVeckansFalt, K-879), och utan bankens post.
  const passetsMinuter = (p) => { const t = s.passetsTid(val, p); return t ? s.minuterAv(t[1]) - s.minuterAv(t[0]) : minuter; };
  const passetFor = (p) => s.passetsBeskrivning(s.medVeckansFalt(plan, mp, p, s.passetsVisadeRoller(plan, p, mp.passen, u.passet?.varianter).map((r) => u.passen[r]), u.veckansPass, u.passet?.varianter, passetsMinuter(p)), u.passet, s.passetsLage(plan, p, passetsMinuter(p)));
  const efterPasset = (b) => [...(b.efterForst ?? []).map(s.radText), b.tabell?.efter ?? '', u.passet?.efter && (!b.egenOrdning || b.delar.length) && !b.efterIstallet && !(b.tabell?.efter && !b.tabell.sida) ? u.passet.efter : ''].filter(Boolean);
  const passetsText = (p) => {
    const b = passetFor(p);
    const raderna = (t) => t.map((r) => s.mening(s.radText(r))).join(' ');
    const iDelarna = [...(b.foreForst ? [`${s.FORE_PASSET}: ${raderna(b.foreForst)}`] : []), ...b.delar.filter((x) => x.forst?.length || x.sist?.length).map((x) => `${x.fas}: ${raderna([...(x.forst ?? []), ...(x.sist ?? [])])}`)];
    return [[b.namn, ...b.texter.map((t) => (t.etikett ? `${t.etikett}: ${t.text}` : t.text))].filter(Boolean).map((t) => s.mening(t)).join(' '), b.delar.length ? `Passet: ${b.delar.map((x) => `${x.fas} ${s.delarnasTider(b.delar, s.passetsTid(val, p)).tidFor(x.tid)}`).join(', ')}.` : '', ...iDelarna, efterPasset(b).length ? `Efter passet: ${efterPasset(b).map((t) => s.mening(t)).join(' ')}` : ''].filter(Boolean).join('\n');
  };
  const passetBehover = (p) => { const b = passetFor(p); const tabellen = b.egenOrdning || s.delarIFoljd(b.delar) ? Math.max(0, ...b.delar.map((x) => s.minuterISpann(x.tid)?.till ?? 0)) : 0; return Math.max(tabellen, ...plan.uppfoljning.filter((x) => x.tillfallen.some((t) => t.datum === p.datum)).map((x) => mp.skattningar.find((y) => y.vem === 'eleverna' && y.rad === x.rad)?.minuter ?? 0)); };
  const sparad = () => lagring.sparadPlan({ id: 'bas001', val, foljd }, { id: u.id, titel: u.titel, uppdaterad: u.uppdaterad }, plan, { omrade: u.omrade, namn, folj, bockade: s.bockadePass(plan, foljd.gjorda, idag).gjorda });
  const sm = forsok(() => s.sammanstallning(plan, foljd, idag, veckornasLektioner));
  const etiketter = () => sm.veckor.map(s.veckansNamn);
  const pdfInfo = () => ({ ...(valetsVarden.length ? { valet: valetsVarden } : {}), ...(ovningsRaden ? { ovning: ovningsRaden } : {}), metod: metodensNamn, grupp: namn || undefined, niva: nivaNamn, mal: s.malText(aktivtMal), fragan: s.skattningsfragan(!harElever && !s.arEnElev({ grupp: u.grupp })), uppfoljning: u.uppfoljning.rader, ingress: u.ingress, undertitel: u.undertitel, insatsen: s.dokumentationsrader(...atgardsunderlag()) });
  const ut = delar({
    val: () => { const kod = s.kodaVal(val); const tillbaka = s.lasVal(`#${kod}`); return { lank: kod, sammaTillbaka: !!tillbaka && s.kodaVal(tillbaka.val) === kod, folj, namn }; },
    plan: () => planbild(plan, s.passetPa(plan, plan.slut)?.nr),
    laget: () => {
      const nasta = s.nastaPass(plan, idag), ob = s.nastaObockade(plan, idag, (p) => foljd.gjorda.includes(s.passetsDag(p))), v = s.veckanFor(plan, idag);
      return {
        veckan: v ? `${s.planveckansNamn(plan, v).Text}, gången ${s.gangen(plan, v)}, kort ${JSON.stringify(s.planveckansKort(plan, v))}` : null,
        nastaPass: nasta ? passrad(nasta) : null, nastaObockade: ob.pass ? passrad(ob.pass) : null, bockadeFore: ob.bockade.map((p) => p.nr),
        slut: s.insatsenSlut(plan.sistaPass, idag), avslutad: avslutad(), sistaDag: s.planensSistaDag(plan) ?? null, mitt: s.mittVeckan(plan, foljd.avstamning),
        avslutet: s.avslutetText(plan, !avslutad()), utvarderingen: s.utvarderingenText(plan, foljd.utvardering, !avslutad(), foljd.tidigareAvslut), uppehallet: s.uppehalletsText(plan, foljd.tidigareAvslut),
        dagar: s.dagarText(val, plan), planensDagar: s.planensDagar(val, plan.pass), minuter: s.minuterText(s.passensMinuter(val, minuter, plan)), hogstaPassnr: s.hogstaPassnr(plan),
        stegUtanfor: s.stegUtanfor(mp, plan), sistaInfort: s.sistaInfort(foljd, plan) ?? null,
        julen: s.julensText(s.julveckorna(plan.pass.map((p) => p.datum), idag), 'pass', 'under Lov'),
        lovveckorAttValja: s.lovveckornaAttValja(plan, val, s.mandagen(val.start), idag).length, forensFlytt: s.forensFlytt(plan, val, s.mandagen(val.start), 'Det du gör före första passet', idag),
      };
    },
    veckorna: () => plan.veckor.map((v) => {
      const rad = v.steg !== null && v.steg !== undefined ? u.progression?.rader[v.steg] : undefined;
      const upprepa = rad ? s.upprepaIVeckan(u.upprepa, (u.progression?.rader ?? []).some((r) => r.vidare), s.vidareProvasI(mp, plan, v, v.steg)) : null;
      const l = lektionen(veckansLektion(v));
      return `${s.planveckansNamn(plan, v).Text} · ${rad ? s.veckornaIPlanen(String(rad.kort), plan.borja) : 'utan steg'}${rad?.vidare && s.vidareProvasI(mp, plan, v, v.steg) ? ` · ${s.vidareMening(rad.vidare)}` : ''}${upprepa ? ` · tas om: ${upprepa.hela ? 'metodens regel' : 'planens mening och metodens'}` : ''}${s.allaPassInstallda(v) ? ' · alla pass inställda' : ''}${l ? ` · lektionen ${l.namn}` : ''} · ${s.skolveckansText(v.mandag)} · dagarna ${JSON.stringify(s.veckansDagar(plan, v))}${s.lovetLast(v.mandag, s.sistaInfort(foljd, plan)) ? ' · lovet låst' : ''}`;
    }),
    uppfoljning: () => ({ rader: plan.uppfoljning.map((x) => s.uppfoljningensRad(plan, info, x, s.resultatensNycklar(foljd))), medDatum: s.uppfoljningensRader(plan, info, s.resultatensNycklar(foljd)), tillfallen: s.uppfoljningensTillfallen(plan).map((t) => `${t.nyckel} · vecka ${t.vecka ?? '–'}`), iVeckan: s.uppfoljningenIVeckan(plan) }),
    // Passen som rutan visar dem, de med samma text ihop.
    passen: () => {
      const grupper = new Map();
      for (const p of plan.pass) { const b = passetFor(p), kp = s.kursensPassnummer(plan, mp.takt.min, p, mp.period.enhet === 'veckor' ? mp.period.max ?? mp.period.min : undefined); const t = `${passetsText(p)}${b.rubrik ? `\nRubrik: ${b.rubrik}` : ''}${b.utanDel.length ? `\nDelar som passet inte har: ${b.utanDel.join(', ')}` : ''}${b.tabell ? `\nTabell: ${b.tabell.namn}` : ''}${passetBehover(p) > passetsMinuter(p) ? `\nBehöver ${passetBehover(p)} minuter` : ''}`; grupper.set(t, [...(grupper.get(t) ?? []), `${p.nr}${kp !== null && kp !== p.nr ? ` (kursens ${kp})` : ''}`]); }
      return [...grupper].map(([t, nr]) => `pass ${nr.join(', ')}:\n${t}`);
    },
    atgardsprogrammet: () => s.dokumentationstext(...atgardsunderlag()).split('\n'),
    sammanstallning: () => {
      if (sm.fel) return sm;
      return {
        tal: `${sm.gjorda} av ${sm.planerade} pass bockade, ${sm.varit} har varit (${sm.gjordaVarit} av dem bockade), ${sm.installda} inställda, ${sm.helgdagar} på helgdagar (${sm.helgdagarKvar} kvar), slut ${sm.slut}, avslutad ${sm.avslutad}, mitt i ${sm.mitt ?? '–'}, veckornas medel ${sm.veckomedel ?? '–'}, ${sm.grupp ? 'gruppen' : 'eleverna'}${sm.narvaro ? ', närvaro' : ''}`,
        passen: s.passensRad(sm), passensLage: s.passensLage(sm),
        veckor: sm.veckor.map((v) => `${s.veckansNamn(v).text}: ${v.gjorda} av ${v.planerade} bockade, ${v.varit} har varit${v.installda ? `, ${v.installda} inställda` : ''}${v.helgdagar ? `, ${v.helgdagar} på helgdag` : ''}${v.skattning ? `, veckan gick ${v.skattning}` : ''}${v.not ? `, "${v.not}"` : ''}${v.lektion ? `, ${v.lektion}` : ''}`),
        elever: sm.elever.map((e) => `${e.namn}: ${s.riktningText(e)}${e.narvaro !== null ? ` · ${s.narvaronText(e, sm)} · ${s.narvaronKort(e, sm)} · ${s.prickarnasText(e)}` : ''} · mitt i ${s.skattningenMittI(sm, e)?.varde ?? '–'} · värden ${s.elevensVarden(sm, e).map((x) => x ?? '–').join(' ')} · har något ${s.elevenHarNagot(sm, e)}${s.elevensResultat(plan, e.resultat).length ? ` · ${s.elevensResultat(plan, e.resultat).map((t) => s.resultatText(plan, { ...info, uppfoljning: u.uppfoljning.rader }, t)).join(' | ')}` : ''}`),
        narvaron: sm.narvaro ? sm.elever.filter((e) => e.id !== s.GRUPPEN).map((e) => `${e.namn}: ${s.passensNarvaro(sm, e, foljd.franvaro).map((v) => v.map((x) => x[0]).join('')).join(' ')}`) : [],
        skattningar: sm.skattningar.map((sk) => ({ namn: sk.namn, varden: sk.varden.map((x) => x ?? '–').join(' '), galler: sk.galler.map((g) => g.join('+') || '–').join(' '), ...s.skattningensText(sm, sk, info), linjen: ritat(skatt.linjegraf(sk, sk.varden, etiketter(), { mitt: sm.mitt })), knappar: ritat(skatt.skalansKnappar(sk, plan.veckor[0]?.mandag ?? '', sk.varden[0])) })),
        ...(sm.rakningen ? { rakningen: { harNagot: s.rakningenHarNagot(sm.rakningen), ...s.rakningensText(sm.rakningen, etiketter()), jamforelse: s.rakningensJamforelse(sm.rakningen, etiketter()), lage: plan.veckor.map((_, i) => s.rakningensLage(sm.rakningen, i)), reglerna: sm.rakningen.regler.map((r) => s.rakningensRegel(sm.rakningen, r)), grafen: ritat(skatt.raknadGraf(sm.rakningen, etiketter(), { mitt: sm.mitt })), knappar: ritat(skatt.antalsknappar(sm.rakningen.serier[0]?.namn ?? '', plan.veckor[0]?.mandag ?? '', sm.rakningen.serier[0]?.varden[0], false)) } } : {}),
        lektionernasMal: s.lektionernasMal(sm),
        text: s.sammanstallningstext(info, plan, sm).split('\n'),
        elevernasText: Object.fromEntries(sm.elever.filter((e) => e.id !== s.GRUPPEN).slice(0, 2).map((e) => [e.id, s.elevtext(info, plan, sm, e.id)])),
      };
    },
    ...(u.valet || u.ovning ? { valet: () => ({ text: s.valetsText(valetsVarden), ovningensVeckor: u.ovning ? s.ovningensVeckor(plan, foljd.valet, u.ovning).map((v) => `${v.mandag}${v.efterLov ? ' efter lov' : ''}`) : [], rad: ovningsRaden }) } : {}),
    ...(u.lektioner ? { lektionerna: () => plan.veckor.map((v) => { const l = lektionen(veckansLektion(v)); const varden = Object.values(foljd.skattning?.[v.mandag] ?? {}); return `${s.planveckansNamn(plan, v).text}: ${l ? `${l.namn}, förslag ${JSON.stringify(s.lektionensForslag(varden, l.veckor, 1))}` : 'ingen lektion vald'}`; }) } : {}),
    // Passets text står i varje fall under passen. I kalendern står den hel i de fall som prövar hur kalendern skriver den
    // (helKalender), och annars som en kontrollsumma, så att bilden inte bär samma text en gång per pass och fall. Kalendern är
    // det som tar längst tid att räkna, så metodfuzz, som bara kör kärnfallen, räknar den i fallen som prövar den eller pdf:en.
    ...(o.fall === 'karna' && !f.helKalender && !f.pdf ? {} : { kalender: () => handelser(s.kalenderfil({ ...(plan.extraDag && u.extraPass ? { extraPass: { datum: plan.extraDag, text: [u.extraPass.rubrik, ...(u.extraPass.delar ?? []).map((x, _i, allaDelar) => `${x.fas} ${s.delensTidI(x.tid, allaDelar)}: ${x.vad}`), u.extraPass.delar?.length ? '' : u.extraPass.fore ?? ''].filter(Boolean).join('\n') } } : {}), titel: metodensNamn, ...(u.fore?.length ? { fore: u.fore.map(s.mening).join(' ') } : {}), uppfoljning: u.uppfoljning.rader, fokus: (u.progression?.rader ?? []).map((r) => r.fokus), passet: f.helKalender ? passetsText : (p) => `[passets text ${kort(passetsText(p))}]`, minuter: passetBehover, langd: passetsMinuter },
      plan, { id: 'bas001', lank: (v) => `https://niclasfohlin.se/stodundervisning/${u.id}/planera#p=bas001${v ? `&v=${v}` : ''}`, namn: namn || undefined, nu: new Date(), tider: val.tider, passtider: val.passtider, elever: foljd.elever, minuter, idag })) }),
    lagring: () => {
      const p = sparad(), status = lagring.statusAv(p, idag), lage = lagring.lageAv(p, idag);
      const fil = lagring.planfilen(p, s.PLANERA.version), last = lagring.lasPlanfil(JSON.parse(fil));
      return {
        status: lagring.STATUSNAMN[status], lage: lage.text, veckan: lage.vecka ?? null, namn: lagring.planensNamn(p), adress: lagring.planensAdress(p, lage.vecka), andrad: p.andrad, schema: o.oppet ? p.schema : kort(p.schema), bockade: p.bockade,
        filen: { namn: s.filnamnet('plan', { vem: namn, metod: u.id, datum: idag }), sammaInnehall: !!last && lagring.planensInnehall(last.plan) === lagring.planensInnehall(p), varningar: last?.varningar ?? ['filen gick inte att läsa'] },
        kalendern: s.filnamnet('kalender', { vem: namn, metod: u.id, datum: idag }), sammanstallningen: s.filnamnet('sammanstallning', { grupp: true, vem: namn, metod: u.id, datum: idag }),
        raden: ritat(bygg.lagesraden(status, lage.text)),
        lovknapparna: ((knappar) => (o.oppet ? knappar : kort(knappar.join(''))))(s.lovveckornaAttValja(plan, val, s.mandagen(val.start), idag).map((m) => bygg.lovknapp(m, new Set(val.lov ?? []), s.sistaInfort(foljd, plan), s.lovetsEtikett(plan, m)))),
      };
    },
  });
  if (f.pdf && o.pdf && !sm.fel) {
    ut.pdf = await forsokSedan(async () => {
      const elev = sm.elever.find((e) => e.id !== s.GRUPPEN);
      return { gruppen: pdfText(R, await R.pdf.gruppPdf(plan, sm, pdfInfo(), idag)), ...(elev ? { eleven: pdfText(R, await R.pdf.elevPdf(plan, sm, elev.id, pdfInfo(), idag, foljd.franvaro)) } : {}) };
    });
  }
  return ut;
}

const DAGAR_FOR = { 1: [3], 2: [2, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5] };

/** Fallen i Planera insatsen för en metod. karna: fallen som metodfuzz kör för varje variant. */
function stodetsFallen(R, u, mp, alla, d) {
  const { s } = R;
  const P = (val) => s.planera(mp, val);
  const bas = (o = {}) => ({ ...s.forval(mp, PLANERAD), ...o });
  const onsdagI = (plan, nr) => s.plusDagar(plan.veckor[Math.min(nr, plan.veckor.length) - 1]?.mandag ?? plan.start, 2);
  const passenTill = (plan, idag) => plan.pass.filter((p) => p.datum <= idag).map(s.passetsDag);
  const enElev = s.arEnElev({ grupp: u.grupp }), DEN = s.vemsOrd(enElev).Den;
  // Det läraren för in när insatsen följs: bockarna, skattningarna, veckans gång, resultaten och avstämningen, och det metoden
  // själv har: skattningen av gruppen, räkningen om en elev och det eleven väljer.
  const infort = (plan, idag, elever) => {
    const varit = plan.veckor.filter((v) => v.mandag <= idag);
    const egna = Object.fromEntries(mp.skattningar.flatMap((x) => {
      if (x.vem === 'gruppen' && x.skala) return [[x.namn, Object.fromEntries(varit.map((v, i) => [v.mandag, Math.max(x.skala.fran, Math.min(x.skala.till, x.skala.till - 2 - i))]))]];
      if (x.vem === 'eleven') return (x.antal ?? []).map((a, j) => [a.namn, { ...(x.fore !== undefined ? { [s.RAKNAS_FORE]: j ? 1 : 4 } : {}), ...Object.fromEntries(varit.map((v, i) => [v.mandag, j ? Math.min(3, i) : 5 + i])) }]);
      return [];
    }));
    const lankar = Object.fromEntries(mp.skattningar.filter((x) => x.vem === 'eleverna').map((x) => [x.namn, { formular: 'https://docs.google.com/forms/d/baslinje', sammanstallning: 'https://docs.google.com/spreadsheets/d/baslinje' }]));
    const varde = (rad, e) => { const n = s.resultatetsDelar(u.uppfoljning.rader[rad]?.resultat).length; return n > 1 ? Array.from({ length: n }, (_, i) => String(2 + i + e)).join('; ') : e ? '14 av 20' : '12'; };
    const ids = elever.length ? elever.map((e) => e.id) : [s.GRUPPEN];
    return {
      gjorda: passenTill(plan, idag), ...(elever.length ? { elever, narvaro: true, franvaro: plan.pass[2] ? { [s.passetsDag(plan.pass[2])]: [elever[1]?.id ?? elever[0].id] } : {}, borttagna: ['Dana'] } : {}),
      skattning: Object.fromEntries(varit.map((v, i) => [v.mandag, { ...Object.fromEntries(ids.map((id, j) => [id, j === 2 && i === 0 ? undefined : Math.min(5, j === 0 ? 2 + Math.floor(i / 2) : j === 1 ? 2 + (i % 2) : 3)]).filter(([, x]) => x !== undefined)), ...(elever.length && i === 0 ? { [s.GRUPPEN]: 3 } : {}) }])),
      vecka: Object.fromEntries(varit.slice(0, 2).map((v, i) => [v.mandag, i ? { varde: 4 } : { varde: 3, not: `${elever[1]?.namn ?? DEN} behöver mer tid. Går det bättre nästa vecka?` }])),
      resultat: Object.fromEntries(s.uppfoljningensTillfallen(plan).filter((t) => t.datum <= idag).map((t) => [t.nyckel, Object.fromEntries(ids.slice(0, 2).map((id, j) => [id, varde(t.rad, j)]))])),
      ...(s.mittVeckan(plan) && plan.veckor[s.mittVeckan(plan) - 1].mandag <= idag ? { avstamning: { beslut: 'justera', not: `${elever[0]?.namn ?? DEN} får mer tid i passets första del.` } } : {}),
      ...(Object.keys(egna).length ? { matt: egna } : {}), ...(Object.keys(lankar).length ? { lankar } : {}),
      ...(u.valet ? { valet: { varden: Object.fromEntries((u.valet.falt ?? []).slice(0, 2).map((n, i) => [n, i ? 'Soffan i kapprummet' : 'Handen på huvudet'])), fran: plan.veckor[0]?.mandag }, ovat: plan.veckor.slice(0, 2).flatMap((v, i) => (i ? [s.ovningensBock(v.mandag, 1)] : [s.ovningensBock(v.mandag, 1), s.ovningensBock(v.mandag, 2)])) } : {}),
    };
  };
  const ELEVER = (plan) => [{ id: 'a1', namn: 'Ali' }, { id: 'b2', namn: 'Bea' }, { id: 'c3', namn: 'Cem', ...(plan.veckor[1] ? { fran: s.veckansDagar(plan, plan.veckor[1]).fran } : {}) }];
  const avslutet = () => { const val = bas(), plan = P(val), sista = s.iDatumordning(plan.pass)[Math.max(0, Math.ceil(plan.pass.length / 2) - 1)]; return { val: { ...val, slut: sista.nr }, sista, plan }; };
  const fall = [
    { namn: 'forval', vad: 'Förvalet, dagen läraren gör planen', karna: true, helKalender: true, gor: () => ({ val: bas(), idag: PLANERAD }) },
    { namn: 'start-mandag', vad: 'Start måndag 2 november, onsdagen i vecka 2', gor: () => ({ val: bas({ start: '2026-11-02' }), idag: '2026-11-11' }) },
    { namn: 'start-onsdag', vad: 'Start onsdag 4 november, samma dag (S1)', gor: () => ({ val: bas({ start: '2026-11-04' }), idag: '2026-11-04' }) },
    { namn: 'start-lordag', vad: 'Start lördag 24 oktober, söndagen efter (S1, S18)', gor: () => ({ val: bas({ start: '2026-10-24' }), idag: '2026-10-25' }) },
    { namn: 'lov-mitt-i', vad: 'Planens tredje vecka är lov, onsdagen i lovet (S2)', karna: true, gor: () => { const val = bas(), v = P(val).veckor[Math.min(2, P(val).veckor.length - 1)]; return { val: { ...val, lov: [s.veckonyckel(v.mandag)] }, idag: s.plusDagar(v.mandag, 2) }; } },
    { namn: 'over-nyar-v53', vad: 'Start 7 december med vecka 52 och 53 som lov, 13 januari (S3)', gor: () => ({ val: bas({ start: '2026-12-07', lov: ['2026-52', '2026-53'] }), idag: '2027-01-13' }) },
    { namn: 'pask', vad: 'Start 22 mars 2027, över långfredagen och annandag påsk (S2)', gor: () => ({ val: bas({ start: '2027-03-22' }), idag: '2027-04-07' }) },
    { namn: 'upprepad-vecka', vad: 'Metodens vecka 2 tas om, onsdagen i den upprepade veckan (S4)', karna: true, gor: () => { const val = bas({ upprepa: [2] }); return { val, idag: onsdagI(P(val), 3) }; } },
    { namn: 'flyttat-installt-tider', vad: 'Ett flyttat pass med egen tid, ett inställt pass och olika tider olika dagar (S5, S8)', karna: true, helKalender: true, gor: () => {
      const val = bas(), plan = P(val), v2 = plan.veckor[Math.min(1, plan.veckor.length - 1)], v3 = plan.veckor[Math.min(2, plan.veckor.length - 1)];
      const flyttas = s.veckansPass(plan, v2)[0], upptagna = new Set(plan.pass.map((p) => p.datum));
      const ny = flyttas ? [0, 1, 2, 3, 4].map((i) => s.plusDagar(v2.mandag, i)).find((x) => !upptagna.has(x) && !s.helgdag(x)) : undefined;
      const stryks = s.veckansPass(plan, v3).filter((p) => p !== flyttas).at(-1);
      return { val: { ...val, ...(flyttas && ny ? { flytta: { [flyttas.datum]: ny }, passtider: { [flyttas.datum]: ['08:00', '08:45', flyttas.nr] } } : {}), ...(stryks ? { stryk: [stryks.datum] } : {}), tider: Object.fromEntries(val.dagar.slice(0, Math.max(1, val.dagar.length - 1)).map((x, i) => [x, i ? ['13:00', '13:40'] : ['09:20', '10:00']])) }, idag: s.plusDagar(v2.mandag, 4) };
    } },
    { namn: 'byte-av-dagar', vad: 'Dagarna byts från första passet i vecka 3 (S27)', karna: true, gor: () => { const val = bas(), plan = P(val), v = plan.veckor[Math.min(2, plan.veckor.length - 1)], fran = s.veckansPass(plan, v)[0]?.datum ?? v.mandag; return { val: s.bytDagar(val, [...new Set(val.dagar.map((x) => (x % 5) + 1))].sort(), fran, plan), idag: fran }; } },
    ...(mp.takt.max > mp.takt.min ? [{ namn: 'flest-dagar', vad: `Metodens flesta pass i veckan, ${mp.takt.max}`, gor: () => ({ val: bas({ dagar: DAGAR_FOR[Math.min(5, mp.takt.max)] }), idag: '2026-11-11' }) }] : []),
    ...(mp.period.enhet === 'veckor' && mp.period.min !== s.forvaldLangd(mp) ? [{ namn: 'period-kortast', vad: `Metodens kortaste period, ${mp.period.min} veckor`, gor: () => ({ val: bas({ langd: mp.period.min }), idag: '2026-11-11' }) }] : []),
    ...(mp.period.enhet === 'veckor' && mp.period.max !== undefined && mp.period.max !== s.forvaldLangd(mp) ? [{ namn: 'period-langst', vad: `Metodens längsta period, ${mp.period.max} veckor`, gor: () => ({ val: bas({ langd: mp.period.max }), idag: '2026-11-11' }) }] : []),
    { namn: 'avslut-tidigare', vad: 'Insatsen avslutas med det mittersta passet, dagen efter (S23, S24)', karna: true, gor: () => { const a = avslutet(); return { val: a.val, folj: true, foljd: { gjorda: passenTill(a.plan, a.sista.datum), utvardering: { beslut: 'avsluta', not: `${DEN} har nått målet` } }, idag: s.plusDagar(a.sista.datum, 1) }; } },
    { namn: 'avslut-angrat', vad: 'Ångra avslutet, som sidan gör det: slutet bort, beslutet bort och meningen kvar (S24)', gor: () => {
      const a = avslutet(), idag = s.plusDagar(a.sista.datum, 1), { slut: _slut, ...val } = a.val, ny = P(val);
      const foljd = { gjorda: passenTill(a.plan, a.sista.datum), utvardering: { not: `${DEN} har nått målet` } };
      return { val, folj: true, foljd: { ...foljd, ...(ny.sistaPass && s.insatsenAvslutad(ny.sistaPass, undefined, idag, undefined, s.planensSistaDag(ny), !!ny.slut) ? { oppen: ny.sistaPass } : {}) }, idag };
    } },
    { namn: 'efter-insatsen', vad: 'Tre dagar efter sista passet, utvärderingen återstår (S19)', gor: () => { const val = bas(), plan = P(val), idag = s.plusDagar(plan.sistaPass, 3); return { val, folj: true, foljd: { gjorda: passenTill(plan, idag) }, idag }; } },
    { namn: 'avslutad-av-sig-sjalv', vad: 'Fjorton dagar efter planens sista dag, dagen då planen avslutas av sig själv (S25)', gor: () => { const val = bas(), plan = P(val), idag = s.plusDagar(s.planensSistaDag(plan), 14); return { val, folj: true, foljd: infort(plan, idag, []), idag }; } },
    { namn: 'forlangning', vad: 'Förlängd med två veckor tre dagar efter sista passet (S19)', gor: () => { const val = bas(), plan = P(val), idag = s.plusDagar(plan.sistaPass, 3); return { val: s.forlangdaVal(mp, val, 2, idag), folj: true, foljd: { gjorda: passenTill(plan, idag), utvardering: { beslut: 'forlang' } }, idag }; } },
    { namn: 'forlangning-efter-avslut', vad: 'Avslutad i förtid och förlängd med två veckor tio dagar senare, med uppehållet (S19, S23)', karna: true, gor: () => { const a = avslutet(), idag = s.plusDagar(a.sista.datum, 10); return { val: s.forlangdaVal(mp, a.val, 2, idag), folj: true, foljd: { gjorda: passenTill(a.plan, a.sista.datum), utvardering: { beslut: 'forlang' }, tidigareAvslut: [{ pass: a.val.slut, not: `${DEN} har nått målet` }] }, idag }; } },
    { namn: 'folj-gruppen', vad: 'Följ insatsen utan elevlista: bockar, gruppens skattning, veckans gång, resultat och metodens egna skattningar (S31, S35, S36)', karna: true, pdf: true, gor: () => { const val = bas(), plan = P(val), idag = onsdagI(plan, (s.mittVeckan(plan) ?? 2) + 1); return { val, folj: true, foljd: infort(plan, idag, []), idag }; } },
    ...(enElev ? [] : [{ namn: 'folj-elever', vad: 'Följ insatsen med tre elever, en som kom till i vecka 2: skattningar, bockar, närvaro, kommentarer, resultat, avstämning, eget mål och gruppens namn (S21, S30)', karna: true, pdf: true, gor: () => { const val = bas({ mal: 'läsa faktatexter och visa ledtråden' }), plan = P(val), idag = onsdagI(plan, (s.mittVeckan(plan) ?? 2) + 1); return { val, folj: true, namn: 'Läsgrupp 2B, fredag', foljd: infort(plan, idag, ELEVER(plan)), idag }; } }]),
    ...(u.nivaer.length >= 2 ? [{ namn: `niva-${u.nivaer[1].slug}`, vad: `Nivån ${u.nivaer[1].namn} (S29)`, karna: true, gor: () => ({ val: bas({ niva: u.nivaer[1].slug }), idag: '2026-11-11' }) }] : []),
    ...s.passetsLangder(mp.minuter).langder.map((n, i) => ({ namn: `langd-${n}`, vad: `Passets längd ${n} minuter (S33)`, karna: i === 0, gor: () => ({ val: bas({ minuter: n }), idag: '2026-11-11' }) })),
    ...(u.stege ? [{ namn: 'stege-borja-3', vad: 'Gruppen börjar på metodens vecka 3 (S6)', karna: true, helKalender: true, gor: () => { const borja = Math.min(3, Math.max(2, mp.steg.filter((x) => !x.efter).length)); return { val: bas({ borja, langd: s.forvaldLangd(mp, borja) }), idag: '2026-11-11' }; } }] : []),
    ...(u.lektioner ? [{ namn: 'lektionsval', vad: 'En serie: ingångens lektion två veckor och sedan nästa, med skattningar mot lektionens mål', karna: true, pdf: true, gor: () => {
      const val = bas(), plan = P(val), idag = onsdagI(plan, 4), forsta = u.lektioner.find((l) => l.nr === (d.plan?.lektionsval?.ingangar?.[0]?.lektion ?? u.lektioner[0].nr)) ?? u.lektioner[0], nasta = u.lektioner.find((l) => l.nr > forsta.nr) ?? forsta;
      return { val: { ...val, lektioner: plan.veckor.map((_, i) => (i < 2 ? forsta.nr : i < 4 ? nasta.nr : 0)) }, folj: true, foljd: infort(plan, idag, ELEVER(plan)), idag };
    } }] : []),
  ];
  return fall;
}

/**
 * En metod i Planera insatsen: bildens huvud med metoden, och posterna i ordning, ett fall eller ett fel i en version, i
 * metoden och i varje version.
 */
function stodetsPoster(R, id, d, alla, o) {
  const { s } = R;
  const bild = { typ: BILDENS_TYP, metod: id, samling: 'stodundervisning', lager: SAMLINGAR.stodundervisning.lager, titel: d?.titel ?? '' };
  bild.sparrar = forsok(() => sparrarna(R, 'stodundervisning', id, d));
  const grund = forsok(() => { const u = stodetsUnderlag(R, id, d, alla); return { u, mp: stodetsMetodplan(R, u) }; });
  if (grund.fel) return { bild: { ...bild, metoden: grund, fall: {} }, poster: [] };
  bild.metoden = stodetsMetod(R, d, grund.u, grund.mp);
  if (grund.u.baraKursval) bild.sidan = 'Sidan visar bara valet av kurs (PlaneraKurser.astro); fallen räknas ändå, som i planprovet.';
  // Varje version är en egen plan på sidan (versionensData i planera.ts): metodens fall i den första, och förvalet och ett följt fall i de andra.
  const versioner = d.plan?.versionsval?.versioner ?? [];
  const omgangar = versioner.length ? versioner.map((v, i) => ({ v, i })) : [{ v: undefined, i: 0 }];
  bild.fall = {};
  const poster = [];
  for (const { v, i } of omgangar) {
    const g = v ? forsok(() => { const u = stodetsUnderlag(R, id, d, alla, v.namn); return { u, mp: stodetsMetodplan(R, u) }; }) : grund;
    const led = v ? `version-${slug(R, v.namn)}/` : '';
    if (g.fel) { poster.push({ nyckel: `${led}metoden`, fel: g }); continue; }
    const fallen = forsok(() => stodetsFallen(R, g.u, g.mp, alla, d).filter((f) => (o.fall === 'karna' ? f.karna : true) && (i === 0 || ['forval', 'folj-gruppen', 'folj-elever', 'upprepad-vecka'].includes(f.namn))));
    if (fallen.fel) { poster.push({ nyckel: `${led}fallen`, fel: fallen }); continue; }
    for (const f of fallen) {
      // En version som bestämmer veckorna har alltid sina veckor (tillVersionen i planera.ts), och valet bär versionen.
      const gor = () => { const x = f.gor(); return v ? { ...x, val: { ...x.val, version: g.u.version.slug, ...(g.u.version.veckor ? { langd: g.u.version.veckor } : {}) } } : x; };
      poster.push({ nyckel: `${led}${f.namn}`, vad: f.vad, g, gor, pdf: f.pdf, helKalender: f.helKalender });
    }
  }
  return { bild, poster };
}

// ---------- Lär dig metoden ----------

/**
 * Sidans data ur metodens fil, det som larDigDataFor i src/lib/lardig.ts ger sidan, för de fält som rötterna läser: tiden,
 * perioden, stegen, uppföljningen, lärarens skattningar, planens rader, rutinerna, startens namn, mötets frågor och lagret.
 */
export function larDigetsUnderlag(R, id, d, variant) {
  const { s } = R;
  const strang = (x) => (typeof x === 'string' ? x : '');
  const lagret = s.lagretAv(d, R.lagret[id]);
  const mote = s.arbetslagetsMoten(d)?.moten.find((x) => x.id === 'mote-2');
  return {
    id, titel: d.titel, uppdaterad: s.dagAv(d.uppdaterad), forstaLektionen: s.forstaLektionensForm(d).namn, startNamn: s.planensStart(d, variant), ...(s.forstaHelaLektionen(d) ? { forstaHela: s.forstaHelaLektionen(d) } : {}), tid: d.tid, period: d.period,
    progression: { rader: s.somLista(d.progression?.rader).map((r) => ({ vecka: String(r?.vecka ?? ''), rubrik: strang(r?.rubrik), ...(r?.led ? { led: strang(r.led) } : {}), fokus: strang(r?.fokus) || undefined, eleverna: strang(r?.eleverna) || undefined, roll: strang(r?.roll) || undefined, vidare: strang(r?.vidare) || undefined, fraga: strang(r?.fraga) || undefined })) },
    uppfoljning: { rader: s.somLista(d.uppfoljning?.rader).map((r) => ({ ...(r?.id ? { id: String(r.id) } : {}), nar: strang(r?.nar), tid: strang(r?.tid), vad: strang(r?.vad) })) },
    skattningar: s.somLista(d.plan?.skattningar).filter((x) => x?.vem === 'lararen').map((x) => ({ namn: strang(x.namn), vem: 'lararen', rad: strang(x.rad), ...(x.text ? { text: strang(x.text) } : {}), skala: { fran: Number(x.skala?.fran), till: Number(x.skala?.till) }, regler: s.somLista(x.regler).map((r) => ({ om: strang(r?.om), rad: strang(r?.rad) })) })),
    passen: s.somLista(d.plan?.passen).map((p) => ({ nar: strang(p?.nar), ...(p?.kort ? { kort: strang(p.kort) } : {}), text: strang(p?.text) })),
    ...(d.plan?.utanUpprepa === true ? { utanUpprepa: true } : {}),
    rutiner: s.somLista(d.rutiner?.rader).map((r) => ({ namn: strang(r?.namn), vecka: Number(r?.vecka) })),
    reflektera: mote?.fragor ?? [],
    lasvag: s.lasvagen(d),
    ...(lagret ? { lagret } : {}),
  };
}

/** Ett fall i Lär dig metoden: planen ur valen, lärarens veckor, läget, veckan, sammanställningen, lagringen och pdf:en. */
async function larDigetsFall(R, data, mp, f, o) {
  const { s, lagring, bygg, skatt } = R;
  const { idag } = f;
  const skapad = f.skapad ?? PLANERAD;
  const foljd = s.rensaFoljd(f.foljd ?? {});
  const rader = data.uppfoljning.rader;
  // Planen med veckan Mitt i låst när den har börjat, som planen() i lardig.ts.
  let val = f.val, plan = s.planera(mp, val);
  const mitt = val.mitt ? undefined : s.larDigetsMittLast(plan, idag);
  if (mitt) { val = { ...val, mitt }; plan = s.planera(mp, val); }
  const st = s.larDigetsSteg(plan);
  const stegRad = (v) => { const r = st.rad(v); return r !== null ? data.progression.rader[r] : undefined; };
  const rubrikerna = data.progression.rader.map((r) => s.veckansRubrik(r, { vecka: false, nummer: false }));
  const sm = forsok(() => s.larDigSammanstallning(plan, val, foljd, idag));
  const minuter = val.minuter ?? data.lagret?.minuter ?? 0;
  const veckansStallen = (v) => { const l = data.lagret, rad = v.efter ? undefined : stegRad(v); return rad ? l.veckor[rad.vecka] ?? [] : [...l.stallen.map((x) => x.namn), ...l.grepp]; };
  const uppfNar = (rad, datum) => { const nar = s.veckornaMedDatum(rader[rad].nar, plan); return nar === rader[rad].nar ? `${nar}, ${datum}` : nar; };
  const sparad = () => lagring.sparadPlan({ id: 'bas001', val, foljd }, { id: data.id, titel: data.titel, uppdaterad: data.uppdaterad }, plan, { samling: 'metoder', namn: '', folj: true, skapad, bockade: 0 });
  const ut = delar({
    val: () => { const kod = s.kodaVal(val); const tillbaka = s.lasVal(`#${kod}`); return { lank: kod, sammaTillbaka: !!tillbaka && s.kodaVal(tillbaka.val) === kod }; },
    plan: () => planbild(plan),
    laget: () => {
      const forsta = s.forstaLektionen(plan), l = s.larDigetsLagetFor(plan, idag, !!foljd.avslut), dagar = forsta ? s.dagarMellan(skapad, forsta) : 0, ob = foljd.avslut ? null : s.obesvaradVecka(plan, foljd, idag, skapad);
      return {
        fas: l.fas, vecka: l.vecka, lage: l.lage, nu: s.larDigetsNu(plan, s.larDigetsVeckor(plan, val, foljd, idag), idag),
        forstaLektionen: forsta, mening: forsta ? s.forstaLektionensMening(data.startNamn, forsta, idag, plan.veckor[0]?.mandag) : '', fore: forsta ? s.forensMening(skapad, forsta, idag) : '', foreTid: s.periodensText(dagar),
        steg: `${st.antal} steg`, mitt: s.larDigetsMitt(plan), mittLast: s.larDigetsMittLast(plan, idag) ?? null, obesvarad: ob ? `${s.planveckansNamn(plan, ob).text}, steg ${st.nummer(ob)}` : null,
        spann: JSON.stringify(s.larDigetsSpann(plan, foljd)), sistaInfort: s.sistaInfort(foljd, plan) ?? null, takt: s.efterStegensTakt(),
        julen: s.julensText(s.julveckorna(plan.pass.map((p) => p.datum), idag), 'lektioner', 'under När du börjar'),
        lovveckorAttValja: s.lovveckornaAttValja(plan, val, s.mandagen(val.start), idag).length, forensFlytt: s.forensFlytt(plan, val, s.mandagen(val.start), 'Det du gör före start', idag),
      };
    },
    veckorna: () => s.larDigetsVeckor(plan, val, foljd, idag).map((v) => {
      const pv = v.efter ? undefined : plan.veckor[v.nr - 1];
      const passen = pv ? mp.passen.filter((x) => s.veckansPass(plan, pv).some((p) => s.passetTraffas(x.nar, s.passetsLage(plan, p)))).map((x) => data.passen[x.rad]) : [];
      const egna = new Set(mp.skattningar.map((x) => x.rad));
      const veckans = pv ? plan.uppfoljning.filter((x) => !egna.has(x.rad) && x.typ !== 'villkor' && x.typ !== 'lopande' && x.tillfallen.some((t) => t.vecka === v.nr)) : [];
      const svar = foljd.gick?.[v.mandag];
      return [
        `${v.namn.Text} · ${v.efter ? 'efter stegen' : `steg ${st.nummer(v)} av ${st.antal}${st.sista(v) ? ' (sista)' : ''}, ${rubrikerna[st.rad(v)] ?? ''}${v.gang ? ', en vecka till' : ''}`}`,
        pv ? `Gick det? ${s.fragarGickDet(plan, pv) ? `frågas: ${stegRad(pv)?.fraga ?? ''}` : `frågas i ${s.planveckansNamn(plan, s.stegetsSistaVecka(plan, pv) ?? pv).text}`}${svar ? ` · svar: ${s.gickDetSvaret(stegRad(pv)?.fraga, svar)} ${s.gickDetsFoljd(plan, v.mandag, svar, rubrikerna, s.harInfortEfter(foljd, v.mandag, plan), !!data.utanUpprepa)}` : ''}` : '',
        passen.length ? `Planens rader: ${passen.map((p) => s.passetsEtikett(p, data.startNamn)).join(' | ')}` : '',
        veckans.length ? `Uppföljning: ${veckans.map((x) => uppfNar(x.rad, x.typ === 'vecka' || x.typ === 'intervall' || x.typ === 'sista-veckan' ? s.skolveckansText(v.mandag) : s.dagText(x.tillfallen.find((t) => t.vecka === v.nr).datum))).join(' | ')}` : '',
        data.lagret && veckansStallen(v).length ? (() => {
          const sk = s.lagretsSkala({ ...data.lagret, minuter }, veckansStallen(v)), forra = !v.efter && v.nr > 1 ? plan.veckor[v.nr - 2] : undefined;
          const nya = forra ? s.lagretsNya(data.lagret, stegRad(v)?.vecka, stegRad(forra)?.vecka) : [];
          const rutiner = v.efter ? [] : s.lagretsRutiner(data.lagret, s.stegetsRutiner(data.rutiner, stegRad(v)?.vecka));
          return `Din lektion: ${sk.stallen.map((x) => `${x.namn}${nya.includes(x.namn) ? ' (ny)' : ''}, ${s.stalletsTid(x)}`).join('; ')}${sk.grepp.length ? ` · grepp: ${sk.grepp.join(', ')}` : ''}${rutiner.length ? ` · rutiner: ${rutiner.map((r) => `${r.namn} i ${r.stalle}`).join(', ')}` : ''} · ${s.lagretsMening(sk, minuter, v.efter ? '' : 'veckans')} · skalan ${kort(s.lagretsSkalaHtml(sk.skala))} · ${s.inlagdaFragan(veckansStallen(v), { grepp: sk.grepp.length > 0 && !sk.stallen.length })}`;
        })() : '',
      ].filter(Boolean).join('\n');
    }),
    uppfoljning: () => ({
      fore: s.uppfoljningIDatumordning(plan.uppfoljning.filter((x) => x.typ === 'fore' && x.tillfallen.length)).map((x) => `${s.skolveckanHarVarit(s.mandagen(x.tillfallen[0].datum), idag) ? s.veckornaMedDatum(rader[x.rad].nar, plan) : uppfNar(x.rad, s.skolveckansText(s.mandagen(x.tillfallen[0].datum)))}: ${s.veckornaMedDatum(rader[x.rad].vad, plan)}`),
      efter: s.uppfoljningIDatumordning(plan.uppfoljning.filter((x) => x.typ === 'efter' && x.tillfallen.length)).map((x) => `${uppfNar(x.rad, s.skolveckansText(s.mandagen(x.tillfallen[0].datum)))}: ${s.veckornaMedDatum(rader[x.rad].vad, plan)}`),
      lasvag: `${data.lasvag.delar.map((x) => x.namn).join(', ')}, ${data.lasvag.minuter} minuter`,
    }),
    sammanstallning: () => {
      if (sm.fel) return sm;
      return {
        tal: `fas ${sm.fas}, nu ${sm.nu ?? '–'}, dag ${sm.dag}, mål "${sm.mal}", har något ${sm.harNagot}`,
        stegen: sm.stegen.map((x) => s.stegetsRad(x, rubrikerna)), kvar: s.larDigetsKvar(sm, rubrikerna), lov: s.lovetsText(sm.lov), spann: sm.spann ? s.datumspann(sm.spann.fran, sm.spann.till) : '',
        axel: sm.axel.map((x) => x.text).join(' | '),
        linjer: sm.linjer.map((l, j) => ({ namn: l.namn, varden: l.varden.map((x) => x ?? '–').join(' '), galler: l.galler.map((g) => g.join('+') || '–').join(' '), ritas: s.linjenRitas(l), gransen: s.granslinjensText(l.regler), andar: (() => { const a = s.skalansAndar(l.namn, j); return a ? s.skalansAndarText(l.skala, a) : ''; })(), regler: s.larDigetsRegler({ ...sm, linjer: [l] }).map((x) => x.text), grafen: ritat(skatt.linjegraf({ namn: l.namn, skala: l.skala, regler: l.regler }, l.varden, sm.axel, { undan: true, vidgas: true })), knappar: ritat(skatt.skalansKnappar({ namn: l.namn, skala: l.skala, regler: l.regler }, plan.veckor[0]?.mandag ?? '', l.varden[0])) })),
        kommenterade: sm.kommenterade.map((w) => `${w.namn.text}: ${w.gick ? s.gickDetSvaret(stegRad(w)?.fraga, w.gick) : ''} ${w.kommentar ?? ''} ${w.noter.map((n) => `${n.namn}: ${n.text}`).join(' | ')}`.replace(/\s+/g, ' ').trim()),
        klasserna: `${sm.klassernasRubrik}: ${sm.klasserna}`, klassernasSkala: s.klassernasSkalaText(),
        klasstabell: sm.klasstabell.rader.map((r) => `${r.etikett}: ${r.varden.map((x) => x ?? '–').join(' ')} · snitt ${r.snitt === null ? '–' : s.decimal(r.snitt)}`),
        stallentabell: sm.stallentabell.rader.map((r) => `${r.etikett}: ${r.ja.map((x) => (x ? 'Ja' : '–')).join(' ')}`),
        mitt: sm.mitt ? `${s.planveckansNamn(plan, plan.veckor[sm.mitt.nr - 1]).text}${sm.mitt.klass ? ` · ${s.mittIText(sm.mitt.klass)} ${s.mittIFragan(sm.mitt.klass.namn)}` : ''}` : null,
        mittSvar: sm.mittSvar.map((x) => `${x.namn}: ${x.text}${x.hittills ? ` (${x.hittills})` : ''}`),
        avslut: sm.avslut ? s.larDigetsAvslutText(sm.avslut) : '', gransen: s.SKATTNINGARNAS_GRANS,
      };
    },
    lagring: () => {
      const p = sparad(), status = lagring.statusAv(p, idag), lage = lagring.lageAv(p, idag);
      const fil = lagring.planfilen(p, s.PLANERA.version), last = lagring.lasPlanfil(JSON.parse(fil));
      return {
        status: lagring.STATUSNAMN[status], lage: lage.text, veckan: lage.vecka ?? null, namn: lagring.planensNamn(p), adress: lagring.planensAdress(p), schema: o.oppet ? p.schema : kort(p.schema),
        filen: { namn: s.filnamnet('plan', { samling: 'metoder', metod: data.id, datum: idag }), sammaInnehall: !!last && lagring.planensInnehall(last.plan) === lagring.planensInnehall(p), varningar: last?.varningar ?? ['filen gick inte att läsa'] },
        sammanstallningen: s.filnamnet('sammanstallning', { samling: 'metoder', metod: data.id, datum: idag }),
        raden: ritat(bygg.lagesraden(status, lage.text)),
      };
    },
  });
  if (f.pdf && o.pdf && !sm.fel) {
    ut.pdf = await forsokSedan(async () => {
      if (!R.ldpdf.larDigPdf) return `src/scripts/lardigpdf.ts gick inte att läsa in: ${R.ldpdf.fel}`;
      return pdfText(R, await R.ldpdf.larDigPdf(sm, { metod: data.titel, ...(f.variant ? { variant: f.variant } : {}), steg: rubrikerna, fragor: data.progression.rader.map((r) => r.fraga ?? ''), reflektera: data.reflektera, uppfoljning: rader }, idag));
    });
  }
  return ut;
}

/** Fallen i Lär dig metoden för en metod eller en variant av den. */
function larDigetsFallen(R, data, mp) {
  const { s } = R;
  const P = (val) => s.planera(mp, val);
  const forval = () => s.larDigetsForval(mp, PLANERAD);
  const start = (dag, o = {}) => ({ ...s.larDigetsStart(forval(), dag), ...o });
  const onsdagI = (plan, nr) => s.plusDagar(plan.veckor[Math.min(nr, plan.veckor.length) - 1]?.mandag ?? plan.start, 2);
  const KLASSER = [{ id: 'k1', namn: '7A' }, { id: 'k2', namn: '7B' }, { id: 'k3', namn: '9C', borta: true }];
  // Det läraren för in: de två skattningarna, klassernas, kommentarerna, Gick det?, checklistan, svaret Mitt i och i ett lager svaren i stunden.
  const infort = (plan, val, idag) => {
    const varit = plan.veckor.filter((v) => v.mandag <= idag);
    return {
      klasser: KLASSER, bockat: [0, 2],
      matt: Object.fromEntries(mp.skattningar.map((x, j) => [x.namn, Object.fromEntries(varit.map((v, i) => [v.mandag, j ? Math.min(10, 4 + i) : Math.max(1, 4 - (i % 2))]))])),
      klassvarden: Object.fromEntries(varit.map((v, i) => [v.mandag, { k1: Math.min(5, 3 + (i % 2)), k2: Math.max(1, 3 - (i % 3)), ...(i === 0 ? { k3: 2 } : {}) }])),
      kommentar: Object.fromEntries(varit.slice(0, 2).map((v, i) => [v.mandag, i ? 'Signalen sitter i 7A.' : 'Det tog längre tid än jag trodde.'])),
      noter: varit[0] ? { [varit[0].mandag]: { k1: 'Lugnt.', k2: 'Stökigt efter lunchen.' } } : {},
      gick: Object.fromEntries(varit.filter((v) => s.fragarGickDet(plan, v) && s.skolveckanHarVarit(v.mandag, idag)).map((v) => [v.mandag, 'ja'])),
      ...(data.lagret ? { inlagt: Object.fromEntries(varit.map((v, i) => [v.mandag, i ? { k1: true, k2: true } : { [s.MINA_LEKTIONER.id]: true }])) } : {}),
      ...(s.larDigetsMitt(plan) && plan.veckor[s.larDigetsMitt(plan) - 1].mandag <= idag ? { mittI: { k2: 'Jag börjar lektionen i 7B med rutinen.' } } : {}),
    };
  };
  return [
    { namn: 'forval', vad: 'Förvalet, dagen läraren gör planen: Före', karna: true, gor: () => ({ val: forval(), idag: PLANERAD }) },
    { namn: 'start-mandag', vad: 'Första lektionen måndag 2 november, onsdagen i vecka 2', gor: () => ({ val: start('2026-11-02'), idag: '2026-11-11' }) },
    { namn: 'start-onsdag', vad: 'Första lektionen onsdag 4 november, samma dag', gor: () => ({ val: start('2026-11-04'), idag: '2026-11-04' }) },
    { namn: 'start-lordag', vad: 'Första lektionen vald till lördag 24 oktober, söndagen efter', gor: () => ({ val: start('2026-10-24'), idag: '2026-10-25' }) },
    { namn: 'lov-mitt-i', vad: 'Planens tredje vecka är lov, onsdagen i lovet', karna: true, gor: () => { const val = start('2026-11-02'), v = P(val).veckor[Math.min(2, P(val).veckor.length - 1)]; return { val: { ...val, lov: [s.veckonyckel(v.mandag)] }, idag: s.plusDagar(v.mandag, 2) }; } },
    { namn: 'over-nyar-v53', vad: 'Första lektionen 7 december med vecka 52 och 53 som lov, 13 januari', gor: () => ({ val: start('2026-12-07', { lov: ['2026-52', '2026-53'] }), idag: '2027-01-13' }) },
    { namn: 'ett-steg-till', vad: 'Inte än i vecka 2 ger steget en vecka till (svaraGickDet), onsdagen i den veckan', karna: true, gor: () => {
      const val = start('2026-11-02'), plan = P(val), v = plan.veckor[Math.min(1, plan.veckor.length - 1)], r = s.svaraGickDet(plan, val, {}, v.mandag, 'inte', { utanUpprepa: !!data.utanUpprepa });
      return { val: r.val, foljd: { gick: r.gick }, idag: s.plusDagar(v.mandag, 9) };
    } },
    { namn: 'steget-forlangt-och-tillbaka', vad: 'Ge steget en vecka till två gånger och ta bort en (forlangSteget)', gor: () => { const val = start('2026-11-02'); return { val: s.forlangSteget(s.forlangSteget(val, 2, 2), 2, -1), idag: '2026-11-25' }; } },
    { namn: 'klasser-och-skattningar', vad: 'Vecka 4: de två skattningarna, klasserna, kommentarerna, Gick det?, checklistan och svaret Mitt i, med eget mål', karna: true, pdf: true, gor: () => { const val = start('2026-11-02', { mal: 'alla elever visar svaret på signalen' }), plan = P(val), idag = onsdagI(plan, 4); return { val, foljd: infort(plan, val, idag), idag }; } },
    { namn: 'efter-stegen', vad: 'Fem veckor efter stegen: veckorna efter, varannan vecka, och uppföljningen efter', karna: true, pdf: true, gor: () => { const val = start('2026-11-02'), plan = P(val), idag = s.plusDagar(plan.efter, 37); return { val, foljd: { ...infort(plan, val, idag), matt: Object.fromEntries(mp.skattningar.map((x) => [x.namn, Object.fromEntries([...plan.veckor.map((v) => v.mandag), ...s.efterStegen(plan, val, {}, idag)].map((m, i) => [m, Math.min(10, 5 + (i % 4))]))])) }, idag }; } },
    { namn: 'avslutad', vad: 'Läraren avslutar planen onsdagen i vecka 3, sedd tre veckor senare', karna: true, pdf: true, gor: () => { const val = start('2026-11-02'), plan = P(val), dag = onsdagI(plan, 3); return { val, foljd: { ...infort(plan, val, dag), avslut: { datum: dag, not: 'Jag tar upp metoden igen senare' } }, idag: s.plusDagar(dag, 21) }; } },
    ...(data.lagret ? [{ namn: 'lager-60-minuter', vad: 'Ett lager med lärarens lektion på 60 minuter (val.minuter)', karna: true, gor: () => ({ val: start('2026-11-02', { minuter: 60 }), idag: '2026-11-11' }) }] : []),
  ];
}

/**
 * En metod i Lär dig metoden: bildens huvud med metoden, och posterna i ordning, ett fall eller ett fel i en variant, i metoden
 * och i varje variant.
 */
function larDigetsPoster(R, id, d, o) {
  const { s } = R;
  const bild = { typ: BILDENS_TYP, metod: id, samling: 'metoder', lager: SAMLINGAR.metoder.lager, titel: d?.titel ?? '' };
  bild.sparrar = forsok(() => sparrarna(R, 'metoder', id, d));
  // Metodens varianter (K-836): den första är metoden själv, och de andra är metoden i varianten (metodIVarianten i standarden).
  const varianter = forsok(() => s.metodensVarianter(d));
  const omgangar = !varianter.fel && varianter.length >= 2 ? varianter.map((v, i) => ({ v, i })) : [{ v: undefined, i: 0 }];
  bild.metoden = {};
  bild.fall = {};
  const poster = [];
  for (const { v, i } of omgangar) {
    const led = v && i ? `variant-${v.id}/` : '';
    const g = forsok(() => { const data = larDigetsUnderlag(R, id, i ? s.metodIVarianten(d, v.id) : d, i ? v : undefined); const ut = s.larDigetsMetodplan(data); if (!ut.plan) throw new Error(`Metodens plan går inte att läsa: ${ut.fel.join(' ')}`); return { data, mp: ut.plan }; });
    if (g.fel) { poster.push({ nyckel: `${led}metoden`, fel: g }); continue; }
    const m = delar({
      metodplan: () => g.mp,
      start: () => `${g.data.startNamn} · ${g.data.forstaLektionen}${g.data.forstaHela ? ` · ${JSON.stringify(g.data.forstaHela)}` : ''}`,
      stegen: () => g.data.progression.rader.map((r) => `${r.vecka} · ${s.veckansRubrik(r, { vecka: false, nummer: false })} · ${r.fraga ?? ''}`),
      uppfoljning: () => g.data.uppfoljning.rader.map((r) => `${r.id ?? ''} · ${r.nar} · ${r.tid} · ${JSON.stringify(s.tolkaTid(r.tid))}`),
      planensRader: () => g.data.passen.map((p) => `${p.nar} · ${JSON.stringify(s.variantensNar(p.nar))}`),
      skattningar: () => g.mp.skattningar.map((x) => `${x.namn} · ${x.vem} · rad ${x.rad} · ${x.skala?.fran} till ${x.skala?.till} · gränser ${s.skattningensGranser(x).join(', ') || '–'} · regler: ${x.regler.map((r) => `${s.regelnIOrd(r)} → rad ${r.rad}`).join('; ')}`),
      lagret: () => (g.data.lagret ? { minuter: g.data.lagret.minuter, ram: g.data.lagret.ram, stallen: g.data.lagret.stallen.map((x) => `${x.namn}, ${s.stalletsTid(x)}`), grepp: g.data.lagret.grepp, veckor: Object.entries(g.data.lagret.veckor).map(([k, x]) => `${k}: ${x.join(', ')}`), rutiner: g.data.lagret.rutiner } : null),
      ...(v ? { variant: () => `${v.namn} · ${s.variantensForm(v)?.namn ?? ''} · ${v.lektion ?? ''} · ${v.fran ?? ''}` } : {}),
    });
    if (led) bild.metoden[led.slice(0, -1)] = m; else Object.assign(bild.metoden, m);
    const fallen = forsok(() => larDigetsFallen(R, g.data, g.mp).filter((f) => (o.fall === 'karna' ? f.karna : true) && (i === 0 || ['forval', 'ett-steg-till', 'klasser-och-skattningar', 'efter-stegen'].includes(f.namn))));
    if (fallen.fel) { poster.push({ nyckel: `${led}fallen`, fel: fallen }); continue; }
    for (const f of fallen) {
      // Valet bär varianten, som versionen i Planera insatsen.
      const gor = () => { const x = f.gor(); return i ? { ...x, val: { ...x.val, version: v.id } } : x; };
      poster.push({ nyckel: `${led}${f.namn}`, vad: f.vad, g, gor, pdf: f.pdf, ...(i ? { variant: v.namn } : {}) });
    }
  }
  return { bild, poster };
}

/**
 * Metodens fall, i metoden och i varje version eller variant: bildens huvud, och posterna i ordning. En post är ett fall, med
 * nyckeln, underlaget (g) och gor, som ger valen, det införda och dagen, eller ett fel i en version. Bilden och
 * uppgraderingsprovet går igenom samma poster.
 * @param {{ samling: 'stodundervisning' | 'metoder', id: string, d: any }} metod
 * @param {{ fall?: 'alla' | 'karna' }} [o]
 */
export const fallenI = (R, metod, alla = [], o = {}) => (metod.samling === 'metoder' ? larDigetsPoster(R, metod.id, metod.d, o) : stodetsPoster(R, metod.id, metod.d, alla, o));

/**
 * Bilden av ett fall ur valen, det införda och dagen (x), med dagen fast medan fallet räknas. Bilden tar dem ur fallets gor,
 * och uppgraderingsprovet ur en plan som en annan version av koden har sparat.
 * @param {'stodundervisning' | 'metoder'} samling
 * @param {{ g: any, pdf?: boolean, helKalender?: boolean, variant?: string }} post fallet ur fallenI
 * @param {{ val: any, foljd?: any, folj?: boolean, namn?: string, idag: string, skapad?: string }} x
 */
export async function fallets(R, samling, post, x, o = {}) {
  const aterstall = fastTid(x.idag);
  try {
    return samling === 'metoder'
      ? await larDigetsFall(R, post.g.data, post.g.mp, { ...x, pdf: post.pdf, ...(post.variant ? { variant: post.variant } : {}) }, o)
      : await stodetsFall(R, post.g.u, post.g.mp, { ...x, pdf: post.pdf, helKalender: post.helKalender }, o);
  } finally { aterstall(); }
}

/**
 * Ögonblicksbilden av en metod. alla är samlingens metoder, som en serie läser sina lektioner ur.
 * @param {{ samling: 'stodundervisning' | 'metoder', id: string, d: any }} metod
 * @param {{ pdf?: boolean, fall?: 'alla' | 'karna' }} [o]
 */
export async function ogonblicksbild(R, metod, alla = [], o = {}) {
  const val = { pdf: true, fall: 'alla', ...o };
  try {
    const { bild, poster } = fallenI(R, metod, alla, val);
    for (const p of poster) bild.fall[p.nyckel] = p.fel ?? await forsokSedan(async () => { const x = p.gor(); return { vad: p.vad, idag: x.idag, ...(await fallets(R, metod.samling, p, x, val)) }; });
    return bild;
  } catch (e) { return { typ: BILDENS_TYP, metod: metod.id, samling: metod.samling, ...felet(e), fall: {} }; }
}

/** Varje fel i en bild, med vägen dit. */
export function felenI(x, vag = '') {
  if (!x || typeof x !== 'object') return [];
  if (typeof x.fel === 'string' && Array.isArray(x.stack)) return [{ vag, fel: x.fel, stack: x.stack }];
  return Object.entries(x).flatMap(([k, v]) => felenI(v, vag ? `${vag}.${k}` : k));
}

// ---------- Jämförelsen ----------

const arEnkel = (x) => x === null || ['string', 'number', 'boolean', 'undefined'].includes(typeof x);
const visa = (x) => (x === undefined ? '(finns inte)' : typeof x === 'string' ? x.split('\n').join(' ↵ ') : JSON.stringify(x));
const arFel = (x) => !!x && typeof x === 'object' && typeof x.fel === 'string' && Array.isArray(x.stack);
/** Två texter där de skiljer sig, med lite av det som står runt om när texten är lång. */
function textskillnad(a, b) {
  if (a.length <= 240 && b.length <= 240) return [`- ${visa(a)}`, `+ ${visa(b)}`];
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  let j = 0;
  while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  const ur = (t) => visa(`${i > 60 ? '…' : ''}${t.slice(Math.max(0, i - 60), Math.min(t.length, Math.max(i + 160, t.length - j + 40)))}${j > 40 ? '…' : ''}`);
  return [`- ${ur(a)}`, `+ ${ur(b)}`];
}
/** Raderna som bara finns i den ena listan, i ordning (längsta gemensamma följden). */
function radskillnad(a, b) {
  const n = a.length, m = b.length;
  const t = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const bort = [], till = [];
  let i = 0, j = 0;
  while (i < n && j < m) { if (a[i] === b[j]) { i++; j++; } else if (t[i + 1][j] >= t[i][j + 1]) bort.push([i, a[i++]]); else till.push([j, b[j++]]); }
  while (i < n) bort.push([i, a[i++]]);
  while (j < m) till.push([j, b[j++]]);
  // En rad som har ändrats på sin plats visas som en ändring, och annars som borttagen eller ny.
  const ut = [];
  for (const [k, x] of bort) { const y = till.find(([l]) => l === k); if (y && typeof x === 'string' && typeof y[1] === 'string') { ut.push(`rad ${k + 1}:`, ...textskillnad(x, y[1]).map((r) => `  ${r}`)); till.splice(till.indexOf(y), 1); } else ut.push(`- rad ${k + 1}: ${visa(x)}`); }
  for (const [k, y] of till) ut.push(`+ rad ${k + 1}: ${visa(y)}`);
  return ut;
}
/** Skillnaderna mellan två bilder, som vägen dit och raderna att läsa. Stacken hoppas över. */
export function skillnader(a, b, vag = '') {
  if (JSON.stringify(a) === JSON.stringify(b)) return [];
  // En del som räknades på ena sidan och kastade på den andra är en skillnad, och två undantag jämförs på felets text.
  if (arFel(a) || arFel(b)) return arFel(a) && arFel(b) && a.fel === b.fel ? [] : [{ vag, rader: [`- ${arFel(a) ? `undantag: ${a.fel}${a.stack[0] ? ` (${a.stack[0]})` : ''}` : a === undefined ? '(finns inte)' : 'räknades utan undantag'}`, `+ ${arFel(b) ? `undantag: ${b.fel}${b.stack[0] ? ` (${b.stack[0]})` : ''}` : b === undefined ? '(finns inte)' : 'räknas utan undantag'}`] }];
  if (Array.isArray(a) && Array.isArray(b)) {
    if ([...a, ...b].every(arEnkel)) return [{ vag, rader: radskillnad(a, b) }];
    return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => skillnader(a[i], b[i], `${vag}[${i}]`)).flat();
  }
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => k !== 'stack').flatMap((k) => skillnader(a[k], b[k], vag ? `${vag}.${k}` : k));
  if (typeof a === 'string' && typeof b === 'string') return [{ vag, rader: textskillnad(a, b) }];
  const lang = (x) => (x && typeof x === 'object' ? `${JSON.stringify(x).slice(0, 300)}${JSON.stringify(x).length > 300 ? '…' : ''}` : visa(x));
  return [{ vag, rader: [`- ${lang(a)}`, `+ ${lang(b)}`] }];
}

function jamfor(fore, efter) {
  const las = (mapp) => new Map(readdirSync(mapp).filter((f) => f.endsWith('.json')).sort().map((f) => [f, JSON.parse(readFileSync(join(mapp, f), 'utf8'))]).filter(([, x]) => x?.typ === BILDENS_TYP));
  const a = las(fore), b = las(efter);
  let antal = 0, metoder = 0, fall = 0;
  for (const f of [...new Set([...a.keys(), ...b.keys()])].sort()) {
    const x = a.get(f), y = b.get(f), namn = f.replace(/\.json$/, '');
    if (!x || !y) { console.log(`\n${namn}: finns bara i ${x ? fore : efter}`); antal++; metoder++; continue; }
    // Fallen var för sig, så att varje skillnad står under sitt fall, och resten av bilden under metoden.
    const { fall: fa = {}, ...ma } = x, { fall: fb = {}, ...mb } = y;
    const grupper = [['metoden', skillnader(ma, mb)], ...[...new Set([...Object.keys(fa), ...Object.keys(fb)])].map((k) => [`fall ${k}${(fb[k] ?? fa[k])?.vad ? ` (${(fb[k] ?? fa[k]).vad}; i dag ${(fb[k] ?? fa[k]).idag})` : ''}`, fa[k] === undefined || fb[k] === undefined ? [{ vag: '', rader: [fa[k] === undefined ? '+ fallet är nytt' : '- fallet finns inte längre'] }] : skillnader(fa[k], fb[k])])].filter(([, s]) => s.length);
    if (!grupper.length) continue;
    metoder++;
    console.log(`\n${namn}${y.lager ? ` (${y.lager})` : ''}`);
    for (const [rubrik, sk] of grupper) {
      if (rubrik !== 'metoden') fall++;
      console.log(`  ${rubrik}`);
      for (const s of sk) { antal++; if (s.vag) console.log(`    ${s.vag}`); for (const r of s.rader) console.log(`      ${r}`); }
    }
  }
  console.log(antal ? `\n${antal} skillnader i ${fall} fall i ${metoder} metoder, mellan ${fore} och ${efter}.` : `0 skillnader mellan ${fore} och ${efter} (${b.size} bilder).`);
  return antal;
}

// ---------- Körningen ----------

async function main() {
  const args = process.argv.slice(2);
  const varde = (flagga) => (args.includes(flagga) ? args[args.indexOf(flagga) + 1] : undefined);
  if (args.includes('--jamfor')) {
    const [fore, efter] = [args[args.indexOf('--jamfor') + 1], args[args.indexOf('--jamfor') + 2]];
    if (!fore || !efter || !existsSync(fore) || !existsSync(efter)) { console.error('Så här: node scripts/planera/baslinje.mjs --jamfor <före> <efter>, med två mappar som --ut har skrivit.'); process.exit(2); }
    process.exit(jamfor(fore, efter) ? 1 : 0);
  }
  const ut = varde('--ut');
  if (!ut) { console.error('Så här: node scripts/planera/baslinje.mjs --ut <mapp> [--metod <id>[,<id>]] [--utan-pdf], eller --jamfor <före> <efter>.'); process.exit(2); }
  const R = await laddaRotterna();
  const alla = lasMetoderna();
  const bara = varde('--metod')?.split(',');
  const metoder = urvalet(R, alla).filter((m) => !bara || bara.includes(m.id));
  mkdirSync(ut, { recursive: true });
  // Bilderna från förra gången tas bort, så att en metod som inte längre har en sida inte står kvar. Bara baslinjens egna filer.
  if (!bara) for (const f of readdirSync(ut).filter((x) => x.endsWith('.json'))) { try { if (JSON.parse(readFileSync(join(ut, f), 'utf8'))?.typ === BILDENS_TYP) rmSync(join(ut, f)); } catch { /* inte en bild */ } }
  const pdf = !args.includes('--utan-pdf');
  if (pdf && !R.pdftotext) console.log('pdftotext hittades inte, så pdf:ernas text står inte i bilden.');
  let antalFall = 0, antalFel = 0;
  const rader = [];
  for (const m of metoder) {
    const bild = await ogonblicksbild(R, m, alla[m.samling], { pdf });
    writeFileSync(join(ut, `${m.samling === 'metoder' ? 'metoder' : 'stod'}-${m.id}.json`), `${JSON.stringify(bild, null, 1)}\n`);
    const fel = felenI(bild), n = Object.keys(bild.fall ?? {}).length, sparrar = Array.isArray(bild.sparrar) ? bild.sparrar.length : 0;
    antalFall += n; antalFel += fel.length;
    rader.push({ metod: m.id, samling: m.samling, fall: n, fel: fel.length, sparrar });
    console.log(`${m.samling === 'metoder' ? 'Lär dig metoden ' : 'Planera insatsen'}  ${m.id}: ${n} fall${fel.length ? `, ${fel.length} undantag` : ''}${sparrar ? `, ${sparrar} fel i spärrarna` : ''}`);
    for (const f of fel.slice(0, 5)) console.log(`    ${f.vag}: ${f.fel}${f.stack[0] ? ` (${f.stack[0]})` : ''}`);
  }
  if (!bara) writeFileSync(join(ut, '_baslinje.json'), `${JSON.stringify({ typ: BILDENS_TYP, metod: '_baslinje', modul: R.s.PLANERA.version, planformat: R.lagring.PLANFORMAT, pdf: pdf && !!R.pdftotext, metoder: rader, fall: {} }, null, 1)}\n`);
  console.log(`\n${metoder.length} metoder och ${antalFall} fall i ${ut}${antalFel ? `, med ${antalFel} undantag sparade i bilderna` : ', utan undantag'}.`);
}

// Det bilden inte ser:
//   - Det som sajten lägger till i bygget (src/lib/insatsplan.ts och src/lib/lardig.ts): sakernas länkar, bankens poster och
//     taggar, veckans pass ur veckornas sidor (plan.veckansPass), kursveckornas titlar, stödens adresser och versionens namn
//     utan märket. Sidans egen text i varje version läser scripts/plantext.mjs ur bygget. Kalenderns händelse för Före har
//     metodens rader för Före men inte checklistan före första passet, som sidan lägger till (foreIKalendern i planera.ts).
//   - Sidornas egen kod (src/scripts/planera.ts och lardig.ts): det som ritas, beskeden, Ångra, elevlistans frågor, två
//     flikar, lagringen i webbläsaren och telefonens bredd. Det prövar planprovet i Chrome.
//   - Filerna från äldre versioner (scripts/planera/filer/), elevlistans rot (namnlistan) och appens listor, som inte beror
//     på metoden och som planprovet prövar.
//   - Schemat i src/content.config.ts, som bara bygget kan köra.

if (process.argv[1] && import.meta.url.toLowerCase() === pathToFileURL(resolve(process.argv[1])).href.toLowerCase()) await main();
