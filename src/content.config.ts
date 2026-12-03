import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import taggarData from './data/taggar.json';
import publikationerData from './data/publikationer.json';
import bildbankData from './data/bildbank.json';
import { BAGE, ordgrupper, utanStod } from './lib/lasflyt';
import { EFTER_FORMER, HOGST_EXTRAFILMER, platsFel, tolkaEfter } from './lib/film';
import { centralAv, registerFel, textplatsFel, tolkaTextplats, TEXTPLATS_FORMER } from './lib/centrala';
import { HOGST_LEKTIONSKORT, LEKTIONSKORT_PLATS, lektionskortFel } from './lib/lektionskort';
import { SNABB_PERIODER } from './lib/snabbmall';
import { forstaLed, radensDel } from './lib/karta';
import { veckofel } from './lib/veckomaterial';
import { arskursFel } from './lib/tackning';
import { metodensTaggfel } from './lib/upplagg';
import { uppslagsordFel } from './lib/uppslag';
import { faktaFel } from './lib/kortfakta';
import { allaTexter, lararensFragorFel, FAKTANS_MATERIAL, INNEHALLSTAGGAR, RUTORNAS_RUBRIKER, STRUKTURENS_GRANSER, STRUKTURENS_SLAG, strategiensFel, strukturensFel, tidsschematsFel, undervisningsmetodensFel, varianternasFel } from './lib/standard/index.js';
import { SAMLINGAR, UTAN_SIDA } from './lib/samlingar';

// Registren är den enda sanningen om vilka taggar och publikationer som finns.
// Ett okänt värde stoppar bygget med ett tydligt besked om vad som ska göras.

const taggIds = new Set(taggarData.taggar.map((t) => t.id));
const taggAlias = new Map<string, string>();
for (const t of taggarData.taggar) {
  for (const a of t.alias) taggAlias.set(a.toLowerCase(), t.id);
  taggAlias.set(t.label.toLowerCase(), t.id);
}

const publikationIds = new Set(publikationerData.publikationer.map((p) => p.id));
const publikationAlias = new Map<string, string>();
for (const p of publikationerData.publikationer) {
  for (const a of p.alias) publikationAlias.set(a.toLowerCase(), p.id);
  publikationAlias.set(p.namn.toLowerCase(), p.id);
}

// Registret över de centrala sakerna (src/lib/centrala.ts) prövas här, innan någon metod läses.
const centralaFel = registerFel();
if (centralaFel.length) throw new Error(`De centrala sakerna:\n${centralaFel.join('\n')}`);

const tagg = z.string().superRefine((varde, ctx) => {
  if (taggIds.has(varde)) return;
  const forslag = taggAlias.get(varde.toLowerCase());
  ctx.addIssue({
    code: 'custom',
    message: forslag
      ? `Taggen "${varde}" är ett alias. Använd "${forslag}".`
      : `Okänd tagg "${varde}". Använd en befintlig tagg från src/data/taggar.json eller lägg till den där först (kör npm run taggar för att se listan).`,
  });
});

const publikation = z.string().superRefine((varde, ctx) => {
  if (publikationIds.has(varde)) return;
  const forslag = publikationAlias.get(varde.toLowerCase());
  ctx.addIssue({
    code: 'custom',
    message: forslag
      ? `Publikationen "${varde}" skrivs "${forslag}".`
      : `Okänd publikation "${varde}". Lägg till den i src/data/publikationer.json först.`,
  });
});

// Minst två och högst fem taggar per post (Niclas 2026-10-03; scripts/taggar.mjs har samma gränser och reglerna för
// en ny tagg).
const taggar = z.array(tagg)
  .min(2, 'En post har minst två taggar (Niclas 2026-10-03): lägg till en som säger vad posten handlar om, aldrig en utfyllnad.')
  .max(5, 'En post har högst fem taggar (Niclas 2026-10-03): behåll de fem som bäst säger vad posten handlar om.')
  .default([]);
const ingress = z.string().min(40, 'Ingressen ska vara minst 40 tecken.').max(320, 'Ingressen ska vara högst 320 tecken. Resten hör hemma i brödtexten.');

// Artiklar: texter som oftast är publicerade någon annanstans först.
const artiklar = defineCollection({
  loader: glob({ pattern: '**/[^_]*.md', base: './src/content/artiklar' }),
  schema: z.object({
    titel: z.string(),
    ingress,
    datum: z.coerce.date(),
    publikation,
    originalUrl: z.url().optional(),
    typ: z.enum(['artikel', 'kronika', 'debatt', 'intervju', 'podd', 'annat']).default('artikel'),
    medforfattare: z.array(z.string()).default([]),
    taggar,
    utvald: z.boolean().default(false),
    // Sant bara när rättigheterna uttryckligen medger att hela texten ligger här.
    heltext: z.boolean().default(false),
    // Lyftcitaten (K-617), efter STIL.md under Lyftcitat: en mening ur texten, eller { text, ur } när citatet skiljer sig
    // från texten, med meningen i texten som ur. Platsen sätter src/lib/lyftcitat.ts, som också stoppar bygget när meningen
    // inte står i texten eller står för tidigt. Bara i en text med hela texten.
    citat: z.array(z.union([
      z.string().trim().min(1, 'Ett tomt citat.'),
      z.strictObject({ text: z.string().trim().min(1, 'Ett tomt citat.'), ur: z.string().trim().min(1, 'Meningen i texten saknas.') }),
    ]))
      .min(1, 'Ta bort fältet citat när texten inte har några citat.')
      .max(3, 'Högst tre citat, och tre bara i en lång text.')
      .optional(),
    // En replik eller slutreplik (Niclas 2026-10-29: "Ha Replik och Slutreplik som egna. Under-rubriker till debatt?").
    // Texten är en debatt, och etiketten blir Replik eller Slutreplik (textEtikett i src/lib/innehall.ts). En replik svarar
    // på någon annans text, en slutreplik på någons replik till Niclas text. titel, av, tidning och url är texten den svarar
    // på, med länk när den finns ("Om de finns"); svarade är texten på sajten som den texten i sin tur svarade på.
    replik: z.strictObject({
      slag: z.enum(['replik', 'slutreplik']),
      titel: z.string().trim().min(1),
      av: z.string().trim().min(1),
      tidning: z.string().trim().min(1),
      url: z.url().optional(),
      svarade: reference('artiklar').optional(),
    }).optional(),
    utkast: z.boolean().default(false),
  }).refine((a) => !a.citat || a.heltext, { message: 'Lyftcitat står bara i en text med hela texten (heltext: true).', path: ['citat'] })
    .refine((a) => !a.replik || a.typ === 'debatt', { message: 'En replik eller slutreplik har typ: "debatt".', path: ['replik'] }),
});

// Böcker: presentation, omslag och länkar. Kategorin styr rubrikerna på /bocker.
export const bokKategorier = ['Kooperativt lärande', 'Pedagogik', 'Läromedel', 'Kapitel i andra böcker'] as const;
const bocker = defineCollection({
  loader: glob({ pattern: '**/[^_]*.md', base: './src/content/bocker' }),
  schema: z.object({
    titel: z.string(),
    beskrivning: ingress,
    kategori: z.enum(bokKategorier),
    utgivningsar: z.number().int().min(1990).max(2100),
    forlag: z.string().optional(),
    medforfattare: z.array(z.string()).default([]),
    // För antologier: redaktören och titeln på Niclas kapitel.
    redaktor: z.string().optional(),
    kapitel: z.string().optional(),
    serie: z.string().optional(),
    isbn: z.string().optional(),
    sidor: z.number().int().positive().optional(),
    // Sökväg under public/, t.ex. /images/bocker/nycklar.jpg
    omslag: z.string().startsWith('/').optional(),
    lankar: z.array(z.object({ text: z.string(), url: z.url() })).default([]),
    taggar,
    utkast: z.boolean().default(false),
  }),
});

// Stödundervisning: metodbanken. Varje metod är en YAML-fil som följer samma modell,
// och sidan, utskriften och docx-filerna byggs ur samma data (src/lib/metoddocx.ts,
// src/components/Metod.astro). Exakt ett område, minst en årskursnivå. Delarna under
// "Modellen" är valfria: det som finns visas, i den ordning de står här.
const text = z.string().trim().min(1, 'Tomt fält.');
const stycken = z.array(text).min(1);
const ruta = z.strictObject({ rubrik: text, text });
// Rutorna överst i metoden (upplagg, gruppen, principer) svarar var på sin fråga och går att överblicka på en
// mobilskärm med luft runt: högst 600 tecken (Niclas 2026-10-03 via metodriggen: längre än så "börjar det bli osnyggt").
const RUTANS_GRANS = 600;
const overstaRuta = z.strictObject({ rubrik: text, text: text.max(RUTANS_GRANS, `En ruta överst i metoden har högst ${RUTANS_GRANS} tecken, så att den går att överblicka på en mobilskärm (Niclas 2026-10-03). Låt huvudbeskedet stå först och detaljerna stå där de hör hemma.`) });
// En film ur metodriggen (src/lib/film.ts): titel bara när filmen ska heta något annat än rubriken, längden, filmens
// steg i ord (textalternativet), rubriken och ingressen över stillbilderna och texten under var och en.
const filmFalt = z.strictObject({
  titel: text.optional(),
  sekunder: z.number().positive(),
  beskrivning: text,
  rubrik: text,
  ingress: text,
  stillbilder: z.array(z.strictObject({ text: text.max(55, 'Högst 55 tecken under en stillbild.') })).length(4, 'Filmen har fyra stillbilder.'),
  // Huvudfilmen står alltid direkt efter faktarutan; riggens äldre fält för platsen ger ett besked i stället för okänt fält.
  efterStycke: z.never({ error: 'Huvudfilmen står alltid efter faktarutan; ta bort efterStycke.' }).optional(),
  efter: z.never({ error: 'Huvudfilmen står alltid efter faktarutan; efter hör bara till extrafilmerna i filmer.' }).optional(),
});
// En punkt med valfri fet inledning: "Det finns inget facit." följt av förklaringen.
const punkt = z.strictObject({ fet: z.string().optional(), text: z.string().optional() }).refine((p) => p.fet || p.text, 'En punkt behöver fet eller text.');
// Tabell med rubrikrad där varje rad har lika många celler som rubriker.
// Ett fält i en ram: rubrik och text. Tom text är ett fält att fylla i; kursiv för mentortexter.
const ramFalt = z.strictObject({ rubrik: text, text: z.string().default(''), kursiv: z.boolean().default(false) });
const rubrikTabell = z.strictObject({ rubrik: text, kolumner: z.array(text).min(2), rader: z.array(z.array(z.string())).min(1) }).superRefine((tabell, ctx) => {
  tabell.rader.forEach((rad, i) => {
    if (rad.length !== tabell.kolumner.length) ctx.addIssue({ code: 'custom', path: ['rader', i], message: `Raden ska ha ${tabell.kolumner.length} celler, lika många som rubrikerna.` });
  });
});
// Citattecknen och "åk" i varje text i en fil, i metodens och i databasens teman (kommentaren vid anropet i metodens
// schema säger varför).
type Ctx = { addIssue: (i: { code: 'custom'; path: (string | number)[]; message: string }) => void };
const citat = (ctx: Ctx, x: unknown, sti: (string | number)[]): void => {
  if (typeof x === 'string') {
    for (const stycke of x.split('\n')) if ((stycke.match(/”/g) ?? []).length % 2) ctx.addIssue({ code: 'custom', path: sti, message: `Citattecknen ” går inte jämnt ut i stycket "${stycke.length > 90 ? `${stycke.slice(0, 90)}…` : stycke}": ett saknas eller är för mycket.` });
    const ak = x.match(/(?<!\p{L})[åÅ]k (?=\d)/u);
    if (ak) ctx.addIssue({ code: 'custom', path: sti, message: `Skriv "åk" och siffran efter med hårt mellanslag (U+00A0), så att raden inte bryts mellan dem: "…${x.slice(Math.max(0, ak.index! - 30), ak.index! + 12)}…".` });
  } else if (Array.isArray(x)) x.forEach((y, i) => citat(ctx, y, [...sti, i]));
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) citat(ctx, v, [...sti, k]);
};

