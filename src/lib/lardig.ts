// Lär dig metoden (K-628): sidan /metoder/<id>/lar-dig för en undervisningsmetod med plan.skattningar. Här läses det sidan
// visar ur metodens fil, som JSON till sidans skript (src/scripts/lardig.ts), och bygget stannar på en metod vars plan inte
// går att räkna. Motorn och allt som räknar står i standarden (src/lib/standard/plan.js, under Lär dig metoden), och
// formen och faserna i underlag/prov/metoder/PLANERA-LAGRET.md och riggens standard för undervisningsmetoder, avsnitt 16.
import { arbetslagetsMoten, arForstaLektionen, SLAGENS_FORM, dagAv, forstaHelaLektionen, forstaLektionensForm, lasvagen, metodensVarianter, metodIVarianten, planensStart, rentText, slagensOrd, slugAv, somLista, variantensAnkare, variantensForm } from './standard/index.js';
import { lagretI, materialetsNamn, metodensAdress, stegetsAnkare, UM_NAMN, utfalletsAnkare, undervisningsmetodensSaker, type Um } from './undervisningsmetod';
import type { Lagret } from './standard/index.js';
import { metodensStrukturer, metodensKortAdress, ALLA_KORTENS_ADRESS, kortensVersion, allaKortensAntal, allaKortensStorlek, TVA_PA_A4 } from './strukturer';
import { metodensBlad, metodensFiler, metodensTabellfiler, sakernasFiler } from './undervisningsmetodfiler';
import { metodensCentrala } from './centrala';
import { namndaVerktyg } from './boklankar';
import { strategikortetI, metodensKortAdress as metodensStrategikortAdress, ALLA_KORTENS_ADRESS as ALLA_STRATEGIKORTENS_ADRESS, allaKortensAntal as allaStrategikortensAntal, allaKortensStorlek as allaStrategikortensStorlek, kortensVersion as strategikortensVersion } from './strategier';
import { metodensStrategiblad } from './standard/index.js';
import { INNEHALL, INNEHALLETS_ADRESS, INNEHALLETS_BILD, INNEHALLETS_STIL, EXEMPLENS_MALL, fragansAnkare, mallensAnkare } from './innehallsverktyg';

