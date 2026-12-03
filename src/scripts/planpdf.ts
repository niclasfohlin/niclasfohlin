// Sammanställningen som pdf (Planera insatsen, K-489; Niclas 2026-10-24: "kunna få ut det enkelt (samt skriva ut) på
// gruppnivå och elevnivå"). Pdf:en görs i webbläsaren av lärarens egen plan, med pdf-lib, som hämtas först när någon
// trycker, och lämnar aldrig enheten. Den bär elevernas namn, eftersom den är lärarens egen utskrift; texterna som
// kopieras till dokumentationen har inga namn. Typsnittet är pdf:ens eget (Helvetica). Ett tecken som det inte har skrivs
// utan sina accenter, så att utskriften aldrig går sönder (Niclas: "Ł, Ş och č är så ovanliga att du kan hoppa över dem").
import type { PDFFont, PDFPage } from 'pdf-lib';
import { valetsText, antaletsText, beslutensRader, sammanstallningensElever, lektionernasMal, omfattningen, datumText, arbetarMed, granslinjensText, foreLinjensText, elevensResultat, gangensText, elevensVarden, harNarvaro, mening, narvaronKort, narvaronText, passensRad, prickarna, resultatText, passensNarvaro, prickarnasText, riktningText, skattadeVeckor, rakningenHarNagot, rakningensJamforelse, rakningensText, skattningensGranser, skattningensText, SKALAN, stapelnsKant, skalanIOrd, rakningensHogsta, seriensHogsta, riktningensOrd, veckansNamn, vemsOrd, type Plan, type Rakningen, type Sammanstallning, type Veckonamn } from '../lib/standard/index.js';

const A4: [number, number] = [595.28, 841.89];
const KANT = 50;
// Höjden som en sida rymmer mellan rubriken överst och sidfoten, så att det som ryms på en sida hålls ihop.
const SIDANS_HOJD = A4[1] - 2 * KANT - 60;
// Tecknen som pdf:ens typsnitt har (WinAnsi): ASCII, Latin-1 och några skiljetecken.
const TILLATET = /[\x20-\x7E\xA0-\xFF–—‘’“”„•…€]/;
const ERSATT: Record<string, string> = { Ł: 'L', ł: 'l', Đ: 'D', đ: 'd', ı: 'i', Ø: 'Ø', '→': '-', '↑': '', '↓': '', '⁠': '', '­': '', '​': '', '\t': ' ' };
// Radbrytningen står kvar, så att brytt delar texten i stycken där läraren bytte rad, och "1" och "2" på var sin rad aldrig
// blir "12" (Codex 2026-12-02, svar-b nr 5). En rot för Planera insatsens och Lär dig metodens pdf:er.
const ren = (s: string) => [...s].map((c) => (c === '\n' || TILLATET.test(c) ? c : ERSATT[c] ?? [...c.normalize('NFD').replace(/\p{M}/gu, '')].filter((x) => TILLATET.test(x)).join(''))).join('');

export interface PdfInfo {
  metod: string;
  grupp?: string;
  niva?: string;
  /** Insatsens mål som mening, det som eleverna skattas mot. */
  mal: string;
  fragan: string;
  uppfoljning: { nar: string }[];
  /** Det eleven har valt (K-822), fält och värde, under målet. */
  valet?: [string, string][];
  /** Övningens rad, som "Öva tecknet: 3 av 4 gånger är bockade." (ovningensRad i standarden). */
  ovning?: string;
  /** Metodens ingress, under Innehållet i insatsen i gruppens pdf. */
  ingress?: string;
  /** Metodens undertitel, under Innehållet i insatsen i elevens pdf, som kan gå till hemmet och nästa lärare. */
  undertitel?: string;
  /** Raderna ur texten till åtgärdsprogrammet (dokumentationsrader i standarden). */
  insatsen?: { etikett?: string; text: string }[];
}

/**
 * Ett nytt dokument med sidans byggstenar: texten, rubriken, staplarna, linjen, tabellen, matrisen och sidfoten. Lär dig
 * metoden gör sin sammanställning med samma byggstenar (src/scripts/lardigpdf.ts, K-628), med sitt eget upphov.
 */