// En metods fält. Databasens faktatexter (faktateman nedan) lånar ramarna, bilderna och tabellerna härifrån, så att ett
// tema har exakt samma form som i metodens fil.
const metodensFalt = z.strictObject({
    titel: text,
    // Raden under rubriken, t.ex. "Lärarledd problemlösning i liten grupp för åk 4–9".
    undertitel: z.string().optional(),
    ingress,
    omrade: z.enum(['Matematik', 'Läsning', 'Skrivning', 'Socialt']),
    arskurs: z.array(z.enum(['F-3', '4-6', '7-9'])).min(1, 'Ange minst en årskursnivå.'),
    // Årskursen som läsaren ser när nivåerna inte säger det exakt, t.ex. "åk 3–6" för en metod
    // som ligger under F-3 och 4-6. Filtreringen i metodbanken använder alltid arskurs. Täckningskartan i
    // metodbanken ritar metodens stapel ur texten ("åk 3–6", "F–2"), så den ska gå att läsa som ett spann och röra
    // samma nivåer som arskurs; superRefine nedan stannar annars (src/lib/tackning.ts).
    arskursText: z.string().optional(),
    taggar,
    // Hur metoden används. Flera värden går bra.
    format: z.array(z.enum(['enskilt', 'par', 'liten grupp', 'helklass'])).default([]),
    // Faktarutan, fritext: "20 minuter per pass, två till tre pass i veckan", "Sex till åtta veckor", "Tre till åtta elever".
    tid: z.string().optional(),
    period: z.string().optional(),
    grupp: z.string().optional(),
    // Faktarutans material är egenskaper, som format (Niclas 2026-10-02: "Viktigaste och en länk till rätt ställe", och
    // ingen lång punktlista som gör att rutan växer neråt): högst sex korta delar som står på en rad, utan meningar.
    // Sidan länkar till metodens materialavsnitt eller lathunden för resten, och detaljerna står i metodens text.
    material: z.array(z.string()
      .max(40, 'En del i faktarutans material har högst 40 tecken: det viktigaste, som "tolv berättartärningar". Antal och detaljer står i metodens text.')
      .refine((s) => !/[.,:;]/.test(s), 'En del i faktarutans material är en egenskap, inte en mening: en sak per del, utan punkt, komma, kolon eller semikolon.'))
      .max(6, 'Faktarutans material har högst sex delar, det viktigaste. Allt material står i metodens materialavsnitt och lathunden.')
      .refine((m) => m.join(', ').length <= 110, 'Faktarutans material ryms på några rader: högst 110 tecken tillsammans. Ta färre eller kortare delar.')
      .default([]),
    uppdaterad: z.coerce.date().optional(),
    // Dagen metoden kom ut första gången. uppdaterad följer varje ändring (scripts/datumkoll.mjs), så när många metoder
    // ändras samma dag som en ny kommer ut står den nya ändå först på startsidan (Kompissamtal 2026-10-03).
    publicerad: z.coerce.date().optional(),
    // id på andra metoder som hör ihop med denna.
    relaterade: z.array(z.string()).default([]),
    utkast: z.boolean().default(false),

    // Serier (Ljudlek i grupp, 2026-09-29): en generell metod med en lektionsbank, och lektioner som är egna metoder.
    // En lektion har serie (den generella metodens id), formaga (numret på förmågan i banken) och tranar (vad eleven
    // tränar, som det står i banken). Den generella metoden har lektionsbanken: förmågorna i ordning med nummer, namn
    // och skälet till platsen. Banken byggs ur lektionerna (src/lib/serie.ts), så att en ny lektion bara är en ny fil
    // och en borttagen lektion försvinner ur banken, metodbanken och menyerna utan att den generella metoden ändras.
    serie: z.string().optional(),
    formaga: z.number().int().positive().optional(),
    tranar: z.string().optional(),
    // vidare: när gruppen går till nästa lektion, som fortsättningen på "Gå vidare till nästa lektion när", med liten bokstav
    // och utan punkt. Lektionens sida och Word skriver den under Så används lektionen, och seriens planerare visar den när
    // läraren inte skattar per elev (K-551; Niclas 2026-10-26: "en mening om vad eleverna förväntas klara av och gå vidare
    // till nästa lektion när de gör det").
    vidare: z.string().optional(),
    // veckor: lektionens längd i veckor, som seriens planerare läser (K-578; Niclas 2026-10-27: "Lektionerna bör köras ca 2
    // veckor i rad ... från lektion 6 och fram rekommenderas däremot 2-4 veckor för en lektion ... Elevernas progression
    // styr"). Planen föreslår samma lektion tills min är nådd, och sedan nästa efter skattningen.
    veckor: z.strictObject({ min: z.number().int().min(1).max(12), max: z.number().int().min(1).max(12) }).refine((v) => v.min <= v.max, { message: 'Lektionens veckor: min är högst max.' }).optional(),
    // Filmerna ur metodriggen (Niclas 2026-09-30, src/lib/film.ts), i riggens format. film är huvudfilmen: den står
    // direkt efter faktarutan, och dess fyra stillbilder på sidan 1 i Word och i utskriften. filmer är högst två
    // extrafilmer, nr 2 och 3, var och en vid momentet den förklarar (efter): sist i ett avsnitt, efter en fri tabell
    // eller ram, efter ett steg eller efter ett stycke i inledningen. En extrafilm kräver en huvudfilm. Filerna hittas
    // genom metodens id och filmens nummer: <id>-film.svg och <id>-film-1.svg … -4.svg, <id>-film2.svg och -1.svg … -4.svg.
    film: filmFalt.optional(),
    filmer: z.array(filmFalt.extend({
      nr: z.union([z.literal(2), z.literal(3)], { error: 'nr är 2 eller 3: filerna heter <id>-film2.svg och <id>-film3.svg.' }),
      efter: text.refine((v) => tolkaEfter(v) !== undefined, { error: `efter är ${EFTER_FORMER}.` }),
    })).max(HOGST_EXTRAFILMER, `Högst ${HOGST_EXTRAFILMER} extrafilmer utöver huvudfilmen.`).default([]),
    // Bilderna På bordet ur metodriggen (De fyra räknesätten i grupp, 2026-10-04, src/lib/pabordet.ts): det som ligger
    // framför lärarens händer när hen har visat, en bild per vecka och en för materialet. Var och en står där efter
    // säger, med samma ord som extrafilmerna och dessutom "del: <rubrik>" efter en del i en ram, som en vecka. Filerna
    // hittas genom metodens id och bildens nummer: <id>-pabordet-<nr>.svg, 960 × 540. Numret går till 999, som i riggen (K-420,
    // 2026-10-19: Faktatextsamtal i grupps nya teman har 110–169, och ett tredje tema på en nivå 210–269). Förut till 99:
    // Problemlösning i grupp har tre bilder per problem, 90 i allt (2026-10-10).
    // fluent: bildbankens ord för figurerna ur Fluent Emoji i bilden (metodriggens pabordet.json, 2026-10-09), så att
    // upphovsraden vid grunden nämner figurerna På bordet (K-277; MIT-licensen kräver raden i kopiorna).
    pabordet: z.array(z.strictObject({
      nr: z.number().int().min(0).max(999),
      rubrik: text,
      // text är bildtexten under bilden, och alt textalternativet bakom den (STIL.md under Bildtexter, K-486): utan alt är
      // text båda. En bild utan egen bildtext, i en faktatext, ett problem eller en struktur, har textalternativet i text.
      text,
      alt: text.optional(),
      efter: text.refine((v) => tolkaEfter(v) !== undefined, { error: `efter är ${EFTER_FORMER}.` }),
      fluent: z.array(z.string()).optional(),
      // google: en kort adress på sajten som leder till Googles sida för att kopiera bladet som Google Formulär med en
      // sammanställning (Gruppstärkande aktiviteter, bladet Vår grupp, Niclas 2026-10-16). Bladet får knappen Kopiera
      // formuläret och sammanställningen på sidan. Bladets text är bildens textalternativ i Word, så adressen nämns i
      // metodens text vid bladet, som raden om bladet i ramen före, och står då också i Word och på papper.
      // scripts/utskriftsformat.mjs prövar att netlify.toml leder adressen till Google.
      google: z.string().regex(/^\/[a-z0-9-]+$/, 'google är en kort adress på sajten, som /vargrupp.').optional(),
    })).default([]),
    // De centrala sakerna som metoden visar (Niclas 2026-10-14, src/lib/centrala.ts): en sida eller en pdf ur registret
    // src/data/centrala.json, egen eller delad med andra metoder, som Ta fram ett skrivkort och Lässtrategier. efterText är
    // platsen i texten där knappen står, direkt efter texten som nämner saken: ett avsnitt med text, "tabell: <rubrik>"
    // eller "stycke <N>". Knappen står också under ingressen, överst i menyn och på metodens kort.
    centrala: z.array(z.strictObject({
      id: z.string().refine((v) => centralAv(v) !== undefined, { error: (i) => `${String(i.input)} finns inte i src/data/centrala.json.` }),
      efterText: text.refine((v) => tolkaTextplats(v) !== undefined, { error: `efterText är ${TEXTPLATS_FORMER}.` }),
    })).default([]),
    // Lektionskorten (Niclas 2026-10-17, src/lib/lektionskort.ts): ett A4 att ha i handen när läraren leder en lektion som
    // återkommer, högst tre i en metod. Kortets innehåll ligger i src/data/lektionskort/<id>-lektionskort.json (-2 och -3
    // när de är fler), och knappen står bredvid Öppna lathunden och vid lektionen i texten, och kortet först i Materialet.
    // namn är lektionens namn, som knappen bär när korten är fler än ett. efter är platsen vid lektionen, med extrafilmernas
    // ord, och utan den står knappen efter passets tabell. text är meningen vid kortet i Materialet, om vad kortet har och
    // hur läraren använder det, i sidan och Word-filen.
    lektionskort: z.array(z.strictObject({
      namn: text.optional(),
      efter: text.refine((v) => tolkaEfter(v) !== undefined, { error: `efter är ${EFTER_FORMER}.` }).optional(),
      text: text.optional(),
    })).max(HOGST_LEKTIONSKORT, { error: `En metod har högst ${HOGST_LEKTIONSKORT} lektionskort (Niclas 2026-10-17: "Över det är det inte en reproducerande lektion").` }).default([]),
    // Nivåerna i en metod med nivåer (De fyra räknesätten: Bas, Medel och Avancerad, Niclas 2026-10-04), med färgen i hex.
    // Ett led i en listas rubrik som heter som en nivå blir en skylt i nivåns färg före rubriken, på sidan och i Word.
    nivaer: z.array(z.strictObject({ namn: text, farg: z.string().regex(/^[0-9A-Fa-f]{6}$/, 'Färgen skrivs som sex hexsiffror, som 3E8E41.') })).default([]),
    // Radetiketter (Faktatextsamtal i grupp, metodriggens TILL-SAJTEN 2026-10-13, Det nya punkt 2): namnen på raderna i ett
    // fält med flera rader, som Red ut, Lyssna efter och Lockar på lärarens sida. En rad som börjar med en av dem och ett
    // kolon får etiketten i husets blå, på sidan, i utskriften och i Word, så att ögat hittar raden. Etiketten är inte
    // fet, eftersom fet stil är rubrik. Det gäller fält som inte är kursiva. Riggen har listan i rigg.json.
    radetiketter: z.array(text).default([]),
    lektionsbank: z.strictObject({
      rubrik: z.string().default(RUTORNAS_RUBRIKER.lektionsbank),
      text: z.string().optional(),
      formagor: z.array(z.strictObject({ nr: z.number().int().positive(), namn: text, skal: z.string().optional() })).min(1),
      not: z.string().optional(),
      // Bankens ord (Texttyper i grupp, 2026-10-09, metodriggens TILL-SAJTEN punkt 2): en serie där varje barn är en hel
      // kurs har kurser i stället för lektioner (slag), sitt eget ord för förmågan (grupp, som Texttyp), sin rubrik över
      // skälen i Word och inga nummer framför namnen (numrerad: false). Orden står i src/lib/serie.ts (serieOrd).
      slag: z.enum(['lektioner', 'kurser']).default('lektioner'),
      grupp: z.string().default('Förmåga'),
      skalRubrik: z.string().default('Skälet till platsen'),
      numrerad: z.boolean().default(true),
      // Meningen vid knappen som skriver ut alla lektionernas lektionskort på en gång (Lektionsbank.astro), när lektionerna
      // har kort. Utan den står en mening ur src/lib/lektionskort.ts.
      lektionskort: z.string().optional(),
    }).optional(),

    // Modellen. Ett stycke per rad i listorna; en rad inuti en cell blir en ny rad i cellen.
    inledning: stycken,
    upplagg: overstaRuta.optional(),
    // Så sätter du ihop gruppen: vilka elever som väljs och hur insatsen presenteras för dem.
    gruppen: overstaRuta.optional(),
    principer: overstaRuta.optional(),
    // Passrutinen. Ett steg är en text, eller text med fas (namnet på en rad i tidsschemat). Har stegen
    // faser ritas rutinen, tidsschemat och arbetsformen som en enda passöversikt: fasremsan med minuter
    // och arbetsform, och en tabell med en rad per fas (fas och tid, rutinens steg, vad som händer),
    // med raderna Före passet (ur tidsschemat) och Efter passet (efterPasset).
    passrutin: z.strictObject({
      rubrik: z.string().default(RUTORNAS_RUBRIKER.passrutin),
      text: z.string().optional(),
      steg: z.array(z.union([z.string(), z.strictObject({ text, fas: text })])).min(1),
      efter: z.string().optional(),
      efterPasset: z.string().optional(),
      // Vad passets delar kallas i rubrikerna. delar när metoden använder ordet steg för något annat, som lästrappan i
      // Upprepad läsning: då står Del, Rutinen i N delar och Delarna där det annars står Fas, Rutinen i N steg och Stegen (K-065).
      kallas: z.enum(['steg', 'delar']).default('steg'),
    }).optional(),
    tidsschema: z.strictObject({
      rubrik: z.string(),
      text: z.string().optional(),
      rader: z.array(z.strictObject({ tid: z.string(), fas: z.string(), vad: z.string() })).min(1),
      // Passets form vissa veckor, i vissa pass eller i ett kortare pass (K-515, METODER.md under Tidsschemats varianter):
      // när varianten gäller, en mening om passet när den behövs och delarna med sina tider, med faserna som tidsschemats
      // rader. Metodens sida och Word skriver varianten som en mening (variantensMening i standarden), och planen och
      // kalendern visar passet med variantens delar när varianten gäller (variantenFor).
      varianter: z.array(z.strictObject({ nar: z.string(), text: z.string().optional(), delar: z.array(z.strictObject({ fas: z.string(), tid: z.string() })).min(2) })).min(1).optional(),
      efter: z.string().optional(),
    }).optional(),
    steg: z.strictObject({
      rubrik: z.string().default(RUTORNAS_RUBRIKER.steg),
      text: z.string().optional(),
      fraserRubrik: z.string().default('Exempelfraser: tänk högt och fråga'),
      rader: z.array(z.strictObject({
        namn: z.string(),
        fraga: z.string().optional(),
        gor: z.string(),
        fraser: z.array(z.string()).default([]),
      })).min(1),
    }).optional(),
    // Arbetsformens delar är den övergripande arbetsformen (Läraren visar, Gemensamt, I par, Enskilt, med "igen" när
    // gruppen går tillbaka), inte passets moment; se METODER.md, Arbetsformen i remsan. faser: vilka faser i
    // tidsschemat delen spänner över, för passöversiktens remsa; faser i följd med samma arbetsform blir en del.
    arbetsform: z.strictObject({
      rubrik: z.string(),
      text: z.string(),
      delar: z.array(ruta.extend({ faser: z.array(text).optional() })).min(1),
    }).optional(),
    // Fria tabeller med rubrikrad, t.ex. Chambers frågetyper eller faktatextens strukturer.
    tabeller: z.array(z.strictObject({
      rubrik: z.string(),
      text: z.string().optional(),
      // efter-progression: efter veckorna, där läraren planerar dem, som samarbetsfärdigheterna i Kooperativt lärande (riggens
      // leverans 2026-11-01, K-671); i en undervisningsmetod efter veckorna i De första veckorna.
      plats: z.enum(['efter-inledning', 'efter-tidsschema', 'efter-steg', 'efter-arbetsform', 'efter-fastnar', 'efter-urval', 'efter-progression', 'efter-grund']).default('efter-arbetsform'),
      // meny: tabellen står i sidans meny, efter avsnittet den ligger efter, med rubrikens första led som namn. För det läraren
      // letar efter varje pass, som Ljudstarten, Dagens ljud och Ordbanken i Ljudlek i grupp (läsbarheten 2026-09-29).
      meny: z.boolean().optional(),
      // karta: tabellen är kursens karta över veckorna (De fyra räknesätten, Niclas 2026-10-04: "måste ju också kunna
      // tryckas på som länkar eller karta. Infon i den behövs också för varje vecka"). Varje rad är en del i ramen med
      // lektioner, med delens första led först i första cellen ("Vecka 1"). Första cellen leder till veckan och bladens
      // namn ("Addition 1") till räknebladen, på sidan och i Word, och varje vecka visar sin rad (src/lib/karta.ts).
      karta: z.boolean().optional(),
      kolumner: z.array(text).min(2),
      rader: z.array(z.array(z.string())).min(1),
      not: z.string().optional(),
    }).superRefine((tabell, ctx) => {
      tabell.rader.forEach((rad, i) => {
        if (rad.length !== tabell.kolumner.length) ctx.addIssue({ code: 'custom', path: ['rader', i], message: `Raden ska ha ${tabell.kolumner.length} celler, lika många som rubrikerna.` });
      });
    })).default([]),
    exempel: z.strictObject({
      rubrik: z.string().default(RUTORNAS_RUBRIKER.exempel),
      valt: ruta,
      text: stycken,
      // Visar lathundens tavla (blocket tavla i lathund.mall) efter exemplet, med en valfri text under.
      tavla: z.boolean().default(false),
      tavlaText: z.string().optional(),
    }).optional(),
    fastnar: z.strictObject({
      rubrik: z.string(),
      text: z.string(),
      fragaForst: z.array(z.string()).min(1),
      trappaText: z.string().default('En stödtrappa att gå uppför i stunden. Ge inte nästa steg förrän de har prövat det föregående:'),
      trappa: z.array(z.string()).min(1),
      efter: z.string().optional(),
      motto: z.string().optional(),
    }).optional(),
    roll: z.strictObject({
      rubrik: z.string(),
      text: z.string(),
      gor: z.array(z.string()).min(1),
      undvik: z.array(z.string()).min(1),
    }).optional(),
    // Lärarens frågor efter Lärarens roll, som i Metoder (K-775): reglerna står i METODER.md, raden Lärarens frågor i
    // modellens tabell, och antalen i standardens LARARENS_FRAGOR, som lararensFragorFel prövar.
    lararensFragor: z.strictObject({
      rubrik: z.string().default(RUTORNAS_RUBRIKER.lararensFragor),
      fragor: z.array(z.strictObject({ fraga: z.string(), svar: z.string() })).min(1),
    }).optional(),
    urval: z.strictObject({
      rubrik: z.string(),
      text: stycken,
      kravText: z.string().optional(),
      krav: z.array(ruta).min(1),
    }).optional(),
    // Hem och skola: för insatser där hemmet gör en del av arbetet. Text, ett kontrakt med var och
    // ens ansvar, och ett schema att fylla i (en sida i planeringsmallarna).
    hem: z.strictObject({
      rubrik: z.string().default(RUTORNAS_RUBRIKER.hem),
      text: stycken,
      kontrakt: z.strictObject({
        rubrik: z.string().default('Kontrakt'),
        inledning: text,
        ansvar: z.array(ruta).min(1),
        efter: z.string().optional(),
      }).optional(),
      schema: z.strictObject({
        rubrik: text,
        text: z.string().optional(),
        kolumner: z.array(text).min(2),
        rader: z.number().int().min(1).default(15),
      }).optional(),
    }).optional(),
    progression: z.strictObject({
      rubrik: z.string().default(RUTORNAS_RUBRIKER.progression),
      text: z.string().optional(),
      // Första kolumnens rubrik: Vecka för en insats över veckor, Pass för en som räknas i pass.
      enhet: z.string().default('Vecka'),
      // led: överlämnandets led under veckan, t.ex. Jag gör, Vi gör, Ni gör tillsammans, Du gör själv.
      // taggar: bankens taggar som veckans poster har, som lästexternas slag, så att planens vecka öppnar Ta fram med dem
      // (Planera insatsen, K-489, METODER.md under Planera insatsen). Planen läser veckorna ur vecka.
      // rubrik: veckans fokus i några ord, till planens översikt (Planera insatsen); utan den står fokus första mening.
      // eleverna: vad eleverna ska bli bättre på i raden, "Att …", och vidare: när gruppen går vidare, som fortsättningen
      // på "Gå vidare när", utan punkt (K-572, den smala formen). Metodens sida och Word visar dem i en fjärde kolumn, och
      // planen överst i veckan och under Efter veckan; formen prövas i standarden (elevernasFel).
      rader: z.array(z.strictObject({ vecka: z.string(), led: z.string().optional(), fokus: z.string(), roll: z.string(), eleverna: z.string().max(200).optional(), vidare: z.string().optional(), taggar: z.array(z.string()).min(1).optional(), rubrik: z.string().max(60).optional() })).min(1),
    }).optional(),
    uppfoljning: z.strictObject({
      rubrik: z.string().default(RUTORNAS_RUBRIKER.uppfoljning),
      text: z.string().optional(),
      // tid: när raden görs, med standardens ord (före, varje vecka, vecka 4, efter, villkor …; tolkaTid i
      // src/lib/standard/plan.js), så att planen kan sätta ett datum. nar står kvar som radens text. perElev: minuterna
      // per elev när raden görs med en elev i taget, som 5 eller [5, 8], så att planen kan säga tiden för gruppen.
      rader: z.array(z.strictObject({
        nar: z.string(), vad: z.string(), tid: z.string().optional(),
        // tabell: ett pass i delar som raden gör, som passet när gruppen samlas efter kursen, som planen visar vid raden (K-553).
        tabell: z.string().optional(),
        perElev: z.union([z.number().int().min(1).max(60), z.tuple([z.number().int().min(1).max(60), z.number().int().min(1).max(60)])]).optional(),
        // resultat: det läraren för in för varje elev vid mätningen, med metodens skala, som "poäng 0–8" eller "ljud av 21".
        // Planen visar det vid resultatfältet (K-579; de kalla testarna 2026-10-27: fälten sa inte vad som skulle in).
        resultat: text.max(80).optional(),
      })).min(1),
    }).optional(),
    // Planera insatsen (K-489, METODER.md under Planera insatsen). Står inte på sidan eller i Word.
    // Insatsens mål är metodens övergripande mål (mal.overgripande, K-522), som läraren kan skriva om i planen.
    // passen: vad som skiljer passen åt, efter platsen i veckan (veckans första, veckans sista, veckans övriga) eller numret
    //   i insatsen (första passet, pass 7, pass 8 till det sista, sista passet) eller metodens veckor (vecka 1–3), med
    //   metodens tabell för ett pass som går till på ett eget sätt (tolkaPassen i src/lib/standard/plan.js), och ett kort
    //   namn till raderna under Veckans pass. Rollens text är ett ordagrant citat ur metoden (text) eller en rad ur metodens
    //   tabell (ur: tabellens rubrik, radens första ord och kolumnerna som visas), K-520 och K-521. Passets tider står i
    //   tidsschemat, också vissa veckors (tidsschema.varianter).
    // utan: meningar ur tidsschemats text som planen inte visar, eftersom de gäller metodens sida, som remsan och tabellerna
    //   (planensInledning i standarden).
    // fore: det som görs före första passet utöver uppföljningen före och en checklista inför första passet, som mötet med
    //   hemmen. justera: metodens egna sätt att justera insatsen vid avstämningen. upprepa: när veckan tas en gång till.
    // stege: progressionen är en stege som gruppen kan börja högre upp på, som läslistorna.
    plan: z.strictObject({
      passen: z.array(z.strictObject({
        nar: text, text: text.optional(), kort: z.string().trim().min(1).max(30).optional(), tabell: text.optional(),
        // Ett pass som metoden beskriver med ord och inte med tidsschemats delar, som mötet hos de yngre i Högläsning i par.
        utanTidsschema: z.literal(true).optional(),
        ur: z.strictObject({ tabell: text, rad: text, kolumner: z.array(text).min(1).optional() }).optional(),
        // del: delen i passet som raden hör till, med delens namn ur tidsschemat, passets tabell eller veckans fält Pass N, eller
        //   Före passet (K-851, K-593 d1: delarna i fältet räknas).
        //   Raden står först i delen, och med istallet i stället för delens vanliga text och fraser (passetsBeskrivning;
        //   Rimligheten 2026-10-26: veckans rad stod överst i passet, och delen under sa emot den).
        del: text.optional(),
        istallet: z.literal(true).optional(),
        // sist: raden står efter delens text och inte först, som en fråga när delen är gjord (K-596).
        sist: z.literal(true).optional(),
        // kolumn: passets kolumn i tabellen, när tabellen har en kolumn per pass, som Ordverkstads Pass 2 och 3 (K-575).
        kolumn: text.optional(),
      // En rad med del Efter passet och istallet kan stå utan text: den tar bort passrutinens rad Efter passet i passet, som
      // Ordverkstads tidning, där veckans fält har sin egen (K-585).
      }).refine((p) => !!(p.text || p.ur || p.tabell) || (p.del === 'Efter passet' && p.istallet), { message: 'En rad i plan.passen har en text, ett citat ur metoden, en rad ur metodens tabell (ur) eller passets tabell i delar (tabell), eller är en rad med del Efter passet och istallet utan text.' })).min(1).optional(),
      utan: z.array(text).min(1).optional(),
      fore: z.array(text).min(1).max(4).optional(),
      // foreVeckor: skolveckorna före första passet som det metoden gör före start behöver, när en vecka inte räcker, och
      // en mening i fore som säger det (Rimligheten 2026-10-26: Boksamtalets läsintervjuer och böcker tar en till tre veckor).
      foreVeckor: z.number().int().min(2).max(4).optional(),
      justera: z.array(text).min(1).max(4).optional(),
      // Metodens regel för beslutet efter insatsen, ordagrant, som står vid utvärderingen (Rimligheten 2026-10-26:
      // Kompissamtals beslut efter samtal 3 stod inte där läraren beslutar).
      utvardering: z.array(text).min(1).max(5).optional(),
      // utvarderasEfter: uppföljningens rad (När) som beslutet efter insatsen väntar på, när metoden beslutar efter en mätning
      // några veckor efter kursen, som texttypskursernas nya text efter 4–6 veckor (K-585, K-586). Utvärderingen öppnar då
      // den veckan, och till dess säger planen när den görs.
      utvarderasEfter: text.optional(),
      // utanUpprepa: veckorna ligger fast. Planen har ingen knapp Upprepa veckan, i en kurs där veckorna har bokade besök och
      // mätningar, som texttypskurserna (K-586; Rimligheten 2026-10-27: knappen krockade med läsarna och de korta texterna), och
      // i Metoder ger Inte än i Lär dig metoden ingen vecka till (METODER.md under Fälten i metodens fil, K-789).
      utanUpprepa: z.literal(true).optional(),
      upprepa: text.optional(),
      // atgard: raden Åtgärd i texten till åtgärdsprogrammet, ordagrant ur metoden, i en metod där åtgärden är det de vuxna gör,
      // som Relationell vägledning. Utan fältet är åtgärden titeln och undertiteln.
      atgard: text.optional(),
      // valet: det eleven väljer med läraren och som gäller i alla veckor, som tecknet och den lugna platsen i Relationell
      //   vägledning (K-822; Niclas 2026-11-23: "De två behöver också tidigt planeras och tränas i insatsen och i Planera
      //   insatsen"). rubrik är namnet på metodens del eller avsnitt som förklarar det, nar metodens mening om när det väljs,
      //   senare meningen om ett val som kommer senare, fraga metodens fråga till eleven och falt fältens namn. Planen visar
      //   ett band överst i Före och i varje vecka, och det valda står i texten till åtgärdsprogrammet.
      // ovning: övningen av det valda, med metodens mening, gånger i veckan och veckor från valet, och lov, metodens mening om
      //   att öva igen efter ett lov. Planen ger varje gång en ring att bocka i Veckans pass (ovningensVeckor i standarden).
      valet: z.strictObject({ rubrik: text, nar: text, senare: text.optional(), fraga: text.optional(), falt: z.array(z.string().trim().min(1).max(30)).min(1).max(4) }).optional(),
      ovning: z.strictObject({ namn: z.string().trim().min(1).max(30), text, ganger: z.number().int().min(1).max(5), veckor: z.number().int().min(1).max(4), lov: text.optional() }).optional(),
      stege: z.boolean().optional(),
      // vantar: skälet till att planen inte visas än, fast metoden har fälten, tills planen har klarat Rimligheten (K-553).
      vantar: text.optional(),
      // veckansPass: ramen med veckornas sidor, där varje pass har ett fält "Pass N" med en rad per del, "N–M min. Delens namn:
      // …", som planen läser passets delar ur (K-553; riggens förslag 2026-10-27: veckosidan är den enda källan).
      veckansPass: text.optional(),
      // sistaRaden: progressionens sista rad tar planens sista vecka när perioden slutar före den, när metoden säger det, som
      // Problemlösnings "Blir perioden kortare än åtta veckor, tar ni ledet Du gör själv i den sista veckan" (K-572).
      sistaRaden: z.literal(true).optional(),
      // Stödet för nivåvalet (K-557; Niclas 2026-10-26: "Bör alltid finnas vid ett sådant val i Planeras modul"): ett citat
      // ur metoden om vad nivåerna skiljer sig i och vad som avgör valet, högst tre meningar och 250 tecken, och mer, namnet
      // på metodens tabell eller avsnitt med resten, som Så skiljer sig nivåerna (STIL.md under Stöd för ett val).
      nivaval: z.strictObject({ text, mer: text }).optional(),
      // Stödet för passets längd när faktarutans tid är ett spann, som 10–40 minuter (K-564): samma form som nivaval, ett
      // citat ur metoden om vad längderna skiljer sig i och vad som avgör valet, och rubriken med resten.
      langdval: z.strictObject({ text, mer: text }).optional(),
      // Stödet för antalet pass i veckan när metoden säger hur många den helst vill ha inom faktarutans spann, som
      // Gruppstärkandes "gärna två de första sex veckorna", med planens förval av pass i veckan (K-851, K-646 d1).
      taktval: z.strictObject({ text, mer: text, forval: z.number().int().min(1).max(5).optional() }).optional(),
      // Stödet för antalet veckor när längden beror på något metoden säger, som boken i Chambers boksamtal, med planens
      // förval i veckor inom metodens period (Rimligheten 2026-10-26: fem veckor räckte inte till någon bok).
      // langder: antalen veckor att välja, när metoden har bestämda, som Kortskrivnings omgångar om sex veckor (riggens
      // leverans 2026-10-27: knapparna sa 6, 10 och 14).
      veckoval: z.strictObject({ text, mer: text, forval: z.number().int().min(1).max(52).optional(), langder: z.array(z.number().int().min(1).max(52)).min(2).optional() }).optional(),
      // versionsval: ett val i planens formulär i nivåvalets form, som projektet i Värdeskapande, sagans väg i Sagoboken och
      // ramen i Berättelseramen (K-576; Niclas 2026-10-27 sa ja till valen som knappar och ser bilder först). rubrik är
      // valets namn i formuläret, text och mer stödet för valet. Varje version har ett namn, och kan ha sina veckor, rader
      // under Före och en annan tid på en rad i uppföljningen (tider, efter radens När). Den första är förvald. Planen
      // visar en veckosida vars första led börjar med versionens namn och en rad eller mening som börjar med "I <namn>" eller
      // "Med <namn>" bara i den versionen (iVersionen och versionensVecka i standarden). Utan versioner, i en metod med
      // lektionsbank, är valet seriens kurser, och formuläret leder till kursernas egna planer (Texttyper i grupp).
      versionsval: z.strictObject({
        rubrik: text, text, mer: text,
        versioner: z.array(z.strictObject({
          namn: text,
          veckor: z.number().int().min(1).max(52).optional(),
          fore: z.array(text).min(1).max(4).optional(),
          tider: z.record(z.string(), text).optional(),
          // extraPass: versionen har ett eget pass veckan före pass 1, som Berättelseramens egna ram (K-576; riggens förslag
          // samma kväll). rubrik är passets namn, och text passets delar i samma form som ett fält på veckans sida, en rad per
          // del ("0–10 min. Delen: …"). Utan text säger den första raden i fore vad som görs. Planen ger passet en dag, en
          // händelse i kalendern och en rad i överblicken.
          extraPass: z.strictObject({ rubrik: text.optional(), text: z.string().optional() }).optional(),
        })).min(2).max(4).optional(),
      }).optional(),
      // En serie med en lektionsbank planeras i en enda planerare, där läraren väljer lektion vecka för vecka (K-551; Niclas
      // 2026-10-26: "Ljudlek får därmed bara EN planerare som är samma för alla och som kan väljas lektioner i. Smidigast"):
      // stödet för valet av ingång, som nivaval, och ingångarna, där lektion är förmågans nummer och namn ingångens namn.
      // klar: metodens mening om en grupp som är klar med seriens sista lektion före periodens slut, ordagrant, som planen
      // visar efter den sista lektionen (riggens leverans av Ljudlek 2026-10-27, punkt 3).
      lektionsval: z.strictObject({ text, mer: text, ingangar: z.array(z.strictObject({ lektion: z.number().int().min(1), namn: text })).min(1).max(4), klar: text.optional() }).optional(),
      // Bankens poster på planens nivå i tur och ordning, en per pass, som Problemlösnings problem ("Börja med metodens
      // problem på nivån, i ordning, ett per pass"): planen visar passets problem (de kalla testarna 2026-10-26).
      enPerPass: z.literal(true).optional(),
      // Metodens egna skattningar (K-559; Niclas 2026-10-26: "Ett verktyg som har en skattningskala och som ska göras på
      // vissa tillfällen bör matchas i modulen och kunna göras där"): namnet på instrumentet i metoden, vem som skattar
      // (gruppen: läraren med metodens skala; eleverna: metodens blad eller formulär, som planen inte tar emot, med ramen som
      // säger hur det görs), raden i
      // uppföljningen som säger när och vad, ett citat ur metoden till planen, skalan med tabellen som säger stegens namn
      // och reglerna på linjen med raden som säger vad läraren gör. Delen är borta utan fältet (REGLER.md i standarden under
      // Metodens egna skattningar, och METODER.md under Fälten i metodens fil).
      skattningar: z.array(z.strictObject({
        namn: text, vem: z.enum(['gruppen', 'eleverna', 'eleven']), rad: text, text: text.optional(), ram: text.optional(),
        skala: z.strictObject({ fran: z.number().int().min(0).max(100), till: z.number().int().min(1).max(100), tabell: text }).optional(),
        regler: z.array(z.strictObject({ om: text, rad: text.optional(), antal: text.optional(), text: text.optional() })).min(1).max(6).optional(),
        // I en metod med en elev räknar läraren något varje vecka (vem: eleven, K-815; Niclas 2026-11-22: "följa en elev som
        // skattas varje vecka och får ett stapeldiagram"): det som räknas, med metodens ord om vad det är och om antalet ska
        // ned eller upp, och uppföljningens rad före insatsen när veckan före start är diagrammets första kolumn. En regel har
        // metodens mening (text) och säger vilken av sakerna den gäller (antal).
        antal: z.array(z.strictObject({ namn: text, mot: z.enum(['ned', 'upp']), text: text.optional() })).min(1).max(2).optional(),
        fore: text.optional(),
        // Passets längd när eleverna fyller i bladet under ett pass, som gruppreflektionen efter en kort aktivitet.
        minuter: z.number().int().min(5).max(240).optional(),
      })).min(1).max(3).optional(),
    }).optional(),
    // Målet (K-522; Niclas 2026-10-25: "en metod bör alltid ha ett tydligt generellt mål för elevens lärande och
    // utveckling"): overgripande är metodens övergripande mål i lektionskortens form, "kunna …", som metodens sida och Word
    // skriver i en mening, lektionskortet säger och planen skattar mot (METODER.md under Fälten i metodens fil). punkter är
    // det eleven ska kunna efter perioden, som läraren kryssar för.
    mal: z.strictObject({
      rubrik: z.string().default(RUTORNAS_RUBRIKER.mal),
      text: z.string().default('Efter perioden ska eleven oftare kunna:'),
      overgripande: z.string().trim().min(10).max(160).regex(/^kunna /, 'Det övergripande målet börjar med "kunna", som på lektionskortet: "kunna läsa mellan raderna och visa ledtråden i texten."'),
      punkter: z.array(z.string()).min(1),
    }),
    // Snabbmallen som ramverk (metodriggen 2026-10-20, K-487, src/lib/snabbmall.ts): ett blad för veckans pass, eller två
    // till fyra veckors, med en rad per pass (fore och efter är kolumnernas namn), tre saker som ska med i varje pass att
    // kryssa (ska) och två rutor sist (sist). overst är högst två rader att fylla i en gång per blad. Den gamla formen,
    // med listor med fält före och efter passet, finns inte längre.
    snabbmall: z.strictObject({
      rubrik: z.string().default(RUTORNAS_RUBRIKER.snabbmall),
      text: text.optional(),
      pass: z.number().int().min(3, 'Bladet har 3 till 6 pass.').max(6, 'Bladet har 3 till 6 pass.'),
      period: z.enum(SNABB_PERIODER).default('veckan'),
      overst: z.array(text).max(2, 'Högst två rader överst.').optional(),
      fore: text,
      foreHjalp: text.optional(),
      efter: text,
      ska: z.array(text).length(3, 'Tre saker ska med i varje pass (ska).'),
      sist: z.array(text).length(2, 'Två rutor sist (sist).'),
      not: text.optional(),
    }).optional(),
    checklista: z.strictObject({
      rubrik: z.string().default(RUTORNAS_RUBRIKER.checklista),
      punkter: z.array(z.string()).min(1),
    }).optional(),
    grund: z.strictObject({
      rubrik: z.string().default(RUTORNAS_RUBRIKER.grund),
      text: z.string(),
      kallor: z.string().optional(),
    }).optional(),
    // Ramar: färdiga berättelseramar, textramar eller liknande som metoden arbetar i, sist på sidan
    // efter grunden. Varje ram har en inledning, en valfri översikt (tabell) och delar med fält.
    // En ram där alla fält är tomma är en mall att fylla i: på sidan visas bara inledningen, i
    // planeringsmallarna blir den sidor med skrivrum. huvud är fält att fylla i före delarna.
    ramar: z.strictObject({
      rubrik: z.string().default(RUTORNAS_RUBRIKER.ramar),
      text: stycken,
      // Namnet på det material som inte står i en bank, i nivåernas rader eller bland ramarna med blad, som Bladen och
      // korten i Faktatextsamtal i grupp (Kärnorna, korten, Egen text och kartläggningen; Niclas godkände förslaget
      // 2026-10-13). Med namnet får det materialet en egen fil att skriva ut, Word och pdf, i nedladdningsrutan
      // (src/lib/ovrigt.ts): annars ligger det sist i planeringsmallarna, efter bankens alla sidor.
      ovrigt: text.optional(),
      // Ramarna som hör till varje enhet i banken, med ramens rubrik: det som skrivs ut till varje text eller varje problem,
      // som bladet Kärnorna i Faktatextsamtal i grupp, som gruppen har på A3 i båda passen med varje text. De står då
      // också på varje enhets sida, med en egen knapp, så att sidan har allt som veckan behöver (Niclas 2026-10-13: "Om
      // kärnan används i varje text pass. Borde inte den också finnas på varje sida då? För då börjar sidan likna en
      // veckas lektion"). Det som skrivs ut en gång för hela perioden (kort, kartläggning) står inte här. Ramen står
      // kvar på metodens sida och i filerna som förut (src/lib/utskrift.ts, [id]/[enhet].astro).
      vidEnheterna: z.array(text).default([]),
      ramar: z.array(z.strictObject({
        rubrik: text,
        text: stycken,
        // Innehållstaggen på en post i metodens bank, som ett problem (Niclas 2026-10-18: "en innehållstag likt brainbreaks
        // har", "stora centrala delar av ämnet för problem"): en av ämnets taggar i standarden (src/lib/standard/,
        // INNEHALLSTAGGAR), för matematiken de fem delarna av det centrala innehållet i Lgr22. Sidan Ta fram ett
        // matteproblem visar den i postens rad och väljer ur den (src/lib/tafram.ts), och där stannar bygget om en post saknar
        // den.
        innehallstagg: z.string().superRefine((t, ctx) => {
          if (!Object.values(INNEHALLSTAGGAR).some((xs) => xs.some((x) => x.namn === t))) ctx.addIssue({ code: 'custom', message: `Innehållstaggen "${t}" finns inte i standarden. Taggarna i matematik: ${INNEHALLSTAGGAR.Matematik.map((x) => x.namn).join(', ')} (src/lib/standard/index.js).` });
        }).optional(),
        // Temat som en faktatext hör till (Faktatextsamtal i grupp, metodriggens leverans 2026-10-18 natt, samma fält i riggens
        // schema): fem texter på en nivå är ett tema, som Vatten, och temat har en lärarhandledning, ramen "Lärarhandledning:
        // <nivå>, <tema>" (src/lib/handledning.ts). Texten, dess modell och handledningen bär fältet, och Ta fram en
        // faktatext läser temat där i stället för ur etiketten "Vatten · text 1 av 5" (src/lib/tafram.ts).
        tema: text.optional(),
        // En litteraturlista (Chambers boksamtal i grupp, Niclas 2026-10-10, metodriggens TILL-SAJTEN 2026-10-12): bilder är en
        // bild per rad, bokens omslag, i en smal första kolumn utan rubrik, med sökvägen i metodens mapp
        // (public/stodundervisning/<id>/, som omslag/bas-01.jpg). bredder är kolumnernas relativa bredd, med bildens kolumn
        // först när bilder finns. I listans celler ritas [text](https://…) som en länk, **fet** och *kursiv*, och en cell
        // som bara är ett tal med en rad under (läspassen över bokens sidor) som ett stort tal (src/lib/litteraturlista.ts).
        oversikt: z.strictObject({
          kolumner: z.array(text).min(2),
          rader: z.array(z.array(z.string())).min(1),
          bilder: z.array(z.string().regex(/^[\w/-]+(\.[\w/-]+)*\.(jpg|png)$/, 'En bild i en översikt är en jpg eller png i metodens mapp, som omslag/bas-01.jpg.')).optional(),
          bredder: z.array(z.number().positive()).optional(),
        }).superRefine((o, ctx) => {
          if (o.bilder && o.bilder.length !== o.rader.length) ctx.addIssue({ code: 'custom', path: ['bilder'], message: `Översikten har ${o.rader.length} rader men ${o.bilder.length} bilder: en bild per rad, i radernas ordning.` });
          const n = o.kolumner.length + (o.bilder ? 1 : 0);
          if (o.bredder && o.bredder.length !== n) ctx.addIssue({ code: 'custom', path: ['bredder'], message: `Översikten har ${n} kolumner${o.bilder ? ', med bildens kolumn först,' : ''} men ${o.bredder.length} bredder.` });
        }).optional(),
        // Listor: elevmaterial i ramen (ordlistor, bokstäver, meningar, en kort text), flera per ram.
        // Kolumnrubriker bara när de betyder något; utan dem ritas listan utan rubrikrad. Ritas stort,
        // för att läggas på bordet och pekas i. Lärarnoten (delar) står före listorna på sidan och i
        // Word-filen med allt, efter dem i elevkopiorna. En kolumn där alla rader är tomma, bredvid kolumner
        // med text, blir en smal skrivkolumn för en kort anteckning, och listan är då lärarens protokoll i
        // vanlig textstorlek (kartläggningens Före och Efter). Ramens huvud står överst i den första listan.
        listor: z.array(z.strictObject({
          rubrik: z.string().optional(),
          kolumner: z.array(text).min(1).optional(),
          rader: z.array(z.array(z.string()).min(1)).min(1),
          // Lärarens lista bland elevens (kartläggningens uppgifter som läraren läser upp): står i husets typsnitt, inte
          // elevens (K-130, riggens docs/elevmaterial.md). Ett protokoll med skrivkolumn känns igen av sig självt.
          larare: z.boolean().optional(),
          // En bild över varje ord (Kompissamtal, kortet Peka på känslan, 2026-10-03): varje ord har en bild i bildbanken,
          // och sidan, utskriften och Word ritar bilden över ordet, för de yngsta som inte läser (metodriggens bildlistor).
          bilder: z.boolean().optional(),
          // Ett räkneblad (De fyra räknesätten, metodriggens TILL-SAJTEN 2026-10-04): listan är elevens blad med en uppgift
          // per rad, och i Word får varje uppgift en ruta med uttrycket och ett rutnät att räkna i under, en siffra per ruta
          // (rutor: kolumner och rader, rutaCm: rutans sida), eller en tom talrad att rita hoppen på (talrad). perRad är
          // uppgifter per rad (två om inget sägs). En rad utan siffror är bladets uppmaning och blir en bred ruta sist.
          // Sidan visar listan som förut, med en hänvisning till bladet i planeringsmallarna.
          rakneblad: z.strictObject({
            rutor: z.tuple([z.number().int().min(2).max(16), z.number().int().min(1).max(10)]).optional(),
            rutaCm: z.number().min(0.4).max(1.2).optional(),
            perRad: z.number().int().min(1).max(4).optional(),
            talrad: z.boolean().optional(),
          }).refine((r) => !!r.talrad !== !!r.rutor, 'Ett räkneblad har antingen rutor (ett rutnät) eller talrad: true.').optional(),
        }).superRefine((l, ctx) => {
          const n = l.kolumner?.length ?? l.rader[0].length;
          l.rader.forEach((r, i) => { if (r.length !== n) ctx.addIssue({ code: 'custom', path: ['rader', i], message: `Raden ska ha ${n} celler, som ${l.kolumner ? 'rubrikerna' : 'första raden'}.` }); });
          if (l.rakneblad && n !== 1) ctx.addIssue({ code: 'custom', path: ['rakneblad'], message: 'Ett räkneblad har en uppgift per rad, i en kolumn.' });
        })).optional(),
        huvud: z.array(ramFalt).optional(),
        // ord: orden som en del i ett uppslagsverk förklarar, som tecknet och den lugna platsen i Relationell vägledning (K-821;
        // Niclas 2026-11-23: "en egen tydlig beskrivning som länkas till när de nämns"). namn är ordet som texten skriver det
        // oftast och former de andra formerna, som sitt tecken. Texten leder till delens sida första gången under varje rubrik
        // (src/lib/uppslag.ts, METODER.md under Uppslagsverket).
        delar: z.array(z.strictObject({ rubrik: text, falt: z.array(ramFalt).min(1), ord: z.array(z.strictObject({ namn: text, former: z.array(text).min(1).optional() })).min(1).max(4).optional() })).min(1),
        // Sagoformen (Skrivkurs: sagoboken, Niclas 2026-10-02: mallarna ska kännas som sagor, med kurbits överst och en
        // drake som ram, och "Du behåller såklart all snygg design på alla mallar"): ramen ritas i Word som blad i en
        // sagobok (sagoblad i src/lib/metoddocx.ts, ornamenten i src/lib/sagoform.js, båda ur metodriggen). form: vag
        // (sagans väg), berg (Spänningsberget), portratt (hjältens kort), kort (listorna som kort, två på ett A4), omslag,
        // sida och forfattare (bokens blad, utan sidfot), skyltar (vägskyltarna, två på ett A4). ram: lindorm eller
        // slinga (förval). bilder: bildbankens ord för stationerna, i fältens ordning. sidor: sagans väg på flera blad.
        // radMm: radernas höjd. rita: en ruta att rita i bredvid raderna. kortbilder: stationens rundel i stället för
        // radens nummer, per lista och rad (null ger en prick). sidfot: bara formen sida, för ett blad som inte är en sida i
        // boken (inbjudan, kort): bladet får sidfot med ramens namn och rutan Till läraren (metodriggen 2026-10-09).
        sagoform: z.strictObject({
          form: z.enum(['vag', 'berg', 'portratt', 'kort', 'omslag', 'sida', 'forfattare', 'skyltar']),
          ram: z.enum(['lindorm', 'slinga']).optional(),
          titel: z.string().optional(),
          undertitel: z.string().optional(),
          bilder: z.array(z.string()).optional(),
          sidor: z.number().int().min(1).max(4).optional(),
          radMm: z.number().min(5).max(20).optional(),
          rita: z.boolean().optional(),
          kortbilder: z.record(z.string(), z.array(z.string().nullable())).optional(),
          sidfot: z.boolean().optional(),
        }).optional(),
        // Bildserien (Seriesamtal, metodriggens TILL-SAJTEN 2026-10-04): id för en bildserie i metodens scenfil,
        // src/data/bildserier/<metodens id>.json, ritad i kod ur metodriggen (src/lib/serieritning.js). Rutorna står efter
        // ramens delar, på sidan två i bredd och i Word som elevens blad på ett liggande A4 med seriens namn och en rad för
        // namnet. En serie med en enda ruta (provbilden) står stort direkt efter ramens text. Bygget stannar om serien
        // saknas i scenfilen (src/lib/bildserier-bygge.ts).
        serie: z.string().regex(/^[a-z0-9-]+$/, 'Seriens id skrivs med a–z, 0–9 och bindestreck, som i scenfilen.').refine((s) => !/^(mall|ark)-/.test(s), 'Ett id som börjar med mall- eller ark- krockar med mallarnas och arkens filer.').optional(),
        // Ett ark att klippa ut efter ramens delar, ritat i kod (src/lib/serieritning.js): bubblor är sex tankebubblor,
        // tre pratbubblor och en bubbla för det någon ropar, på ett A4 med kortarkens marginal på 1 cm.
        ark: z.enum(['bubblor']).optional(),
        // Delarna är kursens veckor eller lektioner (De fyra räknesätten, Niclas 2026-10-04: "Veckorna kan göras som
        // lektionerna i Ljudlek i grupp, så att läraren trycker på en vecka och kommer till den"): sidan visar ett kort per
        // del överst i ramen, med delens rubrik och första fält (Fokus), som leder till delen, och ramen står i menyn. I
        // Word börjar varje del på en ny sida, tätare, med sin bild På bordet (pabordet med efter: "del: <rubrik>") under.
        lektioner: z.boolean().optional(),
      })),
      efter: z.string().optional(),
    }).optional(),
    // Diplom eller intyg att dela ut efter perioden: en sida i planeringsmallarna. En rad som bara
    // består av understreck blir en skrivlinje.
    diplom: z.strictObject({
      kicker: z.string().optional(),
      rubrik: z.string().default(RUTORNAS_RUBRIKER.diplom),
      text: z.array(text).min(1),
      underskrifter: z.array(text).default([]),
    }).optional(),
    // Kort att klippa och hålla i handen (bråkkursen): listor i ramarna vars rubrik innehåller någon av texterna
    // ritas som kort med streckad kant, på sidan och i Word. Rubrikens två första led ("Vecka 1 · Pass 1") är
    // kortens grupp: i Word börjar varje grupp på ny sida, och meningskorten får gruppen och ett nummer i hörnet.
    // kopior: listor vars rubrik innehåller texten ritas i så många exemplar i Word, som problemet ett per par.
    // Samma form som metodriggens rigg.json (src/lib/brak.ts har reglerna).
    kort: z.strictObject({
      listor: z.array(z.string()).min(1),
      kopior: z.record(z.string(), z.number().int().min(2).max(10)).optional(),
    }).optional(),
    // Elevens blad: fälten i en ram får en höjd i cm, så att eleven kan skriva och rita i dem och bladet fyller
    // sidan i planeringsmallarna. Nyckeln är ramens rubrik, och fälten heter som i ramen.
    elevblad: z.record(z.string(), z.record(z.string(), z.number().positive().max(20))).default({}),
    // Mallar att skriva ut, klippa och lägga på bordet: bråkplanket och tallinjerna, sist i planeringsmallarna på
    // liggande A4 och som bilder på sidan. Det hela är langdCm långt (standard 26) i planket och på linjen från 0
    // till 1, så att bitarna kan läggas mot linjen. En linje till 2 är lika lång som linjen till 1, så där är det
    // hela hälften så långt. radhojd och mellanrum är i twips, som i riggen.
    // typ matta är ett blad att lägga material på (decimalmattan): kolumner med namnet i ett band, höga rutor som
    // fyller en liggande sida, ett decimalkomma efter kolumn nummer komma och regeln i foten (fot). Med enPerSida
    // får varje kolumn ett eget stående A4 (ett ark per talsort för tiobas). En mattas text är till läraren och står
    // bara på sidan; på bladet står underraden (En matta per elev · Namn).
    // typ rutnat är mattans form med rader: ett band med kolumnnamnen, som får vara tomma för att eleven skriver dem
    // ("Vad kan rubrikerna vara?"), och rader rutor som fyller sidan: sexfältaren, jämförelsetabellen, tabellmallen.
    // typ flode är rutor i följd med en pil mellan och namnet i ett band överst: tidslinjen, orsak-verkan-kedjan,
    // problem-lösning-rutan. Båda är elevblad på liggande A4; texten är till läraren och står bara på sidan.
    // typ serie är tomma rutor att rita en serie i (Seriesamtal, metodriggens TILL-SAJTEN 2026-10-04): rutor 2, 4 eller
    // 6, numrerade, med platsens och personernas ruta i den första och en rad för det som händer under varje, på liggande
    // A4 med underraden och en rad för elevens namn. etiketter ersätter numren med ett namn per ruta (Så kan det bli),
    // och de rutorna är högre, så att eleven har plats att rita. Rutorna ritas i kod (src/lib/serieritning.js), samma på
    // sidan och i Word.
    // typ talruta är ett rutnät över ett liggande A4 (De fyra räknesätten, metodriggens TILL-SAJTEN 2026-10-04), med
    // rutor på rutaCm och var tionde linje tjockare, så att tiotalen syns när eleven ritar rektangeln från övre vänstra
    // hörnet. En matta med enPerSida och rader delar varje ark i så många lika höga fält med en streckad linje emellan
    // (räknemattan: det första talet ovanför linjen, det andra under).
    mallar: z.array(z.strictObject({
      rubrik: text,
      text: z.string().optional(),
      typ: z.enum(['brakplank', 'tallinjer', 'matta', 'rutnat', 'flode', 'serie', 'talruta']),
      rutor: z.union([z.literal(2), z.literal(4), z.literal(6)]).optional(),
      rader: z.number().int().min(1).max(12).optional(),
      // Ett tomt namn är en rubrik som eleven skriver själv; bara ett rutnät får ha det (se superRefine nedan).
      kolumner: z.array(z.string().trim()).min(1).optional(),
      komma: z.number().int().positive().optional(),
      underrad: z.string().optional(),
      fot: z.string().optional(),
      enPerSida: z.boolean().optional(),
      namnare: z.array(z.number().int().positive()).optional(),
      // Bråkplankets och tallinjernas etiketter (false stänger av dem), eller seriemallens namn på rutorna.
      etiketter: z.union([z.boolean(), z.array(text).min(1)]).optional(),
      langdCm: z.number().positive().optional(),
      rutaCm: z.number().min(0.4).max(1.5).optional(),
      radhojd: z.number().int().positive().optional(),
      mellanrum: z.number().int().positive().optional(),
      linjer: z.array(z.strictObject({ till: z.number().int().positive(), delar: z.number().int().positive(), langdCm: z.number().positive().optional() })).optional(),
    })).default([]),

    // Lathunden: fyra sidor ur Niclas snabbguide (Metoden, Ett pass, Mallen, Material). Egen sida
    // /stodundervisning/<id>/lathund, utskrift i liggande A4 och Word-fil. Faktarutorna passlängd,
    // grupp och period hämtas från tid, grupp och period ovan; kraven från urval, checklistan och
    // snabbmallen från metoden, så att lathunden aldrig säger emot metoden.
    lathund: z.strictObject({
      innehall: text,
      metoden: z.strictObject({
        text: stycken,
        ruta: z.strictObject({ rubrik: text, inledning: z.string().optional(), punkter: z.array(punkt).min(1), efter: z.string().optional() }),
        tabell: rubrikTabell,
        not: z.string().optional(),
      }),
      pass: z.strictObject({
        rubrik: text,
        textRubrik: text,
        // Knappen som skriver ut bara textrutan. Utan värde: "Skriv ut passexemplet" när textRubrik börjar med Gruppen
        // (lärarens berättelse om passet), annars "Skriv ut till eleverna" (passUtskrift i src/lib/metod.ts, K-074).
        utskrift: z.string().optional(),
        titel: z.string().optional(),
        text: stycken,
        // Det läraren säger när texten eller problemet reds ut, som pratbubblor under textrutan (Niclas 2026-10-07:
        // "någon pratbubbla vad läraren säger när problemet bryts ner just i passet där"). För en kort textruta, som
        // ett problem: en lathund som berättar passet i textrutan har replikerna där. Utan citattecken.
        repliker: z.array(z.string()).max(3).default([]),
        forberett: z.strictObject({ rubrik: text, text: stycken }),
        klarTidigt: z.string().optional(),
        schema: z.strictObject({
          rubrik: text,
          // Kolumnernas rubriker, när raderna inte är passets minuter (Texttyper i grupp, 2026-10-09: hur läraren tänker
          // högt i sju steg, med numret i den första kolumnen och det läraren gör och säger i den andra).
          kolumner: z.tuple([text, text]).default(['Tid', 'Vad händer']),
          rader: z.array(z.strictObject({ tid: text, fas: text, vad: text, fraser: z.array(z.string()).default([]) })).min(1),
        }),
      }),
      mall: z.strictObject({
        rubrik: text,
        underrad: z.string().optional(),
        block: z.array(z.discriminatedUnion('typ', [
          z.strictObject({ typ: z.literal('spalter'), kolumner: z.array(z.strictObject({ namn: text, fraga: text })).min(2), rader: z.number().int().min(1).default(5) }),
          z.strictObject({ typ: z.literal('skrivruta'), rubrik: text, text: z.string().optional(), rader: z.number().int().min(1).default(3) }),
          z.strictObject({
            typ: z.literal('tavla'),
            text,
            fraga: text,
            listor: z.array(z.strictObject({ rubrik: text, punkter: z.array(text).min(1) })).min(1),
            tabell: rubrikTabell,
            annat: z.strictObject({ rubrik: text, rader: z.array(text).min(1) }).optional(),
            svar: z.string().optional(),
            citat: z.array(z.string()).default([]),
          }),
          z.strictObject({ typ: z.literal('snabbmall') }),
          rubrikTabell.extend({ typ: z.literal('tabell') }),
          z.strictObject({ typ: z.literal('kedja'), rubrik: text, steg: z.array(text).min(2), citat: z.string().optional() }),
          z.strictObject({ typ: z.literal('not'), text }),
        ])).min(1),
      }),
      material: z.strictObject({
        rubrik: text,
        kravEtikett: z.string().default('Textkrav'),
        var: z.strictObject({ rubrik: text, punkter: z.array(punkt).min(1), efter: z.string().optional() }),
        bordet: z.array(text).min(1),
        varjePass: z.string().optional(),
        // Uppföljningen på lathundens sida 4 i kortare form, i stället för uppföljningens rader, när de inte ryms i rutan
        // (Kortskrivning: skriv varje dag 2026-10-14, metodriggens bild4.uppfoljning). Metodens tabell står kvar på sidan.
        uppfoljning: z.array(z.strictObject({ nar: text, vad: text })).min(1).optional(),
      }),
    }).optional(),
  });