/** Planens data, som sidan bär som JSON och skriptet räknar med. */
export interface LarDigData {
  id: string;
  titel: string;
  /** Metodens sida, som läsvägen och knapparna leder till. */
  sida: string;
  uppdaterad: string;
  /** Namnet på första lektionen efter metodens slag, som Den första hela lektionen i strukturerna (forstaLektionensForm). */
  forstaLektionen: string;
  /** Dagen planen börjar på efter metodens slag, Första lektionen med eleverna eller i strukturerna Första samarbetet med eleverna (planensStart). */
  startNamn: string;
  /** Den första hela lektionen när den kommer efter vecka 1, med metodens mening och veckan (forstaHelaLektionen). */
  forstaHela?: { namn: string; text: string; vecka: number };
  tid: string;
  period: string;
  /** Stegen: `vidare` säger när läraren går vidare, och `fraga` är samma regel som en fråga till Gick det? vid veckans slut. */
  progression: { rubrik?: string; text?: string; rader: { vecka: string; rubrik: string; led?: string; fokus?: string; eleverna?: string; roll?: string; vidare?: string; fraga?: string }[] };
  uppfoljning: { text?: string; rader: { id?: string; nar: string; tid: string; vad: string }[] };
  skattningar: { namn: string; vem: 'lararen'; rad: string; text?: string; skala: { fran: number; till: number }; regler: { om: string; rad: string }[] }[];
  /** Planens rader om enskilda lektioner, som Första lektionen, med metodens text. */
  passen: { nar: string; kort?: string; text: string }[];
  /** Veckorna ligger fast (metodens plan.utanUpprepa): Inte än ger ingen vecka till, som när metoden har ett bokat möte sist (svaraGickDet, K-789). */
  utanUpprepa?: true;
  fore: string[];
  utvardering: string[];
  rutiner: { namn: string; vecka: number; vad: string; steg: string[]; forsta?: string }[];
  checklista: { rubrik: string; punkter: string[] };
  material: string[];
  film?: { rubrik: string; ingress?: string };
  forbered: { text?: string; fragor: string[] };
  /** Möte 2 med arbetslaget: frågorna och det läraren tar med, ur samma rot som metodens sida och riggens Word-fil
   * (arbetslagetsMoten i standarden; verifieringen 2026-11-02: Lär dig metoden saknade det metoden säger att ni tar med och
   * den sista frågan). */
  reflektera: string[];
  mote2Text?: string;
  /** Kärnans komponenter: namnet, det som står kvar (förslagen till lärarens mål) och raden att kryssa i dåtid (stödet vid Hur säker). */
  karna: { namn: string; kvar: string; kryss?: string }[];
  /** Så syns lärandet i klassen: stödet vid Hur väl fungerar den. */
  larandet: { rubrik: string; rader: string[] };
  hallFast: { rubrik: string; rader: { sak: string; text: string }[] };
  lasMer: { titel: string; upphov?: string; ar?: number; adress?: string; text: string; slag?: string }[];
  /** Metodens saker som en text kan nämna, med adressen: bladen och affischerna i Materialet för klassen, lektionskortet och mallarna. Checklistan länkar dem (sakdelar i standarden). */
  saker: { namn: string; versal?: boolean; forst?: boolean; adress: string }[];
  /** Läsvägen i metoden, med ankarna på metodens sida. */
  /** vecka1 när läraren läser delarna under vecka 1, efter metodens slag (slagensOrd), så att stegets första vecka har läsvägen. */
  lasvag: { delar: { namn: string; adress: string }[]; minuter: number; nar: string; vecka1?: true };
  /** Verktyget Innehåll i Före (K-795; Niclas 2026-11-15: ”det alltid bör rekommenderas i Lär dig metoden, i Före, för att
   *  tänka till om innehållet på lektionen”): riggens mening, de fem frågorna och den sista ur rutan Börja här, mallen och kortet
   *  till verktyget, ur verktygets rot (src/lib/innehallsverktyg.ts), lika i alla metoder. */
  innehall: { text: string; fragor: { nr: string; fraga: string; kort: string; adress: string }[]; adress: string; namn: string; rad: string; bild: string; stil: string; halvtimme: string; mall: { namn: string; adress: string } };
  /** Filernas adresser när filen finns, och annars stället på metodens sida där materialet står. */
  /** Steget med utfallen efter talet, som Facit, och dess plats på metodens sida, där läraren skriver klassens storlek
   * (andra ögat på Testbaserat lärande 2026-11-02: vecka 2 sa välja utfall efter talet, och Lär dig metoden visade inga). */
  utfallen?: { namn: string; adress: string; veckor: string[] };
  /** Tabellerna med egen fil, som Grovplaneringen (metodensTabellfiler), som knappar bredvid Planeringsmallen i Före. */
  filer: { lektionskort: { adress: string; fil: boolean }; planeringsmall: { adress: string; fil: boolean }; materialet: { adress: string; fil: boolean; namn: string }; observation: { adress: string; fil: boolean }; tabeller: { namn: string; adress: string }[] };
  /** Strukturkorten som metoden importerar, att skriva ut och ha till hands: metodens kort och alla kort i verktyget (K-661). */
  /** Verktygen som metoden visar med fältet centrala, som Ta fram en lästext: knapparna i Materialet (src/lib/centrala.ts). */
  verktyg: { namn: string; knapp: string; adress: string }[];
  /** egna: korten är metodens egna (kalla.metod), som Kamratlärandes, och inte verktygets bank. */
  strukturkort?: { metodens: string; antal: number; alla: string; allaAntal: number; allaStorlek: string; utskrift: string; vid: string; text: string; egna: boolean };
  /** Strategierna för lärande som metoden visar (K-699, K-702): metodens kort, alla kort, metodens blad när det finns, och texten. */
  strategikort?: { metodens: string; antal: number; alla: string; allaAntal: number; allaStorlek: string; blad?: { adress: string; namn: string }; utskrift: string; vid: string; text: string };
  /** Metodens När det glider och stödet för elever som behöver mer, när metoden har dem, som Mitt i hänvisar till (K-631). */
  glider?: string;
  stod?: { rubrik: string; adress: string };
  /** Lagret i lärarens lektion, när metoden är ett lager med fälten (K-741): lektionens minuter, lärarens lektion, ställena med
   * plats och tid, veckornas ställen och varje ställes kort på metodens sida (lagretI, ur samma rot som remsan i del 2). */
  // regel är metodens regel för valet (tidsschema.efter) och forsta texten för första lektionen ur tidsschemats variant (K-743).
  lagret?: Lagret & { adresser: Record<string, string>; regel: string; forsta: string };
  /** Metodens varianter (K-836; riggens fält varianter): namnet, metodens mening, formen den hör till, lektionen i tidsschemats
   *  variant med adressen, när den börjar (fran) och det som skiljer som data att lägga över sidans, som plan.versionsval i
   *  Planera insatsen. Den första är metoden själv, och valet sparas som version i planens val. */
  varianter?: { id: string; namn: string; text: string; form?: string; lektion?: { namn: string; adress: string }; fran?: string; data: Partial<LarDigData>; bort?: string[] }[];
  /** Variantens id när planens veckor är variantens egna, för veckans ankare på metodens sida (veckansAnkare i standarden). */
  veckornasVariant?: string;
  /** Variantens egen lektion i tidsschemat, när planens veckor är variantens egna, i stället för metodens lektionskort. */
  egenLektion?: { namn: string; adress: string };
  /** Stödet för valet av variant (plan.variantval), i formen för stödet i Planera insatsen. */
  variantval?: { text: string; mer: { namn: string; adress: string } };
}