export async function dokument(titel: string, upphov = 'Planera insatsen, niclasfohlin.se') {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  doc.setTitle(ren(titel));
  doc.setAuthor(upphov);
  doc.setLanguage('sv-SE');
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fet = await doc.embedFont(StandardFonts.HelveticaBold);
  const farg = { accentRgb: [0.11, 0.31, 0.57], ljusRgb: [0.95, 0.96, 0.98], text: rgb(0.08, 0.13, 0.17), svag: rgb(0.29, 0.35, 0.4), accent: rgb(0.11, 0.31, 0.57), kant: rgb(0.88, 0.9, 0.92), gron: rgb(0.12, 0.42, 0.27), ljus: rgb(0.95, 0.96, 0.98), mitt: rgb(0.95, 0.9, 0.95) };
  // Staplarna för det som ska bli färre (K-815), i områdets rost, skilda från det som ska bli fler också i ljusheten.
  const rost = rgb(0.56, 0.23, 0.08);
  let sida: PDFPage = doc.addPage(A4);
  let y = A4[1] - KANT;
  const sidor: PDFPage[] = [sida];
  const ny = () => { sida = doc.addPage(A4); sidor.push(sida); y = A4[1] - KANT; };
  // Rubrikerna som väntar på det som följer dem: nästa plats räknar rubrikerna och det som följer ihop och ritar rubrikerna där
  // det börjar, så att en rubrik aldrig står ensam sist på en sida (Fable 2026-12-03, slutrundan P3: Kommentarerna stod ensam
  // sist på sida 1, eftersom rubriken räknade 30 punkter för sig och tog 32,2). Överst på en sida bryts ingen sida, eftersom en
  // ny sida inte rymmer mer.
  let vantande: { s: string; behov: number }[] = [];
  const RUBRIKEN = { storlek: 13, fet: true, luft: 4 };
  const plats = (h: number) => {
    const r = vantande;
    vantande = [];
    const behov = r.length ? Math.max(h, ...r.map((x) => Math.min(x.behov, SIDANS_HOJD))) + r.reduce((sum, x) => sum + 10 + textHojd(x.s, RUBRIKEN), 0) : h;
    if (y - behov < KANT + 30 && y < A4[1] - KANT) ny();
    for (const x of r) { y -= 10; text(x.s, RUBRIKEN); }
  };
  // Det som följer på h punkter står på sidan där det börjar, när det ryms på en sida (K-851, K-652 d4).
  const halla = (h: number) => plats(Math.min(h, SIDANS_HOJD));
  // Raderna i en text som ryms inom bredden, en rot för texten, tabellernas celler och sidfoten. Ett ord som ensamt är
  // bredare än raden, som ett långt namn utan mellanslag, delas efter ett bindestreck eller där raden tar slut, så att det
  // aldrig går in i nästa kolumn eller utanför sidan (Codex 2026-12-02, svar-b nr 4).
  const brytt = (s: string, f: PDFFont, storlek: number, bredd: number) => {
    const bred = (t: string) => f.widthOfTextAtSize(t, storlek) > bredd;
    const delat = (ord: string) => {
      if (!bred(ord)) return [ord];
      const bitar: string[] = [];
      let nu = '';
      for (const tecken of ord) {
        if (nu && bred(nu + tecken)) {
          const streck = nu.lastIndexOf('-');
          if (streck > 0 && streck < nu.length - 1) { bitar.push(nu.slice(0, streck + 1)); nu = nu.slice(streck + 1); } else { bitar.push(nu); nu = ''; }
        }
        nu += tecken;
      }
      return [...bitar, nu];
    };
    const rader: string[] = [];
    for (const stycke of ren(s).replace(/\r/g, '').split('\n')) {
      let rad = '';
      // Veckan och passet hålls ihop med sitt nummer, som på sajten (hallIhop i src/lib/ejbryt.ts): "(v. 48)" och "vecka 4" bryts inte
      // före talet (Opus 2026-12-03: rubriken "Avstämning mitt i insatsen, vecka 4 (v. 48)" bröts mitt i "(v. 48)").
      const orden = stycke.split(' ').reduce<string[]>((acc, o) => { if (acc.length && /^\d/.test(o) && /(^|\()(v\.|vecka|Vecka|pass|Pass)$/.test(acc[acc.length - 1])) acc[acc.length - 1] += ` ${o}`; else acc.push(o); return acc; }, []);
      for (const ord of orden) {
        const bitar = delat(ord);
        const prov = rad ? `${rad} ${bitar[0]}` : bitar[0];
        if (bred(prov) && rad) { rader.push(rad); rad = bitar[0]; } else rad = prov;
        for (const bit of bitar.slice(1)) { rader.push(rad); rad = bit; }
      }
      rader.push(rad);
    }
    return rader;
  };
  // Text med radbrytning inom bredden.
  const text = (s: string, o: { storlek?: number; fet?: boolean; farg?: ReturnType<typeof rgb>; x?: number; bredd?: number; luft?: number } = {}) => {
    const storlek = o.storlek ?? 10.5, f: PDFFont = o.fet ? fet : font, x = o.x ?? KANT, bredd = o.bredd ?? A4[0] - KANT - x;
    for (const r of brytt(s, f, storlek, bredd)) {
      plats(storlek * 1.4);
      sida.drawText(r, { x, y: y - storlek, size: storlek, font: f, color: o.farg ?? farg.text });
      y -= storlek * 1.4;
    }
    y -= o.luft ?? 0;
  };
  // Höjden en text tar, med samma radbrytning som text ritar, så att en rubrik kan få plats med allt som hör till den (K-851,
  // K-652 d4: sista sidan i Lär dig metodens pdf bar bara noten).
  const textHojd = (s: string, o: { storlek?: number; fet?: boolean; x?: number; bredd?: number; luft?: number } = {}) => {
    const storlek = o.storlek ?? 10.5, x = o.x ?? KANT;
    return brytt(s, o.fet ? fet : font, storlek, o.bredd ?? A4[0] - KANT - x).length * storlek * 1.4 + (o.luft ?? 0);
  };
  // En rubrik står aldrig ensam sist på en sida: den får plats med det som följer, behov punkter.
  const rubrik = (s: string, behov = 40) => { vantande.push({ s, behov }); };
  // Tabellens höjd, med samma radbrytning som tabellen ritar, så att en rubrik och dess tabell står på samma sida: varje rad med
  // luften över och under, utan luften under den sista, som får stå i sidans kant.
  const tabellensHojd = (rader: { etikett?: string; text: string }[], o: { etikett?: number } = {}) => {
    const storlek = 9.5, rad = storlek * 1.35, xt = KANT + (o.etikett ?? 112);
    return rader.reduce((h, r) => h + Math.max(brytt(r.text, font, storlek, A4[0] - KANT - (r.etikett ? xt : KANT) - 4).length, r.etikett ? brytt(r.etikett, fet, storlek, xt - KANT - 10).length : 0) * rad + 8, 0) - 4;
  };
  // En rubrik med sin tabell, på samma sida när tabellen ryms på en sida.
  const rubrikOchTabell = (s: string, rader: { etikett?: string; text: string }[]) => { if (!rader.length) return; rubrik(s, tabellensHojd(rader)); tabell(rader); };
  // Pdf:ens huvud, lika i Planera insatsens och Lär dig metodens pdf:er (K-630): rubriken, det den gäller, och perioden och
  // dagen den skrevs ut.
  const huvudet = (s: string, under: string, period: string, idag: string) => { text(s, { storlek: 20, fet: true, luft: 2 }); text(under, { storlek: 13, fet: true, luft: 2 }); text(`${period ? `${period}. ` : ''}Utskriven ${datumText(idag)}.`, { farg: farg.svag, luft: 6 }); };
  // En förklarande rad i mindre och svagare text, som skalans steg under en linje.
  const not = (s: string, luft = 4) => text(s, { farg: farg.svag, storlek: 9.5, luft });
  // Staplar vecka för vecka (1 till 5), med veckan i planen och kalenderveckan under, som på sidan (veckansNamn i standarden),
  // en markering vid avstämningen och, för en elev när läraren noterar närvaron, veckans pass som prickar: fylld var med, ring
  // var inte med, streck inte bockat.
  type Stapelval = { hojd?: number; mitt?: number | null; pass?: ('med' | 'borta' | 'inte')[][] };
  // Fältet för Mitt i står ovanför stapelns värde, så att värdet 5 inte täcker det (buggjakten 2026-10-25).
  // Veckan mitt i insatsen i ett ljust fält med ordet Mitt i, som på sidan, ritat först, så att staplarna och linjen står
  // ovanpå.
  const mittfalt = (mitt: number | null | undefined, x0: number, steg: number, botten: number, h: number) => {
    if (!mitt) return;
    const mx = x0 + (mitt - 1) * steg;
    sida.drawRectangle({ x: mx + 1, y: botten - 2, width: steg - 2, height: h + 24, color: farg.mitt });
    sida.drawText('Mitt i', { x: mx + steg / 2 - font.widthOfTextAtSize('Mitt i', 7) / 2, y: botten + h + 15, size: 7, font, color: farg.svag });
  };
  // Veckan i planen och kalenderveckan under en stapel eller ett kryss, mitt under den.
  const veckan = (e: Pick<Veckonamn, 'kort' | 'kalender'>, cx: number, botten: number) => {
    const iPlanen = ren(e.kort), kalender = ren(e.kalender);
    sida.drawText(iPlanen, { x: cx - fet.widthOfTextAtSize(iPlanen, 7.5) / 2, y: botten - 12, size: 7.5, font: fet, color: farg.text });
    sida.drawText(kalender, { x: cx - font.widthOfTextAtSize(kalender, 7) / 2, y: botten - 21, size: 7, font, color: farg.svag });
  };
  const staplarnasHojd = (o: Stapelval) => (o.hojd ?? 70) + 43 + (o.pass ? 14 : 0) + (o.mitt ? 22 : 0);
  const staplar = (varden: (number | undefined)[], etiketter: Veckonamn[], o: Stapelval = {}) => {
    const h = o.hojd ?? 70, n = varden.length, bredd = A4[0] - 2 * KANT - 24;
    const steg = Math.min(46, bredd / Math.max(n, 1)), b = steg * 0.62;
    const total = staplarnasHojd(o);
    plats(total);
    if (o.mitt) y -= 22;
    const botten = y - h - 6, x0 = KANT + 24;
    mittfalt(o.mitt, x0, steg, botten, h);
    for (let v = 1; v <= SKALAN.length; v++) {
      const ly = botten + (v / SKALAN.length) * h;
      sida.drawLine({ start: { x: x0 - 4, y: ly }, end: { x: x0 + n * steg, y: ly }, thickness: 0.5, color: farg.kant });
      sida.drawText(String(v), { x: KANT + 6, y: ly - 3, size: 7.5, font, color: farg.svag });
    }
    varden.forEach((x, i) => {
      const bx = stapelnsKant(x0, i, steg, b);
      if (x) {
        sida.drawRectangle({ x: bx, y: botten, width: b, height: (x / SKALAN.length) * h, color: farg.accent });
        sida.drawText(String(x), { x: bx + b / 2 - 2.5, y: botten + (x / SKALAN.length) * h + 3, size: 8, font: fet, color: farg.text });
      } else sida.drawRectangle({ x: bx, y: botten, width: b, height: 1.2, color: farg.kant });
      veckan(etiketter[i], bx + b / 2, botten);
      prickarna(bx, b, o.pass?.[i] ?? []).forEach(({ x: px, slag: p }) => {
        const py = botten - 31;
        if (p === 'med') sida.drawCircle({ x: px, y: py, size: 2.4, color: farg.gron });
        else if (p === 'borta') sida.drawCircle({ x: px, y: py, size: 2.4, borderColor: farg.gron, borderWidth: 0.8 });
        else sida.drawLine({ start: { x: px - 2, y: py }, end: { x: px + 2, y: py }, thickness: 0.8, color: farg.kant });
      });
    });
    y -= total - (o.mitt ? 22 : 0);
  };
  // Ett namn står aldrig ensamt sist på en sida: det får plats med staplarna under (buggjakten och användbarhetsprovet
  // 2026-10-25: elevens namn stod sist på sidan 1 och staplarna på sidan 2).
  const namnMedStaplar = (namn: string, varden: (number | undefined)[], etiketter: Veckonamn[], o: Stapelval = {}) => {
    plats(11.5 * 1.4 + staplarnasHojd(o));
    text(namn, { fet: true, storlek: 11.5 });
    staplar(varden, etiketter, o);
  };
  // Sidfoten står på en rad, eller på två när den är bredare än sidan (gruppens sammanställning 2026-10-28 i telefonen).
  const avsluta = async (fot: string) => {
    if (vantande.length) plats(0);
    sidor.forEach((s, i) => brytt(`${fot} · sida ${i + 1} av ${sidor.length}`, font, 8, A4[0] - 2 * KANT).forEach((r, j, alla) => s.drawText(r, { x: KANT, y: 28 + (alla.length - 1 - j) * 10, size: 8, font, color: farg.svag })));
    return doc.save();
  };
  // En tabell med etiketten till vänster och texten bredvid, med en tunn linje mellan raderna, som Innehållet i insatsen
  // med raderna ur texten till åtgärdsprogrammet (Niclas 2026-10-28). En rad utan etikett går över hela bredden.
  const tabell = (rader: { etikett?: string; text: string }[], o: { etikett?: number; luft?: number } = {}) => {
    const storlek = 9.5, rad = storlek * 1.35, xt = KANT + (o.etikett ?? 112);
    // En tabell som ryms på en sida står hel på en sida, så att en rad aldrig står ensam överst på nästa (svar-utskrifter
    // 2026-12-02).
    plats(Math.min(tabellensHojd(rader, o), SIDANS_HOJD));
    for (const r of rader) {
      const x = r.etikett ? xt : KANT;
      const delar = brytt(r.text, font, storlek, A4[0] - KANT - x - 4), etikett = r.etikett ? brytt(r.etikett, fet, storlek, xt - KANT - 10) : [];
      // En rad som är längre än det som ryms på sidan fortsätter på nästa, rad för rad (Codex 2026-10-28).
      plats(Math.min(Math.max(delar.length, etikett.length), 3) * rad + 8);
      sida.drawLine({ start: { x: KANT, y }, end: { x: A4[0] - KANT, y }, thickness: 0.5, color: farg.kant });
      y -= 4;
      for (let i = 0; i < Math.max(delar.length, etikett.length); i++) {
        if (y - rad < KANT + 30) ny();
        if (etikett[i]) sida.drawText(etikett[i], { x: KANT, y: y - storlek, size: storlek, font: fet, color: farg.text });
        if (delar[i]) sida.drawText(delar[i], { x, y: y - storlek, size: storlek, font, color: farg.text });
        y -= rad;
      }
      y -= 4;
    }
    sida.drawLine({ start: { x: KANT, y }, end: { x: A4[0] - KANT, y }, thickness: 0.5, color: farg.kant });
    y -= o.luft ?? 6;
  };
  // Eleverna vecka för vecka i en tabell (Niclas 2026-10-28: "snygga till sammanställningen"): veckorna i planen med
  // kalenderveckan överst, en rad per elev med skattningen i en ruta vars ton följer värdet, och en sista kolumn, som
  // närvaron. En rad med text i rutorna, som passen, står utan ton. Veckan mitt i insatsen har ett ljust fält i huvudet.
  // Kolumnerna i tabellen med eleverna vecka för vecka: var veckorna börjar och hur breda de är, som diagrammen ovanför läser
  // när de står i samma pdf, så att veckorna står under varandra (svar-utskrifter 2026-12-02: vecka 1 stod under vecka 2).
  const NAMNET = 104, DEL = 16;
  // En kolumn före veckorna (forst), som klassens snitt i Lär dig metoden: sidan har den före veckorna (KLASSERNAS_TABELL i
  // standarden), så pdf:en har den där också (K-851, K-846 n1: Snitt stod sist i pdf:en och först på sidan).
  const FORST = 42;
  const kolumnerna = (n: number, sist: boolean, forst = false) => (n > DEL ? undefined : { x0: KANT + NAMNET + (forst ? FORST : 0), steg: Math.min(34, (A4[0] - 2 * KANT - NAMNET - (forst ? FORST : 0) - (sist ? 74 : 0)) / Math.max(n, 1)) });
  const matris = (etiketter: Veckonamn[], rader: { namn: string; varden: (number | string | undefined)[]; sist?: string; forst?: string }[], o: { sist?: string; forst?: string; namn?: string; mitt?: number | null; efter?: number } = {}): void => {
    // En lång plan står i flera tabeller med högst sexton veckor, så att veckorna aldrig står ovanpå varandra (Codex
    // 2026-10-28), och den sista kolumnen står i den sista och kolumnen före veckorna i den första.
    if (etiketter.length > DEL) {
      for (let i = 0; i < etiketter.length; i += DEL) {
        const sist = i + DEL >= etiketter.length, forst = i === 0;
        const mitt = o.mitt && o.mitt > i && o.mitt <= i + DEL ? o.mitt - i : null;
        matris(etiketter.slice(i, i + DEL), rader.map((r) => ({ namn: r.namn, varden: r.varden.slice(i, i + DEL), ...(sist && r.sist ? { sist: r.sist } : {}), ...(forst && r.forst ? { forst: r.forst } : {}) })), { ...(sist && o.sist ? { sist: o.sist } : {}), ...(forst && o.forst ? { forst: o.forst } : {}), ...(o.namn ? { namn: o.namn } : {}), mitt });
      }
      return;
    }
    const n = etiketter.length, namnB = NAMNET, forstB = o.forst ? FORST : 0, sistB = o.sist ? 74 : 0, { steg, x0 } = kolumnerna(n, !!o.sist, !!o.forst) ?? { x0: KANT + namnB + forstB, steg: 34 };
    const huvudH = 26, radH = 17;
    const radensHojd = (r: { namn: string }) => Math.max(radH, brytt(r.namn, fet, 9, namnB - 8).length * 11 + 6);
    const huvud = () => {
      if (o.mitt) sida.drawRectangle({ x: x0 + (o.mitt - 1) * steg, y: y - huvudH, width: steg, height: huvudH, color: farg.mitt });
      etiketter.forEach((e, i) => {
        const cx = x0 + i * steg + steg / 2, kort = ren(e.kort), kal = ren(e.kalender);
        sida.drawText(kort, { x: cx - fet.widthOfTextAtSize(kort, 7.5) / 2, y: y - 11, size: 7.5, font: fet, color: farg.text });
        sida.drawText(kal, { x: cx - font.widthOfTextAtSize(kal, 6.5) / 2, y: y - 21, size: 6.5, font, color: farg.svag });
      });
      if (o.sist) sida.drawText(ren(o.sist), { x: x0 + n * steg + 6, y: y - 16, size: 7.5, font: fet, color: farg.text });
      // Rubrikerna över namnen och kolumnen före veckorna, som sidans tabellhuvud (K-851, K-846 n1).
      if (o.namn) sida.drawText(ren(o.namn), { x: KANT, y: y - 16, size: 7.5, font: fet, color: farg.text });
      if (o.forst) sida.drawText(ren(o.forst), { x: KANT + namnB + 2, y: y - 16, size: 7.5, font: fet, color: farg.text });
      y -= huvudH;
    };
    // Tabellen står hel på en sida när den ryms där, med det som hör till den under, som skalan (svar-utskrifter 2026-12-02: den
    // sista raden stod ensam överst på nästa sida, och skalan på en annan sida än tabellen).
    const hel = huvudH + rader.reduce((h, r) => h + radensHojd(r), 0) + 6 + (o.efter ?? 0);
    plats(hel <= SIDANS_HOJD ? hel : huvudH + radH * Math.min(rader.length, 3));
    huvud();
    for (const r of rader) {
      // Hela namnet, på flera rader när det är långt, så att två elever med samma förnamn inte heter lika (Codex 2026-10-28).
      const namn = brytt(r.namn, fet, 9, namnB - 8), h = radensHojd(r);
      if (y - h < KANT + 30) { ny(); huvud(); }
      namn.forEach((t, i) => sida.drawText(t, { x: KANT, y: y - 12 - i * 11, size: 9, font: fet, color: farg.text }));
      r.varden.forEach((v, i) => {
        const x = x0 + i * steg;
        if (typeof v === 'number') {
          const t = (v - 1) / (SKALAN.length - 1);
          sida.drawRectangle({ x: x + 2, y: y - radH + 2, width: steg - 4, height: radH - 4, color: rgb(farg.ljusRgb[0] + (farg.accentRgb[0] - farg.ljusRgb[0]) * (0.2 + 0.8 * t), farg.ljusRgb[1] + (farg.accentRgb[1] - farg.ljusRgb[1]) * (0.2 + 0.8 * t), farg.ljusRgb[2] + (farg.accentRgb[2] - farg.ljusRgb[2]) * (0.2 + 0.8 * t)) });
          sida.drawText(String(v), { x: x + steg / 2 - fet.widthOfTextAtSize(String(v), 8.5) / 2, y: y - 12, size: 8.5, font: fet, color: t >= 0.5 ? rgb(1, 1, 1) : farg.text });
        } else if (v) {
          const t = ren(v);
          sida.drawText(t, { x: x + steg / 2 - font.widthOfTextAtSize(t, 7.5) / 2, y: y - 12, size: 7.5, font, color: farg.svag });
        } else sida.drawLine({ start: { x: x + steg / 2 - 3, y: y - 9 }, end: { x: x + steg / 2 + 3, y: y - 9 }, thickness: 0.6, color: farg.kant });
      });
      if (r.sist) sida.drawText(ren(r.sist), { x: x0 + n * steg + 6, y: y - 12, size: 8.5, font, color: farg.text });
      if (r.forst) sida.drawText(ren(r.forst), { x: KANT + namnB + 2, y: y - 12, size: 8.5, font, color: farg.text });
      y -= h;
      sida.drawLine({ start: { x: KANT, y }, end: { x: x0 + n * steg + sistB, y }, thickness: 0.4, color: farg.kant });
    }
    y -= 6;
  };
  // Linjen i metodens skattning av gruppen (K-559): kryss vecka för vecka på metodens skala, reglernas gränser streckade,
  // med veckan i planen och kalenderveckan under, som på sidan. Med full tar veckorna sidans hela bredd, som i Lär dig
  // metoden (K-628).
  const linje = (varden: (number | undefined)[], etiketter: Veckonamn[], o: { fran: number; till: number; granser: number[]; hojd?: number; mitt?: number | null; full?: boolean; kolumner?: { x0: number; steg: number } }) => {
    const h = o.hojd ?? 90, n = varden.length, bredd = A4[0] - 2 * KANT - 24;
    const steg = o.kolumner?.steg ?? (o.full ? bredd / Math.max(n, 1) : Math.min(46, bredd / Math.max(n, 1)));
    const total = h + 43 + (o.mitt ? 22 : 0);
    plats(total);
    if (o.mitt) y -= 22;
    const botten = y - h - 6, x0 = o.kolumner?.x0 ?? KANT + 24;
    const yv = (v: number) => botten + ((v - o.fran) / (o.till - o.fran)) * h;
    mittfalt(o.mitt, x0, steg, botten, h);
    for (const v of [...new Set([o.fran, ...o.granser, o.till])]) {
      const ly = yv(v), streck = o.granser.includes(v);
      sida.drawLine({ start: { x: x0 - 4, y: ly }, end: { x: x0 + n * steg, y: ly }, thickness: streck ? 0.8 : 0.5, color: streck ? farg.accent : farg.kant, ...(streck ? { dashArray: [3, 2] } : {}) });
      sida.drawText(String(v), { x: x0 - 18, y: ly - 3, size: 7.5, font, color: farg.svag });
    }
    const punkter = varden.flatMap((v, i) => (v === undefined ? [] : [{ x: x0 + i * steg + steg / 2, y: yv(v), v }]));
    // Linjen bryts vid en vecka utan kryss, som på sidan.
    varden.forEach((v, i) => { const a = varden[i - 1]; if (i && v !== undefined && a !== undefined) sida.drawLine({ start: { x: x0 + (i - 1) * steg + steg / 2, y: yv(a) }, end: { x: x0 + i * steg + steg / 2, y: yv(v) }, thickness: 1.6, color: farg.accent }); });
    // Talet står över krysset, och under det när en streckad linje går där talet annars står (utskrifterna och Lär dig metoden
    // 2026-12-02, P3: 4 korsades av den streckade linjen vid 5).
    const ovanLinjen = (q: { y: number }) => o.granser.some((g) => yv(g) >= q.y + 3 && yv(g) <= q.y + 13);
    for (const q of punkter) {
      sida.drawCircle({ x: q.x, y: q.y, size: 3, color: farg.accent });
      sida.drawText(String(q.v), { x: q.x - fet.widthOfTextAtSize(String(q.v), 8) / 2, y: ovanLinjen(q) ? q.y - 11 : q.y + 5, size: 8, font: fet, color: farg.text });
    }
    etiketter.slice(0, varden.length).forEach((e, i) => veckan(e, x0 + i * steg + steg / 2, botten));
    y -= total - (o.mitt ? 22 : 0);
  };
  // Det läraren räknar om eleven (K-815): en rad staplar för varje sak på samma veckor, med veckan före start först som en
  // stapel med ram och dess nivå streckad, som på sidan.
  // Med kolumner står veckorna över tabellens veckor, och veckan före start i kolumnen före (svar-utskrifter 2026-12-02).
  const antalsstaplar = (r: Rakningen, etiketter: Veckonamn[], o: { mitt?: number | null; kolumner?: { x0: number; steg: number } } = {}) => {
    const n = etiketter.length, forekol = 40, bredd = A4[0] - 2 * KANT - 24 - forekol;
    const steg = o.kolumner?.steg ?? Math.min(40, bredd / Math.max(n, 1)), b = steg * 0.6, x0 = o.kolumner?.x0 ?? KANT + 24 + forekol, foreX = x0 - forekol;
    const hogst = rakningensHogsta(r);
    const enhet = Math.min(9, 78 / hogst);
    r.serier.forEach((x, j) => {
      const h = seriensHogsta(x) * enhet + 14;
      const sist = j === r.serier.length - 1;
      plats(h + 22 + (sist ? 36 : 8));
      text(`${x.namn}, ${riktningensOrd(x.mot)}`, { fet: true, storlek: 10, luft: 0 });
      const botten = y - h, f = x.mot === 'ned' ? rost : farg.accent;
      if (o.mitt) sida.drawRectangle({ x: x0 + (o.mitt - 1) * steg + 1, y: botten, width: steg - 2, height: h, color: farg.mitt });
      if (x.fore !== undefined) {
        const fx = foreX + (forekol - 10 - b) / 2;
        sida.drawRectangle({ x: fx, y: botten, width: b, height: Math.max(2, x.fore * enhet), borderColor: f, borderWidth: 1.2 });
        const t = antaletsText(x.fore);
        sida.drawText(t, { x: fx + b / 2 - fet.widthOfTextAtSize(t, 8) / 2, y: botten + x.fore * enhet + 3, size: 8, font: fet, color: farg.text });
        sida.drawLine({ start: { x: fx, y: botten + x.fore * enhet }, end: { x: x0 + n * steg, y: botten + x.fore * enhet }, thickness: 0.7, color: f, dashArray: [3, 2] });
      }
      x.varden.forEach((v, i) => {
        if (v === undefined) return;
        const bx = stapelnsKant(x0, i, steg, b);
        sida.drawRectangle({ x: bx, y: botten, width: b, height: Math.max(2, v * enhet), color: f });
        const t = antaletsText(v);
        sida.drawText(t, { x: bx + b / 2 - fet.widthOfTextAtSize(t, 8) / 2, y: botten + Math.max(2, v * enhet) + 2, size: 8, font: fet, color: farg.text });
      });
      sida.drawLine({ start: { x: foreX, y: botten }, end: { x: x0 + n * steg, y: botten }, thickness: 0.9, color: farg.svag });
      if (sist) {
        // Före med sin kalendervecka under, som veckorna (svar-konsistens 2026-12-02: Före stod utan v.).
        const fx = foreX + (forekol - 10) / 2;
        veckan({ kort: 'Före', kalender: r.foreVecka ?? '' }, fx, botten);
        etiketter.forEach((e, i) => veckan(e, x0 + i * steg + steg / 2, botten));
        if (o.mitt) sida.drawText('Mitt i', { x: x0 + (o.mitt - 0.5) * steg - font.widthOfTextAtSize('Mitt i', 7) / 2, y: botten - 31, size: 7, font, color: farg.svag });
      }
      y -= h + (sist ? (o.mitt ? 38 : 30) : 10);
    });
  };
  // Radbrytningen och bredden som en text får, så att planprovet kan pröva att ingen rad går utanför sin bredd.
  const rader = (s: string, storlek: number, bredd: number, fetStil = false) => brytt(s, fetStil ? fet : font, storlek, bredd);
  const bredden = (s: string, storlek: number, fetStil = false) => (fetStil ? fet : font).widthOfTextAtSize(s, storlek);
  return { text, rubrik, huvudet, not, staplar, namnMedStaplar, linje, antalsstaplar, avsluta, tabell, rubrikOchTabell, matris, kolumnerna, farg, rader, bredden, halla, textHojd };
}

const veckoetiketter = (s: Sammanstallning) => s.veckor.map(veckansNamn);
// Sidans huvud: rubriken, metoden med nivån, perioden och dagen för utskriften, i gruppens pdf också gruppens namn. Elevens
// pdf har inte gruppens namn, som läraren har skrivit och som kan bära andra elevers namn, eftersom den kan gå till hemmet
// och nästa lärare (Opus idérunda 2026-10-28). Perioden, passens läge, riktningen och besluten står med standardens ord, som
// på sidan och i texterna (K-509).
export type Pdf = Awaited<ReturnType<typeof dokument>>;
const huvud = (p: Pdf, rubrik: string, plan: Plan, info: PdfInfo, idag: string, gruppens: boolean) => {
  p.huvudet(rubrik, [info.metod, gruppens ? info.grupp : '', info.niva ? `nivån ${info.niva}` : ''].filter(Boolean).join(', '), omfattningen(plan, []).period, idag);
};
// Innehållet i insatsen (Niclas 2026-10-28: "Ha en rubrik om Innehållet i insatsen med en text från ingress eller metoden"):
// metodens egen text, ingressen för gruppen och undertiteln för eleven, och raderna ur texten till åtgärdsprogrammet, så
// att pdf:en och texten som kopieras aldrig säger olika saker (dokumentationsrader).
const innehallet = (p: Pdf, text: string | undefined, info: PdfInfo, etiketter: string[], enElev = true) => {
  // Det eleverna arbetar med heter efter vem pdf:en gäller, ur samma rot som texten (arbetarMed; svar-utskrifter 2026-12-02:
  // "Eleven arbetar med" i gruppens sammanställning).
  const rader = (info.insatsen ?? []).filter((r) => r.etikett && etiketter.includes(r.etikett)).map((r) => (r.etikett === arbetarMed() ? { ...r, etikett: arbetarMed(enElev) } : r));
  if (!text && !rader.length) return;
  p.rubrik('Innehållet i insatsen', 70);
  if (text) p.text(mening(text), { luft: 6 });
  if (rader.length) p.tabell(rader);
};
// Målet, och i en serie lektionernas mål under det, med elevens lektioner i elevens pdf (K-551).
const malet = (p: Pdf, info: PdfInfo, s: Sammanstallning, e?: Sammanstallning['elever'][number]) => {
  if (info.mal) { p.rubrik('Målet', 30); p.text(info.mal, { luft: 2 }); }
  // Det eleven har valt under målet, som på sidan (K-822; användbarheten 2026-11-23: pdf:en saknade det).
  if (info.valet?.length) p.text(valetsText(info.valet), { luft: 2 });
  if (lektionernasMal(s, e)) p.text(lektionernasMal(s, e), { luft: 2 });
};
// Besluten, avstämningen mitt i, förlängningen och utvärderingen efter, med lärarens mening, i en tabell under samma rubrik som
// på sidan (beslutensRader).
const besluten = (p: Pdf, rader: { etikett: string; text: string }[]) => p.rubrikOchTabell('Besluten', rader);
// Skalan med frågan, före staplarna.
const skalan = (p: Pdf, info: PdfInfo, luft: number) => p.text(`${info.fragan} 1 till ${SKALAN.length}: ${skalanIOrd()}.`, { farg: p.farg.svag, storlek: 9.5, luft });

/**
 * Gruppens sammanställning som pdf, för läraren, rektor och elevhälsan: Innehållet i insatsen med samma rader som texten till
 * åtgärdsprogrammet, målet, Så gick det med en tabell där varje elev har en rad och varje vecka en kolumn, utvecklingen
 * elev för elev, veckornas anteckningar, och avstämningen och utvärderingen (Niclas 2026-10-28: "snygga till
 * sammanställningen"; formen ur en Sonnets och en Opus idéer samma dag).
 */
export async function gruppPdf(plan: Plan, s: Sammanstallning, info: PdfInfo, idag: string): Promise<Uint8Array> {
  const p = await dokument(`Sammanställning: ${info.metod}`);
  huvud(p, 'Sammanställning', plan, info, idag, true);
  innehallet(p, info.ingress, info, ['Omfattning', arbetarMed(), 'Uppföljning', 'Metoden'], !!s.enElev);
  malet(p, info, s);
  p.rubrik('Så gick det', 110);
  p.text(passensRad(s), { luft: info.ovning ? 2 : 4 });
  if (info.ovning) p.text(info.ovning, { luft: 4 });
  // Eleverna med något infört står i tabellen och de andra i en mening, och med metodens egen skala för gruppen står
  // eleverna bara när någon har något (den kalla testaren av K-559 2026-10-26). Överst passen vecka för vecka och sist
  // veckans skattning av gruppen, när läraren har gjort den.
  const { planens, visas, utan } = sammanstallningensElever(s);
  const narvaro = (e: (typeof s.elever)[number]) => (harNarvaro(s, e) ? narvaronKort(e, s).replace(/^med i /, '') : '');
  const sist = visas.some((e) => narvaro(e)) ? 'Närvaro' : undefined;
  // Diagrammen ovanför tabellen har tabellens kolumner, så att veckorna står under varandra (svar-utskrifter 2026-12-02).
  const kolumner = p.kolumnerna(s.veckor.length, !!sist);
  // Metodens skattning av gruppen, med linjen och reglerna som gällde, före eleverna (K-559), och vad den streckade linjen är.
  for (const sk of s.skattningar) {
    const t = skattningensText(s, sk, info);
    if (!t.varden) continue;
    p.rubrik(sk.namn, 150);
    p.not(`${sk.skala.fran} till ${sk.skala.till}: ${skalanIOrd(sk.skala)}.`);
    p.linje(sk.varden, veckoetiketter(s), { fran: sk.skala.fran, till: sk.skala.till, granser: skattningensGranser(sk), mitt: s.mitt, kolumner });
    if (granslinjensText(sk.regler)) p.not(granslinjensText(sk.regler));
    if (t.reglerna) p.text(t.reglerna, { luft: 8 });
  }
  // Det läraren har räknat om eleven, med veckan före start och reglerna som gällde (K-815).
  const raknat = !!s.rakningen && rakningenHarNagot(s.rakningen);
  const resultaten = s.rakningen ? elevensResultat(plan, s.elever[0]?.resultat ?? {}) : [];
  if (s.rakningen && (raknat || resultaten.length)) {
    p.rubrik(s.rakningen.namn, raknat ? 150 : 40);
    if (raknat) p.antalsstaplar(s.rakningen, veckoetiketter(s), { mitt: s.mitt, kolumner });
    if (raknat && foreLinjensText(s.rakningen)) p.not(foreLinjensText(s.rakningen));
    for (const x of rakningensJamforelse(s.rakningen, veckoetiketter(s))) p.text(x);
    const t = rakningensText(s.rakningen, veckoetiketter(s));
    for (const x of resultaten) p.text(mening(resultatText(plan, info, x)));
    if (t.reglerna) p.text(t.reglerna, { luft: 8 });
  }
  const veckorna = skattadeVeckor(s);
  const rader = [
    ...(s.gjorda ? [{ namn: 'Bockade pass', varden: s.veckor.map((v) => (v.varit ? `${v.gjorda}/${v.planerade}` : '')) }] : []),
    ...(planens ? visas.map((e) => ({ namn: e.namn, varden: elevensVarden(s, e), sist: narvaro(e) })) : []),
    // Hur veckan gick står som tal utan ton, med sin egen skala under, så att en vecka som gick okej inte läses som en
    // skattning mot målet (svar-utskrifter 2026-12-02: Okej stod som en 3:a i målets färgskala).
    ...(veckorna.length ? [{ namn: 'Hur veckan gick', varden: s.veckor.map((v) => (v.skattning ? String(v.skattning) : undefined)) }] : []),
  ];
  if (rader.length) {
    // Skalan och veckans gång under tabellen står på samma sida som den (svar-utskrifter 2026-12-02).
    p.matris(veckoetiketter(s), rader, { sist, mitt: s.mitt, efter: (planens && visas.length ? 30 : 0) + (veckorna.length ? 16 : 0) });
    if (planens && visas.length) skalan(p, info, 4);
    if (veckorna.length) p.not(gangensText(s, true));
  }
  if (planens && utan.length) p.text(s.grupp ? `${vemsOrd(s.enElev).Den} är inte skattad än.` : `Inte skattade än: ${utan.map((e) => e.namn).join(', ')}.`, { luft: 8 });
  // Utvecklingen elev för elev: riktningen och metodens resultat före och efter.
  p.rubrikOchTabell('Utvecklingen', (planens ? visas : []).map((e) => ({ etikett: e.namn, text: [`${riktningText(e)}.`, ...elevensResultat(plan, e.resultat).map((t) => mening(resultatText(plan, info, t)))].join(' ') })));
  p.rubrikOchTabell('Veckornas anteckningar', s.veckor.filter((v) => v.not).map((v) => ({ etikett: veckansNamn(v).Text, text: mening(v.not!) })));
  // Utvärderingen, med avslutet och anledningen när insatsen avslutades tidigare (utvarderingenText i standarden, K-542).
  // Avslutet före förlängningen med anledningen, och uppehållet, ur samma rot som texten till åtgärdsprogrammet (verifieringen 3
  // inför lanseringen: pdf:en sa inget om avslut, uppehåll eller förlängning).
  besluten(p, beslutensRader(plan, s));
  return p.avsluta(`${info.metod} · Planera insatsen på niclasfohlin.se · lärarens egen plan, sparas inte på sajten`);
}

/**
 * En elevs sammanställning som pdf, som kan gå till hemmet och nästa lärare: Innehållet i insatsen med metodens undertitel,
 * målet, skattningen och närvaron vecka för vecka, utvecklingen med resultaten, och avstämningen och utvärderingen utan andra
 * elevers namn.
 */
export async function elevPdf(plan: Plan, s: Sammanstallning, id: string, info: PdfInfo, idag: string, franvaro: Record<string, string[]>): Promise<Uint8Array> {
  const e = s.elever.find((x) => x.id === id)!;
  const p = await dokument(`${e.namn}: ${info.metod}`);
  huvud(p, e.namn, plan, info, idag, false);
  innehallet(p, info.undertitel, info, ['Omfattning', arbetarMed(), 'Metoden']);
  malet(p, info, s, e);
  p.rubrik('Vecka för vecka', 180);
  skalan(p, info, 6);
  // Prickarna när läraren noterar närvaron, och närvaron i en mening när eleven har kunnat vara med i ett bockat pass (harNarvaro).
  const prickar = s.narvaro && e.narvaro !== null && s.gjorda > 0;
  const pass = prickar ? passensNarvaro(s, e, franvaro) : undefined;
  p.staplar(elevensVarden(s, e), veckoetiketter(s), { hojd: 110, mitt: s.mitt, pass });
  if (prickar) p.text(prickarnasText(e), { farg: p.farg.svag, storlek: 8.5, luft: 6 });
  p.rubrik('Utvecklingen');
  p.text(`${riktningText(e)}.`);
  if (harNarvaro(s, e)) p.text(narvaronText(e, s));
  for (const t of elevensResultat(plan, e.resultat)) p.text(mening(resultatText(plan, info, t)));
  // Utvärderingen med lärarens mening, och avslutet med anledningen när insatsen avslutades tidigare (K-542; Niclas
  // 2026-10-25: "kommer med på totala sammaställningen och för varje elev"). Meningen gäller gruppen, så de andra elevernas
  // namn står som "en elev" i den här elevens utskrift, också i avstämningens mening (beslutensRader med eleven).
  besluten(p, beslutensRader(plan, s, e));
  return p.avsluta(`${e.namn} · ${info.metod} · Planera insatsen på niclasfohlin.se · lärarens egen plan`);
}
