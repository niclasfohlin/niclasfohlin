// Metodens saker med sina adresser (K-493; Niclas 2026-10-24: "Om något är specifikt namngivet från metoden. Ett test. Ett
// papper. En text. En specifik lektion. Då ska det vara hyperlänkat från planen. Men fundera på hur det görs utan drift om
// metoden uppdateras"). En sak är något som metoden har ett namn på och sajten en egen adress för. Listan byggs ur
// metodens fil vid varje bygge, med adresserna som sajten själv ger sakerna (metodens ankare, bankens sidor, filerna), så
// att ett nytt eller ändrat namn följer med av sig själv. Standarden hittar namnen i en text (sakdelar) och säger vilka
// namn som ingen sak har (olankadeSaker), och bygget stannar på dem (insatsplanFel). Reglerna står i STIL.md under
// Hänvisningar.
import type { MetodData } from './metod';
import { harLathund, passOrd, passOversikt } from './metod';
import { arBladsida, bankAv, enhetAdress, iBanken } from './bank';
import { arBlad, bladNamn, metodensPaBordet } from './pabordet';
import { metodensBladmaterial } from './bladmaterial';
import { mallarnasAnkare, metodensAnkare, metodensAvsnitt } from './metodankare';
import { metodensLektionskort } from './lektionskort';
import { CENTRALA, lasbarAdress } from './centrala';
import { metodensUppslag, UPPSLAGETS_ANKARE, uppslagsAdress } from './uppslag';
import { arBaraHuvudord, arSaksord, forstaLedet, forstaOrdet, kursensVeckodelar, sakdelar, sakspann, slugAv, veckorI, versionensDelar, versionernasNamn, versionsform } from './standard/index.js';

/**
 * En sak med sin adress. nivaer: adressen på varje nivå, när saken finns på bankens nivåer (kartläggningens text före).
 * veckor: adressen för metodens veckor, när saken finns en gång för några veckor (Mina lärdomar: vecka 1–2).
 */
export interface MetodSak { namn: string; former?: string[]; versal?: boolean; forst?: boolean; hellre?: boolean; adress: string; nivaer?: Record<string, string>; veckor?: Record<string, string>; baraVeckorna?: boolean; slag?: 'avsnitt' | 'tabell' }

// Veckorna som ett led i en rubrik säger: "vecka 3" och "vecka 1–2".
const veckornaI = (led?: string): number[] | undefined => { const v = veckorI(led); return v ? Array.from({ length: v.till - v.fran + 1 }, (_, i) => v.fran + i) : undefined; };

/** Metodens avsnitt, och deras och tabellernas ankare, som metodens sida ger dem (src/lib/metodankare.ts). */
export const sidansAvsnitt = (d: MetodData) => metodensAvsnitt(d, { pass: !!passOversikt(d), stegen: passOrd(d).stegen });
export const sidansAnkare = (d: MetodData) => metodensAnkare(d, sidansAvsnitt(d));

/**
 * Kursens veckor i metoden (en ram med lektioner, som De fyra räknesätten): ankaret för varje veckas lektion, och veckans
 * titel ("Vecka 3 · Hundratal och två växlingar" har titeln Hundratal och två växlingar). Veckorna, versionernas delar och
 * namn står i standarden (kursensVeckodelar, versionensDelar och versionernasNamn), så att planens spärr läser dem lika i
 * riggen (K-779); här får de sidans ankare.
 */
export function kursensVeckor(d: MetodData, id: string, version?: string): Record<string, { adress: string; titel: string }> {
  const { delAnkare } = sidansAnkare(d);
  return Object.fromEntries(Object.entries(kursensVeckodelar(d, version)).map(([v, x]) => [v, { adress: `/stodundervisning/${id}#${delAnkare[x.ri][x.di]}`, titel: x.titel }]));
}

// Formerna av en sak som heter med två led eller fler, som "kartläggning före": kartläggningen före, kartläggningens text
// före och kartläggningens texter före.
const ledensFormer = (vad: string) => {
  const [forsta, ...resten] = vad.trim().split(/\s+/);
  const r = resten.length ? ` ${resten.join(' ')}` : '';
  return [`${forsta}${r}`, `${forsta}en${r}`, `${forsta}ens text${r}`, `${forsta}ens texter${r}`];
};

// Ett namn som är ett ord för en sak (Lyssningsbladet, Samtalsreglerna) hittas också med liten bokstav; ett annat namn,
// som "Min huvudperson", bara som en titel, med stor bokstav mitt i en mening (arSaksord i standarden).
const sak = (namn: string, adress: string, extra: Partial<MetodSak> = {}): MetodSak => ({ namn, adress, ...(arSaksord(namn) ? {} : { versal: true }), ...extra });

