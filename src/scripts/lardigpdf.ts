// Sammanställningen i Lär dig metoden som pdf (K-628), lärarens utveckling att ta med till arbetslaget: metoden, avslutet när
// läraren har avslutat planen, lärarens mål, klasserna, stegen med antalet veckor, de två skattningarnas linjer vecka för vecka
// på skalan 1 till 10 med regelns råd när en regel slog till, klasserna vecka för vecka med sitt snitt, svaren Mitt i (K-631),
// och kommentarerna i veckans ordning, med klassernas under sin vecka. Pdf:en görs i webbläsaren med samma byggstenar som
// Planera insatsens sammanställning (dokument i src/scripts/planpdf.ts), med pdf-lib, som hämtas först när läraren trycker,
// och den lämnar aldrig enheten. Allt som räknas och varje mening som också står på sidan kommer ur standarden
// (larDigSammanstallning och texterna under Lär dig metoden i src/lib/standard/plan.js).
import { KLASSERNAS_TABELL, STALLENAS_TABELL, datumspann, linjenRitas, linjensText, medDecimaler, SKATTNINGARNAS_GRANS, klassernasSkalaText, larDigetsAvslutText, larDigetsKvar, larDigetsRegler, lovetsText, mening, mittIFragan, skalansAndar, skalansAndarText, skattningensGranser, granslinjensText, stegetsRad, veckansKommentarer, type LarDigSammanstallning } from '../lib/standard/index.js';
import { dokument } from './planpdf';

export interface LarDigPdfInfo {
  metod: string;
  /** Lärarens variant, när metoden har varianter (K-836). */
  variant?: string;
  /** Progressionens rubriker, stegens namn i metodens ordning. */
  steg: string[];
  /** Stegens fråga till Gick det? i samma ordning, eller tom när steget inte har någon. */
  fragor: string[];
  /** Frågorna på arbetslagets möte efter stegen, Möte 2:s frågor (arbetslagetsMoten i standarden). */
  reflektera: string[];
  /** Uppföljningens rader, som reglerna pekar på. */
  uppfoljning: { nar: string; vad: string }[];
}