const strang = (x: unknown) => (typeof x === 'string' ? x : '');

/** Har metoden Lär dig metoden? En undervisningsmetod med lärarens skattningar i plan.skattningar. */
export const harLarDig = (d: Um) => somLista(d.plan?.skattningar).some((x) => (x as { vem?: string })?.vem === 'lararen');

/**
 * Metodens sidor utöver metodens egen, Lär dig metoden och lathunden, när metoden har dem: namnet, adressen, klassen på
 * bankens kort och det som följer på länken i mejlet om en ny metod, en rot för bankens kort (src/pages/metoder/index.astro)
 * och mejlet (src/pages/nytt.json.ts), som en metod i Stödundervisning har sina centrala saker där. Orden i mejlet kommer ur
 * sidornas ingresser (LarDig.astro och src/pages/metoder/[id]/lathund.astro).
 */
export const metodensSidor = (id: string, d: Um) => [
  ...(harLarDig(d) ? [{ text: 'Lär dig metoden', href: `${metodensAdress(id)}/lar-dig`, klass: 'central-lank', mejl: 'ett steg i taget, där klassen varje vecka övar en rutin och du ett drag i din undervisning, och du skattar hur det gick' }] : []),
  ...(d.lathund ? [{ text: 'Lathund', href: `${metodensAdress(id)}/lathund`, klass: 'lathund-lank', mejl: `fyra sidor att ha bredvid dig när du börjar, med metoden, vägen till måndag, ${slagensOrd(d).lathunden} och de första veckorna` }] : []),
];

/**
 * Planens data ur metodens fil, och för en metod med varianter också varje variants data: metoden i varianten
 * (metodIVarianten i standarden) med bara det som skiljer från metodens, så att sidans skript lägger den över sidans data när
 * läraren väljer varianten (K-836). relaterade är metoderna som metoden hör ihop med (relateradeMetoder), vars titlar blir
 * länkar i planens texter, som på metodens sida och i lathunden (K-639: "Textsamtal i grupp" efter stegen var ingen länk).
 */