/**
 * Sakerna som texterna nämner, i sakernas ordning: planens länkar (planensSaker i src/lib/insatsplan.ts) och tabellerna som
 * får egna filer (planensTabeller i src/lib/sakfiler.ts) väljs här, på ett ställe. Ett spann, som "Bildserie 2–6", bär
 * varje sak i spannet, så att planen kan länka dem var för sig; namnet är ett eller två ord, eller det sista ordet när ett
 * ord med stor bokstav står före, som i "Laminerat Bildserie 1–6".
 */
export function sakernaI(texter: string[], saker: MetodSak[]): MetodSak[] {
  const anvanda = new Set(texter.flatMap((t) => sakdelar(t, saker).flatMap((x) => (x.sak === undefined ? [] : [x.sak]))));
  const spann = new Set(texter.flatMap((t) => sakspann(t).flatMap((x) => x.namn.flatMap((n) => x.nummer.map((nr) => `${n} ${nr}`)))));
  saker.forEach((s, i) => { if (spann.has(s.namn)) anvanda.add(i); });
  return saker.filter((_, i) => anvanda.has(i));
}

/**
 * Sakerna som blir länkar i texten på metodens sida (K-767; STIL.md under Hänvisningar), som i Planera insatsen och i
 * Metoder: allt i metodensSaker utom verktygen, som Boklankar.astro länkar med sin statistik och knapp, en sak som bara
 * finns i några veckor, eftersom sidan inte står i en vecka, filmerna, som står på sidan själv, och veckorna, som på
 * metodens sida nästan alltid är en tid ("Det är vecka 4 och pass 7"). Sidan har mer text än planen, så ett kort namn som
 * också är ett vanligt ord länkas bara när texten skriver det som namn (andra ögat 2026-11-14): ett namn som bara är ett
 * huvudord, som Planen och Lapparna, i sina bestämda former och inte som plan eller lappar, och ett huvudord i grundform,
 * som Inbjudan, som är samma ord i obestämd form, med stor bokstav inne i en mening. Ett sammansatt ord som ljudkollen och
 * lässchemat länkas i alla former, som i planen.
 */
export const sidansSaker = (d: MetodData, id: string): MetodSak[] => {
  const verktyg = new Set(CENTRALA.map((c) => lasbarAdress(c)));
  return metodensSaker(d, id)
    .filter((s) => !s.baraVeckorna && !verktyg.has(s.adress) && !s.adress.endsWith('#lathund-film') && !veckorI(s.namn))
    .map((s) => {
      const n = s.namn.trim();
      if (s.former || /\s/.test(n)) return s;
      const huvudord = arBaraHuvudord(n);
      if (huvudord === 'grundform') return { ...s, versal: true, former: [n, `${n}s`] };
      if (huvudord === 'bestamd') return { ...s, former: [n, `${n}s`] };
      return s;
    });
};