/** Lärarens sammanställning som pdf. */
export async function larDigPdf(s: LarDigSammanstallning, info: LarDigPdfInfo, idag: string): Promise<Uint8Array> {
  const p = await dokument(`Lär dig metoden: ${info.metod}`, 'Lär dig metoden, niclasfohlin.se');
  // Planens spann, från första lektionen till det sista stegets sista dag eller dagen läraren avslutade planen, som på sidan
  // (larDigetsSpann i standarden; filerna inför lanseringen, B17: raden slutade på i dag mitt i planen).
  p.huvudet('Lär dig metoden', info.metod, s.spann ? datumspann(s.spann.fran, s.spann.till) : '', idag);
  if (s.avslut) { p.rubrik('Avslutet', 30); p.text(larDigetsAvslutText(s.avslut), { luft: 2 }); }
  if (info.variant) { p.rubrik('Din variant', 30); p.text(info.variant, { luft: 2 }); }
  if (s.mal) { p.rubrik('Ditt mål', 30); p.text(mening(s.mal), { luft: 2 }); }
  // Klasserna i listan och de borttagna som står kvar med det läraren förde in, som tabellen visar (larDigetsKlasser; B11).
  if (s.klasserna) { p.rubrik(s.klassernasRubrik, 30); p.text(s.klasserna, { luft: 2 }); }
  p.rubrik('Stegen', 60);
  // Stegen som läraren har tagit, med det som pågår, och stegen som är kvar på en rad (larDigSammanstallning).
  for (const x of s.stegen) p.text(stegetsRad(x, info.steg), { luft: 2 });
  const kvar = larDigetsKvar(s, info.steg);
  if (kvar) p.text(kvar, { luft: 4 });
  if (s.lov.length) p.not(lovetsText(s.lov));
  // Axeln slutar vid avslutet, som på sidan (B13).
  const etiketter = s.axel;
  // Rubriken står på samma sida som skalans rad och linjen under den. Linjen har sidans hela bredd, skalans ändar står före
  // den och den streckade linjen förklaras under den (de kalla läsarna 2026-10-30).
  for (const [j, l] of s.linjer.entries()) {
    p.rubrik(l.namn, 150);
    // Linjen med två kryss, som på sidan (linjenRitas); ett kryss står som ett tal, med samma mening som på sidan (linjensText).
    if (!linjenRitas(l)) { p.text(linjensText(l, s.axel), { luft: 4 }); continue; }
    const andar = skalansAndar(l.namn, j);
    p.not(andar ? `${skalansAndarText(l.skala, andar)}, vecka för vecka.` : `${l.skala.fran} till ${l.skala.till}, vecka för vecka.`);
    p.linje(l.varden, etiketter, { fran: l.skala.fran, till: l.skala.till, granser: skattningensGranser(l), hojd: 80, full: true });
    if (granslinjensText(l.regler)) p.not(granslinjensText(l.regler));
    const regler = larDigetsRegler({ ...s, linjer: [l] });
    if (!regler.length) continue;
    for (const r of regler) p.text(mening(r.text), { luft: 2 });
    // Regelns råd ur metodens uppföljning, en gång för varje regel som slog till, som på sidan.
    const rader = [...new Set(regler.map((r) => r.rad))];
    p.tabell(rader.map((r) => ({ etikett: info.uppfoljning[r]?.nar ?? '', text: mening(info.uppfoljning[r]?.vad ?? '') })));
  }
  // Klasserna vecka för vecka (klassernasTabell), varje klass i listan och en borttagen märkt som borttagen, med talet i varje
  // ruta och klassens snitt där tabellen har det på sidan, ur KLASSERNAS_TABELL (K-851, K-846 n1: Snitt stod först på sidan och
  // sist här, och kolumnen med klassernas namn saknade rubrik).
  if (s.klasstabell.rader.length) {
    const K = KLASSERNAS_TABELL, snittet = (r: { snitt: number | null }) => (r.snitt === null ? '' : medDecimaler(r.snitt));
    p.rubrik(K.rubrik, 80);
    p.not(klassernasSkalaText());
    p.matris(s.klasstabell.veckor.map((i) => s.veckor[i].namn), s.klasstabell.rader.map((r) => ({ namn: r.etikett, varden: r.varden, ...(K.snittForst ? { forst: snittet(r) } : { sist: snittet(r) }) })), { namn: K.klassen, ...(K.snittForst ? { forst: K.snitt } : { sist: K.snitt }) });
  }
  // Lektionerna med ställena i ett lager (stallenasTabell), med Ja i veckorna, som på sidan (K-741), och samma rubrik över
  // namnen som sidans tabeller.
  if (s.stallentabell.rader.length) {
    p.rubrik(STALLENAS_TABELL.rubrik, 80);
    p.not(STALLENAS_TABELL.text);
    p.matris(s.stallentabell.veckor.map((i) => s.veckor[i].namn), s.stallentabell.rader.map((r) => ({ namn: r.etikett, varden: r.ja.map((x) => (x ? 'Ja' : undefined)) })), { namn: KLASSERNAS_TABELL.klassen });
  }
  // Det sista blocket står på samma sida som noten under det, när de ryms på en sida (K-851, K-652 d4: pdf:ens sista sida bar bara
  // noten, och frågorna på mötet delades mellan två sidor). Blocket före noten är mötets frågor, annars sista veckans kommentar,
  // annars sista svaret Mitt i.
  const noten = p.textHojd(SKATTNINGARNAS_GRANS, { storlek: 9.5, luft: 4 });
  const motet = info.reflektera.length > 0, kommentarer = s.kommenterade.length > 0;
  // Svaren Mitt i, under en rubrik med klassen.
  for (const [n, x] of s.mittSvar.entries()) {
    const fraga = mittIFragan(x.namn), svar = mening(x.text);
    const sist = !motet && !kommentarer && n === s.mittSvar.length - 1;
    p.rubrik(`Mitt i: ${x.namn}`, (x.hittills ? p.textHojd(x.hittills, { storlek: 9.5, luft: 4 }) : 0) + p.textHojd(fraga, { fet: true, luft: 1 }) + p.textHojd(svar, { luft: 6 }) + (sist ? noten : 0));
    if (x.hittills) p.not(x.hittills);
    p.text(fraga, { fet: true, luft: 1 });
    p.text(svar, { luft: 6 });
  }
  // Veckan med stegets namn, och under den svaret på Gick det?, veckans kommentar och en rad för varje klass. Veckan står hel på en
  // sida, med noten under när den är den sista.
  if (kommentarer) {
    // Veckan och raderna ur standarden, som på sidan (veckansKommentarer; rotprovet nr 32), med klassen före klassens rad.
    const veckorna = s.kommenterade.map((w, n) => {
      const k = veckansKommentarer(w, info.steg, info.fragor);
      const rader = k.rader.map((r, i) => ({ text: r.klass ? `${r.klass}: ${r.text}` : r.text, luft: i === k.rader.length - 1 ? 8 : 1 }));
      return { rubrik: k.rubrik, rader, hojd: p.textHojd(k.rubrik, { fet: true, luft: 1 }) + rader.reduce((h, r) => h + p.textHojd(r.text, { x: 62, luft: r.luft }), 0) + (!motet && n === s.kommenterade.length - 1 ? noten : 0) };
    });
    p.rubrik('Kommentarerna', veckorna[0].hojd);
    for (const w of veckorna) {
      p.halla(w.hojd);
      p.text(w.rubrik, { fet: true, luft: 1 });
      w.rader.forEach((r) => p.text(r.text, { x: 62, luft: r.luft }));
    }
  }
  // Frågorna på arbetslagets möte, så att pdf:en går att ta med dit: rubriken, frågorna och noten på en sida.
  if (motet) {
    const fragor = info.reflektera.map((x, i) => ({ text: `${i + 1}. ${x}`, luft: i === info.reflektera.length - 1 ? 8 : 2 }));
    p.rubrik('Frågorna på mötet', fragor.reduce((h, r) => h + p.textHojd(r.text, { luft: r.luft }), 0) + noten);
    fragor.forEach((r) => p.text(r.text, { luft: r.luft }));
  }
  p.not(SKATTNINGARNAS_GRANS);
  return p.avsluta(`${info.metod} · Lär dig metoden på niclasfohlin.se · lärarens egen plan, sparas inte på sajten`);
}