export function larDigData(id: string, d: Um, relaterade: { titel: string; href: string }[] = []): LarDigData {
  const bas = larDigDataFor(id, d, relaterade);
  const varianter = metodensVarianter(d);
  if (varianter.length < 2) return bas;
  const sida = metodensAdress(id);
  const lektioner = somLista(d.tidsschema?.varianter).map((x) => strang((x as { nar?: string }).nar).trim());
  const mer = strang(d.plan?.variantval?.mer);
  return {
    ...bas,
    varianter: varianter.map((v, i) => {
      // En variant med egna veckor har dem på metodens sida med variantens id i ankaret (veckansAnkare i standarden).
      // Lektionskortet är metodens lektion, så en variant med egna veckor och en egen lektion, som Äldre med yngre på 35 minuter,
      // leder till sin lektion i tidsschemat (Samma sak överallt 2026-12-02, P1: kortet visade lektionen på 45 minuter). Dess
      // första dag heter första lektionen, eftersom klasserna möts först i steg 3 (P2: läraren kunde skriva in mötets dag).
      const lektion = v.lektion && lektioner.includes(v.lektion.trim()) ? { namn: v.lektion.trim(), adress: `${sida}#${variantensAnkare(v.lektion.trim())}` } : undefined;
      const full: LarDigData = i ? { ...larDigDataFor(id, metodIVarianten(d, v.id), relaterade), ...(v.progression ? { veckornasVariant: v.id, startNamn: planensStart(d, v), ...(lektion ? { egenLektion: { namn: `Lektionen för ${lektion.namn}`, adress: lektion.adress } } : {}) } : {}) } : bas;
      const fore = bas as unknown as Record<string, unknown>;
      const data = Object.fromEntries(Object.entries(full).filter(([k, x]) => JSON.stringify(x) !== JSON.stringify(fore[k]))) as Partial<LarDigData>;
      // Ett fält som metoden har och varianten inte har tas bort när varianten läggs över metodens data (Codex 2026-12-02, nr 7:
      // skillnaden tog bara med fälten varianten hade, så att metodens knapp Utfallet stod kvar i en variant utan utfall).
      const bort = Object.keys(fore).filter((k) => !(k in full));
      const form = variantensForm(v)?.namn;
      return { id: v.id, namn: v.namn, text: v.text, ...(form ? { form } : {}), ...(lektion ? { lektion } : {}), ...(v.fran ? { fran: v.fran } : {}), data, ...(bort.length ? { bort } : {}) };
    }),
    ...(d.plan?.variantval ? { variantval: { text: strang(d.plan.variantval.text), mer: { namn: mer, adress: `${sida}#${slugAv(mer)}` } } } : {}),
  };
}