const stodundervisning = defineCollection({
  loader: glob({ pattern: '**/[^_]*.yaml', base: './src/content/stodundervisning' }),
  schema: metodensFalt.superRefine((d, ctx) => {
    // Täckningskartan (K-241): årskurstexten ska gå att läsa som ett spann och stämma med nivåerna.
    const akFel = arskursFel(d);
    if (akFel) ctx.addIssue({ code: 'custom', path: ['arskursText'], message: akFel });
    // Taggarnas slag, och Intensivträning och Lektionsupplägg mot faktarutans tid (K-463, src/lib/upplagg.ts).
    for (const fel of metodensTaggfel(d)) ctx.addIssue({ code: 'custom', path: ['taggar'], message: fel });
    // Faktarutans grupp, tid och period läses i fast form för metodbankens kort (K-465, src/lib/kortfakta.ts).
    for (const fel of faktaFel(d)) ctx.addIssue({ code: 'custom', path: ['grupp'], message: fel });
    // Orden som en del i uppslagsverket förklarar (K-821, src/lib/uppslag.ts).
    for (const fel of uppslagsordFel(d)) ctx.addIssue({ code: 'custom', path: ['ramar'], message: fel });
    // En lektion har serie, formaga och tranar tillsammans, och ingen egen lektionsbank. Att serien och förmågan finns
    // prövas i src/lib/serie.ts, där alla metoder är kända.
    const lektionsfalt = [d.serie, d.formaga, d.tranar].filter((x) => x !== undefined).length;
    if (lektionsfalt > 0 && lektionsfalt < 3) ctx.addIssue({ code: 'custom', path: ['serie'], message: 'En lektion i en serie har serie, formaga och tranar, alla tre.' });
    if (d.serie && d.lektionsbank) ctx.addIssue({ code: 'custom', path: ['lektionsbank'], message: 'En lektion kan inte ha en egen lektionsbank.' });
    // Extrafilmerna: en huvudfilm först, egna nummer och en plats som finns, så att filmen står där den förklarar i
    // sidan, utskriften och Word-filen (src/lib/film.ts).
    if (d.filmer.length && !d.film) ctx.addIssue({ code: 'custom', path: ['filmer'], message: 'En extrafilm kräver en huvudfilm (fältet film), som står efter faktarutan.' });
    // Varje film hittas i Word och i utskriften genom rubriken och ingressen (scripts/paritet.mjs), så de är filmens egna.
    const nycklar = [d.film, ...d.filmer].filter((f) => f !== undefined).map((f) => `${f.rubrik}\n${f.ingress}`);
    nycklar.forEach((n, i) => { if (nycklar.indexOf(n) !== i) ctx.addIssue({ code: 'custom', path: ['filmer', i - 1, 'rubrik'], message: 'Två filmer har samma rubrik och ingress; ge filmen en egen rubrik.' }); });
    d.filmer.forEach((f, i) => {
      const sti = ['filmer', i, 'efter'];
      if (d.filmer.findIndex((x) => x.nr === f.nr) !== i) ctx.addIssue({ code: 'custom', path: ['filmer', i, 'nr'], message: `Två extrafilmer har nr ${f.nr}; filerna skulle krocka.` });
      const v = tolkaEfter(f.efter);
      const fel = v && platsFel(d, v);
      if (fel) ctx.addIssue({ code: 'custom', path: sti, message: `${fel}.` });
    });
    // Kartan (src/lib/karta.ts): varje rad hör till en del i en ram med lektioner, med delens första led först.
    d.tabeller.forEach((t, ti) => { if (t.karta) t.rader.forEach((r, i) => { if (!radensDel(d, r)) ctx.addIssue({ code: 'custom', path: ['tabeller', ti, 'rader', i, 0], message: `Kartans rad "${(r[0] ?? '').split('\n')[0]}" hör inte till någon del i en ram med lektioner: första ledet ska vara delens, som Vecka 1.` }); }); });
    // Och åt andra hållet (granskningen 2026-10-04): högst en karta, varje vecka med en egen rad, och veckornas första led
    // unika, eftersom ledet är veckans namn i kartan och i Words bokmärke. En ram med lektioner har inga listor, eftersom
    // sidan ritar veckorna bara i en ram utan listor.
    const kartor = d.tabeller.filter((t) => t.karta);
    if (kartor.length > 1) ctx.addIssue({ code: 'custom', path: ['tabeller'], message: `Metoden har ${kartor.length} tabeller med karta: true; kursen har en karta.` });
    const veckor = (d.ramar?.ramar ?? []).flatMap((r, ri) => (r.lektioner ? r.delar.map((del, di) => ({ ri, di, led: forstaLed(del.rubrik) })) : []));
    veckor.forEach((v, i) => {
      if (veckor.findIndex((x) => x.led === v.led) !== i) ctx.addIssue({ code: 'custom', path: ['ramar', 'ramar', v.ri, 'delar', v.di, 'rubrik'], message: `Två veckor börjar med "${v.led}"; ledet före · är veckans namn i kartan och ska vara unikt.` });
      if (kartor.length && !kartor[0].rader.some((r) => forstaLed(r[0] ?? '') === v.led)) ctx.addIssue({ code: 'custom', path: ['ramar', 'ramar', v.ri, 'delar', v.di, 'rubrik'], message: `${v.led} har ingen rad i kartan "${kartor[0].rubrik}"; varje vecka visar sin rad.` });
    });
    (d.ramar?.ramar ?? []).forEach((r, ri) => { if (r.lektioner && r.listor) ctx.addIssue({ code: 'custom', path: ['ramar', 'ramar', ri, 'lektioner'], message: 'En ram med lektioner har inga listor: lägg listorna i en egen ram.' }); });
    // Veckans material (src/lib/veckomaterial.ts, Niclas 2026-10-06): det som nämner en enda vecka står vid veckan. En
    // rubrik som nämner en vecka som inte finns, eller två veckor, skulle hamna utanför veckorna utan att någon ser det.
    for (const f of veckofel(d)) ctx.addIssue({ code: 'custom', path: f.li === undefined ? ['ramar', 'ramar', f.ri, 'rubrik'] : ['ramar', 'ramar', f.ri, 'listor', f.li, 'rubrik'], message: f.text });
    // Bilderna På bordet: egna nummer och en plats som finns (src/lib/pabordet.ts), och nivåerna med egna namn.
    d.pabordet.forEach((b, i) => {
      if (d.pabordet.findIndex((x) => x.nr === b.nr) !== i) ctx.addIssue({ code: 'custom', path: ['pabordet', i, 'nr'], message: `Två bilder På bordet har nr ${b.nr}; filerna skulle krocka.` });
      const v = tolkaEfter(b.efter);
      const fel = v && platsFel(d, v);
      if (fel) ctx.addIssue({ code: 'custom', path: ['pabordet', i, 'efter'], message: `${fel.replace(/filmen/g, 'bilden')}.` });
    });
    // De centrala sakerna: en gång var, och en plats vars text nämner saken (src/lib/centrala.ts).
    d.centrala.forEach((x, i) => {
      if (d.centrala.findIndex((y) => y.id === x.id) !== i) ctx.addIssue({ code: 'custom', path: ['centrala', i, 'id'], message: `${x.id} står två gånger.` });
      const c = centralAv(x.id);
      const v = tolkaTextplats(x.efterText);
      const fel = c && v && textplatsFel(d, c, v);
      if (fel) ctx.addIssue({ code: 'custom', path: ['centrala', i, 'efterText'], message: `${fel}.` });
    });
    // Lektionskorten: lektionens namn när korten är fler än ett, och en plats som finns (src/lib/lektionskort.ts).
    // Materialet har minst en ram, utom när det har lektionskortet eller kontraktet och schemat ensamma (TIL i grupp), och
    // kontraktet och schemat är material: de står i Materialet (Niclas 2026-10-17).
    if (d.ramar && !d.ramar.ramar.length && !d.lektionskort.length && !d.hem?.kontrakt && !d.hem?.schema) ctx.addIssue({ code: 'custom', path: ['ramar', 'ramar'], message: 'Materialet behöver minst en ram, ett lektionskort eller kontraktet och schemat (METODER.md under Lektionskortet, och raden Hem och skola i tabellen över modellens delar).' });
    if ((d.hem?.kontrakt || d.hem?.schema) && !d.ramar) ctx.addIssue({ code: 'custom', path: ['hem'], message: 'Kontraktet och schemat är material och står i Materialet, så metoden behöver ramar (METODER.md, tabellen över modellens delar, Hem och skola).' });
    const kortFel = lektionskortFel(d);
    if (kortFel) ctx.addIssue({ code: 'custom', path: ['lektionskort'], message: kortFel });
    d.lektionskort.forEach((k, i) => {
      const v = tolkaEfter(k.efter ?? LEKTIONSKORT_PLATS);
      const fel = v && platsFel(d, v);
      if (fel) ctx.addIssue({ code: 'custom', path: ['lektionskort', i, 'efter'], message: `${fel.replace(/filmen/g, 'lektionskortet')}.` });
    });
    d.nivaer.forEach((n, i) => { if (d.nivaer.findIndex((x) => x.namn === n.namn) !== i) ctx.addIssue({ code: 'custom', path: ['nivaer', i, 'namn'], message: `Nivån ${n.namn} står två gånger.` }); });
    d.mallar.forEach((m, i) => { if (m.rutaCm && m.typ !== 'talruta') ctx.addIssue({ code: 'custom', path: ['mallar', i, 'rutaCm'], message: 'Bara en talruta har rutaCm.' }); });
    // Förmågorna numreras i följd från 1, så att en lektions formaga aldrig pekar på en annan förmåga än den skrevs för.
    d.lektionsbank?.formagor.forEach((f, i) => { if (f.nr !== i + 1) ctx.addIssue({ code: 'custom', path: ['lektionsbank', 'formagor', i, 'nr'], message: `Förmågan "${f.namn}" ska ha nummer ${i + 1}: förmågorna numreras i följd från 1.` }); });
    // Lathundens block snabbmall hämtar metodens snabbmall; utan den skulle blocket tyst försvinna.
    if (d.lathund?.mall.block.some((b) => b.typ === 'snabbmall') && !d.snabbmall) {
      ctx.addIssue({ code: 'custom', path: ['lathund', 'mall', 'block'], message: 'Blocket snabbmall kräver att metoden har en snabbmall.' });
    }
    // Tavlan i exemplet hämtas ur lathunden.
    if (d.exempel?.tavla && !d.lathund?.mall.block.some((b) => b.typ === 'tavla')) {
      ctx.addIssue({ code: 'custom', path: ['exempel', 'tavla'], message: 'exempel.tavla kräver ett block av typen tavla i lathund.mall.' });
    }
    // Passöversikten: stegens faser och arbetsformens faser måste finnas som rader i tidsschemat.
    const faser = new Set((d.tidsschema?.rader ?? []).map((r) => r.fas.toLowerCase()));
    const medFas = (d.passrutin?.steg ?? []).filter((s): s is { text: string; fas: string } => typeof s !== 'string');
    if (medFas.length && !d.tidsschema) ctx.addIssue({ code: 'custom', path: ['passrutin', 'steg'], message: 'Steg med fas kräver ett tidsschema med samma faser.' });
    for (const s of medFas) if (!faser.has(s.fas.toLowerCase())) ctx.addIssue({ code: 'custom', path: ['passrutin', 'steg'], message: `Fasen "${s.fas}" finns inte som rad i tidsschemat.` });
    if (medFas.length && medFas.length !== d.passrutin!.steg.length) ctx.addIssue({ code: 'custom', path: ['passrutin', 'steg'], message: 'Antingen har alla steg en fas eller inget.' });
    for (const del of d.arbetsform?.delar ?? []) for (const f of del.faser ?? []) if (!faser.has(f.toLowerCase())) ctx.addIssue({ code: 'custom', path: ['arbetsform', 'delar'], message: `Fasen "${f}" finns inte som rad i tidsschemat.` });
    // Tidsschemats varianter och passets tider i tidsschemats text, och lathunden som säger varianten med standardens mening
    // (K-515, tidsschematsFel och varianternasFel i standarden), så att metoden är roten för planen och riggen prövar samma.
    for (const f of tidsschematsFel(d)) ctx.addIssue({ code: 'custom', path: ['tidsschema'], message: f });
    for (const f of lararensFragorFel(d)) ctx.addIssue({ code: 'custom', path: ['lararensFragor'], message: f });
    if (d.lathund) for (const f of varianternasFel(d, allaTexter(d.lathund), { lathund: !!d.tidsschema?.varianter?.length, var: 'Lathunden' })) ctx.addIssue({ code: 'custom', path: ['lathund'], message: f });
    // Lathundens pass är tidsschemat minut för minut: samma faser i samma ordning och samma tider (utan "min",
    // Före passet som Före), med stegnumret "N · " framför de faser som är steg och numren i följd från 1. Så säger
    // lathunden aldrig emot sidan, och ett fel i riggens intag stoppar bygget i stället för att hittas i bilderna.
    if (d.lathund && d.tidsschema) {
      const lh = d.lathund.pass.schema.rader;
      const ts = d.tidsschema.rader;
      const sti = ['lathund', 'pass', 'schema', 'rader'];
      const tid = (t: string) => t.replace(/-/g, '–').replace(/\s*min$/, '').replace(/^Före \p{L}+$/u, 'Före');
      if (lh.length !== ts.length) ctx.addIssue({ code: 'custom', path: sti, message: `Lathundens pass har ${lh.length} rader och tidsschemat ${ts.length}; de ska vara samma faser.` });
      let nr = 0;
      lh.forEach((r, i) => {
        const m = r.fas.match(/^(\d+) · (.+)$/);
        if (m && Number(m[1]) !== ++nr) ctx.addIssue({ code: 'custom', path: [...sti, i, 'fas'], message: `"${r.fas}" ska ha stegnumret ${nr}: numren går i följd från 1.` });
        const t = ts[i];
        if (!t) return;
        const fas = m ? m[2] : r.fas;
        if (fas !== t.fas) ctx.addIssue({ code: 'custom', path: [...sti, i, 'fas'], message: `Rad ${i + 1} i lathundens pass heter "${fas}" men "${t.fas}" i tidsschemat.` });
        if (tid(r.tid) !== tid(t.tid)) ctx.addIssue({ code: 'custom', path: [...sti, i, 'tid'], message: `Rad ${i + 1} i lathundens pass (${fas}) har tiden "${r.tid}" men "${t.tid}" i tidsschemat.` });
      });
      // Tabellen på lathundens första sida: en cell som börjar med "N · Fas" och tiden "A–B min" på nästa rad ska ha
      // fasens starttid och sluttiden för fasen eller en senare fas (ett steg kan spänna över flera faser).
      const spann = (t: string) => t.match(/^(\d+)[–-](\d+) min/);
      d.lathund.metoden.tabell.rader.forEach((rad, i) => {
        const m = (rad[0] ?? '').match(/^\d+ · ([^\n]+)\n(\d+)[–-](\d+) min/);
        if (!m) return;
        const [, namn, fran, till] = m;
        const cell = ['lathund', 'metoden', 'tabell', 'rader', i, 0];
        const j = ts.findIndex((t) => t.fas === namn);
        if (j < 0) { ctx.addIssue({ code: 'custom', path: cell, message: `"${namn}" i lathundens tabell finns inte som fas i tidsschemat.` }); return; }
        const slut = ts.slice(j).map((t) => spann(t.tid)?.[2]);
        if (spann(ts[j].tid)?.[1] !== fran || !slut.includes(till)) ctx.addIssue({ code: 'custom', path: cell, message: `"${namn}" har tiden ${fran}–${till} min i lathundens tabell men ${ts[j].tid} i tidsschemat.` });
      });
    }
    // Elevens blad: ramen och fälten måste finnas, annars får bladet tyst ingen höjd.
    for (const [ramnamn, falt] of Object.entries(d.elevblad)) {
      const ram = d.ramar?.ramar.find((r) => r.rubrik === ramnamn);
      if (!ram) { ctx.addIssue({ code: 'custom', path: ['elevblad', ramnamn], message: `Ramen "${ramnamn}" finns inte.` }); continue; }
      const namn = new Set(ram.delar.flatMap((del) => del.falt.map((f) => f.rubrik)));
      for (const f of Object.keys(falt)) if (!namn.has(f)) ctx.addIssue({ code: 'custom', path: ['elevblad', ramnamn, f], message: `Fältet "${f}" finns inte i ramen "${ramnamn}".` });
    }
    // Läskorten (K-063): en lista med två kolumner där den ena har bågtecken är en lästräningstext. Kolumnen utan stöd
    // ska vara samma text utan bågar, ordfog och bindestreck, ingen båge får ha fler än fyra ord, och en text har fem
    // till åtta meningar, som i metodriggen. Annars stoppar bygget, så att korten aldrig säger emot varandra.
    (d.ramar?.ramar ?? []).forEach((ram, ri) => (ram.listor ?? []).forEach((l, li) => {
      if ((l.kolumner ?? []).length !== 2) return;
      const k = [0, 1].find((ci) => l.rader.some((r) => (r[ci] ?? '').includes(BAGE)));
      if (k === undefined) return;
      const sti = ['ramar', 'ramar', ri, 'listor', li];
      if (l.rader.length < 5 || l.rader.length > 8) ctx.addIssue({ code: 'custom', path: sti, message: `Lästräningstexten "${l.rubrik ?? ''}" har ${l.rader.length} meningar; den ska ha fem till åtta.` });
      l.rader.forEach((r, i) => {
        if (utanStod(r[k] ?? '') !== (r[1 - k] ?? '')) ctx.addIssue({ code: 'custom', path: [...sti, 'rader', i], message: `Meningen utan stöd ska vara "${utanStod(r[k] ?? '')}", men är "${r[1 - k] ?? ''}".` });
        for (const g of ordgrupper(r[k] ?? '')) if (g.filter((ord) => /\p{L}/u.test(ord)).length > 4) ctx.addIssue({ code: 'custom', path: [...sti, 'rader', i], message: `Bågen "${g.join(' ')}" har fler än fyra ord.` });
      });
    }));
    // Korten: varje text ska träffa minst en lista i ramarna, annars ritas inga kort.
    const listrubriker = (d.ramar?.ramar ?? []).flatMap((r) => (r.listor ?? []).map((l) => l.rubrik ?? ''));
    for (const t of d.kort?.listor ?? []) if (!listrubriker.some((r) => r.includes(t))) ctx.addIssue({ code: 'custom', path: ['kort', 'listor'], message: `Ingen lista i ramarna har "${t}" i rubriken.` });
    d.mallar.forEach((m, i) => { if (m.typ === 'tallinjer' && !m.linjer?.length) ctx.addIssue({ code: 'custom', path: ['mallar', i, 'linjer'], message: 'Tallinjer kräver minst en linje.' }); });
    d.mallar.forEach((m, i) => { if ((m.typ === 'matta' || m.typ === 'rutnat' || m.typ === 'flode') && !m.kolumner?.length) ctx.addIssue({ code: 'custom', path: ['mallar', i, 'kolumner'], message: `Mallen ${m.typ} kräver minst en kolumn.` }); });
    d.mallar.forEach((m, i) => { if (m.typ === 'flode' && (m.kolumner?.length ?? 0) < 2) ctx.addIssue({ code: 'custom', path: ['mallar', i, 'kolumner'], message: 'Ett flöde kräver minst två rutor.' }); });
    d.mallar.forEach((m, i) => { if (m.typ !== 'rutnat' && m.kolumner?.some((k) => !k)) ctx.addIssue({ code: 'custom', path: ['mallar', i, 'kolumner'], message: `Bara ett rutnät får ha tomma kolumnnamn; mallen ${m.typ} behöver namn i varje kolumn.` }); });
    d.mallar.forEach((m, i) => { if (m.komma && m.komma >= (m.kolumner?.length ?? 0)) ctx.addIssue({ code: 'custom', path: ['mallar', i, 'komma'], message: 'Kommat står efter en kolumn som har fler kolumner efter sig.' }); });
    // Seriemallen har sina rutor och ett namn per ruta när den har namn; rutor och namnen hör bara till den.
    d.mallar.forEach((m, i) => {
      if (m.typ === 'serie' && !m.rutor) ctx.addIssue({ code: 'custom', path: ['mallar', i, 'rutor'], message: 'En seriemall har rutor: 2, 4 eller 6.' });
      if (m.typ !== 'serie' && m.rutor) ctx.addIssue({ code: 'custom', path: ['mallar', i, 'rutor'], message: 'Bara en seriemall (typ serie) har rutor.' });
      if (Array.isArray(m.etiketter) && (m.typ !== 'serie' || m.etiketter.length !== m.rutor)) ctx.addIssue({ code: 'custom', path: ['mallar', i, 'etiketter'], message: m.typ === 'serie' ? `Seriemallen har ${m.rutor} rutor och ska ha lika många namn.` : 'En lista med namn hör till en seriemall; bråkplanket och tallinjerna har etiketter: false.' });
      if (m.typ === 'serie' && m.etiketter === false) ctx.addIssue({ code: 'custom', path: ['mallar', i, 'etiketter'], message: 'En seriemall har numrerade rutor utan etiketter, eller en lista med namn.' });
    });
    // Citattecknen går jämnt ut i varje stycke, och en radbrytning börjar ett nytt (K-174, Skrivkurs: sagoboken
    // 2026-10-02: musens saga i pass 1 saknade sitt avslutande citattecken, och en mening i tidsschemat hade ett för mycket).
    // "åk" och siffran efter står ihop med ett hårt mellanslag, så att raden aldrig bryts mellan dem, som metodriggens
    // build/tecken.mjs skriver dem (K-188: de äldre metoderna hade vanligt mellanslag på 58 ställen, de nyare hårt).
    citat(ctx, d, []);
    // Sagoformens bilder finns i bildbanken, och kortbilder nämner ramens egna listor, annars saknas rundeln på bladet.
    const iBildbanken = (ord: string) => !!(bildbankData as { ord: Record<string, string> }).ord[ord.trim().toLowerCase()];
    // En lista med bilder har en bild till varje ord, annars står ordet utan sitt ansikte.
    (d.ramar?.ramar ?? []).forEach((r, ri) => (r.listor ?? []).forEach((l, li) => {
      if (l.bilder) for (const ord of l.rader.flat()) if (ord.trim() && !iBildbanken(ord)) ctx.addIssue({ code: 'custom', path: ['ramar', 'ramar', ri, 'listor', li, 'bilder'], message: `Ordet "${ord}" har ingen bild i bildbanken (public/bildbank/ och src/data/bildbank.json), så listan kan inte ritas med bilder.` });
    }));
    (d.ramar?.ramar ?? []).forEach((r, ri) => {
      const s = r.sagoform;
      if (!s) return;
      const sti = ['ramar', 'ramar', ri, 'sagoform'];
      for (const ord of [...(s.bilder ?? []), ...Object.values(s.kortbilder ?? {}).flat()]) if (ord && !iBildbanken(ord)) ctx.addIssue({ code: 'custom', path: sti, message: `Bilden "${ord}" finns inte i bildbanken (public/bildbank/ och src/data/bildbank.json).` });
      for (const lista of Object.keys(s.kortbilder ?? {})) if (!(r.listor ?? []).some((l) => l.rubrik === lista)) ctx.addIssue({ code: 'custom', path: sti, message: `kortbilder nämner listan "${lista}", som ramen inte har.` });
    });
    // En bildserie eller ett ark står i en vanlig ram: en lästext och ett sagoblad har sin egen sida.
    (d.ramar?.ramar ?? []).forEach((r, ri) => {
      if ((r.serie || r.ark) && r.sagoform) ctx.addIssue({ code: 'custom', path: ['ramar', 'ramar', ri, r.serie ? 'serie' : 'ark'], message: 'En ram med sagoform kan inte också ha en bildserie eller ett ark.' });
      if (r.serie && r.ark) ctx.addIssue({ code: 'custom', path: ['ramar', 'ramar', ri, 'ark'], message: 'En ram har en bildserie eller ett ark, inte båda.' });
    });
  }),
});