/** Metodens saker: materialets ramar, mallarna, snabbmallen, lektionskorten, lathunden, bankens texter och verktygen. */
export function metodensSaker(d: MetodData, id: string, version?: string): MetodSak[] {
  const sida = `/stodundervisning/${id}`;
  const saker: MetodSak[] = [];
  const bank = bankAv(d);
  const ramar = d.ramar?.ramar ?? [];
  // Materialets ramar leder till ramen på metodens sida, där bladet står med sin knapp Skriv ut. Namnet är rubrikens första
  // led ("Lärarhandledningen: Läs mellan raderna tillsammans" heter Lärarhandledningen). Bankens texter och deras sidor
  // står på egna sidor och kommer nedan; bankens lärarhandledning har sin egen sida.
  const avsnitt = sidansAvsnitt(d);
  const { ramAnkare, tabellAnkare, blad, bladAnkare, listAnkare, vm } = metodensAnkare(d, avsnitt);
  const nivaNamn = new Map((bank?.nivaer ?? []).map((n) => [n.namn, n.slug]));
  const perNamn = new Map<string, { adress: string; niva?: string; veckor?: number[]; oversikt?: boolean; version?: string }[]>();
  const versioner = versionernasNamn(d);
  const egen = versionsform(version ?? versioner[0]);
  // En ram i ett material med egna sidor, som Faktatextsamtals Modellen: Tankekartan, leder till sin sida, där knappen
  // skriver ut ramen med bladen (planprovet 2026-10-28: modellen Tankekartan ledde till ramen på metodens sida, som inte
  // har någon knapp under sig).
  const egenSida = new Map((metodensBladmaterial(d, id)?.rader ?? []).map((r) => [r.ri, `${sida}/${r.slug}`]));
  ramar.forEach((r, ri) => {
    // Nivåernas översikter heter som nivåerna, och en nivå är ett urval, ingen sak. En översikt med ett namn och nivån efter
    // kolon, som "Lärarens sidor: Mellan", är en sak på varje nivå (länkgranskningen 2026-10-25: "sidan om den under
    // Lärarens sidor" stod i varje pass utan länk).
    const [namn, efter] = r.rubrik.split(':').map((x) => x.trim());
    const oversikt = !!bank?.oversikter.has(ri) && !!efter && nivaNamn.has(efter) && !nivaNamn.has(namn);
    if (iBanken(bank, ri) && bank.handledning !== ri && !oversikt) return;
    if (!namn) return;
    const adress = bank?.handledning === ri ? `${sida}/texter/lararhandledning` : egenSida.get(ri) ?? `${sida}#${ramAnkare[ri]}`;
    const veckor = veckornaI(efter);
    const iVersion = efter ? versionsform(versioner.find((v) => versionsform(v) === versionsform(efter))) || undefined : undefined;
    perNamn.set(namn, [...(perNamn.get(namn) ?? []), { adress, ...(efter && nivaNamn.has(efter) ? { niva: nivaNamn.get(efter)! } : {}), ...(veckor ? { veckor } : {}), ...(oversikt ? { oversikt } : {}), ...(iVersion ? { version: iVersion } : {}) }]);
    // En ram som heter "<sak>, vecka N: <titel>", som Ordverkstads "Förlaga, vecka 3: …", eller "<sak>, <version> vecka N",
    // som Värdeskapandes "Inbjudan, Skattjakten vecka 1: …", är saken för den veckan, i sin version, och "förlagan" leder till
    // planens vecka (riggens leverans 2026-10-27, efter länkgranskningen: förlagan, Inbjudan och Ledtrådskortet blev inga
    // länkar).
    const mv = namn.match(/^(.+?),\s*(?:(.+?)\s+)?vecka\s+(\d+(?:\s*[–-]\s*\d+)?)$/iu);
    const vv = mv ? veckornaI(`vecka ${mv[3]}`) : undefined;
    if (mv && vv && (!mv[2] || versionsform(mv[2]) === egen)) perNamn.set(mv[1], [...(perNamn.get(mv[1]) ?? []), { adress, veckor: vv }]);
  });
  // En ram med lektioner, som Ordverkstads Till läraren: veckorna, har en sida per vecka med knappen Skriv ut veckan, och
  // ramens namn leder i planen till veckans sida, och utan vecka till den första (K-553: planens text om förberedelsen
  // ledde till ramens rubrik, där ingen knapp står).
  const { delAnkare } = sidansAnkare(d);
  const lektionsveckor = new Map<string, Record<string, string>>();
  ramar.forEach((r, ri) => {
    if (!r.lektioner) return;
    const veckor: Record<string, string> = {};
    // Ett spann, som "Vecka 1–2 · Gemensam start", leder från var och en av sina veckor (Codex 2026-10-27). En del som gäller en
    // version, som "Skattjakten vecka 3", räknas som veckan 3 för den versionen (versionensDelar, som kursens veckor och planen;
    // K-851, K-788 d3: veckorna i en kurs med versioner räknades utan versionernas delar).
    for (const { di, led } of versionensDelar(d, r, version)) for (const v of veckornaI(led) ?? []) if (!veckor[v]) veckor[v] = `${sida}#${delAnkare[ri][di]}`;
    if (Object.keys(veckor).length) lektionsveckor.set(`${sida}#${ramAnkare[ri]}`, veckor);
  });
  // En ram vars listor står vid veckorna, som Ordverkstads Ordkorten med "Vecka 2 · Ordkort", leder i planens vecka till
  // veckans lista och utanför veckorna till ramen, där läraren läser hur korten görs i ordning (metodensAnkare,
  // veckomaterial; länkgranskningen av Ordverkstad 2026-12-03, P2: "ordkorten" ledde i varje vecka till ramen).
  const listveckor = new Map<string, Record<string, string>>();
  for (const [ri, lagda] of vm?.listor ?? []) {
    const veckor: Record<string, string> = {};
    for (const [li, di] of lagda) for (const v of veckornaI(vm!.veckor[di]?.led) ?? []) veckor[String(v)] ??= `${sida}#${listAnkare.get(`${ri}-${li}`)}`;
    if (Object.keys(veckor).length) listveckor.set(egenSida.get(ri) ?? `${sida}#${ramAnkare[ri]}`, veckor);
  }
  for (const [namn, platser] of perNamn) {
    const lv = platser.length === 1 ? lektionsveckor.get(platser[0].adress) : undefined;
    const listorna = platser.length === 1 ? listveckor.get(platser[0].adress) : undefined;
    if (lv) saker.push(sak(namn, lv[Object.keys(lv).map(Number).sort((a, b) => a - b)[0]], { veckor: lv }));
    else if (listorna) saker.push(sak(namn, platser[0].adress, { veckor: listorna }));
    else if (platser.length === 1) saker.push(sak(namn, platser[0].adress));
    // Samma namn på varje nivå ("Lärarens sidor: Lättläst") leder till nivåns, och samma namn för olika veckor ("Mina
    // lärdomar: vecka 1–2") till veckans; utan nivå eller vecka till den första. Annars leder namnet till den första ramen,
    // som i en serie av blad ("Övningsblad: Addition" och de andra) där den första är början.
    // Nivåernas översikter leder utan nivå till materialet, som kartläggningens texter.
    else if (platser.every((p) => p.niva)) saker.push(sak(namn, platser.every((p) => p.oversikt) ? `${sida}#ramar` : platser[0].adress, { nivaer: Object.fromEntries(platser.map((p) => [p.niva!, p.adress])) }));
    // En sak för några veckor finns bara i de veckorna (baraVeckorna): i en annan vecka är namnet något annat, som greppet
    // "Två texter halvvägs" i en vecka utan Två texter (länkgranskningen av texttypskurserna 2026-10-27).
    // En vecka med två ramar, som Sagobokens Två texter, vecka 1: Ekorren och Räven för var sin väg, har inget kort namn
    // den veckan; ramarnas hela namn leder till var och en (Codex 2026-10-27: den sista ramen vann).
    else if (platser.every((p) => p.veckor)) {
      const veckor = new Map<string, Set<string>>();
      for (const p of platser) for (const v of p.veckor!) veckor.set(String(v), (veckor.get(String(v)) ?? new Set()).add(p.adress));
      const entydiga = [...veckor].filter(([, a]) => a.size === 1).map(([v, a]) => [v, [...a][0]]);
      if (entydiga.length) saker.push(sak(namn, entydiga[0][1], { veckor: Object.fromEntries(entydiga), baraVeckorna: true }));
    }
    // Samma namn med versionen efter kolon, som "Ramens texter, del 1–6: Hunden som försvann", leder till versionens ram.
    else if (platser.some((p) => p.version)) { const min = platser.find((p) => p.version === egen); if (min) saker.push(sak(namn, min.adress)); }
    // Ett ord för en sak, som Övningsblad, leder till den första ramen, där serien av blad börjar. Ett annat namn, som Till
    // läraren, är rubriken i flera ramar och i rutorna i dem, och leder ingenstans; ramarnas hela namn leder till var och en
    // (länkgranskningen av texttypskurserna 2026-10-27: "rutan Till läraren" ledde till Till läraren: veckorna).
    else if (arSaksord(namn)) saker.push(sak(namn, platser[0].adress));
  }
  // En rams titel efter kolon, som "Åt båda hållen" i "Läxa: Åt båda hållen" och "Fönsterplatsen" i "Bildserie 1:
  // Fönsterplatsen", är också ett namn på ramen, när titeln börjar med stor bokstav och ingen annan ram har den
  // (länkgranskningen 2026-10-25: "bladet Åt båda hållen" och "Lägg Fönsterplatsen på A3" blev ingen länk).
  const titlar = new Map<string, string[]>();
  // K-851, K-600: samma titel i en ram per version, som Antalsuppfattnings "Åk 1: Läxa 1–5" och "Åk 2: Läxa 1–5", leder i
  // planen till den valda versionens ram, så att "Läxa 1–5" blir en länk där. Metodens sida har ingen vald version, och där
  // leder titeln ingenstans, så att den inte gissar årskursen.
  const iVersionen = new Map<string, string>();
  // K-851, OM43: en titel med liten bokstav som står i metodens mål är det eleven tränar och inget namn på en sak, som
  // "konsonantmöten" i "Läslista 4: konsonantmöten", som annars blev en länk till listan i målet (STIL.md under Hänvisningar).
  const malet = [d.mal?.overgripande ?? '', ...(d.mal?.punkter ?? [])].join(' \n ').toLocaleLowerCase('sv');
  const iMalet = (titel: string) => { const t = titel.toLocaleLowerCase('sv'); let i = malet.indexOf(t); while (i >= 0) { if (!/\p{L}/u.test(malet[i - 1] ?? ' ') && !/\p{L}/u.test(malet[i + t.length] ?? ' ')) return true; i = malet.indexOf(t, i + 1); } return false; };
  ramar.forEach((r, ri) => {
    if (iBanken(bank, ri)) return;
    const titel = r.rubrik.split(':').slice(1).join(':').trim();
    // En titel med liten bokstav räknas när den är ett ord för en sak, som "lärarens protokoll", och inte står i målet.
    if (titel && (/^\p{Lu}/u.test(titel) || (arSaksord(titel) && !iMalet(titel))) && !nivaNamn.has(titel) && !veckornaI(titel)) {
      const adress = egenSida.get(ri) ?? `${sida}#${ramAnkare[ri]}`;
      titlar.set(titel, [...(titlar.get(titel) ?? []), adress]);
      // Versionen står som första ledet, "Åk 3: Läxa 1–5", eller inne i det, "Strukturen, Skattjakten vecka 2: Kommunicera"
      // (K-873; granskaren 2026-12-04: Kommunicera blev ingen sak, och i Före ingen länk).
      const leden = [forstaLedet(r.rubrik), ...forstaLedet(r.rubrik).split(',').map((x) => x.trim().replace(/ vecka \d+(?:[–-]\d+)?$/iu, ''))];
      if (version !== undefined && leden.some((x) => versioner.some((v) => versionsform(v) === versionsform(x)) && versionsform(x) === egen)) iVersionen.set(titel, adress);
    }
  });
  // Titeln länkas bara som titel, med stor bokstav mitt i en mening, så att "multiplikation" inte leder till Övningsblad:
  // Multiplikation.
  // En mall med samma namn är saken som skrivs ut, och titeln leder dit (länkgranskningen av texttypskurserna 2026-10-27:
  // "arket Lapparna" ledde till Till läraren: lapparna och inte till mallen).
  const mallnamn = new Set(d.mallar.flatMap((m) => [m.rubrik, forstaLedet(m.rubrik)]).map((x) => x.trim().toLocaleLowerCase('sv')));
  for (const [titel, adresser] of titlar) {
    const adress = adresser.length === 1 ? adresser[0] : iVersionen.get(titel);
    if (adress && !perNamn.has(titel) && !mallnamn.has(titel.toLocaleLowerCase('sv'))) saker.push(/^\p{Lu}/u.test(titel) ? { ...sak(titel, adress), versal: true } : sak(titel, adress));
  }
  // En ram för en version i planens val, som "Hjältens kort i sex steg", heter i den versionen också utan versionens namn,
  // "Hjältens kort", som texten säger (länkgranskningen av Sagoboken 2026-10-27, K-576). Den första ramen med namnet vinner.
  if (versioner.length) ramar.forEach((r, ri) => {
    if (iBanken(bank, ri)) return;
    const bas = forstaLedet(r.rubrik).split(',')[0].trim();
    const m = bas.match(/^(.+?) i (.+)$/u);
    if (!m || versionsform(m[2]) !== egen || saker.some((s) => s.namn.toLowerCase() === m[1].toLowerCase())) return;
    saker.push(sak(m[1], `${sida}#${ramAnkare[ri]}`));
  });
  // Rammens hela namn, som "Min bok: sidan" och "Till läraren: den korta berättelsen", leder till just den ramen, när flera
  // ramar har samma första led; det längre namnet vinner i texten (länkgranskningen 2026-10-27: båda ledde till den första
  // ramen med samma första led, K-588).
  ramar.forEach((r, ri) => {
    if (iBanken(bank, ri) || !r.rubrik.includes(':')) return;
    const [namn, efter] = r.rubrik.split(':').map((x) => x.trim());
    // En ram med lektioner har sitt hela namn också när den är ensam med sitt första led, så att "Till läraren: veckorna"
    // är en länk hela vägen och inte slutar vid kolonet (länkgranskningen av Ordverkstad 2026-12-03, P3). Andra ramar som är
    // ensamma med sitt första led får det inte: det hela namnet tog bladens plats, som "Text 1: Bäverns damm" i
    // Faktatextsamtal (granskaren 2026-12-04, K-875).
    const ensamMedLektioner = !!r.lektioner && (perNamn.get(namn)?.length ?? 0) === 1;
    if (!efter || nivaNamn.has(efter) || veckornaI(efter) || ((perNamn.get(namn)?.length ?? 0) < 2 && !ensamMedLektioner) || saker.some((s) => s.namn.toLowerCase() === r.rubrik.toLowerCase())) return;
    // En ram med lektioner, som Till läraren: veckorna, leder till veckans sida, där knappen Skriv ut veckan står
    // (planprovet 2026-10-27).
    const lv = lektionsveckor.get(`${sida}#${ramAnkare[ri]}`);
    saker.push(lv ? sak(r.rubrik, lv[Object.keys(lv).map(Number).sort((a, b) => a - b)[0]], { veckor: lv }) : sak(r.rubrik, egenSida.get(ri) ?? `${sida}#${ramAnkare[ri]}`));
  });
  // Delarna i ett uppslagsverk (K-814, src/lib/uppslag.ts): "del 5" leder till delens sida.
  const uppslag = metodensUppslag(d);
  // Delens nummer är hellre länken än ett ord som delen förklarar, när båda står i samma stycke i planen (sakernasText).
  for (const del of uppslag?.delar ?? []) saker.push({ namn: del.led, former: [del.led], adress: uppslagsAdress(id, del), hellre: true });
  // Orden som en del förklarar, som tecknet och den lugna platsen, leder också till delens sida (K-821): på sidan första
  // gången under varje rubrik och inte på delens egen sida, som de andra sakerna.
  for (const del of uppslag?.delar ?? []) for (const o of del.ord ?? []) saker.push({ namn: o.namn, former: [o.namn, ...(o.former ?? [])], adress: uppslagsAdress(id, del) });
  // Ett spann av delar, "del 1–3", med eller utan ordfogen efter tankstrecket, leder till listan överst på sidan.
  if (uppslag) saker.push({ namn: 'delarna', former: uppslag.delar.flatMap((x) => uppslag.delar.filter((y) => y.nr > x.nr).flatMap((y) => [`Del ${x.nr}–${y.nr}`, `Del ${x.nr}–⁠${y.nr}`])), adress: `${sida}#${UPPSLAGETS_ANKARE}` });
  // Veckans ram, i en kurs med en ram per vecka som Bråkkursens "Vecka 1: Lika delar": "veckans ram" leder i planen till
  // ramen för veckan som visas, med veckans ruta Till läraren, korten och materialet (länkgranskningen av omgång 3
  // 2026-10-26: "veckans ruta Till läraren under Kursens material" ledde till början av materialet).
  const veckansRamar: Record<string, string> = {};
  ramar.forEach((r, ri) => {
    if (iBanken(bank, ri)) return;
    const m = forstaLedet(r.rubrik).match(/^Vecka\s+(\d+(?:\s*[–-]\s*\d+)?)$/u);
    for (const v of (m ? veckornaI(`vecka ${m[1]}`) : undefined) ?? []) veckansRamar[String(v)] ??= `${sida}#${ramAnkare[ri]}`;
  });
  if (Object.keys(veckansRamar).length >= 2) saker.push({ namn: 'veckans ram', former: ['veckans ram', 'Veckans ram'], adress: Object.values(veckansRamar)[0], veckor: veckansRamar });
  // Bladen På bordet, som Vår grupp i Gruppstärkande aktiviteter: ett blad med "Blad: " i rubriken står efter sin ram på
  // metodens sida med ankaret blad-<nr> och sin egen knapp (Pabordet.astro). Blad i banken och på en bladsida står på sina
  // egna sidor (länkgranskningen av omgång 5 2026-10-26: "bladet Vår grupp" blev ingen länk).
  for (const b of metodensPaBordet(d, id).filter(arBlad)) {
    const ramen = b.vid && 'ram' in b.vid ? b.vid.ram : undefined;
    const ri = ramen ? ramar.findIndex((r) => r.rubrik === ramen) : -1;
    let namn = bladNamn(b);
    // K-851, OM47: ett blad vars namn börjar med en version och komma, som Antalsuppfattnings "Åk 1, Läxa 1 och 2", heter i
    // planen i den versionen utan versionens namn, "Läxa 1 och 2", som planens text säger, och är ingen sak i en annan
    // version (som kolumnerna i iVersionensKolumner). Metodens sida har ingen vald version och har hela namnet.
    const [forst, ...resten] = namn.split(', ');
    if (version !== undefined && resten.length && versioner.some((v) => versionsform(v) === versionsform(forst))) {
      if (versionsform(forst) !== egen) continue;
      namn = resten.join(', ');
    }
    if (ri < 0 || iBanken(bank, ri) || arBladsida(ramar[ri]) || saker.some((s) => s.namn.toLowerCase() === namn.toLowerCase())) continue;
    saker.push(sak(namn, `${sida}#blad-${b.bild.nr}`));
  }
  // Materialets avsnitt, som "Kursens material", och kursens veckor och blad: "vecka 3" leder till veckans lektion i en kurs
  // med veckor, och "Addition 1" till bladet (src/lib/karta.ts).
  if (d.ramar?.rubrik) saker.push(sak(d.ramar.rubrik, `${sida}#ramar`));
  for (const [v, { adress }] of Object.entries(kursensVeckor(d, id, version))) saker.push({ namn: `Vecka ${v}`, former: [`Vecka ${v}`, `vecka ${v}`], adress });
  for (const [namn, plats] of blad) { const a = bladAnkare.get(`${plats.ri}-${plats.li}`); if (a) saker.push({ namn, former: [namn], versal: true, adress: `${sida}#${a}` }); }
  // Ett blad med en titel efter kolon, som "Du som leder: läs en rad i taget", heter också det första ledet, när inget annat
  // blad och ingen annan sak har det (länkgranskningen av omgång 1 2026-10-26: "kortet Du som leder" blev ingen länk).
  const bladensLed = new Map<string, string[]>();
  for (const [namn, plats] of blad) { const a = bladAnkare.get(`${plats.ri}-${plats.li}`); if (a && namn.includes(':')) bladensLed.set(forstaLedet(namn), [...(bladensLed.get(forstaLedet(namn)) ?? []), `${sida}#${a}`]); }
  for (const [led, adresser] of bladensLed) if (led && adresser.length === 1 && !saker.some((s) => s.namn.toLowerCase() === led.toLowerCase())) saker.push(sak(led, adresser[0]));
  // Kontraktet och schemat under Hem och skola (TIL i grupp) står i materialet med egna ankare; namnet är rubrikens första
  // ord, som Lässchema i "Lässchema TIL" (Codex 2026-10-24).
  if (d.hem?.kontrakt) saker.push(sak(forstaOrdet(d.hem.kontrakt.rubrik), `${sida}#kontraktet`));
  if (d.hem?.schema) saker.push(sak(forstaOrdet(d.hem.schema.rubrik), `${sida}#schemat`));
  // Mallarna, var och en med sitt ankare under Mallar att skriva ut, och alla tillsammans. En mall med samma namn som en ram,
  // som Sagobokens Parets väg, är bladet som läraren skriver ut och skriver på, medan ramen har anvisningarna, så mallen står
  // före ramen och namnet leder till mallen (länkgranskningen K-605: "Skriv ut Parets väg till varje par" ledde till ramen,
  // vars knapp skriver ut anvisningarna).
  const mallAnkare = mallarnasAnkare(d);
  const ramarnasAdresser = new Set(ramar.map((_, ri) => egenSida.get(ri) ?? `${sida}#${ramAnkare[ri]}`));
  d.mallar.forEach((m, i) => {
    const s = sak(m.rubrik, `${sida}#${mallAnkare[i]}`);
    const ram = saker.findIndex((x) => ramarnasAdresser.has(x.adress) && x.namn.trim().toLocaleLowerCase('sv') === m.rubrik.trim().toLocaleLowerCase('sv'));
    if (ram >= 0) saker.splice(ram, 0, s);
    else saker.push(s);
  });
  // En mall med en titel efter kolon heter också det första ledet, och flera mallar med samma led, som de två sidorna
  // Bråkstavar att klippa, leder dit den första står (länkgranskningen av omgång 3 2026-10-26: "Mallen Bråkstavar att
  // klippa" blev ingen länk).
  d.mallar.forEach((m, i) => { const led = forstaLedet(m.rubrik); if (led && led !== m.rubrik.trim() && !saker.some((s) => s.namn.toLowerCase() === led.toLowerCase())) saker.push(sak(led, `${sida}#${mallAnkare[i]}`)); });
  if (d.mallar.length) saker.push(sak('Planeringsmallarna', `${sida}#mallar`));
  if (d.snabbmall) {
    saker.push(sak('Snabbmallen', `${sida}#snabbmall`));
    if (d.snabbmall.rubrik) saker.push(sak(d.snabbmall.rubrik, `${sida}#snabbmall`));
  }
  // Lektionskorten: kortets namn, och "lektionskortet" när metoden har ett enda.
  const kort = metodensLektionskort(d, id);
  for (const k of kort) if (k.namn) saker.push(sak(k.namn, k.adress));
  if (kort.length === 1) saker.push(sak('Lektionskortet', kort[0].adress));
  if (harLathund(d)) saker.push(sak('Lathunden', `${sida}/lathund`));
  // Lathundens tredje sida, som kortet Säg varje gång i De fyra räknesätten, har sin egen knapp som skriver ut den, och
  // metodens filmer står i spelaren överst på lathundssidan, med en knapp som laddar ner dem (Niclas 2026-10-25: det som
  // behövs ska namnges och länkas, "annars ha knapp för ladda ner").
  const mallensNamn = d.lathund?.mall?.rubrik?.trim();
  if (harLathund(d) && mallensNamn && !saker.some((s) => s.namn.toLowerCase() === mallensNamn.toLowerCase())) saker.push(sak(mallensNamn, `${sida}/lathund#lh-3`));
  if (harLathund(d) && d.film) saker.push({ namn: 'filmerna', former: ['filmerna', 'Filmerna', 'metodens filmer', 'metodens film', 'Metodens filmer', 'Metodens film'], adress: `${sida}/lathund#lathund-film` });
  // Bankens texter och problem: titeln, som den står och inte först i en mening, och en text utan nummer, som
  // kartläggningens text före, på planens nivå.
  if (bank) {
    const titlar = new Map<string, string[]>();
    for (const e of bank.enheter) if (e.l.titel) titlar.set(e.l.titel, [...(titlar.get(e.l.titel) ?? []), enhetAdress(id, e)]);
    for (const [titel, adresser] of titlar) if (adresser.length === 1 && titel.length >= 4) saker.push({ namn: titel, former: [titel], versal: true, adress: adresser[0] });
    const utanNummer = new Map<string, Record<string, string>>();
    for (const e of bank.enheter) if (e.nr === undefined) utanNummer.set(e.l.vad, { ...(utanNummer.get(e.l.vad) ?? {}), [slugAv(e.l.niva)]: enhetAdress(id, e) });
    for (const [vad, nivaer] of utanNummer) saker.push({ namn: vad, former: ledensFormer(vad), adress: `${sida}#ramar`, nivaer });
  }
  // K-851, K-599 d9: en ram som är kort att klippa (sagoform kort, listorna som kort) har ett kort per lista, och "kortet Ord
  // för var och när" leder till ramen, där korten skrivs ut, också när kortet inte har något eget ankare. Bara "kortet" före
  // namnet gör det till kortet, så att en lista som heter som ett steg, som Läsaren svarar, inte blir en länk för sig.
  ramar.forEach((r, ri) => {
    if (iBanken(bank, ri) || r.sagoform?.form !== 'kort') return;
    for (const l of r.listor ?? []) {
      const n = l.rubrik?.trim();
      if (!n || saker.some((s) => s.namn.toLowerCase() === n.toLowerCase() || s.namn.toLowerCase() === `kortet ${n}`.toLowerCase())) continue;
      saker.push({ namn: n, former: [`kortet ${n}`, `Kortet ${n}`], adress: egenSida.get(ri) ?? `${sida}#${ramAnkare[ri]}` });
    }
  });
  // Metodens avsnitt och tabeller med sina rubriker, som "Talen och bladen i veckorna" och "Var hittar du bildserierna och
  // händelserna?": en text som säger rubriken leder dit (länkgranskningen 2026-10-25; STIL.md under Hänvisningar: en
  // hänvisning till en sida som sajten har är en länk dit). Namnet är rubrikens första led, eller hela rubriken när det
  // första ledet är ett pass eller en vecka i ordningen ("Pass 1: syftet …"), som inte länkas för sig. Ett namn som en sak
  // redan har blir inget nytt. Avsnitten är metodens text, som skrivs ut med metoden, så planprovet kräver ingen knapp
  // under dem (slag); en tabell som planen leder till har sin egen fil och knapp, och kursintyget är ett blad, med sin egen
  // fil (src/lib/sakfiler.ts). En rubrik som börjar med
  // passet, veckan eller nivån, som "Veckan: från material till siffror", heter hela rubriken, så att "Veckans mening" inte
  // blir en länk dit (länkgranskningen av omgång 3 2026-10-26).
  const tagna = new Set(saker.map((s) => s.namn.toLowerCase()));
  const rubrikensNamn = (rubrik: string) => { const forsta = forstaLedet(rubrik); return /^(?:pass|passet|vecka|veckan|veckorna|nivå|nivån)(?![\p{L}\p{N}])/iu.test(forsta) ? rubrik.trim() : forsta; };
  const avsnittet = (rubrik: string | undefined, adress: string, slag?: MetodSak['slag']) => {
    const namn = rubrik ? rubrikensNamn(rubrik) : '';
    if (!namn || tagna.has(namn.toLowerCase())) return;
    tagna.add(namn.toLowerCase());
    // Ett avsnitt eller en tabell länkas som titel, med stor bokstav mitt i en mening, så att "överenskommelsen" i en mening
    // inte leder till tabellen Överenskommelsen (länkgranskningen av omgång 5 2026-10-26).
    saker.push({ ...sak(namn, adress, slag ? { slag } : {}), ...(slag ? { versal: true } : {}) });
  };
  const rutor = d as unknown as Record<string, { rubrik?: string } | undefined>;
  for (const a of avsnitt) if (a.id !== 'ramar' && a.id !== 'mallar') avsnittet(rutor[(a as { falt?: string }).falt ?? a.id]?.rubrik, `${sida}#${a.id}`, a.id === 'diplom' ? undefined : 'avsnitt');
  avsnittet(d.gruppen?.rubrik, `${sida}#gruppen`, 'avsnitt');
  avsnittet(d.principer?.rubrik, `${sida}#principer`, 'avsnitt');
  // Uppslagsverkets tabell är listan överst på sidan (K-814).
  for (const [ti, t] of d.tabeller.entries()) { const a = uppslag?.ti === ti ? UPPSLAGETS_ANKARE : tabellAnkare.get(t); if (a) avsnittet(t.rubrik, `${sida}#${a}`, uppslag?.ti === ti ? 'avsnitt' : 'tabell'); }
  // Verktygen och stödmaterialen på sajten, som texten nämner med namnet i registret (STIL.md under Hänvisningar). Ett namn
  // med flera ord, som Ljudstartens ord, är namnet också först i en mening, där ett ord för sig kan vara ett vanligt ord
  // (verifieringen av K-808: "Ljudstartens ord står sist" i planens rad Före insatsen blev ingen länk).
  for (const c of CENTRALA) if (c.slag !== 'formular') saker.push({ namn: c.namn, former: [c.namn], versal: true, ...(/\s/.test(c.namn.trim()) ? { forst: true } : {}), adress: lasbarAdress(c) });
  return saker;
}