/** Planens data ur metodens fil, för metoden eller för metoden i en variant. */
function larDigDataFor(id: string, d: Um, relaterade: { titel: string; href: string }[]): LarDigData {
  const sida = metodensAdress(id);
  const kallor = new Map(somLista(d.kallor).map((k) => [strang((k as { id?: string }).id), k as { titel?: string; text?: string; adress?: string }]));
  const filer = metodensFiler(id);
  const fil = (slag: 'lektionskort' | 'planeringsmall' | 'materialet' | 'observation', ankare: string) => { const f = filer[slag]; return f?.pdf || f?.docx ? { adress: (f.pdf ?? f.docx)!, fil: true } : { adress: `${sida}#${ankare}`, fil: false }; };
  return {
    id, titel: d.titel, sida, uppdaterad: dagAv(d.uppdaterad), forstaLektionen: forstaLektionensForm(d).namn, startNamn: planensStart(d), ...(forstaHelaLektionen(d) ? { forstaHela: forstaHelaLektionen(d)! } : {}), tid: d.tid, period: d.period,
    progression: { rubrik: strang(d.progression?.rubrik) || undefined, text: strang(d.progression?.text) || undefined, rader: somLista(d.progression?.rader).map((r) => { const x = r as Record<string, unknown>; return { vecka: String(x.vecka ?? ''), rubrik: strang(x.rubrik), ...(x.led ? { led: strang(x.led) } : {}), fokus: strang(x.fokus) || undefined, eleverna: strang(x.eleverna) || undefined, roll: strang(x.roll) || undefined, vidare: strang(x.vidare) || undefined, fraga: strang(x.fraga) || undefined }; }) },
    uppfoljning: { text: strang(d.uppfoljning?.text) || undefined, rader: somLista(d.uppfoljning?.rader).map((r) => { const x = r as Record<string, unknown>; return { ...(x.id ? { id: String(x.id) } : {}), nar: strang(x.nar), tid: strang(x.tid), vad: strang(x.vad) }; }) },
    skattningar: somLista(d.plan?.skattningar).filter((x) => (x as { vem?: string })?.vem === 'lararen').map((s) => { const x = s as Record<string, any>; return { namn: strang(x.namn), vem: 'lararen' as const, rad: strang(x.rad), ...(x.text ? { text: strang(x.text) } : {}), skala: { fran: Number(x.skala?.fran), till: Number(x.skala?.till) }, regler: somLista(x.regler).map((r) => ({ om: strang((r as { om?: string }).om), rad: strang((r as { rad?: string }).rad) })) }; }),
    passen: somLista(d.plan?.passen).map((p) => { const x = p as Record<string, unknown>; return { nar: strang(x.nar), ...(x.kort ? { kort: strang(x.kort) } : {}), text: strang(x.text) }; }),
    ...(d.plan?.utanUpprepa === true ? { utanUpprepa: true as const } : {}),
    fore: somLista(d.plan?.fore).map(strang).filter(Boolean),
    utvardering: somLista(d.plan?.utvardering).map(strang).filter(Boolean),
    rutiner: somLista(d.rutiner?.rader).map((r) => { const x = r as Record<string, unknown>; return { namn: strang(x.namn), vecka: Number(x.vecka), vad: strang(x.vad), steg: somLista(x.steg).map(strang).filter(Boolean), ...(x.forsta ? { forsta: strang(x.forsta) } : {}) }; }),
    checklista: { rubrik: strang(d.checklista?.rubrik) || 'Före första lektionen', punkter: somLista(d.checklista?.punkter).map(strang).filter(Boolean) },
    material: somLista(d.material).map(strang).filter(Boolean),
    ...(d.film ? { film: { rubrik: strang(d.film.rubrik) || 'Filmen', ...(d.film.ingress ? { ingress: strang(d.film.ingress) } : {}) } } : {}),
    forbered: { text: strang(d.uppdrag?.forbered?.text) || undefined, fragor: somLista(d.uppdrag?.forbered?.fragor).map(strang).filter(Boolean) },
    ...(() => { const m = arbetslagetsMoten(d)?.moten.find((x) => x.id === 'mote-2'); return { reflektera: m?.fragor ?? [], ...(m?.text[0] ? { mote2Text: m.text[0] } : {}) }; })(),
    karna: somLista(d.karna?.komponenter).map((k) => { const x = k as Record<string, unknown>; return { namn: strang(x.namn), kvar: strang(x.kvar), ...(x.kryss ? { kryss: strang(x.kryss) } : {}) }; }).filter((k) => k.namn && k.kvar),
    larandet: { rubrik: strang(d.larandet?.rubrik) || 'Så syns lärandet i klassen', rader: somLista(d.larandet?.omraden).map((x) => strang((x as { syns?: string }).syns)).filter(Boolean) },
    hallFast: { rubrik: strang(d.hallFast?.rubrik) || 'Fem saker att hålla fast vid', rader: somLista(d.hallFast?.rader).map((r) => ({ sak: strang((r as { sak?: string }).sak), text: strang((r as { text?: string }).text) })).filter((r) => r.sak) },
    lasMer: somLista(d.lasMer).map((l) => {
      const x = l as Record<string, any>;
      const k = x.kalla ? kallor.get(strang(x.kalla)) : undefined;
      // En post ur referenslistan har källans titel och adress, och upphovet är referensens namn före året.
      const upphov = x.upphov ? strang(x.upphov) : k?.text ? rentText(strang(k.text).split(/\s\(\d{4}/)[0], 120) : undefined;
      // Året ur referensen, som Läs mer på metodens sida läser det (K-690: en post ur referenslistan stod utan år).
      const ar = x.ar ? Number(x.ar) : Number(/\((\d{4})\)/.exec(strang(k?.text))?.[1]) || undefined;
      return { titel: strang(x.titel) || strang(k?.titel), ...(upphov ? { upphov } : {}), ...(ar ? { ar } : {}), ...(x.adress || k?.adress ? { adress: strang(x.adress) || strang(k?.adress) } : {}), text: strang(x.text), ...(x.slag ? { slag: strang(x.slag) } : {}) };
    }).filter((l) => l.titel),
    // Metodens saker som på metodens sida och i lathunden (undervisningsmetodensSaker), med samma ankare, så att samma ord leder
    // till samma sak (granskningen rot-3, fynd 6, och den kalla läsaren 2026-10-30, nr 12).
    // Verktygen som metoden visar med fältet centrala är saker här, så att Ta fram en lästext i passets text är en länk, och likaså
    // de verktyg som metodens text nämner, som Boklankar länkar på metodens sida (namndaVerktyg; K-734, Ta fram ett skrivkort).
    // Metoderna som metoden hör ihop med är saker med sin titel, som på metodens sida och i lathunden (K-639).
    saker: [...undervisningsmetodensSaker(d, id, { ...sakernasFiler(id, d), strukturer: metodensStrukturer(d, strang(d.titel)) }), ...[...new Map([...metodensCentrala(d), ...namndaVerktyg(JSON.stringify(d))].map((c) => [c.id, c])).values()].map((c) => ({ namn: c.namn, adress: c.adress, versal: true })), ...relaterade.map((r) => ({ namn: r.titel, adress: r.href, versal: true }))],
    verktyg: metodensCentrala(d).map((c) => ({ namn: c.namn, knapp: c.knapp ?? c.namn, adress: c.adress })),
    lasvag: (() => { const l = lasvagen(d), nar = slagensOrd(d).lasning; return { delar: l.delar.map((x) => ({ namn: x.namn, adress: `${sida}#${x.ankare}` })), minuter: l.minuter, nar, ...(nar !== SLAGENS_FORM.lektionsforlopp.lasning ? { vecka1: true as const } : {}) }; })(),
    innehall: {
      text: INNEHALL.fore,
      fragor: INNEHALL.fragor.map((f) => ({ nr: f.nr, fraga: f.fraga, kort: f.kort, adress: `${INNEHALLETS_ADRESS}#${fragansAnkare(f)}` })),
      adress: `${INNEHALLETS_ADRESS}#borja-har`,
      namn: INNEHALL.titel,
      rad: `${INNEHALL.underrubrik} De fem frågorna, mallarna och exemplen.`,
      // Bilden ritas av skriptet ur datan, så adressen bär filens version här (Codex 2026-11-15).
      bild: kortensVersion(INNEHALLETS_BILD),
      stil: INNEHALLETS_STIL,
      halvtimme: INNEHALL.borjaHar.efter[0] ?? '',
      mall: { namn: INNEHALL.mallar.find((m) => m.id === EXEMPLENS_MALL)!.namn, adress: `${INNEHALLETS_ADRESS}#${mallensAnkare(EXEMPLENS_MALL)}` },
    },
    ...(d.strukturkort ? { strukturkort: { metodens: kortensVersion(metodensKortAdress(id)), antal: somLista(d.strukturkort.strukturer).length, alla: kortensVersion(ALLA_KORTENS_ADRESS), allaAntal: allaKortensAntal(), allaStorlek: allaKortensStorlek(), utskrift: TVA_PA_A4, vid: slagensOrd(d).strukturkortVid, text: strang(d.strukturkort.text), egna: metodensStrukturer(d, strang(d.titel)).every((x) => x.metod === id) } } : {}),
    ...((sk) => (sk ? { strategikort: { metodens: strategikortensVersion(metodensStrategikortAdress(id)), antal: sk.strategier.length, alla: strategikortensVersion(ALLA_STRATEGIKORTENS_ADRESS), allaAntal: allaStrategikortensAntal(), allaStorlek: allaStrategikortensStorlek(), ...((d as { strategikort?: { blad?: string } }).strategikort?.blad ? { blad: { adress: strategikortensVersion(`/strategier/kort/${metodensStrategiblad(id).fil}`), namn: (d as unknown as { strategikort: { blad: string } }).strategikort.blad } } : {}), utskrift: TVA_PA_A4, vid: (d as { strategikort?: unknown }).strategikort ? 'fore' : 'efter', text: strang(sk.text) } } : {}))(strategikortetI(id, d)),
    // Veckorna där läraren väljer utfall, de vars rad säger utfall, får knappen till utfallen på metodens sida.
    ...(() => {
      const s = somLista(d.steg?.rader).find((x) => (x as { redo?: unknown }).redo) as { namn?: string } | undefined;
      const veckor = somLista(d.progression?.rader).filter((r) => { const x = r as Record<string, unknown>; return /\butfall/i.test(`${strang(x.roll)} ${strang(x.vidare)} ${strang(x.eleverna)}`); }).map((r) => String((r as { vecka?: unknown }).vecka ?? ''));
      return s?.namn && veckor.length ? { utfallen: { namn: 'Utfallet', adress: `${sida}#${utfalletsAnkare(s.namn)}`, veckor } } : {};
    })(),
    filer: { lektionskort: fil('lektionskort', 'materialet'), planeringsmall: fil('planeringsmall', 'planeringsmallen'), materialet: (() => { const namn = materialetsNamn(d); const blad = namn !== UM_NAMN.materialet ? metodensBlad(id, [namn])[0]?.pdf : undefined; return blad ? { adress: blad, fil: true, namn } : { ...fil('materialet', 'materialet-for-klassen'), namn }; })(), observation: fil('observation', 'observationsmallen'), tabeller: metodensTabellfiler(id, somLista(d.tabeller).map((t) => strang((t as { rubrik?: string }).rubrik))).map((f) => ({ namn: f.namn, adress: (f.pdf ?? f.docx)! })) },
    // När det glider står på metodens sida när metoden har det svåraste, fallgroparna eller det du håller fast vid, och stödet
    // när metoden har det (src/components/Undervisningsmetod.astro).
    ...(d.hinder || somLista(d.fallgropar?.rader).length || d.hallFast ? { glider: `${sida}#nar-det-glider` } : {}),
    ...(d.stod?.rubrik ? { stod: { rubrik: strang(d.stod.rubrik), adress: `${sida}#mer-stod` } } : {}),
    // Ställena leder till sina kort i del 2, och greppen till kortet för lärarens lektion, som remsan (K-743).
    ...((l) => (l ? { lagret: { ...l, regel: strang(d.tidsschema?.efter ?? ''), forsta: strang((somLista(d.tidsschema?.varianter) as { nar?: string; text?: string }[]).find((x) => arForstaLektionen(x?.nar))?.text ?? ''), adresser: Object.fromEntries([...l.stallen.map((x) => [x.namn, `${sida}#${stegetsAnkare(x.namn)}`]), ...[l.ram, ...l.grepp].map((g) => [g, `${sida}#${stegetsAnkare(l.ram)}`])]) } } : {}))(lagretI(id, d)),
  };
}