// Databasens matteproblem (K-425, src/lib/matteproblem.ts): en post per problem, som metodriggen gör
// (out/databas/matteproblem, formen i riggens FRAN-SAJTEN, Nytt 2026-10-18 kväll). Sidan Ta fram ett matteproblem visar
// posterna efter metodens tio på varje nivå, med nummer 11 och uppåt. Posten är problemet och lösningsförslaget och inget
// mer; rutan Visa och jämför lösningar och nivåernas färger är metodens. Filnamnet är postens id, och bilderna heter
// /stodundervisning/matteproblem/<id>-problem.svg, -a.svg och -b.svg.
const losning = z.strictObject({ namn: text, text, bild: text });
const matteproblem = defineCollection({
  loader: glob({ pattern: '**/[^_]*.yaml', base: './src/content/matteproblem' }),
  schema: z.strictObject({
    niva: z.enum(['Bas', 'Medel', 'Avancerat']),
    nr: z.number().int().min(11).max(99),
    titel: text,
    innehallstagg: z.enum(INNEHALLSTAGGAR.Matematik.map((t) => t.namn) as [string, ...string[]]),
    // Källan, i sidfoten: "Idén kommer ur …". Saknas när problemet är riggens eget.
    kalla: text.optional(),
    problem: z.strictObject({ text: z.array(text).min(1), fragor: z.array(text).min(1), bild: text }),
    losningsforslag: z.strictObject({
      svaret: text, kontroll: text, iden: text, a: losning, b: losning,
      // Tankevurpan: elevens rader med svaret sist, vad felet är, och frågan som hjälper eleverna att hitta det.
      c: z.strictObject({ rader: z.array(text).min(1).max(4), om: text, fraga: text }),
      fragor: z.array(text).min(1),
    }),
  }),
});

// Databasens faktatexter (K-435, src/lib/faktateman.ts; Niclas 2026-10-19: "det rimligen inte borde vara läggas till i
// metoden mer än att Fler faktatexter finns... Och att första omgången faktatexter blir som ett 'exempel' på hur man
// arbetar"): ett tema per fil, med temats lärarhandledning och för varje text lärarens sida, texten och den ifyllda
// modellen, i exakt samma form som ramarna i metodens fil, temats bilder På bordet och en tabell som parar texterna med
// modellerna. Sajten lägger ihop metodens bank och temana för Ta fram, temats sida, textens sida och nivåernas filer, men
// inte för metodens sida och dess Word-fil med allt. Formen står i METODER.md under Ta fram ur en bank, raden Databasens
// faktatexter, och intaget är scripts/faktateman.mjs.
const metodensRamar = metodensFalt.shape.ramar.unwrap().shape.ramar;
const faktateman = defineCollection({
  loader: glob({ pattern: '**/[^_]*.yaml', base: './src/content/faktateman' }),
  schema: z.strictObject({
    metod: text,
    tema: text,
    niva: z.enum(['Bas', 'Medel', 'Avancerat']),
    ramar: metodensRamar.min(1),
    pabordet: metodensFalt.shape.pabordet,
    tabeller: metodensFalt.shape.tabeller,
  }).superRefine((t, ctx) => {
    const rubriker = new Set(t.ramar.map((r) => r.rubrik));
    t.ramar.forEach((r, i) => {
      if (r.tema !== undefined && r.tema !== t.tema) ctx.addIssue({ code: 'custom', path: ['ramar', i, 'tema'], message: `Ramen har temat ${r.tema}, men filen är temat ${t.tema}.` });
      const niva = r.rubrik.match(/^(?:Lärarhandledning|Lärarens sida|Modellen): ([^,]+),|^([^,:]+), text \d+:/);
      if (niva && (niva[1] ?? niva[2]) !== t.niva) ctx.addIssue({ code: 'custom', path: ['ramar', i, 'rubrik'], message: `Ramen står på nivån ${niva[1] ?? niva[2]}, men temat på ${t.niva}.` });
    });
    if (!t.ramar.some((r) => r.rubrik === `Lärarhandledning: ${t.niva}, ${t.tema}`)) ctx.addIssue({ code: 'custom', path: ['ramar'], message: `Temat har ingen lärarhandledning: ramen "Lärarhandledning: ${t.niva}, ${t.tema}" saknas.` });
    t.pabordet.forEach((b, i) => {
      const ram = b.efter.match(/^ram: (.+)$/);
      if (!ram || !rubriker.has(ram[1])) ctx.addIssue({ code: 'custom', path: ['pabordet', i, 'efter'], message: ram ? `Bilden ${b.nr} står efter ramen "${ram[1]}", som inte finns i temats fil.` : `Bilden ${b.nr} står efter "${b.efter}". En bild i ett tema står efter en ram i temats fil: "ram: <rubrik>".` });
    });
    citat(ctx, t, []);
  }),
});

// Undervisningsmetoder, Metoder för läsaren (K-621): metoder för hela klassen, skrivna av metodriggen efter dess standard
// (C:/metodrigg/docs/undervisningsmetoder/standarden.md), en fil per metod. Piloten skrivs om medan riggens mall följer
// efter, så schemat prövar i dag det sajten redan läser, huvudet, faktan, metodkortet och källorna, och släpper igenom
// resten. Det blir strikt som Stödundervisnings när mallen och piloten har samma fält (K-627).
const omradetsVarde = z.union([
  z.strictObject({ tillforlitlighet: z.enum(['hog', 'mattlig', 'lag']), effekt: z.enum(['negativ', 'ingen', 'liten', 'mattlig', 'stor']), motivering: text.max(250), kallor: z.array(z.string()).min(1), kort: text.max(80).optional() }),
  // kort är kommentaren under Lärande totalt på bankens kort, som standarden kräver i varje läge (undervisningsmetodensFel),
  // också när Lärande totalt är Inte sammanvägt, som i Tänkande klassrum (2026-11-14, den första med det läget).
  z.strictObject({ niva: z.enum(['inte-studerat', 'inte-sammanvagt']), motivering: text.max(250), kort: text.max(80).optional() }),
  // Anekdotiskt stöd, nivå 1: ingen studie med jämförelsegrupp, men källor som pekar mot en effekt (K-641).
  z.strictObject({ niva: z.literal('anekdotiskt'), motivering: text.max(250), kallor: z.array(z.string()).min(1), kort: text.max(80).optional() }),
]);
const undervisningsmetoder = defineCollection({
  loader: glob({ pattern: '**/[^_]*.yaml', base: './src/content/undervisningsmetoder' }),
  schema: z.looseObject({
    titel: text,
    undertitel: text.optional(),
    alternativaNamn: z.array(text.max(60)).max(4).default([]),
    ingress: text.min(40).max(320),
    arskurs: z.array(z.enum(['F-3', '4-6', '7-9'])).min(1),
    arskursText: text.optional(),
    // Taggarna ur registret, som i de andra samlingarna med sidor (src/lib/samlingar.ts), så att taggens sida finns.
    taggar,
    slag: z.enum(['lektionsforlopp', 'strukturer', 'strategier']),
    tid: text,
    hurOftaSkal: text.max(200).optional(),
    period: text,
    material: z.array(text).max(FAKTANS_MATERIAL),
    uppdaterad: z.coerce.date(),
    publicerad: z.coerce.date(),
    utkast: z.boolean().default(false),
    profil: z.looseObject({
      evidens: z.strictObject({ larande: omradetsVarde, lasning: omradetsVarde, skrivning: omradetsVarde, matematik: omradetsVarde, amnen: omradetsVarde, socialt: omradetsVarde }),
      svarighet: z.strictObject({ lara: z.number().int().min(1).max(5), karnan: z.number().int().min(1).max(5), stod: z.number().int().min(1).max(5), tid: z.number().int().min(1).max(5), motivering: text }),
      kostnad: z.strictObject({ kop: z.number().int().min(1).max(5), timmar: z.number().min(0), motivering: text }),
    }),
    kallor: z.array(z.looseObject({ id: z.string().regex(/^[a-z0-9-]+$/), grupp: z.enum(['oversikt', 'experiment', 'annan']), titel: text, text, adress: z.url().optional() })).min(1),
  }).superRefine((d, ctx) => {
    // Varje källa som metodkortet nämner står i källorna, så att kortets rad kan länka till sin post.
    const ids = new Set(d.kallor.map((k) => k.id));
    for (const [omrade, v] of Object.entries(d.profil.evidens)) for (const k of 'kallor' in v ? v.kallor : []) if (!ids.has(k)) ctx.addIssue({ code: 'custom', path: ['profil', 'evidens', omrade, 'kallor'], message: `Källan ${k} står inte i kallor.` });
    // Det som sidan, metodkortet och Lär dig metoden läser, med samma prov som riggen kör före leveransen (K-627).
    for (const f of undervisningsmetodensFel(d)) ctx.addIssue({ code: 'custom', path: [], message: f });
  }),
});

// Verktyget Strukturer (K-650, underlag/prov/strukturer/UPPDRAGET.md): en struktur per fil, intagen ur grundbokens bank
// med scripts/strukturer/intag.mjs. Namnet, andra namn, syftet och stegen är bankens och skrivs om vid varje intag;
// kontrollsumman i kalla stannar bygget när de har ändrats för hand. Slaget, bilden (scenen till bildmotorn i
// scripts/strukturer/scener/ och textalternativet), förslagen och prövningen är sajtens. Reglerna står i standarden
// (strukturensFel), så att intaget och riggen prövar samma sak. vantar säger varför en struktur står som utkast.
const strukturer = defineCollection({
  loader: glob({ pattern: '**/[^_]*.yaml', base: './src/content/strukturer' }),
  schema: z.strictObject({
    namn: text,
    andra: z.array(text).default([]),
    syfte: text,
    steg: z.array(text),
    slag: z.enum(Object.keys(STRUKTURENS_SLAG) as [keyof typeof STRUKTURENS_SLAG, ...(keyof typeof STRUKTURENS_SLAG)[]]),
    // Källan: grundbokens bank (rubrik), eller en metods egna kort hos riggen (metod och fil), som Kamratlärandes (K-835).
    kalla: z.union([
      z.strictObject({ rubrik: text, commit: text, summa: text }),
      z.strictObject({ metod: text, fil: text, commit: text, summa: text }),
    ]),
    bild: z.strictObject({ scen: text, alt: text }).optional(),
    forslag: z.array(z.strictObject({
      omrade: z.enum(STRUKTURENS_GRANSER.omraden as unknown as [string, ...string[]]),
      arskurs: z.enum(STRUKTURENS_GRANSER.arskurser as unknown as [string, ...string[]]),
      amne: text,
      text,
    })).optional(),
    provad: z.strictObject({ datum: text, svar: text }).optional(),
    vantar: text.optional(),
    utkast: z.boolean().default(false),
  }).superRefine((s, ctx) => { for (const f of strukturensFel(s)) ctx.addIssue({ code: 'custom', path: [], message: f }); }),
});

// Verktyget Strategier (K-699): en strategi per fil, som metodriggen skriver och ritar
// (C:/metodrigg/out/strategier/) och sajten tar in och sätter som kort och sida. Fälten och gränserna står i standarden
// (strategiensFel), som riggen kör före leveransen; formen är sajtens svar till riggen i out/strategier/FRAN-SAJTEN.md.
// Schemat prövar fälten löst och låter standarden säga felen, så att riggen och bygget ger samma meningar.
const strategier = defineCollection({
  loader: glob({ pattern: '**/[^_]*.json', base: './src/content/strategier' }),
  schema: z.looseObject({
    nr: z.number().int(),
    namn: text,
    forskningensOrd: text,
    framsida: z.looseObject({}),
    baksida: z.looseObject({}),
    forslag: z.array(z.looseObject({})).default([]),
    utkast: z.boolean().default(false),
  }).superRefine((s, ctx) => { for (const f of strategiensFel(s)) ctx.addIssue({ code: 'custom', path: [], message: f }); }),
});

export const collections = { artiklar, bocker, stodundervisning, matteproblem, faktateman, undervisningsmetoder, strukturer, strategier };

// Varje samling står i roten över samlingarna (src/lib/samlingar.ts): med sina sidor i SAMLINGAR, så att den kommer med i
// delningskorten, taggarnas sidor, statistiken, flödena och mejlen, eller i UTAN_SIDA med skälet. En ny samling stannar
// bygget här tills den står där.
const utanforRoten = Object.keys(collections).filter((k) => !(k in SAMLINGAR) && !(k in UTAN_SIDA));
const utanSamling = [...Object.keys(SAMLINGAR), ...Object.keys(UTAN_SIDA)].filter((k) => !(k in collections));
if (utanforRoten.length || utanSamling.length) throw new Error(`Samlingarna och roten skiljer sig åt: ${[...utanforRoten.map((k) => `${k} står inte i src/lib/samlingar.ts (SAMLINGAR med sin adress, eller UTAN_SIDA med skälet)`), ...utanSamling.map((k) => `${k} står i src/lib/samlingar.ts men är ingen samling här`)].join('; ')}.`);
